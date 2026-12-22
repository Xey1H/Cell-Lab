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
from skimage.measure import find_contours, approximate_polygon, regionprops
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

def normalize_field(a, mode, diameter):
    # Separable large kernels keep memory bounded for full microscope fields.
    size=2*diameter+1
    if mode=='fluorescence':
        return np.maximum(a-ndi.grey_opening(a,size=(size,size)),0)
    background=ndi.uniform_filter(ndi.uniform_filter(a,size),size)
    floor=max(1.,float(np.percentile(background,90))*.12)
    return (a+floor)/(background+floor)*np.median(background+floor)-floor


def estimate(a, mode):
    v=ndi.gaussian_filter(a,1)
    contrast=np.abs(v-ndi.uniform_filter(v,65)) if mode=='brightfield' else normalize_field(v,mode,32)
    mask=ndi.binary_fill_holes(ndi.binary_closing(contrast>max(2,threshold_otsu(contrast)),iterations=2))
    lab,n=ndi.label(mask)
    areas=np.bincount(lab.ravel())[1:]
    valid=(areas>=40)&(areas<min(a.size*.3,206000))
    if not valid.any():
        return 32
    distance=ndi.distance_transform_edt(mask)
    widths=ndi.maximum(distance,lab,np.flatnonzero(valid)+1)*2
    diameter = np.median(np.sqrt(4*areas[valid]/np.pi)*.45+widths*.55)
    if mode == 'brightfield':
        regions = [r for r in regionprops(lab) if valid[r.label-1]]
        # A solid local-contrast component already gives a good estimate for small cells.
        # DIC halos often produce crescent-shaped components; close their gradient envelope.
        if np.median([r.solidity for r in regions]) < .8:
            sigma = np.clip(diameter / 12, 1., 3.)
            gradient = ndi.gaussian_gradient_magnitude(a, sigma)
            envelope = ndi.binary_fill_holes(ndi.binary_closing(
                gradient > max(.6, float(threshold_otsu(gradient)) * .65),
                iterations=max(2, min(12, round(diameter / 8)))))
            objects, _ = ndi.label(envelope)
            compact = [r.equivalent_diameter_area for r in regionprops(objects)
                       if 40 <= r.area < min(a.size*.3, 206000)
                       and r.solidity >= .75 and r.axis_minor_length >= .5*r.axis_major_length]
            diameter = np.median(compact) if compact else 32
    return int(np.clip(round(diameter),6,512))


def erase_neighbors(a, labels, current):
    other=(labels>0)&(labels!=current)
    bg=a[labels==0]
    if not other.any() or not bg.size:
        return a
    blend=np.maximum(other,ndi.gaussian_filter(other.astype('f'),.8))
    blend[labels==current]=0
    return a+(np.median(bg)-a)*blend


def png(image):
    stream=io.BytesIO()
    Image.fromarray(image).save(stream,format='PNG')
    return 'data:image/png;base64,'+base64.b64encode(stream.getvalue()).decode()


def register(bright,signal):
    from skimage.registration import phase_cross_correlation
    if bright.shape!=signal.shape:
        raise ImageFailure('PAIR_SIZE','两个通道需为相同视野、相同尺寸。')
    gradient=ndi.gaussian_gradient_magnitude(bright.astype('f'),1.)
    if min(np.std(gradient),np.std(signal))<1e-7:
        raise ImageFailure('PAIR_SIGNAL','信号不足，无法对齐。')
    (dy,dx),_,_=phase_cross_correlation(gradient-gradient.mean(),signal.astype('f')-signal.mean(),
                                       upsample_factor=20,normalization=None)
    aligned=ndi.shift(signal.astype('f'),(dy,dx),order=1,mode='constant')
    return float(dx),float(dy),aligned


def detect(raw, mode, diameter, sensitivity, plane=0, channel='gray', split=True,
           flatfield=True, erase=True, aux_plane=None, aux_channel='gray'):

    a, pages, pixel = decode_plane(raw, plane, channel)
    h, w = a.shape
    low, high = np.percentile(a, [.1, 99.9])
    if high <= low:
        low, high = float(a.min()), float(a.max())
    if high <= low:
        raise ImageFailure('FIELD_FLAT', '当前平面没有灰度变化，请检查页码和通道。')
    scaled = np.clip((a.astype('f') - float(low)) * (255 / float(high-low)), 0, 255).astype('f')
    image = np.rint(scaled).astype('uint8')
    estimated=estimate(scaled,mode)
    diameter=diameter or estimated
    corrected=normalize_field(scaled,mode,diameter) if flatfield else scaled
    aux=None
    if aux_plane is not None:
        aux=decode_plane(raw,aux_plane,aux_channel)[0].astype('f')
        if aux.shape!=a.shape:
            raise ImageFailure('AUX_SIZE','辅助通道的宽高需与主通道一致。')
    smooth = ndi.gaussian_filter(corrected, max(.8, diameter / 28))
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
        region=labels[bounds]==index
        points=max(find_contours(np.pad(region,1),.5),key=len)
        polygon=approximate_polygon(points,.6)[:,::-1]+[sx.start-.5,sy.start-.5]
        boxes.append(dict(instance=index,polygon=polygon.tolist(),area=int(areas[index]),
                          equivalent_diameter=math.sqrt(4*areas[index]/math.pi),x=max(0,min(x,w-side)), y=max(0,min(y,h-side)), size=side, edge=edge))
    if len(boxes)>5000:
        raise ImageFailure('FIELD_CROWD','候选超过 5000，请分区域导入。')
    boxes.sort(key=lambda b:(b['y'],b['x']))
    lookup=np.zeros(len(areas),dtype='uint16')
    for number,box in enumerate(boxes,1):
        i,x,y,size=(box[k] for k in ('instance','x','y','size'))
        roi=np.s_[y:y+size,x:x+size]
        lab=labels[roi]
        crop=corrected[roi]
        if erase:
            crop=erase_neighbors(crop,lab,i)
        if aux is not None:
            bg=aux[roi][lab==0]
            if bg.size:
                values=aux[roi][lab==i].astype(float)-float(np.median(bg))
                box.update(aux_mean=float(values.mean()),aux_integral=float(values.sum()))
        box['crop']=png(np.asarray(Image.fromarray(np.clip(np.rint(crop),0,255).astype('uint8')).resize((66,66))))
        lookup[i]=number
        box['instance']=number
    stream=io.BytesIO()
    tifffile.imwrite(stream,lookup[labels],compression='deflate',metadata=None)
    return dict(width=w,height=h,plane=plane+1,pages=pages,channel=channel,pixel=pixel,
                sha256=hashlib.sha256(raw).hexdigest(),dtype=str(a.dtype),gray_range=[float(low),float(high)],
                preview=png(image),corrected=png(np.rint(corrected).clip(0,255).astype('uint8')) if flatfield else None,
                estimated_diameter=estimated,diameter=diameter,label_tiff=base64.b64encode(stream.getvalue()).decode(),
                boxes=boxes)
