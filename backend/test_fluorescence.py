import hashlib
import io
import json

import numpy as np
import pytest
import tifffile
from fastapi.testclient import TestClient
from PIL import Image

from . import main
from .fluorescence import FluorescencePredictor, decode, extract
from .preprocessing import HIGH_DEPTH_WARNING, decode_gray
from .schemas import STAGES


@pytest.mark.parametrize(("mode", "size", "code"), [
    ("L", (15, 66), "FL_SIZE"),
    ("L", (66, 513), "FL_SIZE"),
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
    raw = (main.ROOT / "examples/paired_cells/24520_Ch4.ome.jpg").read_bytes()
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
    assert set(info) == {"report"}
    examples = sorted((main.ROOT / "examples/paired_cells").glob("*_Ch4.ome.jpg"))
    assert len(examples) == 16
    assert info["report"]["split_counts"] == {name: len(ids) for name, ids in splits.items()}
    for example in examples:
        assert example.name.split("_")[0] in splits["test"]
        raw = example.read_bytes()
        response = client.post("/api/fluorescence/predict", files={"file": (example.name, raw)})
        assert response.status_code == 200
        result = response.json()
        prediction = result["prediction"]
        assert set(prediction["probabilities"]) == set(STAGES)
        assert sum(prediction["probabilities"].values()) == pytest.approx(1)
        assert prediction["max_probability"] == max(prediction["probabilities"].values())
        assert result["model_version"] == info["report"]["version"]


def test_manual_fluorescence_measurement_recomputes_prediction():
    client = TestClient(main.app)
    raw = (main.ROOT / "examples/paired_cells/32898_Ch4.ome.jpg").read_bytes()
    files = {"file": ("32898_Ch4.ome.jpg", raw)}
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
    assert edited["feature_vector"][0] == edited["measurements"]["foreground_px2"]
    assert edited["feature_vector"][1] == edited["measurements"]["regions"]
    assert edited["feature_vector"] != original["feature_vector"]
    assert edited["applicability"] != original["applicability"]
    if original["prediction"]:
        assert edited["prediction"]["probabilities"] != original["prediction"]["probabilities"]
        assert edited["explanation"] != original["explanation"]
        assert any("测量与预测均已按新轮廓重算" in reason for reason in edited["prediction"]["review_reasons"])
    response = client.post("/api/fluorescence/predict", files=files, data={"threshold": "0.60"})
    assert response.status_code == 200
    threshold = response.json()
    assert threshold["segmentation"]["threshold"] == pytest.approx(.60)
    assert threshold["segmentation"]["method"] == "manual threshold"
    assert threshold["image_sha256"] == original["image_sha256"]
    assert threshold["feature_vector"][0] == threshold["measurements"]["foreground_px2"]
    assert threshold["feature_vector"] != original["feature_vector"]
    assert threshold["applicability"] != original["applicability"]
    if original["prediction"]:
        assert threshold["prediction"]["probabilities"] != original["prediction"]["probabilities"]
        assert threshold["explanation"] != original["explanation"]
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


@pytest.mark.parametrize("size, dtype, fmt", [
    ((16, 16), np.uint8, "PNG"),
    ((40, 40), np.uint8, "JPEG"),
    ((100, 80), np.uint8, "PNG"),
    ((512, 512), np.uint8, "PNG"),
    ((66, 66), np.uint16, "TIFF"),
    ((96, 80), np.uint16, "PNG"),
    ((90, 90), np.float32, "TIFF"),
])
def test_fluorescence_accepts_single_plane_crops(size, dtype, fmt):
    with Image.open(main.ROOT / "examples/paired_cells/24520_Ch4.ome.jpg") as source:
        # Preserve the original aspect ratio when making rectangular test inputs.
        side = min(size)
        image = Image.new("L", size)
        image.paste(source.convert("L").resize((side, side)),
                    ((size[0]-side)//2, (size[1]-side)//2))
    a = np.asarray(image)
    if dtype != np.uint8:
        a = a.astype(dtype) * (200 if dtype == np.uint16 else 3.5)
    stream = io.BytesIO()
    Image.fromarray(a).save(stream, fmt)
    raw = stream.getvalue()
    response = TestClient(main.app).post("/api/fluorescence/predict", files={"file": ("crop", raw)})
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["image_size"] == {"width": 66, "height": 66}
    assert result["image_sha256"] == hashlib.sha256(raw).hexdigest()
    assert len(result["feature_vector"]) == 50
    if main.fluorescence.bundle:
        assert result["prediction"] is not None
    if size != (66, 66):
        assert result["original_image_size"] == dict(zip(("width", "height"), size))
        assert any("缩放至 66×66" in warning for warning in result["warnings"])
    if dtype != np.uint8:
        assert HIGH_DEPTH_WARNING in result["warnings"]
    assert decode(raw).dtype == np.float32


@pytest.mark.parametrize("dtype", [np.uint16, np.float32])
def test_brightfield_accepts_high_depth_tiff(dtype):
    with Image.open(main.ROOT / "examples/paired_cells/24520_Ch3.ome.jpg") as source:
        a = np.asarray(source.convert("L"), dtype=dtype) * (200 if dtype == np.uint16 else 3.5)
    stream = io.BytesIO()
    tifffile.imwrite(stream, a)
    raw = stream.getvalue()
    normalized, warnings = decode_gray(raw)
    assert warnings == [HIGH_DEPTH_WARNING]
    assert normalized.min() == 0 and normalized.max() == 1
    response = TestClient(main.app).post("/api/predict", files={"file": ("crop.tif", raw)})
    assert response.status_code == 200, response.text
    result = response.json()
    assert HIGH_DEPTH_WARNING in result["quality"]["warnings"]
    if main.predictor.bundle:
        assert result["prediction"] is not None
        assert np.std(result["feature_vector"][20:84]) > .01
        assert HIGH_DEPTH_WARNING in result["prediction"]["review_reasons"]


def test_single_cell_rejects_multipage_tiff():
    stream = io.BytesIO()
    tifffile.imwrite(stream, np.zeros((2, 66, 66), dtype=np.uint16), photometric="minisblack")
    client = TestClient(main.app)
    for endpoint, code in [("/api/predict", "FIELD_REQUIRED"), ("/api/fluorescence/predict", "FL_FORMAT")]:
        response = client.post(endpoint, files={"file": ("stack.tif", stream.getvalue())})
        assert response.status_code == 422
        assert response.json()["error"]["code"] == code
        assert "视野分析" in response.json()["error"]["message"]


def test_native_grayscale_and_rgb_remain_pixel_exact():
    with Image.open(main.ROOT / "examples/paired_cells/24520_Ch4.ome.jpg") as source:
        gray = source.convert("L")
        expected = np.asarray(gray, dtype=np.float32) / 255
        streams = []
        for mode in ("L", "RGB"):
            stream = io.BytesIO()
            gray.convert(mode).save(stream, "PNG")
            streams.append(stream.getvalue())
    for raw in streams:
        np.testing.assert_array_equal(decode(raw), expected)
    np.testing.assert_array_equal(extract(streams[0])["vector"], extract(streams[1])["vector"])
