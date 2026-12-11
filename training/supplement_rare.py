"""Evaluate recovered rare training cells against the deployed v0.3 model.

No holdout is moved, relabeled, resegmented or augmented. The test cache is only
read if the candidate passes the predeclared selection and rare-stage gates.
"""
import json,shutil,hashlib
from pathlib import Path
import joblib,numpy as np
from xgboost import XGBClassifier
from sklearn.utils.class_weight import compute_sample_weight
from backend.model_blend import ProbabilityBlend
from backend.descriptors import MODEL_FEATURES
from backend.schemas import STAGES
from backend.calibration import fit_temperature,temperature_probabilities,reliability,fit_policy,policy_report
from .evaluate import evaluate
from .train import json_safe

ROOT=Path(__file__).resolve().parents[1]

def rare_f1(e):
    return float(np.mean([e['seven']['per_class'][s]['f1-score'] for s in STAGES[4:]]))

def run():
    source=ROOT/'artifacts/candidate-spatial-v03';out=ROOT/'artifacts/candidate-rare-v031';out.mkdir(exist_ok=True)
    recovery=json.loads((ROOT/'data/curation/rare-recovery/manifest.json').read_text())
    new=np.load(ROOT/'data/curation/rare-recovery/features.npz');base=np.load(source/'train_features.npz')
    rows=json.loads((ROOT/'data/dataset_manifest.json').read_text())['cells'];lookup={r['cell_id']:i for i,r in enumerate(rows)}
    reference_dir=ROOT/'artifacts/baseline-v03'
    if not (reference_dir/'model.joblib').exists():reference_dir=ROOT/'artifacts/candidate-blend-v03'
    split=json.loads((reference_dir/'split_manifest.json').read_text());protected=set().union(*(set(split['splits'][r]) for r in ['validation','test']))
    ids=new['cell_ids'].tolist();accepted={rows[i]['cell_id'] for i in base['accepted']}
    assert len(ids)==len(set(ids)) and not set(ids)&(protected|accepted)
    assert all(cid in split['splits']['train'] for cid in ids)
    x=np.concatenate([base['X'],new['X']]);y=np.concatenate([base['Y'],new['Y']])
    raw_report=json.loads((source/'eval_report.json').read_text());production=json.loads((reference_dir/'eval_report.json').read_text())
    current=joblib.load(reference_dir/'model.joblib');old=joblib.load(ROOT/'artifacts/baseline-v02/model.joblib')
    parameters={k:v for k,v in raw_report['models']['XGBoost']['parameters'].items() if v is not None}
    spatial=XGBClassifier(**parameters);spatial.fit(x,y,sample_weight=compute_sample_weight('balanced',y))
    val=np.load(source/'validation_features.npz');vx,vy=val['X'],val['Y']
    roles={}
    for role in ['selection','calibration','policy']:
        wanted=set(split['splits'][role]);roles[role]=np.array([i for i,row in enumerate(val['accepted']) if rows[row]['cell_id'] in wanted])
        assert len(roles[role])==len(wanted)
    pick=roles['selection'];reference=evaluate(vy[pick],current['model'].predict_proba(vx[pick]));options={};scores={}
    for weight in np.linspace(0,1,11):
        weight=round(float(weight),1);m=ProbabilityBlend(old['model'],spatial,weight);e=evaluate(vy[pick],m.predict_proba(vx[pick]))
        options[weight]=(m,e);scores[weight]={'macro_f1':e['seven']['macro_f1'],'rare_stage_macro_f1':rare_f1(e),'accuracy':e['seven']['accuracy']}
    best=max(options,key=lambda w:(scores[w]['macro_f1'],scores[w]['accuracy']));model,selection=options[best]
    eligible=best>0 and selection['seven']['macro_f1']>=reference['seven']['macro_f1'] and rare_f1(selection)>=rare_f1(reference)
    comparison={'status':'eligible' if eligible else 'not_selected','new_external_cells':0,'recovered_training_cells':len(ids),
        'training_before':int(len(base['Y'])),'training_prepared':int(len(y)),'training_counts':dict(zip(STAGES,map(int,np.bincount(y,minlength=7)))),
        'training_counts_before':recovery['before'],'reference_version':current['metadata']['version'],'reference_selection':reference,'reference_rare_stage_macro_f1':rare_f1(reference),
        'candidate_selection':selection,'candidate_rare_stage_macro_f1':rare_f1(selection),'weight_scores':scores,'selected_spatial_weight':best,
        'gate':'Selection seven-class Macro-F1 and mean F1 of Metaphase/Anaphase/Telophase must not regress; no test-based selection',
        'curation_manifest_sha256':hashlib.sha256((ROOT/'data/curation/rare-recovery/manifest.json').read_bytes()).hexdigest(),
        'test_evaluated':False}
    joblib.dump({'model':spatial,'features':MODEL_FEATURES,'metadata':{'version':'0.3.1-candidate','status':'not_for_production'}},out/'spatial-candidate.joblib')
    (out/'supplement-report.json').write_text(json.dumps(json_safe(comparison),indent=2,allow_nan=False))
    print('selection',reference['seven']['macro_f1'],'->',selection['seven']['macro_f1'],'rare',rare_f1(reference),'->',rare_f1(selection),'status',comparison['status'],flush=True)
    if not eligible:return
    temperature=fit_temperature(vy[roles['calibration']],model.predict_proba(vx[roles['calibration']]))
    policy=fit_policy(vy[roles['policy']],temperature_probabilities(model.predict_proba(vx[roles['policy']]),temperature))
    test=np.load(source/'test_features.npz');tx,ty=test['X'],test['Y'];raw=model.predict_proba(tx);calibrated=temperature_probabilities(raw,temperature)
    comparison['test_evaluated']=True;comparison['test']=evaluate(ty,raw);comparison['reference_test']=production['models'][production['selected_model']]['test']
    report=json.loads(json.dumps(production));importance=sorted([{'feature':f,'importance':float(v)} for f,v in zip(MODEL_FEATURES,model.feature_importances_)],key=lambda v:-v['importance'])
    report['models']['XGBoost']={'validation':selection,'test':comparison['test'],'parameters':model.get_params(),'feature_importance':importance,'training_sample_count':len(y)}
    report['models']['Random Forest']['training_sample_count']=len(base['Y']);report['models']['Random Forest']['comparison_note']='Frozen v0.3 reference, not retrained on the five recovered cells'
    report['metadata'].update(version='0.3.1',spatial_blend_weight=best,curation='5 recovered training cells; no external new cells')
    report['processed_counts']['train']=len(y);report['processed_class_counts']={**production.get('processed_class_counts',{}),'train':comparison['training_counts']}
    report['feature_importance']=importance;report['rare_supplement']=comparison
    report['segmentation_failures']=[f for f in report['segmentation_failures'] if not(f['split']=='train' and f['cell_id'] in ids)]
    report['calibration']={'method':'scalar temperature on frozen calibration subset only','temperature':temperature,'validation_role_counts':{k:len(v) for k,v in roles.items()},'test_raw':reliability(ty,raw),'test_calibrated':reliability(ty,calibrated),'calibrated_test':evaluate(ty,calibrated),'policy':policy,'selective_test':policy_report(ty,calibrated,policy),'limitations':'Reused internal BBBC048 holdout; curated preprocessing affects training only'}
    report['limitations'].append('Five training cells use reviewed manual thresholds; Random Forest remains the prior 9846-cell comparison')
    (out/'eval_report.json').write_text(json.dumps(json_safe(report),indent=2,allow_nan=False));(out/'model_metadata.json').write_text(json.dumps(report['metadata'],indent=2))
    (out/'supplement-report.json').write_text(json.dumps(json_safe(comparison),indent=2,allow_nan=False));shutil.copy2(reference_dir/'split_manifest.json',out/'split_manifest.json')
    for name in ['feature_schema.json','dataset_manifest.json']:shutil.copy2(ROOT/'artifacts'/name,out/name)
    current.update(model=model,features=MODEL_FEATURES,metadata=report['metadata'],temperature=temperature,policy=policy,reference_area=float(np.median(x[:,0])));joblib.dump(current,out/'model.joblib')
    print('test',comparison['test']['seven']['accuracy'],comparison['test']['seven']['macro_f1'],flush=True)

if __name__=='__main__':run()
