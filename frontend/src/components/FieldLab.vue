<script setup lang="ts">
import {computed,ref,shallowRef,watch,onActivated} from 'vue';
import {useRouter} from 'vue-router';
import {Scan,Upload,Undo2,Sun,Sparkles,ArrowUpRight} from 'lucide-vue-next';
import FieldChannel from './FieldChannel.vue';
import {api,textFile} from '../services';
import {useFileDrop} from '../fileDrop';
import {notify} from '../feedback';
import brightExample from '../assets/cmmi-ihc.png';
import fluorExample from '../assets/root-mitosis.tif?url';
import {starterMode,starterLink,examples,incomingField,runBatch,session,projectBusy,preparingField,batchBusy,selectSample,batchProgress,cancelBatch,type FieldCrop} from '../session';
import type {Modality} from '../types';

type Box={x:number;y:number;size:number;edge:boolean;selected:boolean;merged?:boolean};
type Field=Pick<FieldCrop,'sha256'|'plane'|'channel'|'dtype'|'gray_range'|'pixel'> & {
  width:number;height:number;pages:number;preview:string;boxes:Box[];
};
const router=useRouter();
const input=ref<HTMLInputElement>(),file=shallowRef<File>(),photo=ref<HTMLImageElement>();
const first=ref<Box>(),demo=ref<Modality>(),exampleBusy=ref(false);
const previews=computed(()=>Object.values(examples).map(list=>list.find(s=>s.id==='32898')??list[0]));

