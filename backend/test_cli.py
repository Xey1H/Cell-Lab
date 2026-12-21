"""Exercise the CLI against real shipped examples and invalid input."""
import base64
import csv
import json

from .cli import main, COLUMNS
from .inference import ROOT
from .schemas import STAGES


def sample(modality, target):
    project = json.loads((ROOT / "frontend/src/assets/BBBC048.cellcycle.json").read_text(encoding="utf-8"))
    record = next(s for s in project["samples"] if s["modality"] == modality and s["exampleId"] == "32898")
    target.write_bytes(base64.b64decode(record["image"].split(",")[1]))
    return record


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
    record = sample("brightfield", nested / "cell.jpg")
    (directory / "bad.png").write_bytes(b"invalid")
    (directory / "ignore.txt").write_text("not an image")
    out, report = tmp_path / "results.csv", tmp_path / "results.json"
    assert main(["predict", str(directory), "--modality", "brightfield", "--out", str(out), "--json", str(report)]) == 1
    bad, good = read_csv(out)
    assert bad["status"] == "error" and "INVALID_IMAGE" in bad["error"]
    assert good["file"] == "nested/cell.jpg" and good["status"] == "ok"
    assert good["predicted_stage"] == record["result"]["prediction"]["stage"]
    assert abs(sum(float(good["prob_" + s]) for s in STAGES) - 1) < 1e-6
    assert float(good["area_px2"]) > 0
    data = json.loads(report.read_text(encoding="utf-8"))
    assert data["total"] == 2 and data["success_count"] == 1
    assert data["results"][0]["error"]["code"] == "INVALID_IMAGE"
    assert data["results"][1]["result"]["image_sha256"] == record["result"]["image_sha256"]


def test_fluorescence_single_image(tmp_path):
    source = tmp_path / "cell.jpg"
    record = sample("fluorescence", source)
    out, report = tmp_path / "fl.csv", tmp_path / "fl.json"
    assert main(["predict", str(source), "--modality", "fluorescence", "--out", str(out), "--json", str(report)]) == 0
    row, = read_csv(out)
    assert row["status"] == "ok" and row["predicted_stage"] == record["result"]["prediction"]["stage"]
    assert float(row["integrated_gray"]) > 0 and float(row["foreground_px2"]) > 0
    assert abs(sum(float(row["prob_" + s]) for s in STAGES) - 1) < 1e-6
    result = json.loads(report.read_text(encoding="utf-8"))["results"][0]["result"]
    assert result["model_version"] and result["prediction"]["probabilities"]
