"""Compare the new representation with a blend retaining the frozen baseline's signal."""
import json,shutil
from pathlib import Path
import joblib,numpy as np
from backend.model_blend import ProbabilityBlend
from backend.descriptors import MODEL_FEATURES
from backend.calibration import fit_temperature,temperature_probabilities,reliability,fit_policy,policy_report
from .evaluate import evaluate
ROOT=Path(__file__).resolve().parents[1]
def run():
    source=ROOT/'artifacts/candidate-spatial-v03';out=ROOT/'artifacts/candidate-blend-v03';out.mkdir(exist_ok=True)
    report=json.loads((source/'eval_report.json').read_text());splits=json.loads((source/'split_manifest.json').read_text());manifest=json.loads((ROOT/'data/dataset_manifest.json').read_text())['cells']
    spatial=joblib.load(source/'model.joblib');baseline=joblib.load(ROOT/'artifacts/baseline-v02/model.joblib')
    validation=np.load(source/'validation_features.npz');x,y=validation['X'],validation['Y'];accepted=validation['accepted']
    roles={role:np.array([i for i,row in enumerate(accepted) if manifest[row]['cell_id'] in set(splits['splits'][role])]) for role in ['selection','calibration','policy']}
    # No test data are read until the weight has been fixed.
    options={};scores={}
    for weight in np.linspace(0,1,11):
        key=round(float(weight),1);model=ProbabilityBlend(baseline['model'],spatial['model'],key);options[key]=model
        e=evaluate(y[roles['selection']],model.predict_proba(x[roles['selection']]))['seven'];scores[key]={'macro_f1':e['macro_f1'],'accuracy':e['accuracy']}
    best=max(options,key=lambda key:(scores[key]['macro_f1'],scores[key]['accuracy']));print('blend selection',scores,'chosen spatial weight',best,flush=True)
    assert best>0,'Baseline remains best on selection subset; do not promote'
    assert scores[best]['macro_f1']>=report['baseline_comparison']['selection_macro_f1']
    model=options[best];selection=evaluate(y[roles['selection']],model.predict_proba(x[roles['selection']]))
    temperature=fit_temperature(y[roles['calibration']],model.predict_proba(x[roles['calibration']]))
    policy=fit_policy(y[roles['policy']],temperature_probabilities(model.predict_proba(x[roles['policy']]),temperature))
    test=np.load(source/'test_features.npz');tx,ty=test['X'],test['Y'];raw=model.predict_proba(tx);calibrated=temperature_probabilities(raw,temperature)
    report['experiments']['probability_blend']={'selection_scores':scores,'selected_spatial_weight':best}
    report['models']['XGBoost']={'validation':selection,'test':evaluate(ty,raw),'parameters':model.get_params(),'feature_importance':sorted([{'feature':f,'importance':float(v)} for f,v in zip(MODEL_FEATURES,model.feature_importances_)],key=lambda v:-v['importance'])}
    report['feature_importance']=report['models']['XGBoost']['feature_importance'];report['selected_model']='XGBoost';report['xgboost_variant']='expanded spatial + frozen morphology baseline'
    report['metadata']['input_representation']='20 measurements + 202 spatial descriptors; validation-selected probability blend'
    report['metadata']['spatial_blend_weight']=best
    report['calibration']={'method':'scalar temperature on calibration subset only','temperature':temperature,'validation_role_counts':{k:len(v) for k,v in roles.items()},'test_raw':reliability(ty,raw),'test_calibrated':reliability(ty,calibrated),'calibrated_test':evaluate(ty,calibrated),'policy':policy,'selective_test':policy_report(ty,calibrated,policy),'limitations':'Reused BBBC048 internal cell-ID holdout, not external validation. All representation and blend choices use selection subset only.'}
    (out/'eval_report.json').write_text(json.dumps(report,indent=2,allow_nan=False));(out/'model_metadata.json').write_text(json.dumps(report['metadata'],indent=2))
    for name in ['split_manifest.json','feature_schema.json','dataset_manifest.json']:shutil.copy2(source/name,out/name)
    spatial.update(model=model,temperature=temperature,policy=policy,metadata=report['metadata']);joblib.dump(spatial,out/'model.joblib')
    print('final test',report['models']['XGBoost']['test']['seven']['accuracy'],report['models']['XGBoost']['test']['seven']['macro_f1'],flush=True)
if __name__=='__main__':run()
