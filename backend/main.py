from pathlib import Path
import json
import re
from fastapi import FastAPI, UploadFile, File, Request, Form
from fastapi.responses import JSONResponse, FileResponse
from fastapi.exceptions import RequestValidationError
from starlette.concurrency import run_in_threadpool
from .inference import Predictor, ROOT
from .fluorescence import FluorescencePredictor
from .preprocessing import ImageFailure
from .schemas import Result
from .experiments import router as experiment_router
from .library import router as projects_router
from .model_catalog import catalog

from . import joint
app = FastAPI(title='CellCycleLab',version='0.5.0')
app.include_router(projects_router)
app.include_router(experiment_router)
predictor = Predictor()
fluorescence = FluorescencePredictor(ROOT / 'artifacts/fluorescence')
FLUORESCENCE_EXAMPLES = ROOT / 'data/fluorescence-examples'
LIMIT = 10*1024*1024
def error(code,message,status=400):
    return JSONResponse({'error':{'code':code,'message':message}},status_code=status)
@app.exception_handler(ImageFailure)
async def image_error(request, exc):
    return JSONResponse({'error':{'code':exc.code,'message':str(exc)},
        'applicability':{'status':'rejected','reasons':[str(exc)]}},status_code=422)
@app.exception_handler(RequestValidationError)
async def validation_error(request, exc): return error('INVALID_REQUEST','缺少文件或请求字段错误',422)
@app.exception_handler(Exception)
async def server_error(request, exc): return error('SERVICE_ERROR','服务处理失败，请检查服务日志',500)
async def read(file):
    raw = await file.read(LIMIT+1)
    if len(raw)>LIMIT: raise ImageFailure('FILE_TOO_LARGE','每张图像最大 10 MB')
    return raw
@app.get('/api/health')
def health():
    return {'status':'ok','version':app.version,'sha256':joint.integrity,'artifact_sha256':joint.digests,'joint_ready':joint.ready,'model_ready':predictor.bundle is not None,
            'model_version':predictor.bundle['metadata']['version'] if predictor.bundle else None,
            'fluorescence_ready':fluorescence.bundle is not None,
            'fluorescence_version':fluorescence.bundle['version'] if fluorescence.bundle else None}

@app.post('/api/fluorescence/predict')
async def predict_fluorescence(
    file: UploadFile = File(...), threshold: float | None = Form(None), contours: str | None = Form(None),
):
    try:
        manual = json.loads(contours) if contours is not None else None
    except (TypeError, ValueError):
        return error('INVALID_CONTOUR', '轮廓 JSON 格式无效', 422)
    raw = await read(file)
    return await run_in_threadpool(fluorescence.predict, raw, Path(file.filename or 'upload').name, threshold, manual)

@app.get('/api/fluorescence/info')
def fluorescence_info():
    index = FLUORESCENCE_EXAMPLES / 'index.json'
    examples = json.loads(index.read_text(encoding='utf-8')) if index.is_file() else []
    return {'report': fluorescence.report(), 'examples': examples}

@app.get('/api/fluorescence/samples/{name}')
def fluorescence_sample(name: str):
    path = FLUORESCENCE_EXAMPLES / name
    if not re.fullmatch(r'[0-9]+_Ch4\.ome\.jpg', name) or not path.is_file():
        return error('NOT_FOUND', '荧光样本不存在', 404)
    return FileResponse(path, media_type='image/jpeg')
@app.post('/api/predict',response_model=Result)
async def predict(file:UploadFile=File(...),threshold:float|None=Form(None),polarity:str=Form('auto'),contour:str|None=Form(None)):
    if polarity not in ['auto','bright','dark']:return error('INVALID_POLARITY','前景极性无效')
    try:manual=json.loads(contour) if contour else None
    except (ValueError,TypeError):return error('INVALID_CONTOUR','轮廓 JSON 格式无效')
    return await run_in_threadpool(predictor.predict,await read(file),Path(file.filename or 'upload').name,threshold_override=threshold,polarity=polarity,manual_contour=manual)
@app.post('/api/predict-batch')
async def batch(files:list[UploadFile]=File(...)):
    if not 1<=len(files)<=50: return error('BATCH_LIMIT','每批需上传 1–50 张图片')
    results=[]
    for file in files:
        try: results.append({'sample_id':file.filename,'result':predictor.predict(await read(file),file.filename or 'upload').model_dump(),'error':None})
        except ImageFailure as e: results.append({'sample_id':file.filename,'result':None,'error':{'code':e.code,'message':str(e)}})
    success=sum(r['result'] is not None for r in results)
    return {'results':results,'success_count':success,'failure_count':len(results)-success}
