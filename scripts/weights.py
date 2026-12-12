"""Package or install this project's pinned offline model bundle."""
import hashlib
from pathlib import Path
import sys
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1] / 'artifacts'
CHECKS = {
    'model.joblib':'f18c2acf89682fea271ddb430e4eea56156d419db17db67d6a7de01b748f416e',
    'fluorescence/model.joblib':'bfec70e65dab8f35c938de80cd1808965cea1bb34fdd1bd84bfe6b3a54081262',
}
ARCHIVE = ROOT / 'pretrained.zip'


def verified(name, data):
    if hashlib.sha256(data).hexdigest() != CHECKS[name]:
        raise ValueError('Unexpected weights: '+name)
    return data


def install():
    with ZipFile(ARCHIVE) as archive:
        files={name:verified(name,archive.read(name)) for name in CHECKS}
    for name,data in files.items():
        target=ROOT/name
        if target.exists():
            print('Keeping existing model:',target)
            continue
        target.parent.mkdir(exist_ok=True,parents=True)
        target.write_bytes(data)


if __name__=='__main__':
    if sys.argv[1:]==['--pack']:
        files={name:verified(name,(ROOT/name).read_bytes()) for name in CHECKS}
        with ZipFile(ARCHIVE,'w',ZIP_DEFLATED) as archive:
            for name,data in files.items():
                archive.writestr(name,data)
    else:
        install()