const field=shallowRef<Field>(),boxes=ref<Box[]>([]),previous=shallowRef<Box[]>();
const mode=ref<Modality>('brightfield'),channel=ref('gray'),plane=ref(1);
const diameter=ref(32),sensitivity=ref(1),split=ref(true),zoom=ref(0),pixel=ref<number|null>(null);
const cancelled=ref(false),prepared=ref(0);
const tool=ref('toggle'),group=ref(''),error=ref(''),busy=ref(false),running=ref(false);
watch(tool,()=>{first.value=undefined});
const count=computed(()=>boxes.value.filter(b=>b.selected).length);
const canEdit=computed(()=>!running.value&&!busy.value&&!exampleBusy.value);
const {active,events}=useFileDrop(files=>choose(files[0]));
const settings=computed(()=>({mode:mode.value,channel:channel.value,diameter:diameter.value,sensitivity:sensitivity.value,split:split.value,plane:plane.value}));
const detected=ref('');
const dirty=computed(()=>!!field.value&&detected.value!==JSON.stringify(settings.value));
const locked=computed(()=>dirty.value||!canEdit.value);
const radius=computed(()=>diameter.value/2);
const slider=computed({get:()=>Math.round((2.5-sensitivity.value)*100),set:v=>sensitivity.value=(250-v)/100});
watch(settings,()=>{first.value=undefined;error.value='';cancelDraw()});
function acceptTransfer(){
  const transfer=incomingField.value;
  if(transfer&&canEdit.value){
    incomingField.value=undefined;
    mode.value=transfer.mode;
    choose(transfer.file);
  }
}
onActivated(acceptTransfer);
watch(canEdit,ready=>{if(ready&&router.currentRoute.value.name==='field')acceptTransfer()});
async function example(kind:Modality){
  if(!canEdit.value)return;
  exampleBusy.value=true;
  try{
    const bf=kind==='brightfield';
    const response=await fetch(bf?brightExample:fluorExample);
    if(!response.ok)throw Error('示例读取失败，请重新加载。');
    const blob=await response.blob();
    mode.value=kind;diameter.value=32;sensitivity.value=1;split.value=true;
    exampleBusy.value=false;
    choose(new File([blob],bf?'CMMI-IHC.png':'Root-mitosis.tif',{type:blob.type}),kind);
  }catch(e){notify((e as Error).message,'error')}finally{exampleBusy.value=false}
}
function choose(next?:File,kind?:Modality){
  if(!next||!canEdit.value)return;
  if(starterMode&&!kind){notify('请在自己的项目中导入图片。','warning');return}
  demo.value=kind;
  field.value=undefined;boxes.value=[];previous.value=undefined;first.value=undefined;pixel.value=null;
  file.value=next;plane.value=1;zoom.value=0;channel.value='gray';
  void detect();
}
async function detect(){
  if(!file.value||!canEdit.value)return;
  error.value='';busy.value=true;
  try{
    if(file.value.size>64*1024**2)throw Error('文件超过 64 MB，请按平面或区域拆分。');
    const form=new FormData();
    form.append('file',file.value);
    const params=settings.value;
    for(const [k,v] of Object.entries(params))form.append(k,String(v));
    const result:Field=await api('field',{method:'POST',body:form});
    if(!field.value||field.value.plane!==result.plane)pixel.value=result.pixel;
    field.value=result;detected.value=JSON.stringify(params);previous.value=undefined;first.value=undefined;
    boxes.value=result.boxes.map(b=>({...b,selected:!b.edge}));
    tool.value=boxes.value.length?'toggle':'add';
  }catch(e){error.value=(e as Error).message}finally{busy.value=false}
}
function saveBoxes(){
  const rows=boxes.value.map((b,i)=>[i+1,b.x,b.y,b.size,b.size,Number(b.selected),Number(b.edge),plane.value,channel.value,field.value?.sha256].join(','));
  textFile('ID,X,Y,Width,Height,Selected,Edge,Plane,Channel,SHA256\n'+rows.join('\n'),'CellCycleLab-ROIs.csv','text/csv');
}
function remember(){previous.value=boxes.value.map(b=>({...b}))}
function undo(){const old=previous.value;if(!old)return;remember();boxes.value=old;first.value=undefined}
function merge(a:Box,b:Box):Box{
  const f=field.value!;
  const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);
  const w=Math.max(a.x+a.size,b.x+b.size)-x,h=Math.max(a.y+a.size,b.y+b.size)-y;
  const size=Math.min(f.width,f.height,Math.max(w,h));
  return {x:Math.max(0,Math.min(f.width-size,Math.round(x+(w-size)/2))),
          y:Math.max(0,Math.min(f.height-size,Math.round(y+(h-size)/2))),
          size,merged:true,selected:true,edge:a.edge||b.edge};
}
function combineNearby(){
  // Only pair isolated small neighbours; leave crowded regions for manual review.
  const d=diameter.value;
  const sorted=boxes.value.filter(b=>b.selected&&!b.merged&&b.size<d*1.8).sort((a,b)=>a.x+a.size/2-b.x-b.size/2);
  const neighbours=new Map<Box,Box[]>();
  for(const b of sorted)neighbours.set(b,[]);
  for(const [i,a] of sorted.entries()){
    for(let j=i+1;j<sorted.length;j++){
      const b=sorted[j],dx=b.x-a.x+(b.size-a.size)/2;
      if(dx>d)break;
      if(Math.hypot(dx,b.y-a.y+(b.size-a.size)/2)<=d){
        neighbours.get(a)!.push(b);neighbours.get(b)!.push(a);
      }
    }
  }
  const pairs=new Map<Box,Box>(),used=new Set<Box>();
  for(const [a,near] of neighbours){
    if(!used.has(a)&&near.length===1&&neighbours.get(near[0])?.length===1){
      pairs.set(a,merge(a,near[0]));used.add(near[0]);
    }
  }
  if(!pairs.size){notify('未发现可合并的孤立相邻小框，可使用手动合框。','warning');return}
  remember();first.value=undefined;
  boxes.value=boxes.value.filter(b=>!used.has(b)).map(b=>pairs.get(b)??b);
  notify('合并 '+pairs.size+' 对相邻目标，请核对紫色框是否属于同一细胞。');
}
function select(all:boolean){remember();for(const b of boxes.value)b.selected=all}
const draft=ref<Box>();
let origin:{x:number;y:number;id:number}|undefined;
function point(event:PointerEvent){
  const rect=photo.value!.getBoundingClientRect(), f=field.value!;
  return {x:Math.round((event.clientX-rect.left)*f.width/rect.width),y:Math.round((event.clientY-rect.top)*f.height/rect.height)};
}
function startDraw(e:PointerEvent){
  if(tool.value!=='add'||locked.value||e.button!==0||!e.isPrimary)return;
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  origin={...point(e),id:e.pointerId};
}
function draw(e:PointerEvent){
  if(!origin||origin.id!==e.pointerId||!field.value)return;
  const p=point(e),f=field.value,dx=p.x-origin.x,dy=p.y-origin.y;
  const side=Math.max(Math.abs(dx),Math.abs(dy));
  const click=side<4;
  const size=Math.min(f.width,f.height,click?Math.round(diameter.value*1.9):Math.max(8,side));
  const x=Math.max(0,Math.min(f.width-size,Math.round(origin.x-(click?size/2:dx<0?size:0))));
  const y=Math.max(0,Math.min(f.height-size,Math.round(origin.y-(click?size/2:dy<0?size:0))));
  draft.value={x,y,size,edge:x===0||y===0||x+size===f.width||y+size===f.height,selected:true};
}
function cancelDraw(){origin=undefined;draft.value=undefined}
function finishDraw(e:PointerEvent){
  if(!origin||origin.id!==e.pointerId)return;
  draw(e);
  if(draft.value&&!locked.value){remember();boxes.value.push(draft.value)}
  cancelDraw();
}
function edit(event:MouseEvent){
  const f=field.value;
  if(!f||locked.value||tool.value==='add')return;
  const rect=photo.value!.getBoundingClientRect();
  const x=(event.clientX-rect.left)*f.width/rect.width, y=(event.clientY-rect.top)*f.height/rect.height;
  {
    const hit=boxes.value.filter(b=>x>=b.x&&x<=b.x+b.size&&y>=b.y&&y<=b.y+b.size);
    const dist=(b:Box)=>Math.hypot(x-b.x-b.size/2,y-b.y-b.size/2);
    const box=hit.sort((a,b)=>dist(a)-dist(b))[0];
    if(!box)return;
    if(tool.value==='inspect'){
      const s=results.value.get(box.x+','+box.y+','+box.size);
      if(!s){notify('该框没有已保存的结果。','warning');return}
      selectSample(s);
      void router.push(mode.value==='fluorescence'?'/fluorescence':'/studio');
    }else if(tool.value==='merge'){
      if(!first.value){first.value=box;return}
      if(first.value!==box){
        remember();
        const merged=merge(first.value,box);
        boxes.value=boxes.value.filter(b=>b!==box).map(b=>b===first.value?merged:b);
      }
      first.value=undefined;
    }else{remember();box.selected=!box.selected}
  }
}
async function analyze(){
  const f=field.value;
  if(!f||!photo.value?.naturalWidth||!file.value||projectBusy.value||locked.value)return;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=66;
  const ctx=canvas.getContext('2d')!;
  const files:File[]=[],crops:FieldCrop[]=[];
  running.value=true;preparingField.value=true;prepared.value=0;cancelled.value=false;
  try{
    for(const [index,box] of boxes.value.entries()){
      if(cancelled.value)return;
      if(!box.selected)continue;
      const {x,y,size,edge}=box;
      ctx.drawImage(photo.value,x,y,size,size,0,0,66,66);
      const blob=await new Promise<Blob>((ok,fail)=>canvas.toBlob(b=>b?ok(b):fail(Error('裁剪失败')),'image/png'));
      files.push(new File([blob],file.value.name+'-'+(index+1)+'.png',{type:blob.type}));
      prepared.value++;
      crops.push({demo:!!demo.value,source:file.value.name,sha256:f.sha256,plane:f.plane,channel:f.channel,dtype:f.dtype,
        gray_range:f.gray_range,x,y,size,edge,pixel:pixel.value||null,index:index+1});
    }
    if(cancelled.value)return;
    preparingField.value=false;
    await runBatch(files,mode.value,group.value,crops);
    if(router.currentRoute.value.name==='field')await router.push('/analysis?batch=1');
  }catch(e){notify((e as Error).message,'error')}finally{running.value=false;preparingField.value=false}
}
const results=computed(()=>new Map((running.value?[]:session.samples).filter(s=>s.field&&s.field.sha256===field.value?.sha256&&
 s.field.plane===plane.value&&s.field.channel===channel.value&&s.modality===mode.value)
 .map(s=>[s.field!.x+','+s.field!.y+','+s.field!.size,s])));
