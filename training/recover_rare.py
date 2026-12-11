"""Recover reviewed, previously excluded training cells; never relabel or move holdouts."""
import hashlib,json,warnings
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
from backend.preprocessing import extract,ImageFailure
from backend.descriptors import model_vector
from backend.schemas import STAGES

ROOT=Path(__file__).resolve().parents[1]

def recover(output='data/curation/rare-recovery'):
    plan=json.loads((ROOT/'_shared/rare-recovery.json').read_text())
    split=json.loads((ROOT/'artifacts/split_manifest.json').read_text())['splits']
    source=np.load(ROOT/'artifacts/candidate-spatial-v03/train_features.npz')
    rows=json.loads((ROOT/'data/dataset_manifest.json').read_text())['cells']
    lookup={r['cell_id']:r for r in rows}
    accepted={rows[i]['cell_id'] for i in source['accepted']}
    protected=set().union(*(set(split[role]) for role in ['validation','test','selection','calibration','policy']))
    out=ROOT/output;out.mkdir(parents=True,exist_ok=True)
    matches={r['image_sha256']:[] for r in plan['records']}
    for row in rows:
        digest=hashlib.sha256((ROOT/'data/brightfield'/row['path']).read_bytes()).hexdigest()
        if digest in matches:matches[digest].append(row['cell_id'])
    for record in plan['records']:
        assert matches[record['image_sha256']]==[record['cell_id']],'Duplicate original image under another cell ID'
    (out/'duplicate-audit.json').write_text(json.dumps({'method':'SHA-256 of original image bytes across BBBC048',
        'images_checked':len(rows),'target_cells':len(plan['records']),'matches':matches,
        'limitations':'Exact-byte duplicates only; not a near-duplicate or biological identity detector'},indent=2))
    records=[];x=[];y=[];seen=set()
    sheet=Image.new('RGB',(len(plan['records'])*220,280),'#18232d');draw=ImageDraw.Draw(sheet)
    for record in plan['records']:
        cid=record['cell_id'];row=lookup[cid]
        assert cid in split['train'] and cid not in protected and cid not in accepted
        assert row['stage']==record['stage'] and row['label']>=3 and cid not in seen
        seen.add(cid);path=ROOT/'data/brightfield'/row['path'];raw=path.read_bytes()
        assert hashlib.sha256(raw).hexdigest()==record['image_sha256'],'Source bytes changed'
        try:extract(raw)
        except ImageFailure:pass
        else:raise ValueError('Cell is no longer an excluded default-preprocessing input: '+cid)
        measured=extract(raw,threshold_override=record['threshold'],polarity=record['polarity'])
        width,height=measured['image_size'].values()
        assert .08<measured['features']['area_px2']/(width*height)<.4
        assert all(0<px<width-1 and 0<py<height-1 for px,py in measured['contour'])
        records.append({**record,'path':row['path'],'segmentation':measured['segmentation'],'contour':measured['contour'],'features':measured['features']})
        x.append(model_vector(raw,measured['features']));y.append(row['label'])
        image=Image.open(path).convert('RGB').resize((198,198));border=[(px*3,py*3) for px,py in measured['contour']]
        ImageDraw.Draw(image).line(border+[border[0]],fill='#45d6c5',width=2)
        index=len(records)-1;sheet.paste(image,(index*220+10,40));draw.text((index*220+10,10),row['stage']+' '+cid,fill='white');draw.text((index*220+10,247),'threshold '+str(record['threshold']),fill='white')
    before=np.bincount(source['Y'],minlength=7);added=np.bincount(y,minlength=7)
    report={'status':'prepared','new_external_cells':0,'recovered_training_cells':len(records),'augmented_images':0,
            'before':dict(zip(STAGES,map(int,before))),'prepared_after':dict(zip(STAGES,map(int,before+added))),
            'effective_training_before':int(before.sum()),'effective_training_prepared':int(before.sum()+added.sum()),
            'source':plan['source'],'license':plan['license'],'records':records,
            'limitations':['Previously available BBBC048 cells, not new independent external data','Segmentation adjustments are reviewed; stage labels remain official','Training-only manual segmentation; evaluation preprocessing is unchanged']}
    np.savez_compressed(out/'features.npz',X=np.array(x),Y=np.array(y),cell_ids=[r['cell_id'] for r in records])
    (out/'manifest.json').write_text(json.dumps(report,indent=2));sheet.save(out/'segmentation-review.png')
    print(json.dumps({k:v for k,v in report.items() if k!='records'},indent=2))
    return report

if __name__=='__main__':
    with warnings.catch_warnings():
        warnings.simplefilter('ignore',FutureWarning);recover()
