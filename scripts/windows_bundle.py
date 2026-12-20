"""Build a local distribution from a strict list, never include user projects."""
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
out = root/'data/CellCycleLab-0.5-Windows.zip'
out.parent.mkdir(exist_ok=True)
paths = ['Start-CellCycleLab.cmd','requirements.txt','scripts/weights.py','artifacts/pretrained.zip',
         'artifacts/eval_report.json','artifacts/feature_schema.json','artifacts/fluorescence/eval_report.json',
         'LICENSE','docs/third-party.md','docs/data-provenance.md','docs/quickstart.md','frontend/dist/index.html']
paths.extend(str(p.relative_to(root)) for p in (root/'backend').glob('*.py') if not p.name.startswith('test'))
paths.extend(str(p.relative_to(root)) for p in (root/'frontend/dist/assets').glob('*') if p.suffix in {'.css','.js','.png','.tif'} or p.match('BBBC048.cellcycle-*.json'))
for directory,index,ch in [('examples','examples.json',3),('fluorescence-examples','fluorescence-examples/index.json',4)]:
    manifest=root/'data'/index
    if manifest.exists():
        paths.append('data/'+index)
        for row in json.loads(manifest.read_text()):
            name=row['file']
            if not row['id'].isdigit() or name!=row['id']+f'_Ch{ch}.ome.jpg':
                raise ValueError(name)
            paths.append(f'data/{directory}/{name}')
with ZipFile(out,'w',ZIP_DEFLATED) as archive:
    for path in paths:
        archive.write(root/path,Path('CellCycleLab')/path)
    archive.writestr('CellCycleLab/START-HERE.txt',
        'Extract the whole folder, install Python 3.11 and run Start-CellCycleLab.cmd. First run requires internet for pip. See docs/quickstart.md.\n'
        'BBBC048 images: Andrew Filby, https://bbbc.broadinstitute.org/BBBC048, CC BY-NC-SA 3.0, https://creativecommons.org/licenses/by-nc-sa/3.0/.\n')
print(out, out.stat().st_size)
