"""Train a small convolutional challenger. Never change deployed weights or tune on test."""
import hashlib
import json
from pathlib import Path
import numpy as np
from PIL import Image
from sklearn.metrics import f1_score
from threadpoolctl import threadpool_limits
from backend.schemas import STAGES

ROOT = Path(__file__).resolve().parents[1]


def load(rows, ids):
    x, y, hashes = [], [], set()
    for cid in ids:
        row = rows[cid]
        with Image.open(ROOT / 'data/brightfield' / row['path']) as im:
            a = np.asarray(im.convert('L').resize((28,28)), dtype=np.float32)
        hashes.add(hashlib.sha256(a.tobytes()).digest())
        x.append((a-a.mean())/max(a.std(),1))
        y.append(row['label'])
    return np.stack(x), np.array(y), hashes


def forward(x, params):
    kernel, bias, output, intercept = params
    patches = np.lib.stride_tricks.sliding_window_view(x,(5,5),axis=(1,2))[:,::2,::2].reshape(-1,25)
    activation = np.maximum(0,patches@kernel+bias).reshape(len(x),4,3,4,3,16)
    pooled = activation.mean(axis=(2,4)).reshape(len(x),-1)
    return pooled@output+intercept, (patches,activation,pooled)


def train(x,y,seed=73):
    rng = np.random.default_rng(seed)
    params = [rng.normal(0,.23,(25,16)).astype('f'), np.zeros(16,'f'),
              rng.normal(0,.045,(256,7)).astype('f'), np.zeros(7,'f')]
    m, v = [[np.zeros_like(p) for p in params] for _ in range(2)]
    probs = np.bincount(y)[y] ** -.65
    step = 0
    for epoch in range(20):
        for ids in rng.choice(len(y),(len(y)//128,128),p=probs/probs.sum()):
            a = np.rot90(x[ids],rng.integers(4),axes=(1,2))
            if rng.random()<.5:
                a=a[:,:,::-1]
            scores,(patches,activation,pooled) = forward(a,params)
            delta = np.exp(scores-scores.max(axis=1,keepdims=True))
            delta /= delta.sum(axis=1,keepdims=True)
            delta[np.arange(len(ids)),y[ids]] -= 1
            delta /= len(ids)
            grad = (delta@params[2].T).reshape(-1,4,1,4,1,16)/9
            grad = ((activation>0)*grad).reshape(-1,16)
            grads = [patches.T@grad, grad.sum(0), pooled.T@delta, delta.sum(0)]
            step += 1
            for p,g,avg,var in zip(params,grads,m,v):
                avg[:] = .9*avg+.1*g
                var[:] = .999*var+.001*g*g
                p -= .002*(avg/(1-.9**step))/(np.sqrt(var/(1-.999**step))+1e-7)
        if epoch%5==4:
            print('epoch',epoch+1,flush=True)
    return params


def run():
    artifacts = ROOT/'artifacts'
    rows = {r['cell_id']:r for r in json.loads((artifacts/'dataset_manifest.json').read_text())['cells']}
    split = json.loads((artifacts/'split_manifest.json').read_text())['splits']
    assert not set(split['train_pool']).intersection(split['validation']+split['test'])
    x,y,seen=load(rows,split['train_pool'])
    sx,sy,validation=load(rows,split['selection'])
    if seen & validation:
        raise ValueError('Selection overlap; do not evaluate.')
    with threadpool_limits(limits=1):
        params=train(x,y)
        pred=np.concatenate([forward(chunk,params)[0] for chunk in np.array_split(sx,16)]).argmax(1)
    per=f1_score(sy,pred,labels=np.arange(7),average=None,zero_division=0)
    result=dict(name='Conv16',status='experimental',seed=73,train=len(y),selection=len(sy),
                training_counts=dict(zip(STAGES,np.bincount(y).tolist())),
                accuracy=float(np.mean(pred==sy)),macro_f1=float(per.mean()),per_class_f1=dict(zip(STAGES,per.tolist())))
    print(result)
    np.savez(artifacts/'conv16.npz',*params)
    (artifacts/'conv16-selection.json').write_text(json.dumps(result,indent=2)+'\n')


if __name__=='__main__':
    run()
