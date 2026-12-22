"""Shared, deterministic brightfield measurements. No inferred DNA measurements."""
import io,base64
import numpy as np
from PIL import Image, ImageOps, ImageDraw, UnidentifiedImageError
from scipy.ndimage import binary_fill_holes
from skimage import filters, measure, morphology
from skimage.feature import graycomatrix, graycoprops

FEATURES = ['area_px2', 'perimeter_px', 'equivalent_diameter_px', 'major_axis_px',
            'minor_axis_px', 'aspect_ratio', 'orientation_rad', 'circularity',
            'eccentricity', 'solidity', 'mean_intensity', 'intensity_std',
            'intensity_p10', 'intensity_p50', 'intensity_p90', 'shannon_entropy',
            'glcm_contrast', 'glcm_homogeneity', 'glcm_energy', 'glcm_correlation']

class ImageFailure(ValueError):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code

HIGH_DEPTH_WARNING = '高位深图像已线性归一化至 8 位量程'


def normalize_gray(image, dtype=np.float64):
    a = np.asarray(image, dtype=np.float64)
    if a.ndim != 2 or not np.isfinite(a).all():
        raise ImageFailure('INVALID_IMAGE', '请选择数值有限的单平面灰度图像')
    low, high = np.percentile(a, [.1, 99.9])
    if high <= low:
        low, high = float(a.min()), float(a.max())
    if high <= low:
        return np.zeros_like(a, dtype=dtype)
    return np.clip((a - low) / (high - low), 0, 1).astype(dtype)


def decode_gray(raw):
    try:
        with Image.open(io.BytesIO(raw)) as im:
            if getattr(im, 'n_frames', 1) > 1:
                raise ImageFailure('FIELD_REQUIRED', '多页图请从「视野分析」导入并选择平面。')
            if im.width * im.height > 16_000_000:
                raise ImageFailure('IMAGE_TOO_LARGE', '图像超过 1600 万像素')
            image = ImageOps.exif_transpose(im)
            high_depth = image.mode.startswith(('I', 'F'))
            if high_depth:
                return normalize_gray(image), [HIGH_DEPTH_WARNING]
            return np.asarray(image.convert('L'), dtype=np.float64) / 255, []
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as e:
        raise ImageFailure('INVALID_IMAGE', '无法解码图像，请上传单细胞 PNG、JPEG 或 TIFF') from e