@app.get('/api/model-metrics')
def metrics():
    p=ROOT/'artifacts/eval_report.json'
    return json.loads(p.read_text()) if p.exists() else error('MODEL_NOT_READY','尚无实际训练评价报告',503)
@app.get('/api/samples')
def samples():
    p=ROOT/'data/examples.json'
    return json.loads(p.read_text()) if p.exists() else []
@app.get('/api/model-catalog')
def model_catalog():
    try:return {'joint':{**joint.report,'enabled':joint.ready},**catalog(ROOT,predictor.bundle['metadata'] if predictor.bundle else None,
                       fluorescence.report(), fluorescence.bundle['version'] if fluorescence.bundle else None)}
    except FileNotFoundError:return error('MODEL_NOT_READY','尚无真实模型资料',503)
@app.get('/api/samples/{name}')
def sample(name:str):
    p=ROOT/'data/examples'/Path(name).name
    if not p.is_file(): return error('NOT_FOUND','样本不存在',404)
    return FileResponse(p)

from typing import Literal
from .field import detect, register, decode_plane


@app.post('/api/image-size')
def image_size(file: UploadFile):
    """Inspect the header only, including TIFF files not decodable by the browser."""
    from PIL import Image
    import tifffile
    try:
        signature = file.file.read(2)
        file.file.seek(0)
        if signature in (b'II', b'MM'):
            with tifffile.TiffFile(file.file, name='image.tif') as tif:
                page = tif.pages[0]
                return {'width': page.imagewidth, 'height': page.imagelength}
        with Image.open(file.file, formats=['PNG', 'JPEG']) as image:
            return {'width': image.width, 'height': image.height}
    except Exception as exc:
        raise ImageFailure('FIELD_READ','无法读取图像尺寸，请使用 PNG、JPEG 或 TIFF。') from exc


@app.post('/api/field')
async def field(file: UploadFile, mode: Literal['brightfield','fluorescence'] = Form(),
                diameter: int | None = Form(None, ge=6, le=512), sensitivity: float = Form(1., ge=.25, le=2.5),
                plane: int = Form(1, ge=1), channel: Literal['gray','r','g','b'] = Form('gray'),
                split: bool = Form(True), flatfield: bool = Form(True), erase: bool = Form(True),
                aux_plane: int | None = Form(None,ge=1), aux_channel: Literal['gray','r','g','b'] = Form('gray')):
    raw = await file.read(64*1024**2+1)
    if len(raw)>64*1024**2:
        raise ImageFailure('FIELD_SIZE','视野文件超过 64 MB，请按平面或区域拆分。')
    return await run_in_threadpool(detect, raw, mode, diameter, sensitivity, plane-1, channel, split, flatfield, erase, aux_plane-1 if aux_plane else None, aux_channel)


@app.post('/api/register')
async def align(bright: UploadFile, signal: UploadFile):
    a,b=await read(bright),await read(signal)
    def compute():
        dx,dy,_=register(decode_plane(a,0,'gray')[0],decode_plane(b,0,'gray')[0])
        return dict(dx=round(dx,2),dy=round(dy,2))
    return await run_in_threadpool(compute)


@app.post('/api/joint')
async def paired(bright: UploadFile,signal: UploadFile,cell_id: str=Form(min_length=1,max_length=120)):
    if not (joint.ready and predictor.bundle and fluorescence.bundle):
        return error('JOINT_UNAVAILABLE','联合模型不可用，请使用单通道。',503)
    ids=[re.match(r'^(\d+)_Ch[34]\.',file.filename or '') for file in (bright,signal)]
    if any(m and m[1]!=cell_id for m in ids) or any(
            re.search(r'_Ch[34]\.',f.filename or '',re.I) and f'_ch{ch}.' not in f.filename.lower()
            for ch,f in [(3,bright),(4,signal)]):
        return error('PAIR_ID','请核对同一细胞的配对编号。',422)
    a,b=await read(bright),await read(signal)
    def compute():
        bf=predictor.predict(a,cell_id)
        fl=fluorescence.predict(b,cell_id)
        if bf.image_size.width!=66 or bf.image_size.height!=66 or any(
                g['status'] in ['out_of_domain','rejected'] for g in [bf.applicability,fl['applicability']]):
            raise ImageFailure('PAIR_QUALITY','通道超出适用范围，请先核对单通道。')
        return joint.fuse(bf,fl,[predictor.bundle,fluorescence.bundle])
    return await run_in_threadpool(compute)
