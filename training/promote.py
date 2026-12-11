"""Promote a candidate using frozen selection scores and schema, never test scores."""
import argparse,json,shutil
from pathlib import Path
import joblib
from backend.descriptors import MODEL_FEATURES
ROOT=Path(__file__).resolve().parents[1]
def promote(candidate):
    source=(ROOT/candidate).resolve();out=ROOT/'artifacts'
    report=json.loads((source/'eval_report.json').read_text());baseline=json.loads((out/'baseline-v02/eval_report.json').read_text())
    selected=report['selected_model'];old=baseline['selected_model']
    assert report['models'][selected]['validation']['seven']['macro_f1']>=baseline['models'][old]['validation']['seven']['macro_f1'],'Selection performance regressed'
    deployed_path=out/'eval_report.json'
    if deployed_path.exists():
        deployed=json.loads(deployed_path.read_text());name=deployed['selected_model']
        assert report['models'][selected]['validation']['seven']['macro_f1']>=deployed['models'][name]['validation']['seven']['macro_f1'],'Selection performance regressed against deployed model'
    if report.get('rare_supplement'):
        assert report['rare_supplement']['status']=='eligible','Rare-stage selection gate failed'
    frozen=json.loads((out/'baseline-v02/split_manifest.json').read_text())['splits'];splits=json.loads((source/'split_manifest.json').read_text())['splits']
    for role in ['test','selection','calibration','policy']:assert set(frozen[role])==set(splits[role]),role
    bundle=joblib.load(source/'model.joblib');assert bundle['features']==MODEL_FEATURES
    for name in ['model.joblib','eval_report.json','split_manifest.json','feature_schema.json','model_metadata.json','dataset_manifest.json']:shutil.copy2(source/name,out/name)
    print('Promoted',report['metadata']['version'],report['xgboost_variant'])
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('candidate',nargs='?',default='artifacts/candidate-blend-v03');promote(parser.parse_args().candidate)
