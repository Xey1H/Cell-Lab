"""Smoke-test an isolated install using external, repository-tracked image inputs."""
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as temp:
    target = Path(temp)
    for f in ['scripts/weights.py', 'artifacts/pretrained.zip', 'artifacts/eval_report.json',
              'artifacts/feature_schema.json', 'artifacts/fluorescence/eval_report.json']:
        (target/f).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(root/f, target/f)
    shutil.copytree(root/'backend', target/'backend', ignore=shutil.ignore_patterns('__pycache__'))
    shutil.copytree(root/'frontend/dist', target/'frontend/dist')
    subprocess.run([sys.executable, 'scripts/weights.py'], cwd=target, check=True)
    subprocess.run([sys.executable, '-c', """
import hashlib
import sys
from pathlib import Path
from fastapi.testclient import TestClient
from backend.web import app

client = TestClient(app)
examples = Path(sys.argv[1])
health = client.get('/api/health').json()
assert health['model_ready'] and health['fluorescence_ready'] and health['joint_ready']
assert client.get('/').status_code == 200
assert client.get('/api/model-catalog').status_code == 200
assert set(client.get('/api/fluorescence/info').json()) == {'report'}
assert not Path('data').exists()
for name, mode, width, height in [
    ('brightfield_cho_cells.png', 'brightfield', 1376, 1032),
    ('fluorescence_human_mitosis.tif', 'fluorescence', 512, 512),
]:
    file = examples / 'fields' / name
    files = {'file': (file.name, file.read_bytes())}
    assert client.post('/api/image-size', files=files).json() == {'width': width, 'height': height}
    params = {'mode': mode}
    response = client.post('/api/field', files=files, data=params)
    assert response.status_code == 200, response.text[:200]
    field = response.json()
    if mode == 'brightfield':
        assert field['diameter'] == field['estimated_diameter']
        assert 56 <= field['diameter'] <= 78 and 18 <= len(field['boxes']) <= 26
        explicit = client.post('/api/field', files=files, data={**params, 'diameter': 68})
        assert explicit.status_code == 200
        assert explicit.json()['diameter'] == 68 and len(explicit.json()['boxes']) == 22
    else:
        assert field['diameter'] == 10 and len(field['boxes']) == 311
    assert any(not box['edge'] for box in field['boxes'])
    print(name, field['diameter'], 'px', len(field['boxes']), 'candidates')

paired = examples / 'paired_cells'
bright = sorted(paired.glob('*_Ch3.ome.jpg'))
assert len(bright) == len(list(paired.glob('*_Ch4.ome.jpg'))) == 16
for file in bright:
    cell_id = file.name.split('_')[0]
    signal = paired / (cell_id + '_Ch4.ome.jpg')
    for image, endpoint in [(file, '/api/predict'), (signal, '/api/fluorescence/predict')]:
        raw = image.read_bytes()
        response = client.post(endpoint, files={'file': (image.name, raw)})
        assert response.status_code == 200, response.text[:200]
        result = response.json()
        assert result['image_sha256'] == hashlib.sha256(raw).hexdigest()
        assert len(result['prediction']['probabilities']) == 7
    if cell_id == '32898':
        response = client.post('/api/joint', files={'bright': (file.name, file.read_bytes()),
                               'signal': (signal.name, signal.read_bytes())}, data={'cell_id': cell_id})
        assert response.status_code == 200, response.text[:200]
        joint = response.json()
        assert joint['stage'] == 'Telophase' and joint['disagreement']
        assert len(joint['probabilities']) == 7
print('Isolated deployment OK: 2 fields, 32 single-channel predictions, joint #32898')
""", str(root/'examples')], cwd=target, check=True)
