"""Smoke test an isolated install with no dataset, prior models or example directory."""
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as temp:
    target=Path(temp)
    for f in ['scripts/weights.py','artifacts/pretrained.zip','artifacts/eval_report.json',
              'artifacts/feature_schema.json','artifacts/fluorescence/eval_report.json']:
        (target/f).parent.mkdir(parents=True,exist_ok=True)
        shutil.copy2(root/f,target/f)
    shutil.copytree(root/'backend',target/'backend',ignore=shutil.ignore_patterns('__pycache__'))
    shutil.copytree(root/'frontend/dist',target/'frontend/dist')
    subprocess.run([sys.executable,'scripts/weights.py'],cwd=target,check=True)
    subprocess.run([sys.executable,'-c',"""
from backend.web import app
from pathlib import Path
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw
import base64, hashlib, io, math
client=TestClient(app)
assert client.get('/api/health').json()['joint_ready']
assert client.get('/').status_code==200
assert client.get('/api/model-catalog').status_code==200
print(client.get('/api/health').json())
starter, = Path('frontend/dist/assets').glob('BBBC048.cellcycle-*.json')
project = client.get('/assets/' + starter.name).json()
assert project['version'] == 2 and len(project['samples']) == 40
assert len(set(project['batchIds'])) == 40
assert sum(not row['referenceAdopted'] for row in project['samples']) == 2
assert len(set(row['reference'] for row in project['samples'])) == 7
pairs = {}
inputs = {}
for row in project['samples']:
    assert not row['reviewed'] and not row['manualStage']
    assert row['id'] in project['batchIds']
    pairs.setdefault(row['pairId'], {})[row['modality']] = row['reference']
    raw = base64.b64decode(row['image'].split(',')[1],validate=True)
    assert hashlib.sha256(raw).hexdigest() == row['result']['image_sha256']
    if row['exampleId']=='32898':
        inputs['bright' if row['modality']=='brightfield' else 'signal']=(row['name'],raw)
    endpoint = '/api/predict' if row['modality']=='brightfield' else '/api/fluorescence/predict'
    response = client.post(endpoint,files={'file':(row['name'],raw)}).json()
    assert response['prediction']['stage'] == row['result']['prediction']['stage']
    for k,p in response['prediction']['probabilities'].items():
        assert math.isclose(p,row['result']['prediction']['probabilities'][k],abs_tol=1e-5)
assert len(pairs)==20 and all(pair['brightfield']==pair['fluorescence'] for pair in pairs.values())
joint=client.post('/api/joint',files=inputs,data={'cell_id':'32898'}).json()
assert len(joint['probabilities'])==7 and joint['disagreement']
print('Starter OK: 20 matched pairs, 40 predictions checked against packaged weights')

for pattern, mode, width, height in [('bbbc030-cho-*.png','brightfield',1376,1032), ('root-mitosis-*.tif','fluorescence',512,512)]:
    asset, = Path('frontend/dist/assets').glob(pattern)
    downloaded = client.get('/assets/' + asset.name)
    assert downloaded.status_code == 200
    files = {'file': (asset.name, downloaded.content)}
    assert client.post('/api/image-size', files=files).json() == {'width':width, 'height':height}
    params = {'mode':mode}
    if mode == 'brightfield':
        params['diameter'] = 68
    field = client.post('/api/field',files=files,data=params).json()
    if mode == 'brightfield':
        assert field['diameter'] == 68 and len(field['boxes']) == 22
    assert any(not box['edge'] for box in field['boxes'])

for path,bg,fg in [('predict',150,45),('fluorescence/predict',0,200)]:
    image=Image.new('L',(66,66),bg)
    ImageDraw.Draw(image).ellipse((20,20,46,46),fill=fg)
    stream=io.BytesIO()
    image.save(stream,'PNG')
    r=client.post('/api/'+path,files={'file':('test.png',stream.getvalue())})
    assert r.status_code==200 and len(r.json()['prediction']['probabilities'])==7, r.text[:120]
print('isolated deployment OK')
"""],cwd=target,check=True)