def extract(raw: bytes, *, gate=False, threshold_override=None, polarity='auto', manual_contour=None):
    a, warnings = decode_gray(raw)
    h, w = a.shape
    if min(h, w) < 16 or max(h, w) > 4096:
        raise ImageFailure('INVALID_IMAGE_SIZE', '单细胞裁剪图边长需在 16–4096 px 范围')
    if np.ptp(a) < .025:
        raise ImageFailure('SEGMENTATION_FAILED', '灰度对比度不足，无法提取可靠轮廓')
    smooth = filters.gaussian(a, sigma=1)
    threshold = float(threshold_override) if threshold_override is not None else filters.threshold_otsu(smooth)
    if not 0 < threshold < 1: raise ImageFailure('INVALID_THRESHOLD','阈值必须在 0 与 1 之间')
    if manual_contour:
        if not isinstance(manual_contour,list) or not 3<=len(manual_contour)<=1000 or any(not isinstance(p,(list,tuple)) or len(p)!=2 or not all(isinstance(v,(int,float)) for v in p) or not (0<=p[0]<w and 0<=p[1]<h) for p in manual_contour):
            raise ImageFailure('INVALID_CONTOUR','轮廓需有至少三个原图内的顶点')
        canvas=Image.new('L',(w,h));ImageDraw.Draw(canvas).polygon([tuple(p) for p in manual_contour],fill=255)
        masks=[np.asarray(canvas)>0]
    else:masks=[smooth > threshold, smooth < threshold] if polarity=='auto' else [smooth > threshold if polarity=='bright' else smooth < threshold]
    candidates = []
    for mask in masks:
        mask = binary_fill_holes(morphology.remove_small_objects(mask, max(8, int(a.size*.003))))
        for reg in measure.regionprops(measure.label(mask)):
            y0, x0, y1, x1 = reg.bbox
            edge = int(y0 == 0) + int(x0 == 0) + int(y1 == h) + int(x1 == w)
            frac = reg.area / a.size
            if .025 < frac < .82 and edge < 2:
                cy, cx = reg.centroid
                score = reg.area * (1 - .25*edge) / (1 + ((cx-w/2)/w)**2 + ((cy-h/2)/h)**2)
                candidates.append((score, reg))
    if not candidates:
        raise ImageFailure('SEGMENTATION_FAILED', '未找到合理的单细胞前景；请检查极性、裁剪和清晰度')
    reg = max(candidates, key=lambda c: c[0])[1]
    mask = np.zeros_like(a, dtype=bool)
    mask[tuple(reg.coords.T)] = True
    vals = a[mask]
    # skimage orientation is measured from image row axis; ours is from image x axis, y down.
    angle = float((np.pi/2 - reg.orientation + np.pi/2) % np.pi - np.pi/2)
    perimeter = float(reg.perimeter)
    q = np.clip(a*31, 0, 31).astype(np.uint8)
    glcm = graycomatrix(q, [1], [0, np.pi/4, np.pi/2, 3*np.pi/4], levels=32, symmetric=True, normed=True)
    # Only pixel pairs entirely inside the segmented region contribute.
    glcm[:] = 0
    for k, (dy, dx) in enumerate([(0,1),(1,1),(1,0),(1,-1)]):
        sy = slice(0,h-dy); ty = slice(dy,h)
        sx = slice(max(0,-dx),min(w,w-dx)); tx = slice(max(0,dx),min(w,w+dx))
        valid = mask[sy,sx] & mask[ty,tx]
        np.add.at(glcm[:,:,0,k], (q[sy,sx][valid],q[ty,tx][valid]),1)
        g = glcm[:,:,0,k]; g[:] = g + g.T
        g /= max(g.sum(),1)
    hist = np.bincount(q[mask], minlength=32); probs = hist[hist>0]/hist.sum()
    values = [reg.area,perimeter,reg.equivalent_diameter_area,reg.axis_major_length,
              reg.axis_minor_length,reg.axis_major_length/max(reg.axis_minor_length,1e-8),
              angle,min(1,4*np.pi*reg.area/max(perimeter**2,1)),reg.eccentricity,reg.solidity,
              vals.mean(),vals.std(),*np.percentile(vals,[10,50,90]),-(probs*np.log2(probs)).sum()]
    values += [graycoprops(glcm, p).mean() for p in ['contrast','homogeneity','energy','correlation']]
    contour = max(measure.find_contours(np.pad(mask,1),.5), key=len) - 1
    contour = contour[::max(1,len(contour)//240)]
    if reg.bbox[0] == 0 or reg.bbox[1] == 0 or reg.bbox[2] == h or reg.bbox[3] == w:
        warnings.append('细胞接触图像边缘，形态测量可能受裁剪影响')
    if vals.std() < .035: warnings.append('前景灰度对比较低')
    if (w,h)!=(66,66):warnings.append('图像尺寸与训练用 66×66 明场裁剪不同，适用性未经验证')
    if manual_contour or threshold_override is not None or polarity!='auto':warnings.append('分割参数经人工调整；模型概率与拒判规则未对该处理方式验证')
    preview=io.BytesIO();Image.fromarray(np.rint(a*255).astype(np.uint8)).save(preview,format='PNG')
    extra={}
    if gate:
        from .joint import applicability
        other=max((r.area for _,r in candidates if r is not reg and not mask[tuple(r.coords.T)].any()),default=0)
        extra['applicability']=applicability(a,mask,np.array(values),'brightfield',other/reg.area)
    return {**extra,'image_size':{'width':w,'height':h},'preview_png':'data:image/png;base64,'+base64.b64encode(preview.getvalue()).decode(), 'contour':[[round(float(x),2),round(float(y),2)] for y,x in contour],
            'segmentation':{'threshold':float(threshold),'polarity':polarity,'method':'manual polygon' if manual_contour else 'Otsu' if threshold_override is None else 'manual threshold','modified':bool(manual_contour or threshold_override is not None or polarity!='auto')},
            'features':dict(zip(FEATURES,map(float,values))),
            'quality':{'status':'warning' if warnings else 'ok','warnings':warnings}}
