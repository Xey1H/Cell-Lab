"""Single-plane field preparation. Coordinates are always in original image pixels."""
import base64
import hashlib
import io
import math
import xml.etree.ElementTree as ET

import numpy as np
import tifffile
from PIL import Image, ImageOps
from scipy import ndimage as ndi
from skimage.feature import peak_local_max
from skimage.filters import threshold_otsu
from skimage.segmentation import watershed

from .preprocessing import ImageFailure


def _check(width, height, samples=1):
    if min(width, height) < 16 or width * height > 16_000_000 or samples > 4:
        raise ImageFailure('FIELD_SIZE', '请导出单平面图像，边长至少 16 px，总像素不超过 1600 万。')


def _scale(xml):
    if not xml or len(xml) > 2_000_000 or '<!DOCTYPE' in xml:
        return None
    try:
        pixels = ET.fromstring(xml).find('.//{*}Pixels')
        if pixels is None:
            return None
        sizes = []
        for axis in ('X', 'Y'):
            key = 'PhysicalSize' + axis
            unit = pixels.get(key+'Unit', 'µm')
            sizes.append(float(pixels.attrib[key]) * {'µm': 1, 'μm': 1, 'um': 1, 'nm': .001, 'mm': 1000}[unit])
        if 0 < sizes[0] < 1e5 and math.isclose(*sizes, rel_tol=1e-5):
            return sizes[0]
    except (ValueError, KeyError, ET.ParseError):
        pass
    return None


def decode_plane(raw, plane, channel):
    scale = None
    try:
        if raw[:2] in (b'II', b'MM'):
            with tifffile.TiffFile(io.BytesIO(raw)) as tif:
                pages = len(tif.pages)
                if not 0 <= plane < pages:
                    raise ImageFailure('FIELD_PAGE', f'当前 TIFF 共有 {pages} 页，请重新选择页码。')
                page = tif.pages[plane]
                _check(page.imagewidth, page.imagelength, page.samplesperpixel)
                if len(page.shape) > 3 or math.prod(page.shape) > 64_000_000 or page.dtype.itemsize > 4:
                    raise ImageFailure('FIELD_TYPE', '请使用单平面 8/16 位或浮点 TIFF。')
                scale = _scale(tif.ome_metadata)
                a = page.asarray(maxworkers=1)
                if page.axes.startswith('S'):
                    a = np.moveaxis(a, 0, -1)
        else:
            with Image.open(io.BytesIO(raw)) as image:
                if image.format not in ('JPEG', 'PNG') or plane:
                    raise ImageFailure('FIELD_FORMAT', '请选择 PNG、JPEG 或 TIFF，非 TIFF 图像请使用第 1 页。')
                _check(*image.size)
                pages = 1
                im = ImageOps.exif_transpose(image)
                a = np.asarray(im.convert('RGB') if im.mode == 'P' else im)
    except ImageFailure:
        raise
    except Exception as exc:
        raise ImageFailure('FIELD_READ', '无法解码，请尝试导出为无压缩单平面 TIFF 或 PNG。') from exc
    if a.ndim == 3 and a.shape[-1] in (3, 4):
        if channel == 'gray':
            a = a[..., :3].astype('f') @ np.array([.299, .587, .114], dtype='f')
        else:
            a = a[..., 'rgb'.index(channel)]
    elif a.ndim != 2 or channel != 'gray':
        raise ImageFailure('FIELD_CHANNEL', '灰度 TIFF 请选择灰度通道，使用页码选择其他平面。')
    if a.dtype.kind not in 'uif' or not np.isfinite(a).all():
        raise ImageFailure('FIELD_TYPE', '请选择数值有限的灰度图像。')
    return a, pages, scale

def detect(raw, mode, diameter, sensitivity, plane=0, channel='gray', split=True):
    a, pages, pixel = decode_plane(raw, plane, channel)
    h, w = a.shape
    low, high = np.percentile(a, [.1, 99.9])
    if high <= low:
        low, high = float(a.min()), float(a.max())
    if high <= low:
        raise ImageFailure('FIELD_FLAT', '当前平面没有灰度变化，请检查页码和通道。')
    scaled = np.clip((a.astype('f') - float(low)) * (255 / float(high-low)), 0, 255).astype('f')
    image = np.rint(scaled).astype('uint8')
    smooth = ndi.gaussian_filter(scaled, max(.8, diameter / 28))
    if mode == 'brightfield':
        contrast = np.abs(smooth - ndi.uniform_filter(smooth, size=diameter * 2 + 1))
    else:
        contrast = np.maximum(smooth - np.median(smooth), 0)
    cutoff = max(2., float(threshold_otsu(contrast)) * sensitivity)
    mask = ndi.binary_fill_holes(ndi.binary_closing(contrast > cutoff, iterations=max(1, min(5, diameter // 16))))
    labels, n = ndi.label(mask)
    # Remove noise before splitting touching objects.
    min_area = max(12, diameter**2 * .095)
    counts = np.bincount(labels.ravel())
    if n > 0:
        mask &= counts[labels] >= min_area
    if split and mask.any():
        distance = ndi.distance_transform_edt(mask).astype('f')
        peaks = peak_local_max(distance, min_distance=max(3, round(diameter * .55)),
                               exclude_border=False, num_peaks=5001)
        if len(peaks) > 5000:
            raise ImageFailure('FIELD_CROWD', '检测到过多候选，请增大直径或分区域导入。')
        markers = np.zeros_like(labels)
        markers[tuple(peaks.T)] = np.arange(1, len(peaks)+1)
        labels = watershed(-distance, markers, mask=mask)
    else:
        labels, _ = ndi.label(mask)
    areas = np.bincount(labels.ravel())
    boxes = []
    for index, bounds in enumerate(ndi.find_objects(labels), 1):
        if not bounds or not min_area <= areas[index] <= diameter**2 * 3.5:
            continue
        sy, sx = bounds
        size = max(sx.stop-sx.start, sy.stop-sy.start)
        if size > diameter * 2.8:
            continue
        side = min(w, h, int(max(size * 1.85, diameter * 1.35)))
        x, y = (sx.start+sx.stop-side)//2, (sy.start+sy.stop-side)//2
        edge = x < 0 or y < 0 or x+side > w or y+side > h
        boxes.append(dict(x=max(0,min(x,w-side)), y=max(0,min(y,h-side)), size=side, edge=edge))
    if len(boxes)>5000:
        raise ImageFailure('FIELD_CROWD','候选超过 5000，请分区域导入。')
    stream = io.BytesIO()
    Image.fromarray(image).save(stream, format='PNG')
    return dict(width=w, height=h, plane=plane+1, pages=pages, channel=channel, pixel=pixel,
                sha256=hashlib.sha256(raw).hexdigest(), dtype=str(a.dtype), gray_range=[float(low),float(high)],
                preview='data:image/png;base64,'+base64.b64encode(stream.getvalue()).decode(),
                boxes=sorted(boxes, key=lambda b:(b['y'],b['x'])))
