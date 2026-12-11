"""Spatial image descriptors shared by training and inference (not biological measurements)."""
import io
import numpy as np
from PIL import Image, ImageOps
from skimage.feature import hog, local_binary_pattern
from skimage.transform import resize
from .preprocessing import FEATURES
SPATIAL_FEATURES = [f'patch_{i:02d}' for i in range(64)] + [f'hog_{i:03d}' for i in range(128)] + [f'lbp_{i:02d}' for i in range(10)]
MODEL_FEATURES = FEATURES + SPATIAL_FEATURES
def image_descriptors(raw):
    with Image.open(io.BytesIO(raw)) as im:
        a=np.asarray(ImageOps.exif_transpose(im).convert('L'),dtype=float)/255
    a=resize(a,(32,32),anti_aliasing=True,preserve_range=True)
    # Contrast normalization is per image and never fitted to held-out images.
    low,high=np.percentile(a,[2,98]);a=np.clip((a-low)/max(high-low,.02),0,1)
    patches=resize(a,(8,8),anti_aliasing=True,preserve_range=True).ravel()
    gradients=hog(a,orientations=8,pixels_per_cell=(8,8),cells_per_block=(1,1),block_norm='L2-Hys')
    lbp=local_binary_pattern(np.rint(a*255).astype(np.uint8),8,1,method='uniform')
    hist=np.bincount(lbp.astype(int).ravel(),minlength=10).astype(float);hist/=hist.sum()
    return np.concatenate([patches,gradients,hist])
def model_vector(raw,measured):
    return np.concatenate([[measured[f] for f in FEATURES],image_descriptors(raw)])
