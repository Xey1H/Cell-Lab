"""Single-channel BBBC048 Ch4 measurements and independent inference."""
import base64
import hashlib
import io
import json
import logging
from pathlib import Path

import joblib
import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError
from scipy.ndimage import binary_fill_holes, gaussian_filter
from skimage.filters import threshold_otsu
from skimage.measure import find_contours, label, regionprops

from .calibration import temperature_probabilities
from .preprocessing import ImageFailure
from .schemas import STAGES, ZH

SIZE = (66, 66)
VERSION = "fl-1.0.0"
LEVELS = (25, 40, 55, 70, 85)
LEVEL_FEATURES = ("area", "components", "second_fraction", "separation", "major", "minor")
FEATURES = [
    "area_px2", "regions", "major_px", "minor_px", "eccentricity", "solidity",
    "background", "background_p90", "signal_sum", "signal_mean", "signal_std",
    "signal_p25", "signal_p50", "signal_p75", "signal_p95", "saturated_fraction",
    "gradient_mean", "gradient_p90", "laplace_mean", "radius_iqr",
] + [f"level_{level}_{name}" for level in LEVELS for name in LEVEL_FEATURES]


def decode(raw: bytes) -> np.ndarray:
    try:
        with Image.open(io.BytesIO(raw)) as original:
            if original.format not in {"PNG", "JPEG", "TIFF"} or getattr(original, "n_frames", 1) != 1:
                raise ImageFailure("FL_FORMAT", "请上传单帧 PNG、JPEG 或 TIFF 荧光裁剪图")
            if original.size != SIZE:
                raise ImageFailure("FL_SIZE", "当前模型仅分析 66 × 66 px 单细胞裁剪图")
            im = ImageOps.exif_transpose(original)
            if im.mode in {"RGB", "RGBA"}:
                bands = np.asarray(im)[..., :3]
                if not (np.array_equal(bands[..., 0], bands[..., 1]) and
                        np.array_equal(bands[..., 0], bands[..., 2])):
                    raise ImageFailure("FL_CHANNELS", "请上传单通道灰度图，彩色合并图无法分析")
                return bands[..., 0].astype(np.float32) / 255
            if im.mode != "L":
                raise ImageFailure("FL_BIT_DEPTH", "请上传 8 位单通道灰度图")
            return np.asarray(im, dtype=np.float32) / 255
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise ImageFailure("INVALID_IMAGE", "无法读取荧光图像，请检查文件格式") from exc


