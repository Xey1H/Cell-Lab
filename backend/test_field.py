import io
import hashlib
import json
import numpy as np
from PIL import Image
import tifffile
from fastapi.testclient import TestClient
from .main import app
from .schemas import STAGES

client = TestClient(app)


def test_ome_uint16_page_scale_and_boxes():
    y,x=np.indices((240,320))
    a=np.zeros((2,240,320),np.uint16)
    for cx,cy in [(60,60),(155,120),(250,170)]:
        a[1,(x-cx)**2+(y-cy)**2<=14**2]=50000
    stream=io.BytesIO()
    tifffile.imwrite(stream,a,ome=True,metadata=dict(axes='CYX',PhysicalSizeX=500,PhysicalSizeY=500,
                                                    PhysicalSizeXUnit='nm',PhysicalSizeYUnit='nm'))
    files={'file':('sample.ome.tiff',stream.getvalue())}
    response=client.post('/api/field',files=files,data=dict(mode='fluorescence',plane=2))
    assert response.status_code==200,response.text[:180]
    result=response.json()
    assert result['pixel']==.5 and result['dtype']=='uint16' and result['pages']==2
    assert len(result['boxes'])==3 and all(not b['edge'] for b in result['boxes'])
    assert result['gray_range']==[0,50000]
    assert client.post('/api/field',files=files,data=dict(mode='fluorescence',plane=3)).status_code==422


def test_rgb_green_and_brightfield():
    y,x=np.indices((160,200))
    stream=io.BytesIO()
    a=np.zeros((160,200,3),np.uint8)
    a[:,:,1]=180
    a[(x-78)**2+(y-68)**2<=16**2,1]=45
    Image.fromarray(a).save(stream,format='PNG')
    files={'file':('field.png',stream.getvalue())}
    response=client.post('/api/field',files=files,data=dict(mode='brightfield',channel='g'))
    assert len(response.json()['boxes'])==1
    assert client.post('/api/field',files=files,data=dict(mode='brightfield',channel='r')).status_code==422


def test_sqlite_snapshots(monkeypatch,tmp_path):
    monkeypatch.setenv('CELL_LAB_STORAGE',str(tmp_path))
    image='data:image/png;base64,YWJj'
    doc=dict(version=2,name='test',samples=[dict(image=image,result={'preview_png':image})]*130)
    headers={'X-Cell-Lab':'local'}
    key=client.post('/api/projects',json=doc,headers=headers).json()['id']
    assert client.get('/api/projects').json()[0]['count']==130
    assert client.get('/api/projects/'+key).json()==doc
    assert client.delete('/api/projects/'+key,headers=headers).status_code==200
    assert client.get('/api/projects').json()==[]


def test_adaptation_and_stats():
    rows=[]
    for i,stage in enumerate(STAGES):
        for n in range(5):
            digest=hashlib.sha256(f'{stage}-{n}'.encode()).hexdigest()
            rows.append(dict(stage=stage,digest=digest,source=digest,scores=[.7 if k==i else .05 for k in range(7)]))
    payload=dict(modality='brightfield',version='fixture',rows=rows)
    res=client.post('/api/experiments/fit',json=payload).json()
    assert res['n']==35 and res['macro_f1']==1 and len(res['coef'])==7
    rows.append(dict(rows[0],stage='S'))
    assert client.post('/api/experiments/fit',json=payload).status_code==422
    assert client.post('/api/experiments/compare',json={'rows':[[60,40,0,0],[40,60,0,0]]}).json()['chi']==8
    assert 'reason' in client.post('/api/experiments/compare',json={'rows':[[1,0,0,0],[0,1,0,0]]}).json()