</script>
<template>
<main class="field-page" :class="{'field-start':!file}" v-on="events">
  <input hidden type="file" ref="input" accept=".jpg,.jpeg,.png,.tif,.tiff" @change="choose(input?.files?.[0]);input!.value=''"/>
  <aside v-if="file" class="scroll">
    <h1>视野分析</h1>
    <fieldset :disabled="!canEdit">
      <FieldChannel v-model="mode"/>
      <button v-if="!starterMode" class="secondary" @click="input?.click()"><Upload :size="15"/>更换视野图</button>
      <small>{{file.name}}</small>
      <div class="example-row"><button @click="example('brightfield')">明场示例</button><button @click="example('fluorescence')">荧光示例</button></div>
      <label>图像通道<select v-model="channel"><option value="gray">灰度</option><option value="r">红 R</option><option value="g">绿 G</option><option value="b">蓝 B</option></select></label>
      <label v-if="!field||field.pages>1">TIFF 页码<input type="number" min="1" :max="field?.pages" v-model.number="plane"/></label>
      <label class="range-setting">预计直径 <output>{{diameter}} px</output>
        <input v-model.number="diameter" type="range" min="6" max="512" aria-label="预计直径"/>
      </label>
      <label class="range-setting">灵敏度 <output>{{Math.round(slider/2.25)}}%</output>
        <input v-model.number="slider" type="range" min="0" max="225" step="5" aria-label="灵敏度"/>
        <small>更严格</small><small>更多候选</small>
      </label>
      <label>分离接触目标<input type="checkbox" v-model="split"/></label>
      <button :class="dirty?'primary':'secondary'" @click="detect">{{dirty?'更新选框':'重新检测'}}</button>
      <template v-if="field">
        <button v-if="mode==='fluorescence'" class="secondary" :disabled="locked" @click="combineNearby">尝试合并相邻亮区</button>
        <label>标定 · μm/px<input type="number" step="any" min="0" v-model.number="pixel" placeholder="未标定"/></label>
        <label>实验组<input v-model="group" maxlength="40" placeholder="未分组"/></label>
      </template>
    </fieldset>
    <p v-if="count>5000" role="alert">请将选区缩减到 5000 个目标以内。</p>
    <p v-if="demo" class="demo-note">{{demo==='brightfield'?'CMMI · 免疫组化组织切片':'David Root · 人细胞荧光视野'}}。仅练习框选与裁剪，预测未经该数据验证。</p>
    <p v-else-if="field">外部视野需人工复核。选区统一映射至 8 位并缩放到 66 × 66 px。</p>
  </aside>
  <section>
    <header v-if="field">
      <b>{{count}} / {{boxes.length}} 已选</b>
      <div class="segmented"><button :disabled="locked" :class="{active:tool==='toggle'}" @click="tool='toggle'">点选 / 排除</button><button :disabled="locked" :class="{active:tool==='add'}" @click="tool='add'">补框</button>
      <button :disabled="locked" :class="{active:tool==='merge'}" @click="tool='merge'">{{first?'点击第二框':'手动合框'}}</button>
      <button v-if="results.size" :disabled="locked" :class="{active:tool==='inspect'}" @click="tool='inspect'">查看结果</button></div>
      <button :disabled="locked" @click="select(true)">全选</button><button :disabled="locked" @click="select(false)">清空选择</button>
      <button :disabled="locked||!previous" @click="undo"><Undo2 :size="14"/>撤销 / 重做</button>
      <button :disabled="locked" @click="saveBoxes">坐标 CSV</button>
      <select v-model.number="zoom" aria-label="视野缩放"><option :value="0">完整视野</option><option v-for="z in [1,1.5,2,3,4]" :value="z" :key="z">{{z===1?'适合宽度':z+'×'}}</option></select>
    </header>
    <div v-if="field&&(dirty||error||busy||tool==='add')" class="flow-notice" role="status">
      {{busy?'正在更新选框…':error||(dirty?'仍显示上次结果。更新选框会覆盖手动修改。':'拖动画正方形，或单击按预计直径补框。')}}
    </div>
    <div v-if="field" class="scroll field-canvas">
      <div :style="{width:zoom?zoom*100+'%':'min(100%, '+(100*field.width/field.height)+'cqh)'}" @click="edit" :class="{drawing:tool==='add'}" @pointerdown="startDraw" @pointermove="draw" @pointerup="finishDraw" @pointercancel="cancelDraw">
        <img ref="photo" :src="field.preview" alt="视野原图预览" draggable="false"/>
        <svg :viewBox="'0 0 '+field.width+' '+field.height">
          <g v-for="(b,i) in boxes" :key="i" :transform="'translate('+b.x+' '+b.y+')'" :opacity="b.selected?1:.5">
            <rect :width="b.size" :height="b.size" fill="none" :stroke="first===b?'#fff':b.selected?(b.merged?'var(--purple)':'var(--accent)'):b.edge?'var(--warning)':'var(--secondary)'" vector-effect="non-scaling-stroke" :stroke-dasharray="b.selected?'none':'4 2'"/>
            <text :font-size="Math.max(3,b.size*.14)" fill="white" stroke="var(--viewport)" :stroke-width="b.size*.035" paint-order="stroke" :y="b.size*.15">{{i+1}} {{results.get(b.x+','+b.y+','+b.size)?.result?.prediction?.stage}}</text>
          </g>
          <rect v-if="draft" :x="draft.x" :y="draft.y" :width="draft.size" :height="draft.size" fill="#38bdf826" stroke="#fff" vector-effect="non-scaling-stroke"/>
          <circle class="diameter-guide" :cx="radius+field.width*.018" :cy="radius+field.width*.018" :r="radius" stroke="var(--warning)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-dasharray="5 3" fill="#f59e0b1c"><title>预计直径 {{diameter}} px</title></circle>
        </svg>
      </div>
    </div>
    <footer v-if="field"><div><strong v-if="demo" class="demo-note">教学示例 · </strong>{{field.width}} × {{field.height}} · {{field.dtype}}<template v-if="field.pages>1"> · 第 {{field.plane}} / {{field.pages}} 页</template> · {{field.pixel?'OME 标定 '+field.pixel+' μm/px':'无等距 OME 标定'}}<br/>{{boxes.length?'圆圈为预计直径 · 蓝框已选 · 靛蓝框为合框 · 金色虚线可能截断':'未检测到候选。尝试提高灵敏度、修改直径或点击图像补框。'}}</div>
    <button class="primary" v-if="!running" :disabled="locked||!count||count>5000||projectBusy||!!pixel&&pixel<0" @click="analyze">批量分析 {{count}} 个目标</button>
    <button v-else class="secondary" @click="batchBusy?cancelBatch():cancelled=true">取消 · {{preparingField?'裁剪 '+prepared+'/'+count:'批次累计 '+batchProgress}}</button>
    </footer>
    <div v-else class="field-idle">
      <Scan :size="36"/>
      <h1>{{busy?'正在检测候选区域…':error||(file?'请重新检测':starterMode?'选择视野练习框选':'拖入整张显微图')}}</h1>
      <template v-if="!file&&!starterMode">
        <p>PNG、JPEG 或 8 / 16 位 TIFF · 最大 64 MB</p>
        <FieldChannel v-model="mode"/>
        <button class="primary" :disabled="!canEdit" @click="input?.click()"><Upload :size="16"/>导入视野图</button>
        <RouterLink :to="mode==='fluorescence'?'/studio?channel=fluorescence':'/studio'">已裁剪？打开单细胞工作台 →</RouterLink>
      </template>
    <a v-if="!busy&&!file&&!starterMode" class="starter-card" :href="starterLink" target="_blank" rel="noopener" aria-label="打开完整示例">
      <span class="starter-pair" aria-hidden="true">
        <img v-for="(s,i) in previews" :key="i" :src="s?.src||(s?'/api/'+(i?'fluorescence/':'')+'samples/'+s.file:undefined)" alt=""/>
      </span>
      <span><strong>打开完整示例 <ArrowUpRight :size="15"/></strong>
      <small>20 个配对细胞 · 练习复核与统计</small></span>
    </a>
    <div v-if="!busy&&!file" class="example-cards">
      <button @click="example('brightfield')" :disabled="!canEdit" aria-label="明场示例"><Sun :size="20"/><span>明场示例<small>免疫组化切片 · PNG</small></span><ArrowUpRight :size="15"/></button>
      <button @click="example('fluorescence')" :disabled="!canEdit" aria-label="荧光示例"><Sparkles :size="20"/><span>荧光示例<small>人细胞视野 · TIFF</small></span><ArrowUpRight :size="15"/></button>
    </div>
    </div>
  </section>
  <div v-if="active&&!starterMode" class="file-drop-overlay">松开以检测视野</div>
</main>
</template>
