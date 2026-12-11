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
    assert [example["reference_stage"] for example in info["examples"]] == STAGES
    assert info["report"]["split_counts"] == {name: len(ids) for name, ids in splits.items()}
    for example in info["examples"]:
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
