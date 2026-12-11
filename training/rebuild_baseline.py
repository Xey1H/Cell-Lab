"""Rebuild the archived morphology baseline from its frozen training IDs and parameters."""
import argparse,json
from pathlib import Path
import joblib,numpy as np
from sklearn.utils.class_weight import compute_sample_weight
from xgboost import XGBClassifier
from backend.preprocessing import FEATURES,extract,ImageFailure
ROOT=Path(__file__).resolve().parents[1]
def run(verify=False):
    out=ROOT/'artifacts/baseline-v02';target=out/'model.joblib'
    if target.exists() and not verify:print('Archived baseline already present');return
    report=json.loads((out/'eval_report.json').read_text());split=json.loads((out/'split_manifest.json').read_text());rows=json.loads((ROOT/'data/dataset_manifest.json').read_text())['cells'];lookup={row['cell_id']:row for row in rows};x=[];y=[]
    for cell_id in split['splits']['train']:
        row=lookup[cell_id]
        try:f=extract((ROOT/'data/brightfield'/row['path']).read_bytes())['features']
        except ImageFailure:continue
        x.append([f[k] for k in FEATURES]);y.append(row['label'])
    assert len(x)==report['processed_counts']['train']
    parameters={k:v for k,v in report['models']['XGBoost']['parameters'].items() if v is not None};model=XGBClassifier(**parameters);model.fit(np.array(x),np.array(y),sample_weight=compute_sample_weight('balanced',y))
    expected={v['feature']:v['importance'] for v in report['feature_importance']};assert np.allclose(model.feature_importances_,[expected[f] for f in FEATURES],atol=1e-7),'Baseline recipe did not reproduce importances'
    if target.exists():
        original=joblib.load(target);assert np.allclose(original['model'].predict_proba(np.array(x[:128])),model.predict_proba(np.array(x[:128])),atol=1e-7);print('Baseline reproduction verified; archive unchanged');return
    joblib.dump({'model':model,'features':FEATURES,'metadata':report['metadata'],'temperature':report['calibration']['temperature'],'policy':report['calibration']['policy'],'reference_area':float(np.median(np.array(x)[:,0]))},target);print('Archived baseline reconstructed')
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--verify',action='store_true');run(parser.parse_args().verify)
