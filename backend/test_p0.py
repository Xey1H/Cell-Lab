"""P0 scientific computation and real-artifact contracts."""
import json
import numpy as np
import pytest
from scipy.stats import fisher_exact, ttest_ind, mannwhitneyu
from fastapi.testclient import TestClient
from .main import app, ROOT
from .schemas import STAGES

client = TestClient(app)


def projection(probabilities, vectors, **kwargs):
    return client.post('/api/experiments/projection', json=dict(
        probabilities=probabilities, vectors=vectors, signal=[], groups=[], **kwargs))


def test_cycle_order_and_coherence():
    probs = np.eye(7).tolist()
    response = projection(probs, [[1, 1]]*7, signals={'area_px2': list(range(7))})
    assert response.status_code == 200
    result = response.json()['trajectory']
    for i, p in enumerate(result['points']):
        assert p['theta'] == pytest.approx((i+.5)*2*np.pi/7)
        assert p['pseudotime'] == pytest.approx((i+.5)*100/7)
        assert p['r'] == pytest.approx(1)
    assert len(result['trends']['area_px2']) == 28
    assert any(b['value'] is None for b in result['trends']['area_px2'])


def test_cycle_wrap_ambiguity_and_four_phase():
    probs = [[.5, 0, 0, 0, 0, 0, .5], [1/7]*7, [0,0,0,1], None]
    data = projection(probs, [[1,1]]*4, signals={'integrated_gray':[10,20,None,40]}).json()['trajectory']
    p = data['points'][0]
    assert min(p['theta'], 2*np.pi-p['theta']) < 1e-8
    assert p['r'] == pytest.approx(np.cos(np.pi/7))
    assert data['points'][1] is None and data['points'][3] is None
    assert data['points'][2]['pseudotime'] == pytest.approx(5*100/7)
    assert all(b['value'] in (10,None) for b in data['trends']['integrated_gray'])
    assert projection([[1,0,0,0]], [[1,2],[2,3]]).status_code == 422


def test_cycle_feature_refinement_bounded():
    probs = np.eye(7).tolist()
    data = projection(probs, [[i,i*i] for i in range(7)]).json()['trajectory']['points']
    shifts = [np.angle(np.exp(1j*(p['theta']-(i+.5)*2*np.pi/7))) for i,p in enumerate(data)]
    assert any(abs(d)>1e-5 for d in shifts)
    assert max(map(abs, shifts)) <= np.pi/14+1e-9
    assert all(p['r']==pytest.approx(1) for p in data)


def test_sparse_fisher_and_monte_carlo():
    def compare(rows):
        r = client.post('/api/experiments/compare', json={'rows':rows})
        assert r.status_code == 200
        return r.json()
    result = compare([[1,9,0,0],[8,2,0,0]])
    assert result['method']=='Fisher exact'
    assert result['p']==pytest.approx(fisher_exact([[1,9],[8,2]]).pvalue)
    sparse = [[3,0,1,0],[0,3,1,0],[1,1,2,0]]
    result = compare(sparse)
    assert 'Monte Carlo' in result['method'] and 0 < result['p'] <= 1
    assert result['seed']==73 and result['draws']==9999 and compare(sparse)==result
    assert compare([[20,30,40,50],[30,25,30,40]])['method']=='Pearson chi-square'
    assert 'reason' in compare([[0,0,0,0],[1,0,0,0]])


def test_replicate_tests():
    groups = [[1,4,7],[10,12,13,14]]
    data = client.post('/api/experiments/projection',json=dict(vectors=[],signal=[],groups=groups)).json()['test']
    assert data['welch']['p']==pytest.approx(ttest_ind(*groups,equal_var=False).pvalue)
    assert data['mann_whitney']['p']==pytest.approx(mannwhitneyu(*groups).pvalue)
    assert data['difference']==pytest.approx(np.mean(groups[1])-np.mean(groups[0]))
    assert data['groups'][0]['sd']==pytest.approx(np.std(groups[0],ddof=1))
    assert data['h'] > 0
    constant = client.post('/api/experiments/projection',json=dict(vectors=[],signal=[],groups=[[3,3],[3,3]])).json()['test']
    assert constant['h'] is None and constant['welch'] is None and constant['mann_whitney']['p']==1
    multi = client.post('/api/experiments/projection',json=dict(vectors=[],signal=[],groups=groups+[[6,7]])).json()['test']
    assert multi['h']>0 and 'welch' not in multi


