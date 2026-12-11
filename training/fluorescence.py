"""Build the single-channel classifier from the official nested BBBC048 archive."""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

import joblib
import numpy as np
from sklearn.metrics import accuracy_score, balanced_accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.utils.class_weight import compute_sample_weight
from xgboost import XGBClassifier

from backend.calibration import fit_policy, fit_temperature, policy_report, reliability, temperature_probabilities
from backend.fluorescence import FEATURES, VERSION, extract
from backend.preprocessing import ImageFailure
from backend.schemas import STAGES
from training.prepare_dataset import ROOT, download

ARCHIVE_SHA = "1421caf43d3957859dd5402d051829994abe69aeb23482a679dc83b819f2f590"
PARAMETERS = dict(n_estimators=350, max_depth=5, learning_rate=.065, subsample=.85,
                  colsample_bytree=.85, min_child_weight=3, random_state=42, n_jobs=4,
                  objective="multi:softprob", num_class=7, tree_method="hist")


def sha256(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def save_json(path, value):
    temporary = path.with_suffix(".tmp")
    temporary.write_text(
        json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + "\n",
        encoding="utf-8", newline="\n",
    )
    temporary.replace(path)


def write_examples(archive, prefix, rows, test_ids):
    examples = []
    counts = Counter()
    example_dir = ROOT / "data/fluorescence-examples"
    example_dir.mkdir(parents=True, exist_ok=True)
    # Match the brightfield library's sampling rule using the frozen test order.
    for cell_id in test_ids:
        row = rows[cell_id]
        stage = row["stage"]
        if counts[stage] == 3:
            continue
        path = row["path"].replace("_Ch3.", "_Ch4.")
        name = Path(path).name
        (example_dir / name).write_bytes(archive.read(f"{prefix}/{path}"))
        examples.append({"id": cell_id, "file": name, "reference_stage": stage})
        counts[stage] += 1
    examples.sort(key=lambda example: STAGES.index(example["reference_stage"]))
    save_json(example_dir / "index.json", examples)
    print(f"Prepared {len(examples)} held-out fluorescence examples", flush=True)


def train(source: Path, *, examples_only: bool = False):
    source.parent.mkdir(parents=True, exist_ok=True)
    if not source.exists() and source == ROOT / "data/CellCycle.zip":
        download(source)
    if sha256(source) != ARCHIVE_SHA:
        raise ValueError("Expected the verified BBBC048 nested CellCycle.zip")
    artifact_dir = ROOT / "artifacts/fluorescence"
    artifact_dir.mkdir(parents=True, exist_ok=True)
    reference = ROOT / "artifacts"
    rows = {str(cell["cell_id"]): cell for cell in json.loads(
        (reference / "dataset_manifest.json").read_text(encoding="utf-8"))["cells"]}
    if examples_only:
        processed = json.loads((artifact_dir / "split_manifest.json").read_text(encoding="utf-8"))["splits"]
        with ZipFile(source) as archive:
            label_file = next(name for name in archive.namelist() if name.endswith("/img.lst"))
            write_examples(archive, label_file.rsplit("/", 1)[0], rows, processed["test"])
        return
    split_path = reference / "split_manifest.json"
    source_splits = json.loads(split_path.read_text(encoding="utf-8"))["splits"]
    calibration_ids, policy_ids = train_test_split(
        source_splits["validation"], test_size=.5, random_state=42,
        stratify=[rows[cell_id]["label"] for cell_id in source_splits["validation"]],
    )
    splits = {"train":source_splits["train_pool"], "calibration":calibration_ids,
              "policy":policy_ids, "test":source_splits["test"]}
    assigned = {cell_id: split for split, ids in splits.items() for cell_id in ids}
    if set(assigned) != set(rows) or sum(map(len, splits.values())) != len(rows):
        raise ValueError("Frozen splits must uniquely partition the official cell IDs")
    records, hashes, failures = {}, {}, {}

    print("Extracting features from the Ch4 archive", flush=True)
    with ZipFile(source) as archive:
        label_file = next(name for name in archive.namelist() if name.endswith("/img.lst"))
        prefix = label_file.rsplit("/", 1)[0]
        listed = {line.split("\t")[2].removeprefix("./"): int(line.split("\t")[1])
                  for line in archive.read(label_file).decode().splitlines()}
        for cell_id, row in rows.items():
            filename = row["path"].replace("_Ch3.", "_Ch4.")
            if listed[filename] != row["source_label"]:
                raise ValueError(f"Official Ch4 label mismatch for cell {cell_id}")
            raw = archive.read(f"{prefix}/{filename}")
            digest = hashlib.sha256(raw).hexdigest()
            hashes.setdefault(digest, []).append(cell_id)
            try:
                result = extract(raw)
                if result["warnings"]:
                    failures[cell_id] = "FL_QUALITY_WARNING"
                    continue
                records[cell_id] = result["vector"]
            except ImageFailure as exc:
                failures[cell_id] = exc.code
            if len(records) % 5000 == 0 and cell_id in records:
                print(f"Extracted {len(records):,} images", flush=True)
        # Remove every duplicate if its cells span partitions or have conflicting labels.
        for group in hashes.values():
            if len({assigned[cell_id] for cell_id in group}) > 1 or len({rows[cell_id]["label"] for cell_id in group}) > 1:
                for cell_id in group:
                    records.pop(cell_id, None)
                    failures[cell_id] = "FL_DUPLICATE_CONFLICT"
            else:
                for cell_id in group[1:]:
                    records.pop(cell_id, None)
                    failures[cell_id] = "FL_DUPLICATE"
        processed = {name: [cell_id for cell_id in ids if cell_id in records] for name, ids in splits.items()}
        arrays = {name: (np.stack([records[cell_id] for cell_id in ids]),
                         np.array([rows[cell_id]["label"] for cell_id in ids]))
                  for name, ids in processed.items()}
        x_train, y_train = arrays["train"]
        print(f"Training XGBoost on {len(y_train):,} cells", flush=True)
        model = XGBClassifier(**PARAMETERS)
        model.fit(x_train, y_train, sample_weight=np.sqrt(compute_sample_weight("balanced", y_train)))
        x_calibration, y_calibration = arrays["calibration"]
        temperature = fit_temperature(y_calibration, model.predict_proba(x_calibration))
        x_policy, y_policy = arrays["policy"]
        policy = fit_policy(y_policy, temperature_probabilities(model.predict_proba(x_policy), temperature))
        x_test, y_test = arrays["test"]
        raw_probability = model.predict_proba(x_test)
        probabilities = temperature_probabilities(raw_probability, temperature)
        predictions = probabilities.argmax(axis=1)
        report = {
            "version": VERSION, "dataset": "BBBC048", "channel": "Ch4 fluorescence",
            "source_sha256": ARCHIVE_SHA, "source_cell_count": len(rows),
            "split_sha256": sha256(split_path), "size": [66, 66],
            "model": "XGBoost", "parameters": PARAMETERS, "weighting": "sqrt balanced class weights",
            "feature_count": len(FEATURES),
            "split_counts": {name: len(ids) for name, ids in processed.items()},
            "excluded_by_split": {name: len(ids) - len(processed[name]) for name, ids in splits.items()},
            "class_counts": {name: dict(Counter(rows[cell_id]["stage"] for cell_id in ids))
                             for name, ids in processed.items()},
            "excluded_reasons": dict(Counter(failures.values())),
            "test": {
                "accuracy": accuracy_score(y_test, predictions),
                "macro_f1": classification_report(y_test, predictions, labels=list(range(7)), output_dict=True,
                                                  zero_division=0)["macro avg"]["f1-score"],
                "balanced_accuracy": balanced_accuracy_score(y_test, predictions),
                "classes": classification_report(y_test, predictions, labels=list(range(7)), target_names=STAGES,
                                                 output_dict=True, zero_division=0),
                "confusion_matrix": confusion_matrix(y_test, predictions, labels=list(range(7))).tolist(),
                "policy": policy_report(y_test, probabilities, policy),
            },
            "calibration": {"temperature": temperature, "policy": policy,
                            "test_before": reliability(y_test, raw_probability),
                            "test_after": reliability(y_test, probabilities)},
            "feature_importance": dict(sorted(zip(FEATURES, map(float, model.feature_importances_)),
                                              key=lambda item: -item[1])),
        }
        write_examples(archive, prefix, rows, processed["test"])
    save_json(artifact_dir / "split_manifest.json", {"splits": processed, "excluded": failures})
    save_json(artifact_dir / "eval_report.json", report)
    temporary = artifact_dir / "model.tmp"
    joblib.dump({"version": VERSION, "features": FEATURES, "model": model,
                 "temperature": temperature, "policy": policy}, temporary)
    temporary.replace(artifact_dir / "model.joblib")
    print(json.dumps({"split_counts": report["split_counts"], "excluded": report["excluded_by_split"],
                      "test": report["test"]}, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=ROOT / "data/CellCycle.zip")
    parser.add_argument("--examples-only", action="store_true", help="Refresh examples from the existing split without training")
    args = parser.parse_args()
    train(args.source.resolve(), examples_only=args.examples_only)
