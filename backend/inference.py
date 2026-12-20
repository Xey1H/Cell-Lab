from pathlib import Path
import json, joblib, hashlib
import numpy as np
from .preprocessing import extract, FEATURES
from .descriptors import MODEL_FEATURES, model_vector
from .schemas import STAGES, ZH, Result
from .calibration import temperature_probabilities

from .joint import decision, explain, integrity
ROOT = Path(__file__).resolve().parents[1]
class Predictor:
    def __init__(self):
        self.bundle = None
        self.error = None
        try:
            if integrity['model.joblib']=='ok':
                self.bundle = joblib.load(ROOT/'artifacts/model.joblib')
                if self.bundle['features'] not in [FEATURES,MODEL_FEATURES]: raise ValueError('Feature schema mismatch')
        except Exception as e:
            self.error = str(e); self.bundle = None
    def predict(self, raw, name, **segmentation):
        measured = extract(raw,gate=True,**segmentation)
        prediction = None; info = None
        gate=measured['applicability']
        if self.bundle and gate['status']!='rejected':
            x = np.array([model_vector(raw,measured['features']) if self.bundle['features']==MODEL_FEATURES else [measured['features'][f] for f in FEATURES]])
            p = temperature_probabilities(self.bundle['model'].predict_proba(x),self.bundle.get('temperature',1))[0]
            p = p / p.sum(); k = int(p.argmax())
            rule=self.bundle.get('policy',{}).get('rules',{}).get(str(k),{})
            threshold=rule.get('threshold');reasons=[]
            if threshold is None:reasons.append('该阶段没有足够验证证据，需人工复核')
            elif p[k]<threshold:reasons.append('未达到独立策略验证子集确定的概率门槛')
            if measured['quality']['warnings']:reasons.extend(measured['quality']['warnings'])
            reasons.extend(gate['reasons'])
            if decision(p,self.bundle['policy'],True)['fallback']:
                reasons.append('分裂期子阶段需人工区分')
            measured.update(feature_vector=x[0].tolist(),explanation=explain(self.bundle,x,k))
            prediction = dict(decision=decision(p,self.bundle['policy'],True),stage=STAGES[k],stage_zh=ZH[k],max_probability=float(p[k]),
                uncertain=bool(reasons),accepted=not reasons,review_reasons=reasons,probabilities=dict(zip(STAGES,map(float,p))),
                four_phase_summary=dict(zip(['G1','S','G2','M'],map(float,[*p[:3],p[3:].sum()]))))
            info = self.bundle['metadata']
        elif not self.bundle:
            measured['quality']['status'] = 'warning'
            measured['quality']['warnings'].append('模型未就绪：仅提供图像测量，不提供周期预测')
        ref = self.bundle['reference_area'] if self.bundle else measured['features']['area_px2']
        return Result(sample_id=name,**measured,prediction=prediction,model_info=info,image_sha256=hashlib.sha256(raw).hexdigest(),
            render_params=dict(area_scale=float(np.clip(np.sqrt(measured['features']['area_px2']/ref),.55,1.6)),
                aspect_ratio=float(np.clip(measured['features']['aspect_ratio'],1,2.5)),
                orientation_rad=measured['features']['orientation_rad'],predicted_stage=prediction['stage'] if prediction else None))
