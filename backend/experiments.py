"""Project-specific second-stage classifier and reviewed-count statistics."""
from math import isfinite
from typing import Literal
import numpy as np
from scipy.stats import chi2_contingency
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import f1_score
from sklearn.model_selection import StratifiedGroupKFold
from pydantic import BaseModel, Field
from fastapi import APIRouter
from .preprocessing import ImageFailure
from .schemas import STAGES, Stage

router=APIRouter(prefix='/api/experiments')


class Annotation(BaseModel):
    stage: Stage
    digest: str = Field(pattern='^[0-9a-f]{64}$')
    source: str = Field(pattern='^[0-9a-f]{64}$')
    features: list[float] | None = Field(None,max_length=222)
    scores: list[float] = Field(min_length=7,max_length=7)


class Fit(BaseModel):
    phases: Literal[4,7] = 7
    modality: Literal['brightfield','fluorescence']
    version: str = Field(max_length=80)
    rows: list[Annotation] = Field(max_length=20000)


@router.post('/fit')
def fit(request: Fit):
    classes = ['G1','S','G2','M'] if request.phases == 4 else list(STAGES)
    def label(row):
        return row.stage if row.stage in classes else 'M'

    unique={}
    for row in request.rows:
        if any(not isfinite(v) or not 0<=v<=1 for v in row.scores) or abs(sum(row.scores)-1)>.001:
            raise ImageFailure('SCORES','请使用当前模型重新分析，候选概率不完整。')
        if row.digest in unique and label(unique[row.digest])!=label(row):
            raise ImageFailure('CONFLICT','同一图像有不同人工标签，请先核对重复样本。')
        unique[row.digest]=row
    rows=list(unique.values())
    counts=np.bincount([classes.index(label(r)) for r in rows],minlength=len(classes))
    if (counts<3).any():
        missing='、'.join(f'{k} 缺 {3-n}' for k,n in zip(classes,counts) if n<3)
        raise ImageFailure('TRAIN_SIZE','每阶段至少需要 3 张不同的已确认图像：'+missing)
    scores = np.array([r.scores for r in rows])
    if request.phases == 4:
        scores = np.column_stack((scores[:, :3], scores[:, 3:].sum(axis=1)))
    x=np.log(np.maximum(scores,1e-6))
    from sklearn.preprocessing import StandardScaler
    from sklearn.pipeline import make_pipeline
    from sklearn.metrics import log_loss
    from scipy.optimize import minimize_scalar
    from .calibration import temperature_probabilities
    width=222 if request.modality=='brightfield' else 50
    feature_mode=all(len(r.features or [])==width for r in rows)
    if feature_mode:
        x=np.column_stack([x,[r.features for r in rows]])
        if not np.isfinite(x).all():
            raise ImageFailure('FEATURES','无效特征向量')
    y=np.array([classes.index(label(r)) for r in rows])
    groups=np.array([r.source for r in rows])
    def head():
        return make_pipeline(StandardScaler(),LogisticRegression(C=.25,class_weight='balanced',max_iter=1000))
    oof=np.zeros_like(scores)
    temperature=None
    pred=np.empty_like(y)
    evaluated=False
    if all(len(set(groups[y==i]))>=3 for i in range(len(classes))):
        for train,val in StratifiedGroupKFold(3,shuffle=True,random_state=73).split(x,y,groups):
            if len(set(y[train]))<len(classes):
                break
            oof[val]=head().fit(x[train],y[train]).predict_proba(x[val])
            pred[val]=oof[val].argmax(1)
        else:
            evaluated=True
            temperature=float(np.exp(minimize_scalar(
                lambda t:log_loss(y,temperature_probabilities(oof,np.exp(t))),
                bounds=(-1.5,2.5),method='bounded').x))
    fitted=head().fit(x,y)
    scaler,model=fitted[0],fitted[1]
    return dict(classes=classes,modality=request.modality,version=request.version,counts=counts.tolist(),
                temperature=temperature,width=width if feature_mode else 0,
                mean=scaler.mean_.tolist(),scale=scaler.scale_.tolist(),
                coef=model.coef_.tolist(),bias=model.intercept_.tolist(),n=len(y),
                digests=[r.digest for r in rows],sources=sorted(set(groups)),
                macro_f1=float(f1_score(y,pred,average='macro')) if evaluated else None,
                base_f1=float(f1_score(y,scores.argmax(1),average='macro')) if evaluated else None)


class Counts(BaseModel):
    rows:list[list[int]]=Field(min_length=2,max_length=5000)


@router.post('/compare')
def compare(data: Counts):
    if len(data.rows[0]) not in (4,7) or any(len(r)!=len(data.rows[0]) or any(v<0 or v>10**7 for v in r) for r in data.rows):
        raise ImageFailure('COUNTS','请提供各组的四阶段或七阶段计数。')
    a=np.asarray(data.rows)
    a=a[:,a.sum(axis=0)>0]
    if a.shape[1]<2 or not a.sum(axis=1).all():
        return {'reason':'至少需要两个非空组与两种已采用阶段。'}
    chi,p,df,expected=chi2_contingency(a,correction=False)
    if expected.min()<5:
        return {'reason':'存在期望频数小于 5 的格子，暂不报告卡方检验结果。'}
    return {'chi':float(chi),'p':float(p),'df':int(df)}


class Projection(BaseModel):
    vectors:list[list[float]]=Field(max_length=20000)
    signal:list[float]=Field(max_length=20000)
    groups:list[list[float]]=Field(max_length=500)


@router.post('/projection')
def project(data:Projection):
    from scipy.stats import kruskal
    from sklearn.preprocessing import StandardScaler
    from sklearn.decomposition import PCA
    from sklearn.mixture import GaussianMixture
    pca=[]
    peaks=[]
    test=None
    if len(data.vectors)>1:
        width=len(data.vectors[0])
        if not 2<=width<=230 or any(len(v)!=width for v in data.vectors):
            raise ImageFailure('WIDTH','请使用同一通道的特征。')
        x=StandardScaler().fit_transform(data.vectors)
        if x.var()>0:
            pca=PCA(n_components=2,random_state=73).fit_transform(x).tolist()
    if len(set(data.signal))>=5 and len(data.signal)>=20:
        x=np.asarray(data.signal)[:,None]
        model=GaussianMixture(2,random_state=73,n_init=3).fit(x)
        if model.converged_ and model.bic(x)<GaussianMixture(1,random_state=73).fit(x).bic(x):
            peaks=sorted(zip(model.means_.ravel().tolist(),model.weights_.tolist()))
    if len(data.groups)>=2 and all(len(g)>=2 for g in data.groups) and len(set(sum(data.groups,[])))>1:
        stat,p=kruskal(*data.groups)
        test=dict(h=float(stat),p=float(p),small=min(map(len,data.groups))<5)
    return dict(pca=pca,peaks=peaks,test=test)
