"""Synthetic optics and grouping checks. No test fixture is used for fitting production models."""
import base64
import hashlib
import io

import numpy as np
import pytest
import tifffile
from fastapi.testclient import TestClient
from scipy import ndimage as ndi

from .field import detect, normalize_field, erase_neighbors, register
from .joint import applicability, report, decision, ready
from .main import app, ROOT
from .schemas import STAGES

client=TestClient(app)


def test_gradient_and_instances():
    y,x=np.indices((200,300))
    background=(5000+x*24+y*30).astype('f')
    assert normalize_field(background,'brightfield',16)[50:-50,50:-50].std()<background[50:-50,50:-50].std()*.15
    mask=sum(((x-cx)**2+(y-95)**2<225) for cx in (45,145,245))
    raw=io.BytesIO()
    tifffile.imwrite(raw,np.stack([background+mask*22000,mask*500+300]).astype('uint16'),photometric='minisblack')
    f=detect(raw.getvalue(),'fluorescence',None,1,aux_plane=1)
    assert 24<=f['estimated_diameter']<=36 and len(f['boxes'])==3
    labels=tifffile.imread(io.BytesIO(base64.b64decode(f['label_tiff'])))
    assert labels.dtype==np.uint16 and labels.max()==3
    for b in f['boxes']:
        assert b['area']==np.sum(labels==b['instance'])
        assert b['polygon'][0]==b['polygon'][-1]
        assert b['aux_integral']==pytest.approx(b['area']*b['aux_mean'],rel=1e-5)
        assert b['aux_mean']>400


def test_erase_only_foreign_pixels():
    lab=np.zeros((50,50),int)
    lab[10:35,10:25]=1
    lab[10:35,27:40]=2
    image=np.where(lab>0,150.,12.)
    clean=erase_neighbors(image,lab,1)
    assert np.all(clean[lab==1]==150) and np.all(clean[lab==2]==12)
    assert np.all(image[lab==2]==150)


def test_subpixel_translation():
    image=np.zeros((90,90))
    image[16:60,28:55]=1
    image[52:72,53:61]=.7
    grad=ndi.gaussian_gradient_magnitude(image,1.)
    dx,dy,corrected=register(image,ndi.shift(grad,(3.35,-1.7)))
    assert dx==pytest.approx(1.7,abs=.12) and dy==pytest.approx(-3.35,abs=.12)
    assert np.corrcoef(grad.ravel(),corrected.ravel())[0,1]>.98


def test_quality_and_fallback():
    if not ready: pytest.skip('Requires released artifacts')
    x=np.mean(report['reference']['brightfield']['bounds'],axis=0)
    y,u=np.indices((66,66))
    m=(y-33)**2+(u-33)**2<196
    image=np.random.default_rng(7).random(m.shape)
    def grade(a,v,secondary=0):
        return applicability(a,m,v,'brightfield',secondary)['status']
    assert grade(image,x)=='analyzable'
    assert grade(image,x,.8)=='review_recommended'
    assert grade(image,x+1e7)=='out_of_domain'
    assert grade(image*0,x)=='rejected'
    assert decision(np.array([.02,.02,.01,.05,.87,.01,.02]),report['policy'],True)['fallback']
    assert not decision(np.array([.8,.1,.05,.02,.01,.01,.01]),report['policy'])['fallback']


def test_joint_contract():
    if not ready: pytest.skip('Install verified bundle')
    assert report['enabled']
    for k in ('four','seven'):
        assert report['selection'][str(report['weight'])][k]>max(report['selection'][s][k] for s in ('0.0','1.0'))
    files={}
    for folder,n,key,path,size in [('examples',3,'bright','predict',222),('fluorescence-examples',4,'signal','fluorescence/predict',50)]:
        name=f'32898_Ch{n}.ome.jpg'
        file=ROOT/'data'/folder/name
        if not file.exists(): pytest.skip('Starter images not installed')
        files[key]=(name,file.read_bytes())
        data=client.post('/api/'+path,files={'file':files[key]}).json()
        assert len(data['feature_vector'])==size
        assert data['explanation'] and 'decision' in data['prediction']
    assert client.post('/api/joint',files=files,data={'cell_id':'42'}).status_code==422
    res=client.post('/api/joint',files=files,data={'cell_id':'32898'}).json()
    assert res['stage'] in STAGES and sum(res['probabilities'].values())==pytest.approx(1)


@pytest.mark.parametrize('mode,width',[('brightfield',222),('fluorescence',50)])
def test_feature_head_and_group_guard(mode,width):
    rows=[]
    for i,label in enumerate(STAGES[:4]):
        for j in range(8):
            h=hashlib.sha256(f'{i}-{j}'.encode()).hexdigest()
            rows.append(dict(source=h,digest=h,stage=label,features=[int(k==i) for k in range(width)],scores=[1/7]*7))
    def fit():
        return client.post('/api/experiments/fit',json=dict(modality=mode,phases=4,version='fixture',rows=rows)).json()
    result=fit()
    assert result['width']==width and len(result['coef'][0])==width+4
    assert result['macro_f1']==1 and result['temperature']>0
    for row in rows:row['source']='0'*64
    assert fit()['macro_f1'] is None


def test_projection():
    response=client.post('/api/experiments/projection',json={
        'vectors':[[1,3],[5,6],[3,1]],'groups':[[5,6,7],[16,17,18]],
        'signal':[100+i%5 for i in range(30)]+[200+i%6 for i in range(30)]}).json()
    assert len(response['pca'])==3 and len(response['peaks'])==2 and response['test']['h']>0

