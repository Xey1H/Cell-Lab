"""Build a local distribution from a strict list, never include user projects."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
out = root/'data/CellCycleLab-0.5-Windows.zip'
out.parent.mkdir(exist_ok=True)
paths = ['Start-CellCycleLab.cmd','requirements.txt','scripts/weights.py','artifacts/pretrained.zip',
         'artifacts/eval_report.json','artifacts/feature_schema.json','artifacts/fluorescence/eval_report.json',
         'LICENSE','docs/third-party.md','docs/data-provenance.md','docs/quickstart.md','frontend/dist/index.html']
paths.extend(str(p.relative_to(root)) for p in (root/'backend').glob('*.py') if not p.name.startswith('test'))
paths.extend(str(p.relative_to(root)) for p in (root/'frontend/dist/assets').glob('*') if p.is_file())
paths.extend(str(p.relative_to(root)) for p in (root/'examples').rglob('*') if p.is_file())
with ZipFile(out,'w',ZIP_DEFLATED) as archive:
    for path in paths:
        archive.write(root/path,Path('CellCycleLab')/path)
    archive.writestr('CellCycleLab/START-HERE.txt',
        'Extract the whole folder, install Python 3.11 and run Start-CellCycleLab.cmd. First run requires internet for pip. See docs/quickstart.md.\n'
        'BBBC048 images: Andrew Filby, https://bbbc.broadinstitute.org/BBBC048, CC BY-NC-SA 3.0, https://creativecommons.org/licenses/by-nc-sa/3.0/.\n')
print(out, out.stat().st_size)
