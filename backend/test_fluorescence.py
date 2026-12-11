import hashlib
import io
import json
from zipfile import ZipFile

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from . import main
from .fluorescence import FluorescencePredictor
from .schemas import STAGES


@pytest.mark.parametrize(("mode", "size", "code"), [
    ("L", (40, 40), "FL_SIZE"),
    ("RGB", (66, 66), "FL_CHANNELS"),
    ("L", (66, 66), "FL_SIGNAL"),
])
def test_fluorescence_rejects_incompatible_images(mode, size, code):
    stream = io.BytesIO()
    Image.new(mode, size, "red" if mode == "RGB" else 0).save(stream, "PNG")
    response = TestClient(main.app).post("/api/fluorescence/predict", files={"file": ("test.png", stream.getvalue())})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == code


def test_missing_fluorescence_model_still_returns_actual_measurements(monkeypatch, tmp_path):
    archive_path = main.ROOT / "data/CellCycle.zip"
    if not archive_path.is_file():
        pytest.skip("BBBC048 archive not prepared")
    with ZipFile(archive_path) as archive:
        name = next(name for name in archive.namelist() if "/G1/" in name and name.endswith("_Ch4.ome.jpg"))
        raw = archive.read(name)
    monkeypatch.setattr(main, "fluorescence", FluorescencePredictor(tmp_path))
    client = TestClient(main.app)
    assert client.get("/api/health").json()["fluorescence_ready"] is False
    response = client.post("/api/fluorescence/predict", files={"file": ("ch4.jpg", raw)})
    assert response.status_code == 200
    result = response.json()
    assert result["prediction"] is None and result["model_version"] is None
    assert result["image_sha256"] == hashlib.sha256(raw).hexdigest()
    assert result["contours"] and result["measurements"]["foreground_px2"] > 0


def test_held_out_fluorescence_examples_and_real_predictions():
    if not main.fluorescence.bundle:
        pytest.skip("Fluorescence model not trained")
    client = TestClient(main.app)
    info = client.get("/api/fluorescence/info").json()
    splits = json.loads((main.ROOT / "artifacts/fluorescence/split_manifest.json").read_text())["splits"]
    assert sum(map(len, splits.values())) == len(set().union(*map(set, splits.values())))
    examples = info["examples"]
    assert len({example["id"] for example in examples}) == len(examples) == 20
    assert set(example["reference_stage"] for example in examples) == set(STAGES)
    assert info["report"]["split_counts"] == {name: len(ids) for name, ids in splits.items()}
    for example in examples:
        assert example["id"] in splits["test"]
        raw = client.get("/api/fluorescence/samples/" + example["file"])
        assert raw.status_code == 200
        response = client.post("/api/fluorescence/predict", files={"file": (example["file"], raw.content)})
        assert response.status_code == 200
        result = response.json()
        prediction = result["prediction"]
        assert set(prediction["probabilities"]) == set(STAGES)
        assert sum(prediction["probabilities"].values()) == pytest.approx(1)
        assert prediction["max_probability"] == max(prediction["probabilities"].values())
        assert result["model_version"] == info["report"]["version"]


def test_manual_fluorescence_measurement_does_not_change_automatic_prediction():
    client = TestClient(main.app)
    raw = client.get("/api/fluorescence/samples/32898_Ch4.ome.jpg")
    if raw.status_code != 200:
        pytest.skip("Fluorescence case library not prepared")
    files = {"file": ("32898_Ch4.ome.jpg", raw.content)}
    original = client.post("/api/fluorescence/predict", files=files).json()
    outlines = [[[18, 14], [42, 14], [42, 25], [18, 25]],
                [[18, 40], [42, 40], [42, 53], [18, 53]]]
    response = client.post("/api/fluorescence/predict", files=files, data={"contours": json.dumps(outlines)})
    assert response.status_code == 200
    edited = response.json()
    assert edited["segmentation"]["input_contours"] == outlines
    assert len(edited["contours"]) == edited["measurements"]["regions"] == 2
    assert edited["measurements"]["foreground_px2"] != original["measurements"]["foreground_px2"]
    assert edited["image_sha256"] == original["image_sha256"]
    if original["prediction"]:
        assert edited["prediction"]["probabilities"] == original["prediction"]["probabilities"]
        assert any("自动分割" in reason for reason in edited["prediction"]["review_reasons"])
    response = client.post("/api/fluorescence/predict", files=files, data={"threshold": "0.60"})
    assert response.status_code == 200
    threshold = response.json()
    assert threshold["segmentation"]["threshold"] == pytest.approx(.60)
    assert threshold["segmentation"]["method"] == "manual threshold"
    assert client.post("/api/fluorescence/predict", files=files, data={"contours": "[[[66,0],[10,0],[2,3]]]"}).status_code == 422


def test_fluorescence_catalog_matches_evaluation_artifacts():
    report = main.fluorescence.report()
    if not report:
        pytest.skip("Fluorescence evaluation report unavailable")
    client = TestClient(main.app)
    catalog = client.get("/api/model-catalog").json()
    model = next(model for model in catalog["models"] if model["id"] == "fluorescence-current")
    assert model["status"] == ("deployed" if main.fluorescence.bundle else "trained")
    assert model["dataset"]["training_count"] == report["split_counts"]["train"]
    assert model["metrics"]["macro_f1"] == report["test"]["macro_f1"]
    assert sum(stage["test_count"] for stage in model["stage_metrics"]) == report["split_counts"]["test"]
    assert model["stage_metrics"][-1]["review_threshold"] is None