def extract(raw: bytes, *, preview: bool = False) -> dict:
    image = decode(raw)
    smooth = gaussian_filter(image, .9)
    edge = np.concatenate((smooth[:4].ravel(), smooth[-4:].ravel(),
                           smooth[4:-4, :4].ravel(), smooth[4:-4, -4:].ravel()))
    background = float(np.median(edge))
    background_p90 = float(np.percentile(edge, 90))
    signal = np.maximum(image - background, 0)
    peak = float(smooth.max() - background)
    if peak < .12 or background_p90 > .3 or background_p90 - background > peak * .35:
        raise ImageFailure("FL_SIGNAL", "背景过亮、信号太弱或通道不符，请检查是否为暗背景单通道荧光图")

    cutoff = max(float(threshold_otsu(smooth)) * .65, background + peak * .19)
    regions = sorted(regionprops(label(smooth > cutoff)), key=lambda region: region.area, reverse=True)
    significant = [region for region in regions if region.area >= 12]
    if not significant:
        raise ImageFailure("FL_SEGMENTATION", "没有找到可分析的荧光前景")
    # Retain separate lobes of a dividing cell and ignore isolated small speckles.
    retained = [region for region in significant[:2] if region.area >= significant[0].area * .14]
    mask = np.zeros(SIZE, dtype=bool)
    for region in retained:
        mask[tuple(region.coords.T)] = True
    mask = binary_fill_holes(mask)
    if not 20 <= mask.sum() <= 1600:
        raise ImageFailure("FL_SEGMENTATION", "荧光前景大小超出可分析范围")

    shape = regionprops(mask.astype(np.uint8))[0]
    values = signal[mask]
    dy, dx = np.gradient(smooth)
    gradient = np.hypot(dx, dy)[mask]
    y, x = np.where(mask)
    cy, cx = shape.centroid
    radius = np.hypot(y - cy, x - cx)
    vector = [
        shape.area, len(retained), shape.axis_major_length, shape.axis_minor_length,
        shape.eccentricity, shape.solidity, background, background_p90,
        values.sum(), values.mean(), values.std(), *np.percentile(values, [25, 50, 75, 95]),
        np.mean(image[mask] >= 254 / 255), gradient.mean(), np.percentile(gradient, 90),
        np.abs(gaussian_filter(image, .7) - gaussian_filter(image, 1.7))[mask].mean(),
        np.subtract(*np.percentile(radius, [75, 25])),
    ]
    for level in LEVELS:
        high = (smooth >= background + peak * level / 100) & mask
        parts = sorted((r for r in regionprops(label(high)) if r.area >= 4),
                       key=lambda region: region.area, reverse=True)
        combined = regionprops(high.astype(np.uint8))
        second_fraction = parts[1].area / parts[0].area if len(parts) > 1 else 0
        separation = np.linalg.norm(np.subtract(parts[1].centroid, parts[0].centroid)) if len(parts) > 1 else 0
        vector.extend([high.sum(), len(parts), second_fraction, separation,
                       combined[0].axis_major_length if combined else 0,
                       combined[0].axis_minor_length if combined else 0])

    warnings = []
    if mask[0].any() or mask[-1].any() or mask[:, 0].any() or mask[:, -1].any():
        warnings.append("荧光前景接触边缘，请检查裁剪")
    if len(significant) > 2 and significant[2].area >= significant[0].area * .2:
        warnings.append("发现多个荧光区域，请核对是否只有一个细胞")
    result = {"vector": np.array(vector, dtype=np.float32), "warnings": warnings}
    if preview:
        stream = io.BytesIO()
        Image.fromarray(np.rint(image * 255).astype(np.uint8)).save(stream, format="PNG")
        outlines = find_contours(np.pad(mask, 1), .5)
        result.update(
            preview_png="data:image/png;base64," + base64.b64encode(stream.getvalue()).decode(),
            contours=[[[round(float(x - 1), 2), round(float(y - 1), 2)] for y, x in outline]
                      for outline in outlines],
            measurements={"foreground_px2": int(shape.area), "regions": len(retained),
                          "mean_gray": round(float(image[mask].mean() * 255), 2)},
        )
    return result


class FluorescencePredictor:
    def __init__(self, directory: Path):
        self.report_path = directory / "eval_report.json"
        self.bundle = None
        model_path = directory / "model.joblib"
        if model_path.is_file():
            try:
                bundle = joblib.load(model_path)
                if bundle["features"] != FEATURES or bundle["version"] != VERSION:
                    raise ValueError("Fluorescence feature schema or version mismatch")
                self.bundle = bundle
            except Exception:
                logging.getLogger(__name__).exception("Could not load the local fluorescence model")

    def report(self):
        return json.loads(self.report_path.read_text(encoding="utf-8")) if self.report_path.is_file() else None

    def predict(self, raw: bytes, name: str) -> dict:
        measured = extract(raw, preview=True)
        vector = measured.pop("vector")
        prediction = None
        if self.bundle:
            probabilities = temperature_probabilities(
                self.bundle["model"].predict_proba(vector[None, :]), self.bundle["temperature"],
            )[0]
            index = int(probabilities.argmax())
            threshold = self.bundle["policy"]["rules"][str(index)]["threshold"]
            reasons = list(measured["warnings"])
            if threshold is None:
                reasons.append("该阶段的策略验证样本不足，需人工复核")
            elif probabilities[index] < threshold:
                reasons.append("未达到该阶段的内部复核门槛")
            prediction = {
                "stage": STAGES[index], "stage_zh": ZH[index],
                "probabilities": dict(zip(STAGES, map(float, probabilities))),
                "max_probability": float(probabilities[index]), "review_reasons": reasons,
            }
        return {
            "sample_id": name, "image_sha256": hashlib.sha256(raw).hexdigest(),
            "image_size": {"width": SIZE[0], "height": SIZE[1]},
            "channel": "BBBC048 Ch4", "model_version": self.bundle["version"] if self.bundle else None,
            "prediction": prediction, **measured,
        }
