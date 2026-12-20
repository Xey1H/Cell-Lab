"""Explicit local project snapshots. Store repeated image bytes once per snapshot."""
import base64
import hashlib
import json
import os
from pathlib import Path
import sqlite3
import uuid
import zlib
from contextlib import contextmanager

from fastapi import APIRouter, Request
from starlette.concurrency import run_in_threadpool
from .preprocessing import ImageFailure

router = APIRouter(prefix='/api/projects')
LIMIT = 256 * 1024**2


@contextmanager
def database():
    folder = Path(os.environ.get('CELL_LAB_STORAGE', Path(__file__).resolve().parents[1] / 'data' / 'projects'))
    folder.mkdir(exist_ok=True, parents=True)
    db = sqlite3.connect(folder/'library.sqlite3', timeout=15)
    try:
        with db:
            db.execute('CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, name TEXT, n INTEGER, saved TEXT, body BLOB)')
            db.execute('CREATE TABLE IF NOT EXISTS images (project TEXT, digest TEXT, body BLOB, PRIMARY KEY(project,digest))')
            db.execute('CREATE TABLE IF NOT EXISTS counts (id TEXT PRIMARY KEY, reviewed INTEGER, fields INTEGER)')
            yield db
    finally:
        db.close()


@router.get('')
def projects():
    with database() as db:
        return [dict(id=i,name=name,count=n,saved=t,reviewed=r,fields=f) for i,name,n,t,r,f in
                db.execute('SELECT projects.id,name,n,saved,reviewed,fields FROM projects LEFT JOIN counts USING(id) ORDER BY projects.rowid DESC')]


def snapshot(raw):
    files = {}
    def pack(obj):
        if '$image' in obj:
            raise ValueError()
        for k in ('image','preview_png'):
            v = obj.get(k)
            if isinstance(v,str) and v.startswith('data:image/'):
                prefix, data = v.split(',',1)
                pixels = base64.b64decode(data,validate=True)
                key = hashlib.sha256(pixels).hexdigest()
                files[key] = pixels
                obj[k] = {'$image':key, 'prefix':prefix}
        return obj
    try:
        project = json.loads(raw, object_hook=pack)
        if not isinstance(project,dict) or project.get('version')!=2 or not isinstance(project.get('samples'),list):
            raise ValueError()
    except (ValueError, RecursionError) as exc:
        raise ImageFailure('SNAPSHOT','项目数据格式无效。') from exc
    key = uuid.uuid4().hex
    with database() as db:
        db.execute("INSERT INTO projects VALUES(?,?,?,datetime('now'),?)",
                   (key,str(project.get('name',''))[:120],len(project['samples']),zlib.compress(json.dumps(project,ensure_ascii=False).encode(),2)))
        db.execute('INSERT INTO counts VALUES(?,?,?)',(key,sum(bool(s.get('reviewed')) for s in project['samples']),
                   len(project.get('fields',[]))))
        db.executemany('INSERT INTO images VALUES(?,?,?)', ((key,h,b) for h,b in files.items()))
    return {'id':key}


@router.post('')
async def save(request: Request):
    if request.headers.get('x-cell-lab')!='local':
        raise ImageFailure('PROJECT_HEADER','请从本地工作台保存。')
    raw=bytearray()
    async for chunk in request.stream():
        if len(raw)+len(chunk)>LIMIT:
            raise ImageFailure('PROJECT_SIZE','项目超过 256 MB，请按实验批次拆分。')
        raw.extend(chunk)
    return await run_in_threadpool(snapshot,raw)


@router.get('/{key}')
def restore(key: str):
    with database() as db:
        row=db.execute('SELECT body FROM projects WHERE id=?',(key,)).fetchone()
        if not row:
            raise ImageFailure('PROJECT_MISSING','此快照已不存在，请刷新列表。')
        images={h:base64.b64encode(b).decode() for h,b in db.execute('SELECT digest,body FROM images WHERE project=?',(key,))}
        def unpack(obj):
            if '$image' in obj:
                return obj['prefix']+','+images[obj['$image']]
            return obj
        return json.loads(zlib.decompress(row[0]), object_hook=unpack)


@router.delete('/{key}')
def remove(key: str, request: Request):
    if request.headers.get('x-cell-lab')!='local':
        raise ImageFailure('PROJECT_HEADER','请从本地工作台操作。')
    with database() as db:
        db.execute('DELETE FROM counts WHERE id=?',(key,))
        db.execute('DELETE FROM images WHERE project=?',(key,))
        db.execute('DELETE FROM projects WHERE id=?',(key,))
    return {'deleted':key}


@router.patch('/{key}')
def rename(key:str,request:Request,name:str):
    if request.headers.get('x-cell-lab')!='local' or not 0<len(name.strip())<=120:
        raise ImageFailure('PROJECT_NAME','请在本机输入有效项目名。')
    with database() as db:
        row=db.execute('SELECT body FROM projects WHERE id=?',(key,)).fetchone()
        if not row:
            raise ImageFailure('PROJECT_MISSING','项目不存在')
        project=json.loads(zlib.decompress(row[0]))
        project['name']=name.strip()
        db.execute("UPDATE projects SET name=?,saved=datetime('now'),body=? WHERE id=?",
                   (name.strip(),zlib.compress(json.dumps(project).encode(),2),key))
    return {'id':key}
