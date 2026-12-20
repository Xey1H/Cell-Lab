<script setup lang="ts">
import {ref,computed,onMounted,onBeforeUnmount,onActivated,onDeactivated,watch,nextTick} from 'vue';
import {useRoute,useRouter} from 'vue-router';
import {Atom,Upload,ChevronRight,ChevronLeft,RotateCcw,Rotate3D,Maximize,Tags,Play,Pause,Eye,EyeOff,Download,Layers,SlidersHorizontal,Image as ImageIcon,PanelLeftClose,PanelLeftOpen,Info,LoaderCircle,AlertTriangle,Search,Columns2,Focus,Expand,Minimize2,Plus,Minus,Sparkles,ArrowUpRight,Trash2} from 'lucide-vue-next';
import CellViewport from './CellViewport.vue';import CellIllustration from './CellIllustration.vue';import EvidencePanel from './EvidencePanel.vue';
import {stages,type Stage,type RenderOptions,type Modality,type SampleExample} from '../types';import {biology,defaultLayers} from '../renderer/stages';import {api,download,textFile,serializeSvg,svgPng} from '../services';
import {session,activeSample,health,examples as sampleLibraries,addFile,analyzeRecord,conflict,requiresReview,exportBundle,restoreMeasurement,projectBusy,removeSample,recordModality,selectSample} from '../session';
import { useFileDrop } from '../fileDrop';
import { confirmAction,notify } from '../feedback';
import { featureLabels, keyFeatures, fluorescenceFeatures } from '../metrics';
import { imaging, measureFluorescenceContours, resultContours } from '../imaging';

const props = withDefaults(defineProps<{modality?: Modality}>(), {modality:'brightfield'});
const isFluorescence = computed(() => props.modality === 'fluorescence');
const profile = computed(() => imaging[props.modality]);
const active = computed(() => activeSample(props.modality));
const examples = computed(() => sampleLibraries[props.modality]);
const modelReady = computed(() => isFluorescence.value ? health.value?.fluorescence_ready : health.value?.model_ready);
const modelVersion = computed(() => isFluorescence.value ? health.value?.fluorescence_version : health.value?.model_version);
const visibleFeatures = computed(() => isFluorescence.value ? fluorescenceFeatures : keyFeatures);
const settingsKey = computed(() => isFluorescence.value ? 'fluorescenceRender' : 'render');
const sampleUrl = (example: SampleExample) => example.src||'/api/' + profile.value.samplesEndpoint + '/' + encodeURIComponent(example.file);
const route = useRoute();
import { predictedLabel,starterMode,incomingField,localCandidate, mate, testEvidence, finalStage, pairStatus, outcome } from '../session';
import ReviewActions from './ReviewActions.vue';
import ReferenceMatch from './ReferenceMatch.vue';
const router = useRouter();
const partner = computed(()=>active.value && mate(active.value));
const validation = computed(()=>active.value && testEvidence(active.value));
function showPartner(){
  if(partner.value)selectSample(partner.value);
  router.push({path:'/studio',query:isFluorescence.value?{}:{channel:'fluorescence'}});
}
// Preserve bookmarks from the original brightfield workspace.
const params = new URLSearchParams(isFluorescence.value ? '' : location.search);
for (const key of ['sample','view','stage','mode']) {
  const value = route.query[key];
  if (typeof value === 'string') params.set(key, value);
}
const previewOnly = ref(params.has('stage'));
const showDiagram=computed(()=>!!result.value||previewOnly.value);
const views = {'3d':'3D 细胞示意','2d':'2D 细胞插图',original:'原图与轮廓'} as const;
type View = keyof typeof views;
const initialView = params.get('view') as View;
const stage=ref<Stage>(stages.includes(params.get('stage') as Stage)?params.get('stage') as Stage:'G1'),view=ref<View>(
  Object.keys(views).includes(initialView) ? initialView : isFluorescence.value && !previewOnly.value ? 'original' : '3d',
),tab=ref('analysis');
const diagramView = ref<Exclude<View, 'original'>>(initialView === '2d' ? '2d' : '3d');
const visibleDiagram = computed(() => showDiagram.value && view.value !== 'original');
const layers=ref(defaultLayers()),membrane=ref(.16),nucleus=ref(.13),rotate=ref(false),motion=ref(false),labels=ref(false),fluorescent=ref(params.get('mode')==='fluorescence'),highlight=ref('');
const sidebar=ref(innerWidth>1000),inspectorOpen=ref(false),busy=ref(false),query=ref(''),evidence=ref(true),panelWidth=ref(336),presentation=ref(false),cameraPreset=ref<'perspective'|'front'|'side'|'top'>('perspective');
const webglReady = ref(false), drawOnOpen = ref(false), reviewForm = ref<HTMLElement>();
const originalView = ref<HTMLElement>();
const idle = computed(() => !active.value && !visibleDiagram.value && !busy.value);
const layersAvailable = computed(() => visibleDiagram.value && (view.value === '2d' || webglReady.value));
const compactViewport = ref(matchMedia('(max-width: 760px)').matches);
const dockEvidence = computed(() => evidence.value && !!active.value && visibleDiagram.value && !presentation.value && !compactViewport.value);
const result=computed(()=>active.value?.result);
watch(layersAvailable, available => { if (!available && tab.value === 'layers') tab.value = 'analysis'; });
const upload=ref<HTMLInputElement>(),viewport=ref<InstanceType<typeof CellViewport>>(),viewportArea=ref<HTMLElement>(),illustration=ref<HTMLElement>();
const background=ref('transparent'),resolution=ref(1920),playing=ref(false);let timer:ReturnType<typeof setInterval>|undefined;
const info=computed(()=>biology[stage.value]);const pred=computed(()=>result.value?.prediction);const measured=computed(()=>result.value?.features);
const conflictWarning=computed(()=>active.value&&conflict(active.value));
const pendingReview = computed(() => !busy.value && !!active.value && requiresReview(active.value) && !active.value.reviewed && !active.value.referenceAdopted);
const starterExamples = computed(() => ['G1','Metaphase','Telophase']
  .map(stage => examples.value.find(s => s.reference_stage === stage))
  .filter((s): s is SampleExample => !!s));
