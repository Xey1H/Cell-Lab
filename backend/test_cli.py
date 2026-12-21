"""Exercise the CLI against real shipped examples and invalid input."""
import hashlib
import csv
import json

from .cli import main, COLUMNS, image_paths
from .inference import ROOT
from .schemas import STAGES


def sample(modality, target):
    channel = 3 if modality == "brightfield" else 4
    raw = (ROOT / "examples/paired_cells" / f"32898_Ch{channel}.ome.jpg").read_bytes()
    target.write_bytes(raw)
    return hashlib.sha256(raw).hexdigest()


def read_csv(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        assert reader.fieldnames == COLUMNS
        return list(reader)


def test_brightfield_directory_and_error(tmp_path):
    directory = tmp_path / "images"
    directory.mkdir()
    nested = directory / "nested"
    nested.mkdir()
    digest = sample("brightfield", nested / "cell.jpg")
    (directory / "bad.png").write_bytes(b"invalid")
    (directory / "ignore.txt").write_text("not an image")
    out, report = tmp_path / "results.csv", tmp_path / "results.json"
    assert main(["predict", str(directory), "--modality", "brightfield", "--out", str(out), "--json", str(report)]) == 1
    bad, good = read_csv(out)
    assert bad["status"] == "error" and "INVALID_IMAGE" in bad["error"]
    assert good["file"] == "nested/cell.jpg" and good["status"] == "ok"
    assert good["predicted_stage"] == "G2"
    assert abs(sum(float(good["prob_" + s]) for s in STAGES) - 1) < 1e-6
    assert float(good["area_px2"]) > 0
    data = json.loads(report.read_text(encoding="utf-8"))
    assert data["total"] == 2 and data["success_count"] == 1
    assert data["results"][0]["error"]["code"] == "INVALID_IMAGE"
    assert data["results"][1]["result"]["image_sha256"] == digest


def test_fluorescence_single_image(tmp_path):
    source = tmp_path / "cell.jpg"
    digest = sample("fluorescence", source)
    out, report = tmp_path / "fl.csv", tmp_path / "fl.json"
    assert main(["predict", str(source), "--modality", "fluorescence", "--out", str(out), "--json", str(report)]) == 0
    row, = read_csv(out)
    assert row["status"] == "ok" and row["predicted_stage"] == "Telophase"
    assert float(row["integrated_gray"]) > 0 and float(row["foreground_px2"]) > 0
    assert abs(sum(float(row["prob_" + s]) for s in STAGES) - 1) < 1e-6
    result = json.loads(report.read_text(encoding="utf-8"))["results"][0]["result"]
    assert result["image_sha256"] == digest
    assert result["model_version"] and result["prediction"]["probabilities"]


def test_paired_directory_selects_requested_channel():
    directory = ROOT / "examples/paired_cells"
    for modality, channel in [("brightfield", 3), ("fluorescence", 4)]:
        paths = image_paths(directory, modality)
        assert len(paths) == 16
        assert all(path.name.endswith(f"_Ch{channel}.ome.jpg") for path in paths)