def test_catalog_diagnostics_real_artifacts():
    result = client.get('/api/model-catalog').json()
    bright = json.loads((ROOT/'artifacts/eval_report.json').read_text())
    fl = json.loads((ROOT/'artifacts/fluorescence/eval_report.json').read_text())
    selected = bright['models'][bright['selected_model']]
    for model_id, test, importance in [
        ('brightfield-current',selected['test']['seven'],selected['feature_importance']),
        ('fluorescence-current',fl['test'],fl['feature_importance'])
    ]:
        model = next(m for m in result['models'] if m['id']==model_id)
        matrix = model['confusion_matrix']
        assert matrix['labels']==list(STAGES) and matrix['counts']==test['confusion_matrix']
        assert all(sum(row)==pytest.approx(1) for row in matrix['normalized'])
        groups = model['feature_groups']
        assert len(groups)==4 and sum(g['count'] for g in groups)==len(importance)
        assert sum(g['share'] for g in groups)==pytest.approx(1)
        values = importance if isinstance(importance,dict) else {i['feature']:i['importance'] for i in importance}
        for g in groups:
            assert all(t['importance']==values[t['feature']] for t in g['top'])
    joint = json.loads((ROOT/'artifacts/joint/report.json').read_text())
    assert result['joint']['selection']==joint['selection'] and result['joint']['test']==joint['test']
    health = client.get('/api/health').json()
    assert health['sha256']['model.joblib']=='ok'
    assert len(health['artifact_sha256']['model.joblib'])==64


def test_unsupervised_ring_independent_of_probabilities():
    angles = np.linspace(.1, 5.7, 12)
    vectors = np.column_stack([np.cos(angles), np.sin(angles), np.cos(angles)*.3]).tolist()
    probabilities = np.eye(7)[np.arange(12) % 7].tolist()
    signals = {"area_px2": list(range(12))}
    first = projection(probabilities, vectors, signals=signals).json()["trajectory"]
    second = projection(probabilities[::-1], vectors, signals=signals).json()["trajectory"]
    absent = projection([], vectors, signals=signals).json()["trajectory"]
    for result in (second, absent):
        assert result["unsupervised_points"] == first["unsupervised_points"]
        assert result["trends_unsupervised"] == first["trends_unsupervised"]
    assert absent["agreement"]["circular_corr"] is None and absent["agreement"]["n"] == 0
    assert len(first["unsupervised_points"]) == 12
    assert all(0 <= p["theta"] < 2*np.pi and .2 <= p["r"] <= 1
               and 0 <= p["pseudotime"] < 100 for p in first["unsupervised_points"])
    assert len(first["trends_unsupervised"]["area_px2"]) == 28
    assert first["agreement"]["n"] == 12
    assert -1 <= first["agreement"]["circular_corr"] <= 1
    assert "Raw PCA angle" in first["alignment"]


def test_unsupervised_degenerate_and_small_samples():
    result = projection(np.eye(7).tolist(), [[1, 1]]*7).json()["trajectory"]
    assert result["unsupervised_points"] == [None]*7
    assert result["agreement"]["circular_corr"] is None
    small = projection([[1,0,0,0],[0,1,0,0]], [[1,2],[2,3]]).json()["trajectory"]
    assert len(small["unsupervised_points"]) == 2
    assert small["agreement"]["n"] == 2 and small["agreement"]["circular_corr"] is None
