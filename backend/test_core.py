"""Scientific invariants and real API degradation; synthetic images are test fixtures only."""
import io,json,pytest
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from fastapi.testclient import TestClient
from backend.main import app,predictor
from backend.preprocessing import extract,ImageFailure
from backend.inference import ROOT

def synthetic(vertical=False):
    im=Image.new('L',(96,96),180);d=ImageDraw.Draw(im)
    d.ellipse((30,15,66,81) if vertical else (15,30,81,66),fill=50)
    b=io.BytesIO();im.save(b,format='PNG');return b.getvalue()

def test_orientation_and_no_frame_contour():
    horizontal=extract(synthetic());vertical=extract(synthetic(True))
    assert abs(horizontal['features']['orientation_rad'])<.1
    assert abs(abs(vertical['features']['orientation_rad'])-np.pi/2)<.1
    assert horizontal['features']['area_px2']<96*96*.5
    assert all(0<x<95 and 0<y<95 for x,y in horizontal['contour'])

def test_reject_uniform():
    b=io.BytesIO();Image.new('L',(66,66),128).save(b,format='PNG')
    try:extract(b.getvalue())
    except ImageFailure as e:assert e.code=='SEGMENTATION_FAILED'
    else:raise AssertionError('Uniform image must fail')

def test_real_sample_probabilities_and_batch_isolation():
    assert predictor.bundle, 'Install released weights with scripts/weights.py'
    client=TestClient(app)
    sample=ROOT/'examples/paired_cells/24520_Ch3.ome.jpg'
    res=client.post('/api/predict',files={'file':(sample.name,sample.read_bytes(),'image/jpeg')})
    assert res.status_code==200,res.text
    d=res.json();p=d['prediction'];assert p is not None
    assert abs(sum(p['probabilities'].values())-1)<1e-6
    assert abs(p['four_phase_summary']['M']-sum(p['probabilities'][s] for s in ['Prophase','Metaphase','Anaphase','Telophase']))<1e-6
    r=client.post('/api/predict-batch',files=[('files',(sample.name,sample.read_bytes(),'image/jpeg')),('files',('bad.jpg',b'not image','image/jpeg'))]).json()
    assert r['success_count']==1 and r['failure_count']==1
    assert r['results'][1]['error']['code']=='INVALID_IMAGE'
    metrics=client.get('/api/model-metrics');assert metrics.status_code==200

def test_no_model_returns_measured_without_prediction(monkeypatch):
    monkeypatch.setattr(predictor,'bundle',None)
    r=TestClient(app).post('/api/predict',files={'file':('synthetic.png',synthetic(),'image/png')})
    assert r.status_code==200 and r.json()['prediction'] is None
    assert r.json()['features']['area_px2']>0
    assert TestClient(app).get('/api/health').json()['model_ready'] is False

def test_no_cell_id_leakage():
    if not (ROOT/'artifacts/split_manifest.json').exists(): pytest.skip('Training split manifest not generated')
    manifest=json.loads((ROOT/'artifacts/split_manifest.json').read_text())
    sets=[set(manifest['splits'][s]) for s in ['train','validation','test']]
    assert not (sets[0]&sets[1] or sets[0]&sets[2] or sets[1]&sets[2])
    assert len(sets[0])==len(manifest['splits']['train'])

def test_calibration_roles_and_policy_are_independent():
    path=ROOT/'artifacts/split_manifest.json'
    if not path.exists():pytest.skip('Train before calibration checks')
    m=json.loads(path.read_text())['splits']
    roles=[set(m[s]) for s in ['train','selection','calibration','policy','test']]
    for i,a in enumerate(roles):
        for b in roles[i+1:]:assert not a&b
    report=json.loads((ROOT/'artifacts/eval_report.json').read_text())['calibration']
    assert report['temperature']>0
    assert sum(b['count'] for b in report['test_calibrated']['bins'])==sum(sum(row) for row in report['calibrated_test']['seven']['confusion_matrix'])
    # A rare class cannot obtain an acceptance rule from fewer than 30 policy examples.
    for rule in report['policy']['rules'].values():
        if rule['threshold'] is not None:assert rule['support']>=30 and rule['wilson_lower']>=.8

