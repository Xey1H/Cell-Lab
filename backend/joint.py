"""Pinned two-channel log pool, independent of both single-channel calibrations."""
import json
import hashlib
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi
from .calibration import temperature_probabilities
from .schemas import STAGES, ZH

ROOT=Path(__file__).resolve().parents[1]/'artifacts'
CHECKS={
    'model.joblib':'f18c2acf89682fea271ddb430e4eea56156d419db17db67d6a7de01b748f416e',
    'fluorescence/model.joblib':'bfec70e65dab8f35c938de80cd1808965cea1bb34fdd1bd84bfe6b3a54081262',
    'joint/report.json':'b542d748ee2d5eddfd6ad69881467ac717177ba04e3e63ab21c81b0861f257ad',
}


def digest(name):
    path = ROOT/name
    return hashlib.sha256(path.read_bytes()).hexdigest() if path.is_file() else None


digests = {name: digest(name) for name in CHECKS}


def verify(name):
    actual = digests[name]
    if actual is None:
        return '缺少文件'
    return 'ok' if actual == CHECKS[name] else 'SHA-256 不匹配，请恢复预训练包'


integrity={name:verify(name) for name in CHECKS}
report=json.loads((ROOT/'joint/report.json').read_text()) if integrity['joint/report.json']=='ok' else {}
ready=report.get('enabled',False) and all(i=='ok' for i in integrity.values())


def applicability(image,mask,vector,mode,second):
    y,x=np.where(mask)
    h,w=image.shape
    bg=image[~mask]
    border=np.count_nonzero((x==0)|(x==w-1)|(y==0)|(y==h-1))
    edge=border/max(1,np.count_nonzero(mask & ~ndi.binary_erosion(mask)))
    offset=float(np.hypot((x.mean()-.5*(w-1))/w,(y.mean()-.5*(h-1))/h))
    focus=float(ndi.laplace(image*255.).var())
    sat=float((image[mask]>=254/255).mean())
    snr=float(abs(image[mask].mean()-np.median(bg))/max(bg.std(),1/255))
    ref=report.get('reference',{}).get(mode)
    score=None
    if ref:
        low,high=np.array(ref['bounds'])
        score=float(np.mean((vector[:20]<low)|(vector[:20]>high)))
    fl=mode=='fluorescence'
    reasons=[]
    if focus<2: reasons.append('对焦偏软')
    if edge: reasons.append('前景接触边缘')
    if offset>.16: reasons.append('目标偏离中心')
    if second>.35 and not fl: reasons.append('存在相邻目标')
    if fl and sat>.15: reasons.append('荧光信号饱和')
    if fl and snr<3: reasons.append('信噪比低')
    if score is None: reasons.append('缺少训练分位数')
    elif score>=.15: reasons.append('特征超出训练参考区间')
    if focus<.05 or edge>.45 or offset>.42:
        status='rejected'
    elif (score or 0)>=.35 or edge>.2 or offset>.3 or (fl and sat>.85) or max(w,h)>160:
        status='out_of_domain'
        if max(w,h)>160: reasons.append('图像尺寸超出单细胞范围')
    else:
        status='review_recommended' if reasons else 'analyzable'
    return dict(status=status,reasons=reasons,focus=focus,border=edge,secondary=float(second),
                offset=offset,saturation=sat,snr=snr,ood=score)


def decision(p,policy,bright=False):
    k=int(np.argmax(p[3:]))+3
    m=float(sum(p[3:]))
    q=p[3:]/max(m,1e-12)
    entropy=float(-np.dot(q,np.log(np.maximum(q,1e-12)))/np.log(4))
    threshold=policy['rules'][str(k)]['threshold']
    coarse=['G1','S','G2','M'][np.argmax([*p[:3],m])]
    fallback=coarse=='M' and m>=.5 and (threshold is None or p[k]<threshold or entropy>.55 or (bright and k==4))
    return dict(coarse=coarse,m=m,fallback=bool(fallback),entropy=entropy,
                candidates=[ZH[j+3] for j in np.argsort(-q)[:2]])


def explain(bundle,x,k):
    from xgboost import DMatrix
    def contrib(model,data):
        c=model.get_booster().predict(DMatrix(data),pred_contribs=True,strict_shape=True)
        if c.shape!=(1,7,data.shape[1]+1):
            raise ValueError('TreeSHAP shape mismatch')
        return c[0,k,:-1]
    model=bundle['model']
    if hasattr(model,'spatial'):
        values=model.weight*contrib(model.spatial,x)
        values[:20]+=(1-model.weight)*contrib(model.baseline,x[:,:20])
    else:
        values=contrib(model,x)
    grouped={}
    for key,v,value in zip(bundle['features'],values,x[0]):
        name={'patch':'局部灰度分布','hog':'边缘梯度 HOG','lbp':'微纹理 LBP'}.get(key.split('_')[0],key)
        item=grouped.setdefault(name,dict(name=name,value=float(value) if key==name else None,contribution=0.))
        item['contribution']+=float(v)
    ranked=sorted(grouped.values(),key=lambda item:item['contribution'])
    return [i for i in ranked[::-1][:4] if i['contribution']>0]+[i for i in ranked[:4] if i['contribution']<0]


def fuse(bf,fl,models):
    raw=[model['model'].predict_proba(np.array([x]))[0].astype(float).clip(1e-10,1)
         for model,x in zip(models,[bf.feature_vector,fl['feature_vector']])]
    w=report['weight']
    p=temperature_probabilities((raw[0]**w*raw[1]**(1-w))[None,:],report['temperature'])[0]
    k=int(p.argmax())
    return dict(stage=STAGES[k],stage_zh=ZH[k],probabilities=dict(zip(STAGES,map(float,p))),
                max_probability=float(p[k]),decision=decision(p,report['policy']),
                disagreement=bool(raw[0].argmax()!=raw[1].argmax()),version='joint-0.5.0')

