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
    y=np.array([classes.index(label(r)) for r in rows])
    groups=np.array([r.source for r in rows])
    def head():
        return LogisticRegression(C=.25,class_weight='balanced',max_iter=1000)
    pred=np.empty_like(y)
    evaluated=False
    if all(len(set(groups[y==i]))>=3 for i in range(len(classes))):
        for train,val in StratifiedGroupKFold(3,shuffle=True,random_state=73).split(x,y,groups):
            if len(set(y[train]))<len(classes):
                break
            pred[val]=head().fit(x[train],y[train]).predict(x[val])
        else:
            evaluated=True
    model=head().fit(x,y)
    return dict(classes=classes,modality=request.modality,version=request.version,counts=counts.tolist(),
                coef=model.coef_.tolist(),bias=model.intercept_.tolist(),n=len(y),
                digests=[r.digest for r in rows],sources=sorted(set(groups)),
                macro_f1=float(f1_score(y,pred,average='macro')) if evaluated else None,
                base_f1=float(f1_score(y,x.argmax(1),average='macro')) if evaluated else None)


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