def test_manual_segmentation_rejects_invalid_and_preserves_original_hash():
    client=TestClient(app);raw=synthetic()
    auto=client.post('/api/predict',files={'file':('synthetic.png',raw,'image/png')}).json()
    manual=client.post('/api/predict',files={'file':('synthetic.png',raw,'image/png')},data={'contour':json.dumps([[20,25],[75,25],[75,70],[20,70]])})
    assert manual.status_code==200,manual.text
    d=manual.json();assert d['image_sha256']==auto['image_sha256']
    assert d['segmentation']['modified'] and d['segmentation']['method']=='manual polygon'
    assert d['preview_png'].startswith('data:image/png;base64,')
    if d['prediction']:assert d['prediction']['accepted'] is False
    invalid=client.post('/api/predict',files={'file':('synthetic.png',raw,'image/png')},data={'contour':'[1,2,3]'})
    assert invalid.status_code==422 and invalid.json()['error']['code']=='INVALID_CONTOUR'


def test_model_input_and_frozen_evaluation_ids():
    from backend.descriptors import MODEL_FEATURES,model_vector
    from backend.preprocessing import FEATURES
    raw=synthetic();measured=extract(raw)['features'];vector=model_vector(raw,measured)
    assert len(vector)==len(MODEL_FEATURES) and np.isfinite(vector).all()
    assert np.array_equal(vector[:len(FEATURES)],[measured[f] for f in FEATURES])
    assert np.array_equal(vector,model_vector(raw,measured))
    baseline=ROOT/'artifacts/baseline-v02/split_manifest.json'
    if baseline.exists():
        old=json.loads(baseline.read_text())['splits'];new=json.loads((ROOT/'artifacts/split_manifest.json').read_text())['splits']
        for role in ['test','selection','calibration','policy']:assert set(old[role])==set(new[role])


def test_recovered_cells_are_official_training_only_and_not_new_external_cells():
    plan=ROOT/'_shared/rare-recovery.json'
    manifest=ROOT/'data/curation/rare-recovery/manifest.json'
    import hashlib
    records=json.loads(plan.read_text())['records'];frozen=json.loads((ROOT/'artifacts/baseline-v03/split_manifest.json').read_text())['splits']
    source={r['cell_id']:r for r in json.loads((ROOT/'artifacts/dataset_manifest.json').read_text())['cells']}
    forbidden=set(frozen['validation'])|set(frozen['test']);ids=[r['cell_id'] for r in records]
    assert len(ids)==len(set(ids))==5 and not set(ids)&forbidden
    supplement=json.loads((ROOT/'artifacts/candidate-rare-v031/supplement-report.json').read_text())
    assert supplement['new_external_cells']==0 and supplement['recovered_training_cells']==len(ids)
    assert supplement['training_prepared']==supplement['training_before']+len(ids)
    for record in records:
        row=source[record['cell_id']];assert row['cell_id'] in frozen['train'] and row['stage']==record['stage'] and row['label']>=3
        assert len(record['image_sha256'])==64
        path=ROOT/'data/brightfield'/row['path']
        if path.is_file():
            raw=path.read_bytes();assert hashlib.sha256(raw).hexdigest()==record['image_sha256']
            with pytest.raises(ImageFailure):extract(raw)
            measured=extract(raw,threshold_override=record['threshold'],polarity=record['polarity'])
            assert measured['segmentation']['modified'] and measured['features']['area_px2']>0
    if manifest.is_file():
        recovery=json.loads(manifest.read_text())
        assert recovery['new_external_cells']==0 and recovery['augmented_images']==0
        assert recovery['effective_training_prepared']==recovery['effective_training_before']+len(ids)
        assert hashlib.sha256(manifest.read_bytes()).hexdigest()==supplement['curation_manifest_sha256']


def test_model_catalog_is_read_only_and_matches_real_artifacts():
    if not (ROOT/'artifacts/eval_report.json').exists():pytest.skip('Train before catalog checks')
    from backend.model_catalog import catalog
    report=json.loads((ROOT/'artifacts/eval_report.json').read_text());client=TestClient(app);response=client.get('/api/model-catalog')
    assert response.status_code==200;data=response.json();assert data['training_enabled'] is True
    current=data['models'][0];forest=data['models'][1];planned=data['models'][2]
    assert current['dataset']['training_count']==report['processed_counts']['train']
    assert current['metrics']['accuracy']==report['models'][report['selected_model']]['test']['seven']['accuracy']
    assert forest['dataset']['training_count']==report['models']['Random Forest'].get('training_sample_count',report['processed_counts']['train'])
    assert planned['status']=='planned' and planned['metrics'] is None and planned['dataset'] is None
    assert client.post('/api/model-catalog').status_code==405
    mismatch=catalog(ROOT,{'version':'not-the-evaluated-version'});assert mismatch['deployed_model_id'] is None and mismatch['models'][0]['status']=='trained'
