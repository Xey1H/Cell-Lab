"""Offline paired benchmark. Never use Ch4 calibration, policy, or thresholds."""
import json
from pathlib import Path
from zipfile import ZipFile
import numpy as np
import joblib
from sklearn.metrics import f1_score
from backend.calibration import fit_temperature, temperature_probabilities as temp, fit_policy
from backend.preprocessing import ImageFailure, extract
from backend.descriptors import model_vector
from backend.fluorescence import extract as fluorescence
from training.fluorescence import sha256, ARCHIVE_SHA

root = Path(__file__).resolve().parents[1]
art = root/'artifacts'
roles = ('train_pool','selection','calibration','policy','test')


def vectors(chunk):
    result={}
    for key,raw,fl in chunk:
        try:
            result[key]=fluorescence(raw)['vector'] if fl else model_vector(raw,extract(raw)['features'])
        except ImageFailure:
            continue
    return result


def scores(y,p):
    def macro(labels,values,n):
        return float(f1_score(labels, values.argmax(1), labels=range(n),average='macro',zero_division=0))
    return dict(n=len(y),seven=macro(y,p,7),four=macro(y.clip(max=3),np.c_[p[:,:3],p[:,3:].sum(1)],4))


def run():
    source=root/'data/CellCycle.zip'
    if not source.is_file():
        print('No raw archive. Keeping the existing bundle. Without it only single-channel inference is available.')
        return
    if sha256(source)!=ARCHIVE_SHA:
        raise ValueError('Unexpected BBBC048 archive digest')
    rows=json.loads((art/'dataset_manifest.json').read_text())['cells']
    byid={str(r['cell_id']):r for r in rows}
    split=json.loads((art/'split_manifest.json').read_text())['splits']
    ids=[i for k in roles for i in split[k]]
    if len(set(ids))!=len(ids):
        raise ValueError('Overlapping roles')
    import hashlib
    with ZipFile(source) as z:
        prefix=next(f for f in z.namelist() if f.endswith('/img.lst')).rsplit('/',1)[0]
        for ch in ('Ch3','Ch4'):
            seen={}
            for role in roles:
                for k in split[role]:
                    digest=hashlib.sha256(z.read(prefix+'/'+byid[k]['path'].replace('Ch3',ch))).digest()
                    if seen.setdefault(digest,role)!=role:
                        raise ValueError('Duplicate pixels across roles')
    cache=art/'candidate-spatial-v03'
    models=[joblib.load(p) for p in [art/'model.joblib',art/'fluorescence/model.joblib']]
    fl_train=json.loads((art/'fluorescence/split_manifest.json').read_text())['splits']['train']
    assert set(fl_train)<=set(split['train_pool'])
    assert set(split['train'])<=set(split['train_pool'])
    refs={}
    def extract_set(keys,fl):
        with ZipFile(source) as z:
            prefix=next(f for f in z.namelist() if f.endswith('/img.lst')).rsplit('/',1)[0]
            def chunks():
                for j in range(0,len(keys),128):
                    yield [(k,z.read(prefix+'/'+byid[k]['path'].replace('_Ch3.', '_Ch4.' if fl else '_Ch3.')),fl)
                           for k in keys[j:j+128]]
            return {k:v for batch in joblib.Parallel(n_jobs=5)(joblib.delayed(vectors)(c) for c in chunks()) for k,v in batch.items()}

    def fetch(role):
        keys=split[role]
        path=root/'data'/('paired-'+role+'.npz')
        if role=='train_pool' or not path.exists():
            print('Extracting',role,flush=True)
            fl=extract_set(fl_train if role=='train_pool' else keys,True)
            if (cache/'train_features.npz').exists() and (root/'data/curation/rare-recovery/features.npz').exists():
                key='train' if role=='train_pool' else 'test' if role=='test' else 'validation'
                data=np.load(cache/(key+'_features.npz'))
                bf={str(rows[i]['cell_id']):x for i,x in zip(data['accepted'],data['X'])}
                if key=='train':
                    extra=np.load(root/'data/curation/rare-recovery/features.npz')
                    bf.update(zip(map(str,extra['cell_ids']),extra['X']))
            else:
                bf=extract_set(split['train'] if role=='train_pool' else keys,False)
            if role=='train_pool':
                if set(fl)!=set(fl_train) or len(bf)!=9851:
                    raise ValueError('Training feature cohort differs from packaged models')
                for i,(bag,n) in enumerate([(bf,20),(fl,20)]):
                    assert set(bag)<=set(keys)
                    x=np.array(list(bag.values()))[:,:n]
                    refs[['brightfield','fluorescence'][i]]=dict(n=len(x),names=models[i]['features'][:n],
                        bounds=np.percentile(x,[.5,99.5],axis=0).tolist())
                (root/'data/paired-ref.json').write_text(json.dumps(refs))
                return
            paired=[k for k in keys if k in fl and k in bf]
            np.savez(path,ids=paired,bright=[bf[k] for k in paired],signal=[fl[k] for k in paired])
        data=np.load(path)
        if len(set(data['ids']))!=len(data['ids']) or not set(data['ids'])<=set(keys):
            raise ValueError('Invalid cached partition')
        y=np.array([int(byid[k]['label']) for k in data['ids']])
        a,b=[model['model'].predict_proba(data[key]).astype(float) for model,key in zip(models,['bright','signal'])]
        return y,a,b
    fetch('train_pool')
    y,a,b=fetch('selection')
    def mix(w,a,b):
        return temp(np.clip(a,1e-10,1)**w*np.clip(b,1e-10,1)**(1-w))
    grid={i/20:scores(y,mix(i/20,a,b)) for i in range(21)}
    best={k:max(grid[0][k],grid[1][k]) for k in ('four','seven')}
    valid=[w for w,v in grid.items() if all(v[k]>best[k] for k in best)]
    w=max(valid or list(grid),key=lambda u:grid[u]['seven']+grid[u]['four'])
    report=dict(enabled=bool(valid),weight=w,selection=grid,roles={k:len(split[k]) for k in roles},
                split_sha256=sha256(art/'split_manifest.json'),reference=json.loads((root/'data/paired-ref.json').read_text()))
    print('Selection',grid[1],grid[0],w,grid[w],flush=True)
    y,a,b=fetch('calibration')
    report['temperature']=fit_temperature(y,mix(w,a,b))
    y,a,b=fetch('policy')
    p=temp(mix(w,a,b),report['temperature'])
    report['policy']=fit_policy(y,p)
    report['policy_scores']=scores(y,p)
    y,a,b=fetch('test')
    report['test']=dict(brightfield=scores(y,a),fluorescence=scores(y,b),joint=scores(y,temp(mix(w,a,b),report['temperature'])))
    print(report['test'])
    (art/'joint').mkdir(exist_ok=True)
    (art/'joint/report.json').write_text(json.dumps(report,indent=2),encoding='utf8')

if __name__=='__main__':
    run()
