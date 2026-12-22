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
    assert client.post('/api/image-size',files=files).json()=={'width':320,'height':240}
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
    assert response.status_code == 200
    assert 28 <= response.json()['estimated_diameter'] <= 36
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
    assert client.post('/api/experiments/compare',json={'rows':[[1,0,0,0],[0,1,0,0]]}).json()['method']=='Fisher exact'


def test_four_phase_head_pools_mitosis_before_fitting():
    rows = []
    for i, stage in enumerate(STAGES[:4]):
        for n in range(3):
            digest = hashlib.sha256(f'{stage}-{n}'.encode()).hexdigest()
            scores = [.7 if k == i else .05 for k in range(7)] if i < 3 else [.2, .1, .1, .15, .15, .15, .15]
            rows.append(dict(stage=stage, digest=digest, source=digest, scores=scores))
    payload = dict(modality='fluorescence', version='fixture', rows=rows, phases=4)
    result = client.post('/api/experiments/fit', json=payload).json()
    assert result['classes'] == ['G1', 'S', 'G2', 'M']
    assert np.shape(result['coef']) == (4, 4)
    assert result['base_f1'] == 1 and result['counts'] == [3, 3, 3, 3]
    assert client.post('/api/experiments/fit', json=dict(payload, phases=7)).status_code == 422
    rows[-1] = dict(rows[-2], stage='Telophase')
    assert client.post('/api/experiments/fit', json=payload).status_code == 422
    assert client.post('/api/image-size', files={'file': ('bad.tif', b'invalid')}).status_code == 422


def test_real_field_images():
    from .main import ROOT
    for name, mode, diameter, width, height in [
        ("brightfield_cho_cells.png", "brightfield", None, 1376, 1032),
        ("brightfield_cho_cells.png", "brightfield", 68, 1376, 1032),
        ("fluorescence_human_mitosis.tif", "fluorescence", None, 512, 512),
    ]:
        raw = (ROOT / "examples/fields" / name).read_bytes()
        files = {"file": (name, raw)}
        assert client.post("/api/image-size", files=files).json() == {"width": width, "height": height}
        data = {"mode": mode}
        if diameter is not None:
            data["diameter"] = diameter
        response = client.post("/api/field", files=files, data=data)
        assert response.status_code == 200
        detection = response.json()
        assert any(not box["edge"] for box in detection["boxes"])
        if mode == "brightfield":
            assert 56 <= detection["estimated_diameter"] <= 78
            if diameter is None:
                assert detection["diameter"] == detection["estimated_diameter"]
                assert 18 <= len(detection["boxes"]) <= 26
            else:
                assert detection["diameter"] == 68 and len(detection["boxes"]) == 22
        else:
            assert detection["estimated_diameter"] == 10 and len(detection["boxes"]) == 311
            assert sum(not box["edge"] for box in detection["boxes"]) == 279
