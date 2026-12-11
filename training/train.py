"""Validation selects models; the reused internal test is evaluated after selection."""
import hashlib,json,platform,shutil,math,argparse
from pathlib import Path
import joblib,numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.utils.class_weight import compute_sample_weight
from xgboost import XGBClassifier
from backend.preprocessing import extract,FEATURES,ImageFailure
from backend.schemas import STAGES
from backend.descriptors import MODEL_FEATURES, model_vector
from .evaluate import evaluate
from backend.calibration import fit_temperature, temperature_probabilities, reliability, fit_policy, policy_report
ROOT=Path(__file__).resolve().parents[1];SEED=42
def json_safe(obj):
    if isinstance(obj,float) and not math.isfinite(obj): return None
    if isinstance(obj,dict): return {k:json_safe(v) for k,v in obj.items()}
    if isinstance(obj,list): return [json_safe(v) for v in obj]
    return obj
def run(per_class=3200, output='artifacts/candidate-spatial-v03'):
    data=ROOT/'data';out=ROOT/output;out.mkdir(parents=True,exist_ok=True)
    baseline=json.loads((ROOT/'artifacts/baseline-v02/eval_report.json').read_text()) if (ROOT/'artifacts/baseline-v02/eval_report.json').exists() else None
    frozen=json.loads((ROOT/'artifacts/baseline-v02/split_manifest.json').read_text()) if (ROOT/'artifacts/baseline-v02/split_manifest.json').exists() else None
    manifest=json.loads((data/'dataset_manifest.json').read_text());rows=manifest['cells']
    pipeline_digest=hashlib.sha256((ROOT/'backend/preprocessing.py').read_bytes()+(ROOT/'backend/descriptors.py').read_bytes()+(data/'dataset_manifest.json').read_bytes()).hexdigest()
    idx=np.arange(len(rows));labels=[r['label'] for r in rows]
    train,other=train_test_split(idx,test_size=.30,stratify=labels,random_state=SEED)
    val,test=train_test_split(other,test_size=.5,stratify=np.array(labels)[other],random_state=SEED)
    rng=np.random.default_rng(SEED);selected=[]
    for k in range(7):
        candidates=[int(i) for i in train if labels[i]==k]
        selected.extend(rng.choice(candidates,size=min(per_class if k<3 else len(candidates),len(candidates)),replace=False).tolist())
    splits={'train_pool':train.tolist(),'train':selected,'validation':val.tolist(),'test':test.tolist()}
    split_manifest={'seed':SEED,'strategy':'same original cell-ID 70/15/15 holdout; expanded training-only sampling; validation roles frozen from v0.2','per_major_class_cap':per_class,
        'splits':{s:[rows[i]['cell_id'] for i in ids] for s,ids in splits.items()},
        'counts':{s:{STAGES[k]:sum(labels[i]==k for i in ids) for k in range(7)} for s,ids in splits.items()}}
    sets=[set(split_manifest['splits'][s]) for s in ['train','validation','test']]
    assert not (sets[0]&sets[1] or sets[0]&sets[2] or sets[1]&sets[2])
    X={};Y={};failure_file=out/'preprocessing_failures.json';failed=json.loads(failure_file.read_text()) if failure_file.exists() else [];accepted={}
    for s in ['train','validation','test']:
        cache=out/(s+'_features.npz')
        if cache.exists():
            cached=np.load(cache)
            if cached['X'].shape[1]==len(MODEL_FEATURES) and 'pipeline' in cached and str(cached['pipeline'])==pipeline_digest and 'requested' in cached and np.array_equal(cached['requested'],splits[s]):
                X[s]=cached['X'];Y[s]=cached['Y'];accepted[s]=cached['accepted'].tolist();continue
        failed=[f for f in failed if f['split']!=s]
        xx=[];yy=[];accepted[s]=[]
        for n,i in enumerate(splits[s]):
            row=rows[i]
            try:
                f=extract((data/'brightfield'/row['path']).read_bytes())['features']
                xx.append(model_vector((data/'brightfield'/row['path']).read_bytes(),f));yy.append(row['label']);accepted[s].append(i)
            except ImageFailure as e:failed.append({'split':s,'cell_id':row['cell_id'],'error':str(e)})
            if n%1000==0:print(s,n,'/',len(splits[s]),flush=True)
        X[s]=np.array(xx);Y[s]=np.array(yy)
        np.savez_compressed(out/(s+'_features.npz'),X=X[s],Y=Y[s],accepted=accepted[s],requested=splits[s],pipeline=pipeline_digest)
        failure_file.write_text(json.dumps(failed,indent=2))
    models={'Random Forest':RandomForestClassifier(n_estimators=400,min_samples_leaf=1,class_weight='balanced_subsample',max_features=.8,random_state=SEED,n_jobs=4)}
    for weighting in ['sqrt','balanced','natural']:
        models['XGBoost '+weighting]=XGBClassifier(n_estimators=450,max_depth=5,learning_rate=.04,subsample=.9,colsample_bytree=.9,objective='multi:softprob',num_class=7,eval_metric='mlogloss',random_state=SEED,n_jobs=4,tree_method='hist')
    # Three disjoint validation roles. Rare classes may have only one cell in a role;
    # their selective policy is consequently disabled by its minimum support rule.
    selection=[];calibration=[];policy_ids=[]
    if frozen:
        for role,destination in [('selection',selection),('calibration',calibration),('policy',policy_ids)]:
            ids=set(frozen['splits'][role]);destination.extend(i for i,row_index in enumerate(accepted['validation']) if rows[row_index]['cell_id'] in ids)
        assert set(split_manifest['splits']['test'])==set(frozen['splits']['test'])
    else:
        role_rng=np.random.default_rng(SEED+1)
        for k in range(7):
            ids=np.flatnonzero(Y['validation']==k);role_rng.shuffle(ids)
            for j,v in enumerate(ids):[selection,calibration,policy_ids][j%3].append(int(v))
    for role,ids in [('selection',selection),('calibration',calibration),('policy',policy_ids)]:
        split_manifest['splits'][role]=[rows[accepted['validation'][i]]['cell_id'] for i in ids]
    (out/'split_manifest.json').write_text(json.dumps(split_manifest,indent=2))
    comparisons={}
    for name,m in models.items():
        print('training',name,flush=True)
        kw={}
        if name.startswith('XGBoost') and not name.endswith('natural'):
            weights=compute_sample_weight('balanced',Y['train'])
            if name.endswith('sqrt'):weights=np.sqrt(weights)
            kw={'sample_weight':weights}
        m.fit(X['train'],Y['train'],**kw)
        comparisons[name]={'validation':evaluate(Y['validation'][selection],m.predict_proba(X['validation'][selection])),'parameters':m.get_params(),
            'feature_importance':sorted([{'feature':f,'importance':float(v)} for f,v in zip(MODEL_FEATURES,m.feature_importances_)],key=lambda x:-x['importance'])}
    best_xgb=max([n for n in models if n.startswith('XGBoost')],key=lambda n:comparisons[n]['validation']['seven']['macro_f1'])
    experiment_scores={n:{'selection_macro_f1':v['validation']['seven']['macro_f1'],'selection_accuracy':v['validation']['seven']['accuracy']} for n,v in comparisons.items()}
    models={'Random Forest':models['Random Forest'],'XGBoost':models[best_xgb]}
    comparisons={'Random Forest':comparisons['Random Forest'],'XGBoost':comparisons[best_xgb]}
    best=max(models,key=lambda n:comparisons[n]['validation']['seven']['macro_f1'])
    print('selection',experiment_scores,'selected',best,'variant',best_xgb,flush=True)
    # Both requested models are evaluated on the held-out test after validation selection.
    for name,m in models.items(): comparisons[name]['test']=evaluate(Y['test'],m.predict_proba(X['test']))
    model=models[best]
    temperature=fit_temperature(Y['validation'][calibration],model.predict_proba(X['validation'][calibration]))
    policy_p=temperature_probabilities(model.predict_proba(X['validation'][policy_ids]),temperature)
    policy=fit_policy(Y['validation'][policy_ids],policy_p)
    test_raw=model.predict_proba(X['test']);test_calibrated=temperature_probabilities(test_raw,temperature)
    calibration_report={'method':'scalar temperature, fitted on calibration split only','temperature':temperature,
        'validation_role_counts':{'selection':len(selection),'calibration':len(calibration),'policy':len(policy_ids)},
        'test_raw':reliability(Y['test'],test_raw),'test_calibrated':reliability(Y['test'],test_calibrated),
        'calibrated_test':evaluate(Y['test'],test_calibrated),'policy':policy,'selective_test':policy_report(Y['test'],test_calibrated,policy),
        'limitations':'Same original held-out test as v0.1; not new external validation. Thresholds and temperature never fit test data.'}
    metadata={'name':best,'version':'0.3.0','seed':SEED,'channel':'Ch3 brightfield','feature_importance_scope':'global','input_representation':'20 morphology/texture measurements + 202 spatial image descriptors','probability_calibrated':True,'calibration_scope':'BBBC048 internal held-out calibration subset only','python':platform.python_version()}
    importance=sorted([{'feature':f,'importance':float(v)} for f,v in zip(MODEL_FEATURES,model.feature_importances_)],key=lambda x:-x['importance'])
    report={'selected_model':best,'selection':'selection subset seven-class Macro-F1','models':comparisons,'experiments':experiment_scores,'xgboost_variant':best_xgb,'baseline_comparison':{'version':'0.2.0','processed_counts':baseline['processed_counts'],'selected_model':baseline['selected_model'],'test':baseline['models'][baseline['selected_model']]['test'],'selection_macro_f1':baseline['models'][baseline['selected_model']]['validation']['seven']['macro_f1']} if baseline else None,'calibration':calibration_report,
        'feature_importance':importance,'split_counts':split_manifest['counts'],
        'processed_counts':{s:len(v) for s,v in Y.items()},'segmentation_failures':failed,
        'metadata':metadata,'limitations':['Single brightfield morphology + HOG/LBP/patch descriptors; not a reproduction of DeepFlow','Rare mitosis stages have very few independent test cells','Calibration within BBBC048 only, no external batch validation','Segmentation failures excluded and recorded; metrics conditional on successful preprocessing']}
    (out/'eval_report.json').write_text(json.dumps(json_safe(report),indent=2,allow_nan=False))
    (out/'model_metadata.json').write_text(json.dumps(metadata,indent=2))
    (out/'feature_schema.json').write_text(json.dumps({'features':MODEL_FEATURES,'classes':STAGES,'measurement_features':FEATURES,'normalization':'20 measured features; per-image percentile-normalized 8x8 patch, 128 HOG, 10 LBP descriptors'},indent=2))
    shutil.copy2(data/'dataset_manifest.json',out/'dataset_manifest.json')
    joblib.dump({'model':model,'features':MODEL_FEATURES,'metadata':metadata,'temperature':temperature,'policy':policy,'reference_area':float(np.median(X['train'][:,0]))},out/'model.joblib')
    # Examples come only from the held-out test and retain official reference labels.
    ex=data/'examples';ex.mkdir(exist_ok=True);examples=[]
    for k,s in enumerate(STAGES):
        choices=[i for i in accepted['test'] if labels[i]==k][:3]
        for i in choices:
            row=rows[i];p=data/'brightfield'/row['path'];shutil.copy2(p,ex/p.name)
            examples.append({'id':row['cell_id'],'file':p.name,'reference_stage':s,'source':'BBBC048 held-out test; Ch3 brightfield'})
    (data/'examples.json').write_text(json.dumps(examples,indent=2))
    print('selected',best,'test',comparisons[best]['test']['seven'],flush=True)
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--per-class',type=int,default=3200);parser.add_argument('--output',default='artifacts/candidate-spatial-v03');args=parser.parse_args();run(args.per_class,args.output)
