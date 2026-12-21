"""Headless single-cell inference using the service's existing predictors."""
import argparse
import csv
import json
import re
import sys
from pathlib import Path

from .fluorescence import FluorescencePredictor
from .inference import Predictor, ROOT
from .preprocessing import FEATURES, ImageFailure
from .schemas import STAGES

EXTENSIONS = {".png", ".jpg", ".jpeg", ".tif", ".tiff"}
MEASUREMENTS = [*FEATURES, "foreground_px2", "regions", "integrated_gray", "mean_gray"]
COLUMNS = ["file", "modality", "status", "applicability", "predicted_stage",
           "max_probability", "review_recommended", *["prob_" + s for s in STAGES],
           *MEASUREMENTS, "error"]
LIMIT = 10 * 1024 * 1024


def image_paths(source, modality=None):
    if source.is_file() and source.suffix.lower() in EXTENSIONS:
        return [source]
    if source.is_dir():
        paths = sorted(p for p in source.rglob("*")
                       if p.is_file() and p.suffix.lower() in EXTENSIONS)
        opposite = "4" if modality == "brightfield" else "3" if modality == "fluorescence" else None
        if opposite:
            # Explicit Ch3/Ch4 paired filenames identify their acquisition channel.
            paths = [p for p in paths if not re.search(rf"[_.-]ch{opposite}(?:\.ome)?\.[^.]+$", p.name, re.I)]
        return paths
    return []


def predict_file(predictor, path, name, modality):
    row = dict(file=name, modality=modality)
    try:
        with path.open("rb") as stream:
            raw = stream.read(LIMIT + 1)
        if len(raw) > LIMIT:
            raise ImageFailure("FILE_TOO_LARGE", "Single-cell image exceeds 10 MB")
        result = predictor.predict(raw, path.name)
        if modality == "brightfield":
            result = result.model_dump(mode="json")
    except (ImageFailure, OSError) as exc:
        error = {"code": getattr(exc, "code", "FILE_READ"), "message": str(exc)}
        row.update(status="error", applicability="rejected", review_recommended=True,
                   error=f"{error['code']}: {error['message']}")
        return row, {"file": name, "modality": modality, "result": None, "error": error}

    prediction = result.get("prediction") or {}
    applicability = result.get("applicability", {}).get("status")
    row.update(status="ok" if prediction else "measurement_only",
               applicability=applicability, predicted_stage=prediction.get("stage"),
               max_probability=prediction.get("max_probability"),
               review_recommended=not prediction or applicability != "analyzable"
               or bool(prediction.get("review_reasons")), error="")
    row.update({"prob_" + stage: prediction.get("probabilities", {}).get(stage)
                for stage in STAGES})
    measured = result.get("features", result.get("measurements", {}))
    row.update({key: measured.get(key) for key in MEASUREMENTS})
    return row, {"file": name, "modality": modality, "result": result, "error": None}


def main(argv=None):
    parser = argparse.ArgumentParser(description="CellCycleLab single-cell batch inference (local files only).")
    sub = parser.add_subparsers(dest="command", required=True)
    predict = sub.add_parser("predict", help="Predict a single image or recursively scan a directory")
    predict.add_argument("source", type=Path, help="PNG/JPEG/TIFF single-cell image or directory")
    predict.add_argument("--modality", choices=["brightfield", "fluorescence"], required=True)
    predict.add_argument("--out", type=Path, required=True, help="Output CSV path")
    predict.add_argument("--json", type=Path, help="Optional full JSON report")
    parser.epilog = "Exit codes: 0 all predicted; 1 at least one image lacks a prediction; 2 input/output error."
    args = parser.parse_args(argv)
    paths = image_paths(args.source, args.modality)
    if not paths:
        parser.error("No supported images found")
    outputs = [p.resolve() for p in (args.out, args.json) if p is not None]
    if len(outputs) != len(set(outputs)) or set(outputs).intersection(p.resolve() for p in paths):
        parser.error("Output paths must be distinct from each other and from input images")
    predictor = (Predictor() if args.modality == "brightfield"
                 else FluorescencePredictor(ROOT / "artifacts/fluorescence"))
    rows, records = [], []
    base = args.source if args.source.is_dir() else args.source.parent
    for path in paths:
        row, record = predict_file(predictor, path, path.relative_to(base).as_posix(), args.modality)
        rows.append(row)
        records.append(record)
    success = sum(row["status"] == "ok" for row in rows)
    try:
        with args.out.open("w", encoding="utf-8-sig", newline="") as stream:
            writer = csv.DictWriter(stream, fieldnames=COLUMNS)
            writer.writeheader()
            writer.writerows(rows)
        if args.json:
            args.json.write_text(json.dumps(dict(modality=args.modality, total=len(rows),
                success_count=success, failure_count=len(rows)-success, results=records),
                ensure_ascii=False, indent=2, allow_nan=False), encoding="utf-8")
    except (OSError, ValueError) as exc:
        print(f"Output error: {exc}", file=sys.stderr)
        return 2
    print(f"{success}/{len(rows)} images predicted; CSV: {args.out}")
    return 0 if success == len(rows) else 1


if __name__ == "__main__":
    sys.exit(main())