const reviewDetails = computed(() => [...new Set([...(pred.value?.review_reasons ?? []), ...(result.value?.quality.warnings ?? [])])]);
const topCandidates = computed(() => {
  if(outside.value)return [];
  const prediction = pred.value;
  return prediction
    ? stages.map(stage => ({stage, probability:prediction.probabilities[stage]})).sort((a,b) => b.probability-a.probability).slice(0,2)
    : [];
});
const pairedBrightfield = computed(() => {
  const other=partner.value;
  if (isFluorescence.value && other && !other.error && other.result && result.value &&
      other.result.image_size.width===result.value.image_size.width && other.result.image_size.height===result.value.image_size.height)
    return {id:other.name,file:other.name,src:other.result.preview_png||other.image};
  return isFluorescence.value && active.value?.exampleId
  ? sampleLibraries.brightfield.find(example => example.id === active.value?.exampleId)
  : undefined;
});
const base=ref(false),cut=ref(100),four=ref(false),jointBusy=ref(false);
const gate=computed(()=>result.value?.applicability);
const outside=computed(()=>gate.value?.status==='out_of_domain'||gate.value?.status==='rejected');
watch(outside,v=>{if(v)setView('original')});
const coarse=computed(()=>pred.value?.decision?.fallback||four.value&&pred.value?.decision?.coarse==='M');
const loft=computed(()=>{
  const row=active.value,r=result.value;if(!row||!r)return;
  const other=partner.value?.result;
  const compatible=other&&other.image_size.width===r.image_size.width&&other.image_size.height===r.image_size.height;
  const bf=isFluorescence.value?(compatible?other:null):r;
  const fl=isFluorescence.value?r:(compatible?other:null);
  const delta=(isFluorescence.value?row:partner.value)?.alignment;
  const regions=measureFluorescenceContours(fl)?.regions.map(c=>({...c,x:c.x+(delta?.dx??0),y:c.y+(delta?.dy??0)}));
  return {contour:bf?.contour||[],...r.image_size,image:bf?.preview_png||r.preview_png||row.image,pixel:row.pixelSize,regions};
});
async function joint(){
  const row=active.value,other=partner.value;if(!row||!other)return;
  const [a,b]=isFluorescence.value?[other,row]:[row,other];
  jointBusy.value=true;
  try{
    const body=new FormData();
    body.append('cell_id',a.name.split(/_Ch3/i)[0]||a.pairId!);
    for(const [k,s] of [['bright',a],['signal',b]] as const)body.append(k,await (await fetch(s.image)).blob(),s.name);
    const response=await api('joint',{method:'POST',body});
    if(a.pairId&&a.pairId===b.pairId)a.joint=b.joint=response;
  }catch(e){notify((e as Error).message,'warning')}finally{jointBusy.value=false}
}
async function splitField(){
  const row=active.value;if(!row)return;
  const blob=await (await fetch(row.image)).blob();
  incomingField.value={file:new File([blob],row.name,{type:blob.type}),mode:props.modality};
  await router.push('/field');
}
const options=computed<RenderOptions>(()=>({base:base.value,cut:cut.value,loft:loft.value,stage:stage.value,layers:layers.value,membrane:membrane.value,nucleus:nucleus.value,rotate:rotate.value,motion:motion.value,labels:labels.value,fluorescent:fluorescent.value,highlight:highlight.value,scale:result.value?.render_params.area_scale||1,aspect:result.value?.render_params.aspect_ratio||1,orientation:result.value?.render_params.orientation_rad||0}));
const filtered = computed(() => {
  const term = query.value.trim().toLowerCase();
  return examples.value.filter(s => `${s.id} ${s.reference_stage} ${biology[s.reference_stage].zh}`.toLowerCase().includes(term));
});
const recent=computed(()=>starterMode?[]:session.samples.filter(item => recordModality(item) === props.modality).slice(-8).reverse());
const selectedExample = (example: SampleExample) => active.value?.exampleId === example.id ||
  (!active.value?.exampleId && active.value?.reference === example.reference_stage && active.value?.name === example.file);
