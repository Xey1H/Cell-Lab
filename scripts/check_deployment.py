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
import io
client=TestClient(app)
assert client.get('/').status_code==200
assert client.get('/api/model-catalog').status_code==200
print(client.get('/api/health').json())
for pattern, mode in [('cmmi-ihc-*.png','brightfield'), ('root-mitosis-*.tif','fluorescence')]:
    asset, = Path('frontend/dist/assets').glob(pattern)
    downloaded = client.get('/assets/' + asset.name)
    assert downloaded.status_code == 200
    files = {'file': (asset.name, downloaded.content)}
    assert client.post('/api/image-size', files=files).json() == {'width':512, 'height':512}
    field = client.post('/api/field',files=files,data={'mode':mode}).json()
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
