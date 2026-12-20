import {shallowRef,markRaw,reactive,ref,computed,watch} from 'vue';
import starterAsset from './assets/BBBC048.cellcycle.json?url';
import {unpack} from './archive';
import {api,textFile} from './services';
import {stages,type Stage,type Result,type RenderOptions,type Modality,type SampleExample} from './types';
import {zipSync,strToU8} from 'fflate';
import { confirmAction, notify } from './feedback';
import { fluorescenceResult, imaging } from './imaging';

export const starterMode = new URLSearchParams(location.search).get('starter')==='1';
export const starterLink = '?starter=1#/studio';
export const incomingField=shallowRef<{file:File;mode:Modality}>();
export type Instance={instance?:number;polygon?:number[][];crop?:string;area?:number;equivalent_diameter?:number;aux_mean?:number;aux_integral?:number;x:number;y:number;size:number;edge:boolean;selected:boolean;merged?:boolean};
export type FieldData=Pick<FieldCrop,'sha256'|'plane'|'channel'|'dtype'|'gray_range'|'pixel'> & {
  width:number;height:number;pages:number;preview:string;corrected?:string;boxes:Instance[];label_tiff:string;estimated_diameter:number;diameter:number;
};
export type ArchiveField={key:string;original:string;name:string;demo?:Modality;params:string;data:FieldData;boxes:Instance[]};
export const gateIds=ref<string[]>([]);
export const activeField=ref('');
export const batchPaused=ref(false),speed=ref('');
export interface FieldCrop {
  key?:string;replicate?:string;instance?:number;aux_mean?:number;aux_integral?:number;
  demo?:boolean;
  source:string;sha256:string;plane:number;channel:string;dtype:string;gray_range:number[];
  x:number;y:number;size:number;edge:boolean;pixel:number|null;index:number
}
export interface CellRecord {audit?:{time:string;action:string;stage:string;notes:string}[];replicate?:string;alignment?:{dx:number;dy:number};joint?:{stage:Stage;max_probability:number;decision?:import("./types").Decision;disagreement:boolean};referenceAdopted?:boolean;policyAdopted?:boolean;field?:FieldCrop;group?:string;pairId?:string;checked?:boolean;disposition?:'unknown'|'excluded';id:string;name:string;image:string;result:Result|null;error:string|null;reference?:Stage;exampleId?:string;modality?:Modality;reviewed:boolean;manualStage:Stage|'';notes:string;pixelSize:number|null;created:string;history?:{result:Result;recorded:string;manualStage?:Stage|'';reviewed?:boolean;disposition?:'unknown'|'excluded';notes?:string}[]}
export const session=reactive({version:2,fields:[] as ArchiveField[],name:'未命名项目',samples:[] as CellRecord[],activeId:'',fluorescenceActiveId:'',batchIds:[] as string[],settings:{} as Record<string,unknown>,updated:''});
export const recordModality = (sample: CellRecord): Modality => sample.modality === 'fluorescence' ? 'fluorescence' : 'brightfield';
function activeKey(modality: Modality) { return modality === 'fluorescence' ? 'fluorescenceActiveId' : 'activeId'; }
export function activeSample(modality: Modality) {
  return session.samples.find(sample => recordModality(sample) === modality && sample.id === session[activeKey(modality)]);
}
export function selectSample(sample: CellRecord) { session[activeKey(recordModality(sample))] = sample.id; }
export const saveStatus=ref('正在恢复项目…'),storageError=ref(''),batchBusy=ref(false),batchProgress=ref(0),batchNotice=ref('');
const pendingReads = ref(0);
const processing = reactive(new Set<string>());
export const preparingField=ref(false);
export const projectBusy = computed(() => preparingField.value || batchBusy.value || pendingReads.value > 0 || processing.size > 0);
export const health=ref<{model_ready:boolean;model_version:string|null;fluorescence_ready?:boolean;fluorescence_version?:string|null}|null>(null),metrics=ref<any>(null);
export const examples = reactive<Record<Modality,SampleExample[]>>({brightfield:[],fluorescence:[]});
const fluorescenceReport = ref<any>(null);
let ready=false,saveTimer:ReturnType<typeof setTimeout>,controller:AbortController|null=null;
function database(){return new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open('cellcyclelab',1);req.onupgradeneeded=()=>req.result.createObjectStore('projects');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function storage(write=false){const db=await database();return new Promise<any>((resolve,reject)=>{const tx=db.transaction('projects',write?'readwrite':'readonly');let result:any;const req=write?tx.objectStore('projects').put(JSON.parse(JSON.stringify(session)),'current'):tx.objectStore('projects').get('current');req.onsuccess=()=>result=req.result;tx.oncomplete=()=>{db.close();resolve(result);};tx.onerror=()=>{db.close();reject(tx.error);};});}
export function validProject(data:any){return data?.version===2&&(!data.fields||(Array.isArray(data.fields)&&data.fields.every((f:ArchiveField)=>typeof f?.original==='string'&&f.original.startsWith('data:')&&typeof f.params==='string'&&Array.isArray(f.boxes)&&f.data?.preview?.startsWith('data:image/png;')&&f.data.width>0&&f.data.height>0)))&&Array.isArray(data.samples)&&Array.isArray(data.batchIds)&&typeof data.settings==='object'&&data.samples.every((s:any)=>typeof s.id==='string'&&(!s.group||typeof s.group==='string')&&(!s.pairId||typeof s.pairId==='string')&&(!s.disposition||['unknown','excluded'].includes(s.disposition))&&typeof s.name==='string'&&typeof s.image==='string'&&/^data:image\//.test(s.image)&&(!s.reference||stages.includes(s.reference))&&(!s.manualStage||stages.includes(s.manualStage))&&(!s.result||(s.result.image_size?.width>0&&Array.isArray(s.result.contour)&&s.result.features&&s.result.render_params&&(!s.result.prediction||stages.includes(s.result.prediction.stage)))));}
export function assignProject(data:any){session.version=2;session.fields=data.fields||[];activeField.value="";gateIds.value=[];session.name=String(data.name||'未命名项目').slice(0,120);session.samples=data.samples;for(const row of data.samples) if(row.result)markRaw(row.result);for(const s of session.samples){s.checked ??= s.reviewed;if(!s.manualStage && !s.disposition) s.reviewed=false;}for(const sample of session.samples)if(!sample.result&&!sample.error)sample.error='上次处理已中断，可重试';session.activeId=typeof data.activeId==='string'?data.activeId:'';session.fluorescenceActiveId=typeof data.fluorescenceActiveId==='string'?data.fluorescenceActiveId:'';session.batchIds=data.batchIds.filter((id:unknown)=>typeof id==='string');session.settings=data.settings||{};session.updated=String(data.updated||'');batchProgress.value=session.samples.filter(s=>session.batchIds.includes(s.id)&&(s.result||s.error)).length;}
// The teaching tab never reads or writes the user's current project.
async function loadStarter(){
  const response=await fetch(starterAsset);
  if(!response.ok)throw Error('无法读取内置项目，请检查安装文件。');
  const data=await response.json();
  if(!validProject(data)||data.settings.starter!=='BBBC048')throw Error('示例项目格式不正确。');
  return data;
}
function loadGallery(rows:CellRecord[],channel:Modality){
  examples[channel]=rows.filter(s=>recordModality(s)===channel&&s.exampleId&&s.reference)
    .map(s=>({id:s.exampleId!,file:s.name,reference_stage:s.reference!,src:s.image}));
}
export async function initializeSession(){
  if(starterMode){
    saveStatus.value='示例副本 · 刷新重置';
    const data=await loadStarter();
    assignProject(data);
    loadGallery(data.samples,'brightfield');
    loadGallery(data.samples,'fluorescence');
    return;
  }
  try{const saved=await storage();if(saved&&validProject(saved))assignProject(saved);saveStatus.value=saved?'已恢复本地项目':'自动保存在此浏览器';}catch{saveStatus.value='自动保存不可用';storageError.value='浏览器未允许本地存储，请导出项目文件保存工作。';}ready=true;}
export async function saveProject(){if(starterMode)return;try{await storage(true);saveStatus.value='已保存到此浏览器';storageError.value='';}catch{saveStatus.value='保存失败';storageError.value='本地空间不足或存储被禁用，请导出项目文件。';}}
// Do not walk all contours on each upload. Save on completion, with periodic checkpoints.
watch(()=>batchBusy.value ? null : [session.fields,session.name,session.samples,session.activeId,session.fluorescenceActiveId,session.batchIds,session.settings],()=>{
  if(starterMode){if(!batchBusy.value)session.updated=new Date().toISOString();return;}
  if(!ready)return;
  if(batchBusy.value){clearTimeout(saveTimer);saveStatus.value='批量处理中…';return;}
  session.updated=new Date().toISOString();saveStatus.value='正在保存…';clearTimeout(saveTimer);saveTimer=setTimeout(saveProject,600);},{deep:true});
export function projectFile(){textFile(JSON.stringify(session,null,2),`${session.name||'CellCycleLab'}.cellcycle.json`,'application/json');}
export async function importProject(file:File){if(file.size>250*1024*1024)throw new Error('项目文件超过 250 MB');const data=file.name.toLowerCase().endsWith('.celllab')?await unpack(file):JSON.parse(await file.text());if(!validProject(data))throw new Error('不是有效的 CellCycleLab v2 项目文件');if(projectBusy.value)throw new Error('请等待分析完成后再打开项目');assignProject(data);await saveProject();}
export async function refreshServices(){
  const [status, brightfield, fluorescent] = await Promise.allSettled([api('health'), api('samples'), api('fluorescence/info')]);
  health.value = status.status === 'fulfilled' ? status.value : null;
  if (!starterMode && brightfield.status === 'fulfilled') examples.brightfield = brightfield.value;
  if (fluorescent.status === 'fulfilled') {
    if(!starterMode)examples.fluorescence = fluorescent.value.examples;
    fluorescenceReport.value = fluorescent.value.report;
  }
  if(!examples.brightfield.length||!examples.fluorescence.length){
    try{
      const data=await loadStarter();
      for(const mode of ['brightfield','fluorescence'] as const)if(!examples[mode].length)loadGallery(data.samples,mode);
    }catch{notify('未能加载内置样本，仍可分析自己的图像。','warning')}
  }
  if (health.value?.model_ready) try { metrics.value = await api('model-metrics'); } catch { metrics.value = null; }
}
export const dataUrl=(file:Blob)=>new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(file);});
export async function addFile(file: File, reference?: Stage, exampleId?: string, modality: Modality = 'brightfield') {
  if (file.size > 10 * 1024 * 1024) throw new Error('每张图像最大 10 MB');
  pendingReads.value++;
  try {
    const item: CellRecord = {
      id: crypto.randomUUID(), name: file.name, image: await dataUrl(file), result: null, error: null,
      reference, exampleId, modality, reviewed: false, manualStage: '', notes: '', pixelSize: null, created: new Date().toISOString(),
    };
    session.samples.push(item);
    return session.samples[session.samples.length - 1];
  } finally {
    pendingReads.value--;
  }
}

export async function analyzeRecord(item: CellRecord, settings?: {threshold?: number; polarity?: string; contour?: number[][]; contours?: number[][][]}, signal?: AbortSignal) {
  if (processing.has(item.id)) throw new Error('此样本正在分析');
  processing.add(item.id);
  try {
    const blob = await (await fetch(item.image, { signal })).blob();
    const form = new FormData();
    form.append('file', blob, item.name);
    if (settings?.threshold !== undefined) form.append('threshold', String(settings.threshold));
    const modality = recordModality(item);
    if (modality === 'fluorescence') {
      if (settings?.contours) form.append('contours', JSON.stringify(settings.contours));
    } else {
      if (settings?.polarity) form.append('polarity', settings.polarity);
      if (settings?.contour) form.append('contour', JSON.stringify(settings.contour));
    }
    item.error = null;
    const response = await api(imaging[modality].predictionEndpoint, { method: 'POST', body: form, signal });
    const next = modality === 'fluorescence' ? fluorescenceResult(response) : response as Result;
    if (item.field?.aux_mean!=null)Object.assign(next.features,{aux_mean:item.field.aux_mean,aux_integral:item.field.aux_integral});
    delete item.joint;
    const partner=mate(item);if(partner)delete partner.joint;
    if (item.result) {
      item.history ??= [];
      item.history.push({ manualStage:item.manualStage, reviewed:item.reviewed, disposition:item.disposition, notes:item.notes, result: JSON.parse(JSON.stringify(item.result)), recorded: new Date().toISOString() });
      if (item.history.length > 10) item.history.splice(1, 1);
    }
    if (item.field || next.image_size.width!==66 || next.image_size.height!==66) {
      const reason=item.field?'由视野裁剪并缩放，未验证该成像条件':'非训练尺寸，请核对图像来源';
      next.quality.status='warning';
      next.quality.warnings.push(reason);
      if(next.prediction){
        next.prediction.uncertain=true;
        next.prediction.accepted=false;
        next.prediction.review_reasons=[reason,...(next.prediction.review_reasons||[])];
      }
    }
    if(next.applicability?.status==='analyzable'&&next.quality.warnings.length){
      next.applicability.status='review_recommended';
      next.applicability.reasons.push(...next.quality.warnings);
    }
    item.result = markRaw(next);
    const other=mate(item);
    if(other?.policyAdopted && !policyAllows(other))delete other.policyAdopted;
    resetReview(item);
  } catch (error) {
    item.error = (error as Error).name === 'AbortError' ? '已取消，可重新处理' : (error as Error).message;
  } finally {
    processing.delete(item.id);
  }
}
export function restoreMeasurement(item:CellRecord,index:number){const previous=item.history?.[index];if(!previous)return;const result=JSON.parse(JSON.stringify(previous.result));if(item.result)item.history!.push({result:JSON.parse(JSON.stringify(item.result)),recorded:new Date().toISOString()});item.result=result;resetReview(item);item.error=null;}

function resetReview(item: CellRecord) {
  delete item.referenceAdopted;
  delete item.policyAdopted;
  item.reviewed = false;
  item.checked = false;
  item.manualStage = '';
  delete item.disposition;
}
// Model-only views must not promote an uncertain mitotic substage to a final call.
export function predictedLabel(item: CellRecord, four=false) {
  const result=item.result;
  const p=result?.prediction;
  if(item.error||!p||['rejected','out_of_domain'].includes(result?.applicability?.status||''))return '';
  if(four)return p.decision?.coarse||Object.entries(p.four_phase_summary).sort((a,b)=>b[1]-a[1])[0]?.[0]||'';
  return p.decision?.fallback?'M':p.stage;
}
export function finalStage(item: CellRecord) {
  if(item.referenceAdopted && item.exampleId && item.reference && item.result && !item.reviewed && !item.error && !item.disposition)return item.reference;
  if(item.policyAdopted && !item.reviewed && !item.error && !item.disposition && policyAllows(item)) return item.result?.prediction?.stage || '';
  return item.reviewed && !!item.result && !item.error && !item.disposition && item.manualStage || '';
}
export function outcome(item: CellRecord) {
  if (item.error) return '处理失败';
  if (!item.result) return '等待处理';
  if (item.reviewed && item.disposition) return item.disposition === 'excluded' ? '已排除' : '无法判断';
  const stage = finalStage(item);
  if (!stage) return '待审核';
  if (item.referenceAdopted && !item.reviewed) return '示例参考';
  if (item.policyAdopted && !item.reviewed) return '策略采用';
  return item.result.prediction ? (stage === item.result.prediction.stage ? '已确认' : '已改判') : '人工标注';
}
export function testEvidence(item: CellRecord) {
  const stage = item.result?.prediction?.stage;
  const version = item.result?.model_info?.version;
  if (!stage || !version) return;
  if (recordModality(item) === 'fluorescence') {
    const report = fluorescenceReport.value;
    if (report?.version === version) return report.test?.classes?.[stage];
  } else {
    const report = metrics.value;
    if (report?.metadata?.version === version) return report.models?.[report.selected_model]?.test?.seven?.per_class?.[stage];
  }
}
const pairMap=computed(()=>new Map(session.samples.filter(s=>s.pairId).map(s=>[s.pairId+recordModality(s),s])));
export function mate(item: CellRecord) {
  if (item.pairId) return pairMap.value.get(item.pairId+(recordModality(item)==='brightfield'?'fluorescence':'brightfield'));
}
export function pairStatus(item: CellRecord) {
  const other = mate(item);
  if (!other) return item.pairId ? '缺少配对' : '';
  const a = item.result?.prediction, b = other.result?.prediction;
  if (item.error || other.error || !a || !b) return '配对未完成';
  return a.stage === b.stage ? '预测一致' : '预测分歧';
}
export function requiresReview(item:CellRecord){return !!(item.field||pairStatus(item)==='预测分歧'||item.error||!item.result?.prediction||item.reference&&item.reference!==item.result.prediction.stage||item.result.prediction.uncertain||item.result.quality.status!=='ok');}
export function conflict(item:CellRecord){return !!(item.reference&&item.result?.prediction&&item.reference!==item.result.prediction.stage);}

export function canAdopt(s:CellRecord){
  const version=recordModality(s)==='brightfield'?health.value?.model_version:health.value?.fluorescence_version;
  return !!version && s.result?.model_info?.version===version && !s.checked && !s.notes &&
    !s.manualStage && !s.reviewed && !s.disposition && !s.policyAdopted && policyAllows(s);
}
function policyAllows(s:CellRecord){
  const r=s.result, p=r?.prediction;
  return !!((!r?.applicability||r.applicability.status==='analyzable') && !p?.decision?.fallback && p?.accepted && !p.uncertain && !p.review_reasons?.length &&
    r?.quality?.status==='ok' && !r.quality.warnings?.length && !s.exampleId && !s.field && !s.error &&
    !conflict(s) && (!s.pairId || pairStatus(s)==='预测一致') && ['G1','S','G2'].includes(p.stage));
}

export type LocalHead={mean?:number[];scale?:number[];width?:number;temperature?:number;classes?:string[];version:string;coef:number[][];bias:number[];n:number;counts:number[];digests:string[];sources:string[];macro_f1:number|null;base_f1:number|null};
export function localHead(mode:Modality){
  return session.settings['head_'+mode] as LocalHead|undefined;
}
export function localCandidate(item:CellRecord){
  const head=localHead(recordModality(item)),r=item.result;
  if(['rejected','out_of_domain'].includes(r?.applicability?.status||'')||!r?.prediction||!head||item.error||head.version!==r.model_info?.version||![4,7].includes(head.coef?.length))return;
  const digest=r.image_sha256||'';
  if(head.digests.includes(digest)||head.sources.includes(item.field?.sha256||digest))return '同源训练样本 · 不评分';
  const scores=stages.map(k=>r.prediction!.probabilities[k]);
  if(head.coef.length===4)scores.splice(3,4,scores.slice(3).reduce((a,b)=>a+b,0));
  const values=scores.map(n=>Math.log(Math.max(n,1e-6)));
  if(head.width){
    if(r.feature_vector?.length!==head.width)return;
    values.push(...r.feature_vector);
  }
  if(head.mean&&head.scale)values.forEach((v,j)=>values[j]=(v-head.mean![j])/head.scale![j]);
  const z=head.coef.map((row,i)=>row.reduce((sum,c,j)=>sum+c*values[j],head.bias[i])/(head.temperature||1));
  const confidence=1/z.reduce((sum,v)=>sum+Math.exp(v-Math.max(...z)),0);
  return (head.classes??stages)[z.indexOf(Math.max(...z))]+(head.temperature?' · '+(confidence*100).toFixed(1)+'%':'');
}

export type ImportMode = Modality | 'paired';
function planBatch(files: File[], mode: ImportMode) {
  const pairs = new Map<string, {id:string; channels:Set<Modality>}>();
  const plan = files.map(file => {
    if (file.size > 10 * 1024 * 1024) throw new Error(file.name + ' 超过 10 MB，请移除后重新选择');
    if (mode !== 'paired') return {file, modality:mode, pairId:undefined};
    const match = /^(.+?)[_.-]ch([34])(?:\.ome)?\.(?:png|jpe?g|tiff?)$/i.exec(file.name);
    if (!match) throw new Error(file.name + ' 无法配对。请使用 编号_Ch3 和 编号_Ch4，扩展名可不同。');
    const key = match[1];
    const pair = pairs.get(key) ?? {id:crypto.randomUUID(), channels:new Set<Modality>()};
    const modality: Modality = match[2] === '3' ? 'brightfield' : 'fluorescence';
    if (pair.channels.has(modality)) throw new Error(key + ' 存在重复通道，请检查文件名');
    pair.channels.add(modality);
    pairs.set(key, pair);
    return {file, modality, pairId:pair.id};
  });
  for (const [key,pair] of pairs) if (pair.channels.size !== 2)
    throw new Error(key + ' 缺少 ' + (pair.channels.has('brightfield') ? 'Ch4 荧光图' : 'Ch3 明场图') + '，本次未导入');
  return plan;
}

export async function runBatch(files:File[], mode:ImportMode='brightfield', group='', crops:FieldCrop[]=[],replicate='') {
  if (batchBusy.value || (preparingField.value&&!crops.length)) return;
  batchBusy.value=true;
  batchProgress.value=session.samples.filter(s=>session.batchIds.includes(s.id)&&(s.result||s.error)).length;
  batchNotice.value='';
  controller=new AbortController();
  const queue:CellRecord[]=[];
  try {
    if(files.length>5000) throw new Error('一次最多导入 5000 张，请分批导入');
    for(const {file,modality,pairId} of planBatch(files,mode)){
      const item=await addFile(file,undefined,undefined,modality);
      item.group=group.trim();
      item.field=crops[queue.length];item.replicate=item.field?.replicate||replicate;
      if(item.field?.demo)item.exampleId="field-"+item.id;
      if(item.field?.pixel) item.pixelSize=item.field.pixel*item.field.size/66;
      item.pairId=pairId;
      session.batchIds.push(item.id);
      queue.push(item);
    }
    await saveProject();
    await processQueue(queue,controller.signal);
  }catch(e){
    batchNotice.value=(e as Error).message;
    for(const item of queue) if (!item.result && !item.error) item.error='导入中断，可重试';
  }finally{batchBusy.value=false;controller=null;}
}
export function cancelBatch(){controller?.abort();batchNotice.value='已取消剩余任务，完成的结果已保留';}
async function processQueue(queue:CellRecord[],signal:AbortSignal){
  let index=0,done=0,start=performance.now();
  batchPaused.value=false;speed.value='';
  await Promise.all(Array.from({length:4},async()=>{
    while(index<queue.length){
      while(batchPaused.value&&!signal.aborted)await new Promise(r=>setTimeout(r,150));
      const item=queue[index++];if(!item)break;
      if(signal.aborted)item.error='未处理：任务已取消，可重试';
      else await analyzeRecord(item,undefined,signal);
      batchProgress.value++;
      const rate=++done*1000/(performance.now()-start);
      speed.value=rate.toFixed(1)+' 张/秒 · 约 '+Math.ceil((queue.length-done)/rate)+' 秒';
      if(done%32===0&&!signal.aborted)await saveProject();
    }
  }));
  batchPaused.value=false;
  await saveProject();
}
export async function retryBatch(interruptedOnly=false){
  if(batchBusy.value)return;
  batchBusy.value=true;controller=new AbortController();
  const rows=session.samples.filter(s=>session.batchIds.includes(s.id));
  const queue=rows.filter(s=>s.error&&(!interruptedOnly||s.error.includes('上次处理已中断')));
  batchProgress.value=rows.length-queue.length;
  try{await processQueue(queue,controller.signal)}finally{batchBusy.value=false;controller=null;}
}
export function clearBatch(){if(batchBusy.value)return;session.batchIds=[];batchProgress.value=0;}
export function newProject(){if(projectBusy.value)throw new Error('请等待分析完成后再新建项目');session.samples=[];session.fields=[];gateIds.value=[];activeField.value="";session.batchIds=[];session.activeId='';session.fluorescenceActiveId='';session.name='未命名项目';session.settings={};batchProgress.value=0;batchNotice.value='';}
export async function removeSample(item: CellRecord) {
  if (projectBusy.value) return;
  if (!await confirmAction('删除样本', `从当前项目中删除「${item.name}」及其分析历史和审核记录。`, '删除样本')) return;
  if (projectBusy.value) {
    notify('请等待分析完成后再删除样本。', 'warning');
    return;
  }
  const index = session.samples.findIndex(sample => sample.id === item.id);
  if (index < 0) return;
  const other=mate(item);
  if(other)delete other.policyAdopted;
  session.samples.splice(index, 1);
  session.batchIds = session.batchIds.filter(id => id !== item.id);
  batchProgress.value = session.samples.filter(sample => session.batchIds.includes(sample.id) && (sample.result || sample.error)).length;
  const modality = recordModality(item);
  const key = activeKey(modality);
  if (session[key] === item.id) session[key] = session.samples.filter(sample => recordModality(sample) === modality).at(-1)?.id ?? '';
  notify('样本已删除。');
}
function csvCell(v:unknown){let s=String(v??'');if(/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
export function fullCsv(items:CellRecord[]){const features=[...new Set(items.flatMap(s=>Object.keys(s.result?.features||{})))];const headings=['sample','modality','field','field_sha256','plane','channel','x','y','side_px','source_um_per_px','group','replicate','applicability','pair_id','pair_status','review_status','final_stage','reference_stage','predicted_stage','max_probability','reviewed','manual_stage','quality','error','image_sha256','model_name','model_version','notes',...features,...stages.map(s=>'p_'+s),'p4_G1','p4_S','p4_G2','p4_M'];const rows=items.map(s=>[s.name,recordModality(s),s.field?.source,s.field?.sha256,s.field?.plane,s.field?.channel,s.field?.x,s.field?.y,s.field?.size,s.field?.pixel,s.group,s.replicate,s.result?.applicability?.status,s.pairId,pairStatus(s),outcome(s),finalStage(s),s.reference,s.result?.prediction?.stage,s.result?.prediction?.max_probability,s.reviewed,s.manualStage,s.result?.quality.status,s.error,s.result?.image_sha256,s.result?.model_info?.name,s.result?.model_info?.version,s.notes,...features.map(f=>s.result?.features[f]),...stages.map(k=>s.result?.prediction?.probabilities[k]),...['G1','S','G2','M'].map(k=>s.result?.prediction?.four_phase_summary[k])]);return '\ufeff'+[headings,...rows].map(r=>r.map(csvCell).join(',')).join('\r\n');}
export function exportCsv(items:CellRecord[]){textFile(fullCsv(items),'CellCycleLab-full-results.csv','text/csv;charset=utf-8');}
export async function exportBundle(options?:RenderOptions){const files:Record<string,Uint8Array>={};files['project.cellcycle.json']=strToU8(JSON.stringify(session,null,2));files['features-and-predictions.csv']=strToU8(fullCsv(session.samples));files['render-settings.json']=strToU8(JSON.stringify(options||session.settings,null,2));files['model-evaluation.json']=strToU8(JSON.stringify(metrics.value,null,2));if(fluorescenceReport.value)files['fluorescence-evaluation.json']=strToU8(JSON.stringify(fluorescenceReport.value,null,2));for(let i=0;i<session.samples.length;i++){const s=session.samples[i];files[`samples/${i+1}/input-image`+(s.image.startsWith('data:image/png')?'.png':s.image.startsWith('data:image/jpeg')?'.jpg':'.tiff')]=new Uint8Array(await(await fetch(s.image)).arrayBuffer());files[`samples/${i+1}/analysis.json`]=strToU8(JSON.stringify(s,null,2));}
files['README.txt']=strToU8('CellCycleLab reproducible result bundle\nPolicy decisions use review_status and final_stage but keep reviewed=false. Raw model predictions, reference labels and human annotations are separate. image_sha256 identifies original bytes. Three-dimensional structures are illustrative, not reconstructed. Any BBBC048 images retain Andrew Filby CC BY-NC-SA 3.0 licensing. Manual segmentation or spatial calibration does not retrain the model.');
const zip=zipSync(files,{level:3});const bytes=new Uint8Array(zip.length);bytes.set(zip);const url=URL.createObjectURL(new Blob([bytes],{type:'application/zip'}));const a=document.createElement('a');a.href=url;a.download='CellCycleLab-results.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}

// Greedy diversity sampling among uncertain candidates. Distances are channel-specific.
export function priorityRows(rows:CellRecord[]){
  const seen=new Set<string>();
  const pool=rows.flatMap(r=>{
    const p=r.result?.prediction,key=r.result?.image_sha256||r.id;
    if(!p||seen.has(key)||['out_of_domain','rejected'].includes(r.result?.applicability?.status||''))return [];
    seen.add(key);
    const values=Object.values(p.probabilities);
    return [{r,x:r.result?.feature_vector||values,h:-values.reduce((a,b)=>a+b*Math.log(Math.max(b,1e-10)),0)/Math.log(7),d:1}];
  }).sort((a,b)=>b.h-a.h).slice(0,250);
  for(const width of new Set(pool.map(p=>p.x.length))){
    const part=pool.filter(p=>p.x.length===width);
    const scale=Array.from({length:width},(_,i)=>{
      const m=part.reduce((a,p)=>a+p.x[i],0)/part.length;
      return Math.sqrt(part.reduce((a,p)=>a+(p.x[i]-m)**2,0)/part.length)||1;
    });
    for(const p of part)p.x=p.x.map((x,i)=>x/scale[i]);
  }
  const chosen:CellRecord[]=[];
  while(pool.length&&chosen.length<12){
    pool.sort((a,b)=>b.h-a.h+.45*(b.d-a.d));
    const first=pool.shift()!;chosen.push(first.r);
    for(const p of pool)if(first.x.length===p.x.length&&recordModality(p.r)===recordModality(first.r))
      p.d=Math.min(p.d,Math.sqrt(p.x.reduce((s,v,i)=>s+(v-first.x[i])**2,0)/p.x.length));
  }
  return chosen;
}
