"""Inspect BBBC048, reuse local data, fetch only its nested CellCycle.zip via HTTP ranges."""
import argparse, hashlib, io, json, re, struct, sys, urllib.request, zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
URL='https://data.broadinstitute.org/bbbc/BBBC048/BBBC048v1.zip'
STAGES=['G1','S','G2','Prophase','Metaphase','Anaphase','Telophase']
def get_range(start,end):
    req=urllib.request.Request(URL,headers={'Range':f'bytes={start}-{end}'})
    res=urllib.request.urlopen(req,timeout=45)
    if res.status!=206: raise RuntimeError('Server did not honor Range request')
    return res
def download(dest):
    # Discover nested archive offset from ZIP end-of-central-directory, never a hardcoded byte offset.
    with urllib.request.urlopen(urllib.request.Request(URL,headers={'Range':'bytes=-65536'}),timeout=45) as res:
        tail=res.read(); total=int(res.headers['Content-Range'].split('/')[-1])
    eocd=tail.rfind(b'PK\x05\x06'); _,_,_,_,_,cdsize,cdoff,_=struct.unpack('<4s4H2IH',tail[eocd:eocd+22])
    with get_range(cdoff,cdoff+cdsize-1) as res: central=res.read()
    pos=0; entry=None
    while central[pos:pos+4]==b'PK\x01\x02':
        h=struct.unpack('<4s6H3I5H2I',central[pos:pos+46]);nl,el,cl=h[10:13]
        name=central[pos+46:pos+46+nl].decode()
        if name=='CellCycle.zip': entry=h; break
        pos+=46+nl+el+cl
    if entry is None or entry[4]!=0: raise RuntimeError('Nested CellCycle.zip not found as stored entry')
    size=entry[8];offset=entry[-1]
    with get_range(offset,offset+255) as res: header=res.read()
    lh=struct.unpack('<4s5H3I2H',header[:30]);start=offset+30+lh[-2]+lh[-1]
    existing=dest.stat().st_size if dest.exists() else 0
    if existing>size: raise RuntimeError('Local partial archive exceeds expected size')
    if existing<size:
        with get_range(start+existing,start+size-1) as res, dest.open('ab') as out:
            while b:=res.read(1024*1024):out.write(b)
    if dest.stat().st_size!=size: raise RuntimeError('Incomplete download')
    return {'url':URL,'outer_size':total,'nested_entry':'CellCycle.zip','size':size}
def prepare(source=None):
    data=ROOT/'data';data.mkdir(exist_ok=True)
    p=Path(source).resolve() if source else data/'CellCycle.zip'
    provenance={'url':URL,'nested_entry':'CellCycle.zip'}
    local_ready=False
    if p.is_file():
        try:
            with zipfile.ZipFile(p) as existing:
                local_ready=any(n.endswith('/img.lst') for n in existing.namelist()) and existing.testzip() is None
        except zipfile.BadZipFile:pass
    if not source and not local_ready:
        for attempt in range(3):
            try: provenance.update(download(p));break
            except Exception as e:
                (data/'download-status.json').write_text(json.dumps({'attempts':attempt+1,'error':str(e)}))
                if attempt==2: raise
    rows=[]
    if p.is_dir():
        lst=next(p.rglob('img.lst'),None)
        if lst is None: raise ValueError('Expected inspected BBBC048 img.lst, not found')
        text=lst.read_text();base=lst.parent
        reader=lambda n:(base/n).read_bytes()
    else:
        z=zipfile.ZipFile(p)
        if 'CellCycle.zip' in z.namelist(): z=zipfile.ZipFile(io.BytesIO(z.read('CellCycle.zip')))
        bad=z.testzip()
        if bad: raise ValueError('CRC failed: '+bad)
        lst=next(n for n in z.namelist() if n.endswith('/img.lst'))
        text=z.read(lst).decode();prefix=lst.rsplit('/',1)[0]+'/'
        reader=lambda n:z.read(prefix+n)
        provenance['sha256']=hashlib.sha256(p.read_bytes()).hexdigest()
    seen=set()
    for line in text.splitlines():
        _,label,name=line.split('\t');name=name.removeprefix('./')
        m=re.fullmatch(r'([^/]+)/(\d+)_Ch3\.ome\.jpg',name)
        if not m: continue
        stage,cid=m.groups()
        if stage not in STAGES or cid in seen: raise ValueError('Unknown stage or duplicate cell ID')
        seen.add(cid)
        rows.append({'cell_id':cid,'stage':stage,'label':STAGES.index(stage),'source_label':int(label),'path':name})
    if not rows: raise ValueError('No Ch3 images in inspected ground truth')
    # Copy verified brightfield only; keep fluorescence out of the model data tree.
    out=data/'brightfield';out.mkdir(exist_ok=True)
    from PIL import Image
    for row in rows:
        dest=out/row['path'];dest.parent.mkdir(exist_ok=True)
        if not dest.exists():dest.write_bytes(reader(row['path']))
        with Image.open(dest) as im:
            if im.size!=(66,66) or im.mode!='L': raise ValueError('Unexpected image shape/channel: '+str(dest))
    manifest={'source':provenance,'dataset':'BBBC048','channel':'Ch3 brightfield',
        'license':'CC BY-NC-SA 3.0, Andrew Filby','channel_evidence':'docs/data-provenance.md',
        'cell_count':len(rows),'class_counts':{s:sum(r['stage']==s for r in rows) for s in STAGES},
        'group_metadata':'No reliable batch metadata in img.lst; split by unique original cell ID', 'cells':rows}
    (data/'dataset_manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
    (data/'download-status.json').write_text(json.dumps({'status':'ready','source':str(p),'cell_count':len(rows)}))
    print(json.dumps({k:v for k,v in manifest.items() if k!='cells'},indent=2),flush=True)
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--source');args=a.parse_args();prepare(args.source)
