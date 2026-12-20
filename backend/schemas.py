from typing import Literal
from pydantic import BaseModel, Field

Stage = Literal['G1','S','G2','Prophase','Metaphase','Anaphase','Telophase']
STAGES = ['G1','S','G2','Prophase','Metaphase','Anaphase','Telophase']
ZH = ['第一间隙期','DNA 合成期','第二间隙期','前期','中期','后期','末期']
class Quality(BaseModel):
    status: Literal['ok','warning','failed']
    warnings: list[str]
class ImageSize(BaseModel):
    width: int
    height: int
class Prediction(BaseModel):
    stage: Stage
    stage_zh: str
    max_probability: float = Field(ge=0,le=1)
    uncertain: bool
    probabilities: dict[str,float]
    four_phase_summary: dict[str,float]
    decision: dict = {}
    accepted: bool = False
    review_reasons: list[str] = []
class RenderParams(BaseModel):
    area_scale: float = Field(ge=.55,le=1.6)
    aspect_ratio: float = Field(ge=1,le=2.5)
    orientation_rad: float
    predicted_stage: Stage | None
class Result(BaseModel):
    applicability: dict = {}
    feature_vector: list[float] = []
    explanation: list[dict] = []
    schema_version: str = '1.0'
    sample_id: str
    image_size: ImageSize
    quality: Quality
    contour: list[list[float]]
    features: dict[str,float | None]
    prediction: Prediction | None
    render_params: RenderParams
    model_info: dict | None
    segmentation: dict = {}
    image_sha256: str = ''
    preview_png: str = ''