const exampleIndex = computed(() => filtered.value.findIndex(selectedExample));
function cameraView(){viewport.value?.fit(cameraPreset.value);}
function setView(next: View) {
  if (next === view.value) return;
  drawOnOpen.value = false;
  webglReady.value = false;
  view.value = next;
  if (next === 'original') {
    presentation.value = false;
    playing.value = false;
  }
  else diagramView.value = next;
}
function openEditor() { setView('original'); drawOnOpen.value = true; }
function toggleEvidence() {
  if (compactViewport.value) setView('original');
  else evidence.value = !evidence.value;
}
function selectLayer(id: string) {
  highlight.value = id && highlight.value !== id ? id : '';
  if (highlight.value) tab.value = 'layers';
}
async function goToReview() {
  tab.value = 'analysis';
  inspectorOpen.value = true;
  await nextTick();
  reviewForm.value?.scrollIntoView({ block: 'nearest' });
  reviewForm.value?.querySelector('select')?.focus({ preventScroll: true });
}
async function showReviewEvidence() {
  if (view.value === 'original') return;
  setView('original');
  await nextTick();
  originalView.value?.focus({ preventScroll: true });
}
function previewStage(next: Stage) {
  previewOnly.value = true;
  stage.value = next;
  if (view.value === 'original') setView(diagramView.value);
}
function step(delta:number){previewStage(stages[(stages.indexOf(stage.value)+delta+7)%7]);}
watch(stage,async()=>{highlight.value='';await nextTick();const track=viewportArea.value?.parentElement?.querySelector('.timeline-stages');const selected=track?.querySelector<HTMLElement>('button.active');if(track&&selected){const center=selected.offsetLeft-(track as HTMLElement).offsetLeft+selected.offsetWidth/2;track.scrollTo({left:center-track.clientWidth/2,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}});
watch(playing, v => {
  clearInterval(timer);
  if (v) {
    if (!visibleDiagram.value) previewStage(stage.value);
    timer = setInterval(() => step(1),4500);
  }
});
watch(() => active.value?.id, (_, previous) => {
  highlight.value = '';
  previewOnly.value = false;
  playing.value = false;
  tab.value = 'analysis';
  if (previous) stage.value = 'G1';
  if (!outside.value&&active.value?.result?.prediction) stage.value = active.value.result.prediction.stage;
  if (isFluorescence.value && (previous || (!params.has('view') && !params.has('stage')))) {
    playing.value = false;
    setView('original');
  }
});
watch(options,({loft,...o})=>{session.settings[settingsKey.value]=o;},{deep:true});
async function analyze(file:File, reference?:Stage, exampleId?:string){
  busy.value = true;
  try {
    if(starterMode&&!exampleId){notify('请在自己的项目中导入图片。','warning');return}
    if(!exampleId){
      if(file.size>64*1024**2)throw Error('文件超过 64 MB，请按视野或平面拆分。');
      const body=new FormData();
      body.append('file',file);
      const {width,height}=await api('image-size',{method:'POST',body});
      if(Math.max(width,height)>160){
        const proceed=await confirmAction('图像较大，先检查视野',width+' × '+height+' px。可直接使用这张图框选细胞，取消后不会上传到样本库。','前往视野分析');
        if(proceed){
          incomingField.value={file,mode:props.modality};
          await router.push('/field');
        }
        return;
      }
    }
    const item = await addFile(file, reference, exampleId, props.modality);
    selectSample(item);
    await analyzeRecord(item);
    if (!outside.value&&item.result?.prediction && active.value?.id === item.id) stage.value = item.result.prediction.stage;
    if (item.error) notify(item.error, 'error');
  } catch (error) {
    notify((error as Error).message, 'error');
  } finally {
    busy.value = false;
  }
}
async function rerun(){
  const item = active.value;
  if (!item || busy.value || projectBusy.value) return;
  busy.value = true;
  try {
    const prior = item.result?.segmentation;
    const polygon = prior?.method === 'manual polygon';
    await analyzeRecord(item, prior?.modified ? {
      threshold: isFluorescence.value && polygon ? undefined : prior.threshold,
      polarity: prior.polarity,
      contour: polygon && !isFluorescence.value ? item.result?.contour : undefined,
      contours: polygon && isFluorescence.value ? prior.input_contours ?? resultContours(item.result) : undefined,
    } : undefined);
    if (item.error) notify(item.error, 'error');
    else {
      if (!outside.value&&item.result?.prediction && active.value?.id === item.id) stage.value = item.result.prediction.stage;
      notify('样本已重新分析。');
    }
  } catch (error) {
    notify((error as Error).message, 'error');
  } finally {
    busy.value = false;
  }
}
async function sample(s: SampleExample) {
  if (busy.value) return;
  const channelSamples = session.samples.filter(item => recordModality(item) === props.modality);
  const existing = channelSamples.find(item => item.exampleId === s.id)
    ?? channelSamples.find(item => !item.exampleId && item.name === s.file && item.reference === s.reference_stage);
  if (existing) {
    existing.exampleId = s.id;
    selectSample(existing);
    if (innerWidth <= 1000) sidebar.value = false;
    return;
  }
  busy.value = true;
  try {
    const response = await fetch(sampleUrl(s));
    if (!response.ok) throw new Error('无法读取示例样本，请重试。');
    if (innerWidth <= 1000) sidebar.value = false;
    await analyze(new File([await response.blob()], s.file, { type: 'image/jpeg' }), s.reference_stage, s.id);
  } catch (error) {
    notify((error as Error).message, 'error');
  } finally {
    busy.value = false;
  }
}
function uploadChanged(e:Event){const f=(e.target as HTMLInputElement).files?.[0];if(f&&!busy.value)void analyze(f);(e.target as HTMLInputElement).value='';}
const { active: dragging, events: dropEvents, reset: resetDrop } = useFileDrop(files => {
  if (busy.value) return;
  if (files.length !== 1) notify('单细胞工作台一次处理一张图。', 'warning');
  else void analyze(files[0]!);
});
function reset(){layers.value=defaultLayers();membrane.value=.16;nucleus.value=.13;highlight.value='';viewport.value?.reset();}
async function full(){try{if(document.fullscreenElement)await document.exitFullscreen();else await viewportArea.value?.requestFullscreen();}catch{notify('浏览器未允许全屏。','warning');}}
async function exportImage(kind:string){try{if(!visibleDiagram.value)return;if(kind==='svg'&&view.value!=='2d'){setView('2d');await nextTick();}if(view.value==='2d'){const svg=illustration.value?.querySelector('svg');if(!svg)throw new Error();const str=serializeSvg(svg,background.value,stage.value);if(kind==='svg')textFile(str,`CellCycleLab-${stage.value}-illustrative.svg`,'image/svg+xml');else download(await svgPng(str,resolution.value),`CellCycleLab-${stage.value}-illustrative.png`);}else{const url=await viewport.value?.png(resolution.value,background.value);if(!url)throw new Error();download(url,`CellCycleLab-${stage.value}-illustrative.png`);}notify('示意图已导出。');}catch{notify('导出失败，请降低分辨率后重试。','error');}}
function exportResult() {
  const record = active.value;
  if (!record?.result) return;
  textFile(JSON.stringify({
    group:record.group, pair_id:record.pairId, pair_status:pairStatus(record), review_status:outcome(record), final_stage:finalStage(record)||null,
    field:record.field, modality: props.modality, reference_stage: record.reference ?? null,
    manual_stage: record.manualStage || null, reviewed: record.reviewed, policy_adopted: !!record.policyAdopted, reference_adopted: !!record.referenceAdopted, notes: record.notes,
    model_version: record.result.model_info?.version ?? null, ...record.result,
    ...(isFluorescence.value ? { fluorescence_signal_geometry: measureFluorescenceContours(record.result) } : {}),
  }, null, 2), `CellCycleLab-${props.modality}-result.json`,'application/json');
  notify('已导出分析结果。');
}
function resizePanel(event:PointerEvent){const start=event.clientX,initial=panelWidth.value;const move=(e:PointerEvent)=>panelWidth.value=Math.max(300,Math.min(460,initial+start-e.clientX));const stop=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',stop);};window.addEventListener('pointermove',move);window.addEventListener('pointerup',stop,{once:true});}
const narrowScreen=matchMedia('(max-width:1000px)');const adaptSidebar=()=>{if(narrowScreen.matches)sidebar.value=false;};
const compactScreen = matchMedia('(max-width: 760px)');
function adaptViewport() { compactViewport.value = compactScreen.matches; }
function keyboard(event: KeyboardEvent) {
  const target = event.target as HTMLElement;
  if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey ||
      document.querySelector('dialog[open]') || target.closest('input,select,textarea,[contenteditable="true"]')) return;
  if (event.key === 'ArrowRight') step(1);
  if (event.key === 'ArrowLeft') step(-1);
  if (event.code === 'Space' && !target.closest('button,a,summary') && !event.repeat) {
    event.preventDefault();
    playing.value = !playing.value;
  }
  if (webglReady.value && event.key.toLowerCase() === 'r') viewport.value?.reset();
  if (webglReady.value && event.key.toLowerCase() === 'f') cameraView();
  if (event.key === 'Escape') { presentation.value=false;inspectorOpen.value=false; }
}
onActivated(()=>window.addEventListener('keydown',keyboard));onDeactivated(()=>{playing.value=false;resetDrop();window.removeEventListener('keydown',keyboard);});
onMounted(async()=>{narrowScreen.addEventListener('change',adaptSidebar);{const saved=session.settings[settingsKey.value] as RenderOptions|undefined;if(saved&&stages.includes(saved.stage)&&Array.isArray(saved.layers)&&saved.layers.length===6){stage.value=saved.stage;layers.value=saved.layers;membrane.value=saved.membrane;nucleus.value=saved.nucleus;}const s=examples.value.find(s=>s.id===params.get('sample'));if(s&&!active.value)await sample(s);else if(pred.value&&!outside.value)stage.value=pred.value.stage;}});
onMounted(() => compactScreen.addEventListener('change', adaptViewport));
onBeforeUnmount(()=>{narrowScreen.removeEventListener('change',adaptSidebar);compactScreen.removeEventListener('change',adaptViewport);clearInterval(timer);window.removeEventListener('keydown',keyboard);});
</script>
<template>
 <main class="workspace" :aria-label="profile.title" :style="{'--inspector-width':panelWidth+'px'}" :class="{idle,'sidebar-collapsed':!sidebar,'inspector-open':inspectorOpen,'presentation-mode':presentation}">
  <input ref="upload" type="file" accept="image/png,image/jpeg,image/tiff,.tif,.tiff" :aria-label="profile.label+'图像文件'" hidden @change="uploadChanged"/>
  <aside v-if="sidebar" class="library panel" :aria-label="profile.library">
   <div class="panel-heading"><span>{{profile.library}}</span><span class="small-mono">{{examples.length.toString().padStart(2,'0')}}</span><button class="drawer-close" aria-label="关闭样本库" @click="sidebar=false">关闭</button></div>
   <div class="library-tools"><button v-if="!starterMode&&(!idle||compactViewport)" class="import-button" :disabled="busy" @click="upload?.click()"><Upload :size="15"/>{{profile.upload}}</button><label class="search"><Search :size="13"/><input v-model="query" type="search" :aria-label="isFluorescence?'搜索荧光案例':'搜索样本'" placeholder="搜索 ID / 阶段"/></label></div>
   <div v-if="recent.length" class="recent-samples">
    <h2>最近处理</h2>
    <div v-for="r in recent" :key="r.id" class="recent-row">
      <button :class="{selected:active?.id===r.id}" :disabled="busy" @click="selectSample(r)">
        <img :src="r.result?.preview_png||r.image" alt=""/><span>{{r.name}}</span>
        <AlertTriangle v-if="(!busy||r.id!==active?.id)&&requiresReview(r)&&!r.reviewed" :size="13"/>
      </button>
      <button class="sample-remove" :aria-label="'删除样本 '+r.name" :disabled="projectBusy||busy" @click="removeSample(r)"><Trash2 :size="14"/></button>
    </div>
   </div><div class="library-caption"><span>BBBC048 示例</span><span>参考阶段</span></div>
   <div class="samples scroll"><button v-for="s in filtered" :key="s.id" class="sample" :class="{selected:selectedExample(s)}" :aria-pressed="selectedExample(s)" :disabled="busy" @click="sample(s)"><img :src="sampleUrl(s)" alt="" loading="lazy"/><div><strong>Cell {{s.id}}</strong><span>{{s.reference_stage}}</span></div><ChevronRight :size="13"/></button><div v-if="!examples.length" class="empty-library"><ImageIcon :size="28"/><p>还没有真实样本</p><span>导入单细胞裁剪图，或准备 BBBC048 {{profile.label}}数据后刷新服务。</span></div><p v-if="examples.length&&!filtered.length" class="muted pad">没有匹配的样本</p></div>
   <div v-if="starterMode" class="library-foot"><Info :size="14"/><span><a href="https://bbbc.broadinstitute.org/BBBC048" target="_blank" rel="noopener">BBBC048 · Andrew Filby</a><br/>CC BY-NC-SA 3.0</span></div>
  </aside>
  <section ref="viewportArea" class="viewport-area studio-viewport" v-on="dropEvents">
    <div class="studio-toolbar">
      <div class="studio-view-row">
   <div class="segmented workspace-channel" role="group" aria-label="成像通道">
     <button :class="{active:!isFluorescence}" :aria-pressed="!isFluorescence" @click="isFluorescence&&showPartner()">明场</button>
     <button :class="{active:isFluorescence}" :aria-pressed="isFluorescence" @click="!isFluorescence&&showPartner()">荧光</button>
   </div>

        <div class="view-switch">
          <button class="icon-only library-toggle" :aria-label="sidebar?'折叠样本库':'展开样本库'" @click="sidebar=!sidebar">
            <PanelLeftClose v-if="sidebar" :size="15"/><PanelLeftOpen v-else :size="15"/>
          </button>
          <template v-if="isFluorescence">
            <button :class="{active:view==='original'}" :aria-pressed="view==='original'" @click="setView('original')">原图与轮廓</button>
            <div class="stage-view-switch" role="group" aria-label="阶段示意">
              <span aria-hidden="true">阶段示意</span>
              <button :class="{active:view==='2d'}" :aria-pressed="view==='2d'" :aria-label="views['2d']" @click="setView('2d')">2D</button>
              <button :class="{active:view==='3d'}" :aria-pressed="view==='3d'" :aria-label="views['3d']" @click="setView('3d')">3D</button>
            </div>
          </template>
          <template v-else>
            <button v-for="(name,key) in views" :key="key" :class="{active:view===key}" :aria-pressed="view===key" @click="setView(key)">{{name}}</button>
          </template>
        </div>
        <div v-if="exampleIndex>=0" class="example-stepper" role="group" aria-label="浏览筛选后的示例">
          <button aria-label="上一示例" title="上一示例" :disabled="busy||exampleIndex===0" @click="sample(filtered[exampleIndex-1])"><ChevronLeft :size="16"/></button>
          <span>Cell {{filtered[exampleIndex].id}}</span><small>{{exampleIndex+1}} / {{filtered.length}}</small>
          <button aria-label="下一示例" title="下一示例" :disabled="busy||exampleIndex===filtered.length-1" @click="sample(filtered[exampleIndex+1])"><ChevronRight :size="16"/></button>
        </div>
        <button v-if="!idle" class="inspector-toggle" :class="{'needs-review':pendingReview}"
                :aria-label="pendingReview?'参数与复核':'参数与图层'" :title="pendingReview?'参数与复核':'参数与图层'"
                @click="inspectorOpen=!inspectorOpen">
          <SlidersHorizontal :size="15"/><span>{{pendingReview?'参数与复核':'参数与图层'}}</span>
        </button>
      </div>
      <div v-if="visibleDiagram" class="studio-control-row">
        <details class="studio-viewtools" :open="!compactViewport">
          <summary><SlidersHorizontal :size="14"/> {{view==='3d'?'观察工具':'插图工具'}}</summary>
          <div class="studio-dock" :aria-label="view==='3d'?'模型观察控制':'插图显示控制'">
            <template v-if="view==='3d'&&webglReady">
              <label>视角 <select v-model="cameraPreset" aria-label="模型视角" @change="cameraView"><option value="perspective">立体</option><option value="front">正面</option><option value="side">侧面</option><option value="top">顶部</option></select></label>
              <button title="缩小模型" aria-label="缩小模型" @click="viewport?.zoom(1.16)"><Minus :size="15"/></button>
              <button title="放大模型" aria-label="放大模型" @click="viewport?.zoom(.86)"><Plus :size="15"/></button>
              <button title="完整显示模型（F）" @click="cameraView"><Focus :size="15"/>适合画布</button>
              <button title="重置视角" aria-label="重置视角" @click="viewport?.reset();cameraPreset='perspective'"><RotateCcw :size="16"/></button>
              <button title="自动旋转" aria-label="自动旋转" :aria-pressed="rotate" :class="{active:rotate}" @click="rotate=!rotate"><Rotate3D :size="16"/></button>
            </template>
            <template v-if="view==='2d'||webglReady">
              <button title="结构标注" aria-label="结构标注" :aria-pressed="labels" :class="{active:labels}" @click="labels=!labels"><Tags :size="16"/></button>
              <div class="studio-render-modes" aria-label="成像模式">
                <button :class="{active:!fluorescent}" :aria-pressed="!fluorescent" @click="fluorescent=false">拟真</button>
                <button :class="{active:fluorescent}" :aria-pressed="fluorescent" @click="fluorescent=true"><Sparkles :size="13"/>模拟荧光</button>
              </div>
              <button title="全屏查看" aria-label="全屏查看" @click="full"><Maximize :size="16"/></button>
            </template>
          </div>
        </details>
        <div class="studio-view-actions">
          <button v-if="active&&!presentation" :class="{active:dockEvidence}" :aria-pressed="dockEvidence" @click="toggleEvidence"><Columns2 :size="14"/>原图与分割</button>
          <button class="presentation-button" :class="{active:presentation}" :aria-pressed="presentation" @click="presentation=!presentation"><Minimize2 v-if="presentation" :size="14"/><Expand v-else :size="14"/>{{presentation?'退出聚焦':'聚焦示意图'}}</button>
        </div>
      </div>
    </div>

    <div class="studio-imaging" :class="{'with-evidence':dockEvidence}">
      <div v-if="dockEvidence" class="studio-evidence-dock scroll">
        <EvidencePanel :comparison="pairedBrightfield" :record="active" @edit="openEditor" @updated="pred&&(stage=pred.stage)"/>
      </div>
      <div class="studio-scene">
        <CellViewport v-if="view==='3d'&&showDiagram" ref="viewport" :options="options" @ready="webglReady=$event" @select="selectLayer" @preset="cameraPreset=$event"/>
        <div v-else-if="view==='2d'&&showDiagram" ref="illustration" class="svg-host">
          <CellIllustration :options="options" :background="background" @select="selectLayer"/>
        </div>
        <section v-else-if="!busy&&!(view==='original'&&active)" class="studio-empty start-guide">
          <div>
            <h2>{{starterMode?'选择一个示例细胞':view==='original'&&!isFluorescence?'暂无原图与轮廓':isFluorescence?'拖入暗背景单细胞荧光图':'拖入明场单细胞裁剪图'}}</h2>
            <div v-if="!starterMode" class="start-drop">
              <button class="primary start-upload" @click="upload?.click()"><Upload :size="16"/>{{profile.upload}}</button>
              <small><RouterLink to="/field">多细胞视野或 16 位 TIFF？前往视野分析 →</RouterLink></small>
            </div>
            <template v-if="starterExamples.length">
              <div class="start-caption">示例 · 参考阶段</div>
              <div class="start-actions">
                <button v-for="s in starterExamples" :key="s.id" :aria-label="s.reference_stage+' 样本'" @click="sample(s)">
                  <img :src="sampleUrl(s)" alt=""/><span>{{biology[s.reference_stage].zh}}<small>{{s.reference_stage}}</small></span><ArrowUpRight :size="14"/>
                </button>
              </div>
            </template>
          </div>
        </section>
        <div v-if="active&&(view==='original'||!compactViewport)" v-show="view==='original'" ref="originalView"
             class="original-host" tabindex="-1" role="region" aria-label="原图与轮廓">
          <section v-if="isFluorescence&&compactViewport&&(topCandidates.length||pendingReview)" class="signal-mobile-review" aria-label="荧光预测与复核">
            <div v-if="topCandidates.length" class="signal-mobile-candidates">
              <span v-for="candidate in topCandidates" :key="candidate.stage">
                {{biology[candidate.stage].zh}} <strong>{{(candidate.probability*100).toFixed(1)}}%</strong>
              </span>
            </div>
            <button v-if="pendingReview||conflictWarning" type="button" class="quiet" @click="goToReview"><AlertTriangle :size="13"/>去审核</button>
            <p v-if="pendingReview&&reviewDetails.length">{{reviewDetails[0]}}</p>
          </section>
          <EvidencePanel large :record="active" :comparison="pairedBrightfield" :start-drawing="drawOnOpen" @updated="pred&&(stage=pred.stage)"/>
        </div>
      </div>
    </div>

    <div v-if="visibleDiagram" class="studio-scene-footer">
      <div class="preview-stage" :class="{manual:pred&&pred.stage!==stage}">
        <span>{{pred&&!outside&&!coarse&&pred.stage===stage?'对应预测':'预览'}}</span><strong>{{info.zh}}</strong><span>{{stage}}</span>
        <button v-if="pred&&!outside&&!coarse&&pred.stage!==stage" @click="stage=pred.stage">返回模型预测 {{pred.stage}}</button>
      </div>
      <p><span class="source-illustrative">Illustrative</span> · 结构示意，非实测重建<span v-if="view==='2d'&&loft?.contour.length"> · 蓝色虚线为实测轮廓</span><span v-if="view==='3d'&&webglReady"> · 拖动旋转 · 滚轮缩放 · 右键平移</span><span v-else-if="view==='2d'"> · 点击结构高亮</span></p>
    </div>
    <div v-if="dragging&&!starterMode" class="file-drop-overlay" role="status"><Upload :size="24"/>松开以上传{{profile.label}}裁剪图</div>
    <div v-if="busy" class="loading-overlay" role="status"><LoaderCircle class="spin" :size="24"/><span>正在测量并预测周期阶段…</span></div>
  </section>
  <aside v-if="!idle" class="inspector panel"><div class="panel-resizer" role="separator" aria-label="调整参数面板宽度" @pointerdown="resizePanel"></div>
   <button class="drawer-close inspector-close" @click="inspectorOpen=false">关闭参数面板</button>
   <div v-if="busy" class="prediction-summary" role="status">正在分析{{profile.label}}图像…</div>
   <div v-else-if="!pred&&!visibleDiagram" class="prediction-summary">
     <div class="summary-source">阶段识别结果</div>
     <button v-if="active?.error&&!starterMode" class="secondary" @click="splitField">转视野分析 · 拆分或检查通道</button>
     <h1>{{active?.error||gate?.status==='rejected'?'图像不合格':'暂无阶段预测'}}</h1>
     <p class="model-caption">{{active?.error || (gate?.status==='rejected'?gate.reasons.join(' · '):result?'已保留测量，当前模型不可用。':'等待分析。')}}</p>
   </div>
   <div v-else class="prediction-summary">
     <div class="summary-source"><span>{{pred&&active?outcome(active)+' '+finalStage(active):'阶段结构示意'}}</span><span v-if="pred" class="source-predicted">{{active?.reviewed?'原预测':'预测'}} · Predicted</span></div>
     <div class="prediction-title">
       <div><h1>{{outside?'仅保留实测':coarse?'分裂期 M':pred?biology[pred.stage].zh:info.zh}}</h1><div class="stage-caption"><span class="stage-en">{{outside?'超出模型训练分布，不自动定级':coarse&&pred&&stages.indexOf(pred.stage)<3?pred.decision!.candidates.join(' / '):pred?.stage||stage}}</span><small v-if="coarse&&!outside">子阶段待复核</small></div></div>
       <div v-if="pred" class="prob-value"><template v-if="!outside">{{((coarse?pred.decision!.m:pred.max_probability)*100).toFixed(1)}}<small>%</small></template>
         <button class="prediction-info" aria-label="查看模型与测试依据"><Info :size="16"/>
           <span role="tooltip">
             {{result?.model_info?.name}} · {{result?.model_info?.version}} {{modelVersion&&result?.model_info?.version!==modelVersion?'（旧版）':''}}<br/>
             {{result?.model_info?.probability_calibrated?'内部校准概率':'未校准概率'}}，仅供筛查。
             <span v-if="validation">{{pred?.stage}} 内部测试 {{validation.support}} 张 · F1 {{validation['f1-score'].toFixed(3)}}</span>
             <span v-if="active?.field">视野 #{{active.field.index}} · 原图 ({{active.field.x}}, {{active.field.y}}) · {{active.field.size}} px → 66 px</span>
           </span>
         </button>
       </div><Atom v-else :size="28" class="faint"/>
     </div>
   </div>
   <div v-if="!busy&&(pendingReview||conflictWarning)" class="review-alert" :class="{'reference-conflict':conflictWarning}">
     <AlertTriangle :size="15" aria-hidden="true"/>
     <span v-if="conflictWarning">参考 {{active?.reference}} / 预测 {{pred?.stage}}<small>{{active?.reviewed?'已人工审核':'标签不一致'}}</small></span>
     <span v-else>建议人工复核<small>{{active?.error?'样本处理失败':partner&&active&&pairStatus(active)==='预测分歧'?'两个通道预测不同，请核对配对原图':validation?.['f1-score']===0?'该阶段测试 F1 为零，请独立判读':validation?.support<30?'该阶段测试样本少，请核对原图':reviewDetails.length?reviewDetails[0]:pred?'对照原图与轮廓确认':'尚无模型预测'}}</small></span>
     <button type="button" @click="goToReview">去审核</button>
   </div>
   <div class="inspector-tabs"><button :class="{active:tab==='analysis'}" @click="tab='analysis'"><SlidersHorizontal :size="13"/>分析</button><button :class="{active:tab==='layers'}" :disabled="!layersAvailable" @click="tab='layers'"><Layers :size="13"/>图层</button><button :class="{active:tab==='export'}" @click="tab='export'"><Download :size="13"/>导出</button></div>
   <div v-if="!busy" :key="active?.id" class="inspector-content scroll">
    <template v-if="tab==='analysis'">
      <div class="batch-toolbar mode-tools">
        <button :aria-pressed="view==='original'" @click="setView('original')">分析模式</button>
        <button :aria-pressed="view!=='original'" @click="setView(diagramView)">可视化模式</button>
        <button v-if="pred?.decision&&!outside" @click="four=!four">{{four?'四阶段稳健':'七阶段精细'}}</button>
      </div>
      <details v-if="gate" class="inspector-group">
        <summary>适用性 · {{({analyzable:'可分析',review_recommended:'建议复核',out_of_domain:'超出范围',rejected:'图像不合格'})[gate.status]}}</summary>
        <p>{{gate.reasons.join(' · ')}}</p>
        <p>清晰度 {{gate.focus.toFixed(1)}} · 信噪比 {{gate.snr.toFixed(1)}} · 边界 {{(100*gate.border).toFixed(1)}}% · 偏心 {{gate.offset.toFixed(2)}} · 次目标 {{gate.secondary.toFixed(2)}} · 饱和 {{gate.saturation.toFixed(2)}} · 越界特征 {{gate.ood==null?'未知':(gate.ood*100).toFixed(0)+'%'}}</p>
        <button class="secondary" v-if="!starterMode" @click="splitField">转视野拆分</button>
        <button class="secondary" @click="setView('original')">核对分割与曝光</button>
      </details>
      <section v-if="active&&partner" class="inspector-group pair-compact">
        <div class="channel-link">
        <button @click="showPartner" title="切换通道"><img :src="partner.result?.preview_png||partner.image" alt=""/><span>{{isFluorescence?'明场':'荧光'}} · {{predictedLabel(partner,four)||'未定级'}}<template v-if="predictedLabel(partner,four)==='M'&&partner.result?.prediction&&stages.indexOf(partner.result.prediction.stage)>2"> · 候选 {{partner.result.prediction.stage}}</template><small :class="{'pair-conflict':pairStatus(active)==='预测分歧'}">{{pairStatus(active)}}</small></span><ArrowUpRight :size="15"/></button>
        </div>
        <button class="secondary" :disabled="jointBusy||outside||!predictedLabel(partner)" @click="joint">双通道联合</button>
        <p v-if="active.joint">联合候选 · {{active.joint.decision?.fallback?'分裂期 M':active.joint.stage}} · {{(100*(active.joint.decision?.fallback?active.joint.decision.m:active.joint.max_probability)).toFixed(1)}}%</p>
        <small v-if="isFluorescence&&partner.result&&!pairedBrightfield">两图尺寸不同，仅支持切换查看。</small>
      </section>
      <section v-if="pred&&!outside" class="inspector-group candidate-group">
        <h2>候选阶段</h2>
        <div v-for="candidate in topCandidates" :key="candidate.stage" class="candidate">
          <strong>{{biology[candidate.stage].zh}} <small>{{candidate.stage}}</small></strong>
          <span class="candidate-track"><i :style="{width:candidate.probability*100+'%'}"></i></span>
          <b>{{(candidate.probability*100).toFixed(1)}}%</b>
        </div>
        <p class="muted" v-if="active&&localCandidate(active)">本地适配候选 · {{localCandidate(active)}}</p>
        <details v-if="result?.explanation?.length" class="tree-shap">
          <summary>单样本预测依据 · TreeSHAP</summary>
          <small>{{pred.stage}} · {{isFluorescence?'校准前类别得分':'子模型原始得分加权，非概率分解'}} · 蓝色支持，金色反向</small>
          <div v-for="v in result.explanation" :key="v.name">
            <small>{{featureLabels[v.name]||v.name}} {{v.value?.toFixed(3)}} · {{v.contribution.toFixed(3)}}</small>
            <i :style="{display:'block',height:'4px',width:Math.abs(v.contribution)/Math.max(...result.explanation.map(t=>Math.abs(t.contribution)))*50+'%',marginLeft:'50%',transform:v.contribution<0?'translateX(-100%)':'',background:v.contribution<0?'var(--warning)':'var(--accent)'}"></i>
          </div>
        </details>
        <ReferenceMatch v-if="active" :record="active" @open="sample"/>
        <details><summary>完整七阶段概率</summary><small v-if="coarse" class="muted">M 为四个分裂子期概率之和。</small><div v-for="s in stages" :key="s" class="prob-row"><span>{{s}}</span><div><i :style="{width:(pred.probabilities[s]*100)+'%'}"></i></div><b>{{(pred.probabilities[s]*100).toFixed(1)}}%</b></div></details>
      </section>
      <section v-if="active" ref="reviewForm" class="inspector-group review-form">
        <h2>人工审核 <span v-if="!pred">{{outcome(active)}} {{finalStage(active)}}</span></h2>
        <button v-if="!compactViewport&&view!=='original'" class="quiet review-evidence-link" type="button" @click="showReviewEvidence"><ImageIcon :size="14"/>查看原图与轮廓</button>
        <ReviewActions :sample="active"/>
        <details v-if="reviewDetails.length||active.error"><summary>查看复核依据</summary><p v-if="active.error">{{active.error}}</p><ul><li v-for="reason in reviewDetails" :key="reason">{{reason}}</li></ul></details>
        <button class="quiet model-refresh" aria-label="使用当前模型重新分析" :disabled="busy||projectBusy||!modelReady" @click="rerun"><RotateCcw :size="13"/>重新分析</button>
      </section>
      <section v-if="measured&&result?.segmentation?.modified&&active?.history?.length" class="inspector-group revision">
        <h2>分割修正 <span>上次 → 当前</span></h2>
        <div v-for="key in visibleFeatures" :key="key"><small>{{featureLabels[key]}}</small><b>{{active.history.at(-1)?.result.features[key]?.toFixed(2)}} → {{measured[key]?.toFixed(2)}}</b></div>
        <small v-if="isFluorescence">测量已更新，分类仍使用自动分割。</small>
      </section>
      <section v-if="measured" class="inspector-group">
        <h2>质量与关键测量 <span>Measured</span></h2>
        <template v-if="measured">
          <dl class="measurement-grid"><div v-for="key in visibleFeatures" :key="key"><dt>{{featureLabels[key]}}</dt><dd>{{measured[key]?.toFixed(key==='regions'?0:key==='mean_gray'?2:key==='area_px2'||key==='foreground_px2'?1:3)??'—'}}</dd></div></dl>
          <p v-if="active?.pixelSize&&(measured.area_px2||measured.foreground_px2)" class="calibrated-size">{{isFluorescence?'标定荧光前景':'标定面积'}} {{((measured.area_px2??measured.foreground_px2??0)*active.pixelSize**2).toFixed(2)}} μm² <template v-if="!isFluorescence"> · 周长 {{((measured.perimeter_px||0)*active.pixelSize).toFixed(2)}} μm</template> <small>用户标定</small></p>
        </template>
        <p v-else class="inline-empty">导入图像后，先检查分割与实测指标。</p>
      </section>
      <details v-if="active?.history?.length" class="inspector-group"><summary>处理历史 · 保留原始测量</summary><div v-for="(entry,i) in active.history" :key="i" class="history-row"><p>{{entry.result.segmentation?.method||'自动处理'}} · {{entry.result.prediction?.stage||'未预测'}}</p><small>{{new Date(entry.recorded).toLocaleString()}}</small><button class="quiet" @click="restoreMeasurement(active,i)">恢复这一结果</button></div></details><details v-if="measured" class="inspector-group"><summary>全部实测指标</summary><div v-for="(v,k) in measured" :key="k" class="feature-row"><span>{{featureLabels[k]||k}}</span><b>{{v?.toFixed(3)??'—'}}</b></div></details>
     <section v-if="isFluorescence" class="inspector-group"><h2>荧光模型</h2><p class="muted">查看训练数据、类别权重与留出集评价。</p><RouterLink :to="{path:'/training',query:{model:'fluorescence-current'}}">查看荧光模型训练信息</RouterLink></section>
     <section v-if="showDiagram" class="inspector-group biology"><h2>{{info.title}}</h2><p>{{info.description}}</p><div class="dna-note"><span>典型二倍体 DNA 含量</span><b>{{info.dna}}</b></div></section>

    </template>
    <template v-else-if="tab==='layers'">
     <section v-if="view==='3d'" class="inspector-group">
       <label v-if="result">显微原图底座<input type="checkbox" v-model="base"/></label>
       <label class="range-label">光学剖面 {{cut===100?'关闭':cut+'%'}}<input type="range" min="-100" max="100" v-model.number="cut"/></label>
       <small v-if="result">实测驱动 · {{loft?.contour.length?'面积、轮廓与方向':'荧光区域'}} <template v-if="loft?.regions"> · {{loft.regions.length}} 个信号区</template> · 深度与细胞器为示意</small>
     </section>
     <section class="inspector-group layer-group"><h2>结构图层 <span>点选名称高亮模型</span></h2><div v-for="l in layers" :key="l.id" class="layer" :class="{highlight:highlight===l.id}"><input type="color" v-model="l.color" :aria-label="l.name+'颜色'"/><button class="layer-name" @click="highlight=highlight===l.id?'':l.id"><strong>{{l.name}}</strong><span>{{l.en}}</span></button><button class="eye" :aria-label="(l.visible?'隐藏':'显示')+l.name" :title="(l.visible?'隐藏':'显示')+l.name" @click="l.visible=!l.visible"><Eye v-if="l.visible" :size="15"/><EyeOff v-else :size="15"/></button></div></section><section v-if="highlight" class="inspector-group structure-detail"><h2>{{layers.find(l=>l.id===highlight)?.name}}</h2><p class="muted">{{({membrane:'细胞的连续边界，末期随胞质分裂形成收缩腰部。',nucleus:'核膜在间期完整，分裂中解体并于末期重新形成。',dna:'间期为疏松染色质，分裂期凝聚；图示仅代表结构子集。',spindle:'由微管构成，连接两极与染色体；这里展示典型空间组织。',centrosome:'微管组织中心，分裂时位于相对两极。',mitochondria:'细胞质中的典型细胞器；数量、形状与位置均为示意。'} as Record<string,string>)[highlight]}}</p><button v-if="view==='3d'&&webglReady" class="quiet" @click="viewport?.focus(highlight)"><Focus :size="14"/>定位到结构</button></section>
     <section class="inspector-group"><h2>材质与显示</h2><label class="range-label">细胞膜透明度 <b>{{Math.round(membrane*100)}}%</b><input type="range" min="0" max=".65" step=".01" v-model.number="membrane"/></label><label class="range-label">核膜透明度 <b>{{Math.round(nucleus*100)}}%</b><input type="range" min="0" max=".6" step=".01" v-model.number="nucleus"/></label><div class="segmented"><button :class="{active:!fluorescent}" @click="fluorescent=false">拟真成像</button><button :class="{active:fluorescent}" @click="fluorescent=true">模拟荧光</button></div></section>
     <section class="inspector-group toggles"><template v-if="view==='3d'&&webglReady"><label>自动旋转<input type="checkbox" v-model="rotate"/></label><label>示意微动效<input type="checkbox" v-model="motion"/></label></template><label v-if="visibleDiagram">结构标注<input type="checkbox" v-model="labels"/></label><button class="quiet" @click="reset"><RotateCcw :size="14"/>恢复默认设置</button></section>
    </template>
    <template v-else>
     <section class="inspector-group"><h2>分析结果</h2><button class="secondary export" :disabled="!result" @click="exportResult"><Download :size="15"/>导出结果 JSON</button></section>
     <section class="inspector-group"><h2>科研示意图片</h2><p class="muted">导出当前结构与图层设置。二维 SVG 保留可编辑矢量路径。</p><label class="select-label">背景<select v-model="background"><option value="transparent">透明背景</option><option value="#ffffff">白色背景</option><option value="#020305">深色背景</option></select></label><label class="select-label">输出宽度<select v-model.number="resolution"><option :value="1920">1080p · 1920 px</option><option :value="2560">2K · 2560 px</option><option :value="3840">4K · 3840 px</option></select></label><label class="checkbox-label"><input v-model="labels" type="checkbox"/>结构标注</label><button class="primary export" :disabled="!visibleDiagram||(view==='3d'&&!webglReady)" @click="exportImage('png')"><Download :size="15"/>导出 PNG</button><button class="secondary export" :disabled="!visibleDiagram" @click="exportImage('svg')"><Download :size="15"/>导出矢量 SVG</button><p class="muted">{{view==='original'?'原图与轮廓请使用图像证据面板导出。':'三维支持 PNG；SVG 自动切换二维插图。'}}</p><button class="secondary export" :disabled="!session.samples.length" @click="exportBundle(options).catch(e=>notify(e.message, 'error'))">导出完整结果包 ZIP</button></section>
    </template>
   </div>
  </aside>
  <footer class="timeline"><div class="timeline-label"><button :aria-label="playing?'暂停周期播放':'自动播放周期'" @click="playing=!playing"><Pause v-if="playing" :size="16"/><Play v-else :size="16"/></button><span>细胞周期</span></div><button class="timeline-prev" aria-label="上一阶段" @click="step(-1)"><ChevronLeft :size="16"/></button><div class="timeline-stages"><button v-for="(s,i) in stages" :key="s" :class="{active:visibleDiagram&&stage===s,predicted:!outside&&!coarse&&pred?.stage===s}" :aria-pressed="visibleDiagram&&stage===s" @click="previewStage(s)"><i>{{i+1}}</i><span>{{s}}<small>{{biology[s].zh}}</small></span><ChevronRight v-if="i<6" :size="13"/></button></div><button class="timeline-next" aria-label="下一阶段" @click="step(1)"><ChevronRight :size="16"/></button></footer>
 </main>

</template>
