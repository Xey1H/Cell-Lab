<script setup lang="ts">
import {computed,ref,shallowRef,watch} from 'vue';
import {useRouter} from 'vue-router';
import {Scan,Upload,Undo2} from 'lucide-vue-next';
import {api,textFile} from '../services';
import {useFileDrop} from '../fileDrop';
import {notify} from '../feedback';
import {runBatch,session,projectBusy,preparingField,batchBusy,selectSample,batchProgress,cancelBatch,type FieldCrop} from '../session';
import type {Modality} from '../types';

type Box={x:number;y:number;size:number;edge:boolean;selected:boolean;merged?:boolean};
type Field=Pick<FieldCrop,'sha256'|'plane'|'channel'|'dtype'|'gray_range'|'pixel'> & {
  width:number;height:number;pages:number;preview:string;boxes:Box[];
};
const router=useRouter();
const input=ref<HTMLInputElement>(),file=shallowRef<File>(),photo=ref<HTMLImageElement>();
const first=ref<Box>(),manualSize=ref(0);

const field=shallowRef<Field>(),boxes=ref<Box[]>([]),previous=shallowRef<Box[]>([]);
const mode=ref<Modality>('brightfield'),channel=ref('gray'),plane=ref(1);
const diameter=ref(32),sensitivity=ref(1),split=ref(true),zoom=ref(1),pixel=ref<number|null>(null);
const cancelled=ref(false),prepared=ref(0);
const tool=ref('toggle'),group=ref(''),error=ref(''),busy=ref(false),running=ref(false);
watch(tool,()=>{first.value=undefined});
const count=computed(()=>boxes.value.filter(b=>b.selected).length);
const canEdit=computed(()=>!running.value&&!busy.value);
const {active,events}=useFileDrop(files=>choose(files[0]));
function choose(next?:File){
  if(!next||!canEdit.value)return;
  file.value=next;plane.value=1;zoom.value=1;channel.value='gray';
  void detect();
}
watch([mode,channel,plane,diameter,sensitivity,split],()=>{field.value=undefined;boxes.value=[];previous.value=[];error.value=''});
async function detect(){
  if(!file.value||!canEdit.value)return;
  field.value=undefined;boxes.value=[];previous.value=[];error.value='';busy.value=true;
  try{
    if(file.value.size>64*1024**2)throw Error('文件超过 64 MB，请按平面或区域拆分。');
    const form=new FormData();
    form.append('file',file.value);
    const settings={mode:mode.value,channel:channel.value,diameter:diameter.value,sensitivity:sensitivity.value,split:split.value,plane:plane.value};
    for(const [k,v] of Object.entries(settings))form.append(k,String(v));
    const result:Field=await api('field',{method:'POST',body:form});
    field.value=result;pixel.value=result.pixel;first.value=undefined;manualSize.value=Math.round(diameter.value*1.9);
    boxes.value=result.boxes.map(b=>({...b,selected:!b.edge}));
    tool.value=boxes.value.length?'toggle':'add';
  }catch(e){error.value=(e as Error).message}finally{busy.value=false}
}
function saveBoxes(){
  const rows=boxes.value.map((b,i)=>[i+1,b.x,b.y,b.size,b.size,Number(b.selected),Number(b.edge),plane.value,channel.value,field.value?.sha256].join(','));
  textFile('ID,X,Y,Width,Height,Selected,Edge,Plane,Channel,SHA256\n'+rows.join('\n'),'CellCycleLab-ROIs.csv','text/csv');
}
function remember(){previous.value=boxes.value.map(b=>({...b}))}
function undo(){const old=previous.value;remember();boxes.value=old;first.value=undefined}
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
function edit(event:MouseEvent){
  const f=field.value;
  if(!f||!canEdit.value)return;
  const rect=photo.value!.getBoundingClientRect();
  const x=(event.clientX-rect.left)*f.width/rect.width, y=(event.clientY-rect.top)*f.height/rect.height;
  if(tool.value==='add'){
    remember();
    const size=Math.min(f.width,f.height,Math.max(8,Math.round(manualSize.value)));
    boxes.value.push({x:Math.round(Math.max(0,Math.min(f.width-size,x-size/2))),
      y:Math.round(Math.max(0,Math.min(f.height-size,y-size/2))),size,edge:false,selected:true});
  }else{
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
  if(!f||!photo.value||!file.value||projectBusy.value)return;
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
      crops.push({source:file.value.name,sha256:f.sha256,plane:f.plane,channel:f.channel,dtype:f.dtype,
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
<main class="field-page" v-on="events">
  <aside class="scroll">
    <h1>视野分析</h1><p>导入一张图，核对候选细胞后批量裁剪。</p>
    <input hidden type="file" ref="input" accept=".jpg,.jpeg,.png,.tif,.tiff" @change="choose(input?.files?.[0]);input!.value=''"/>
    <fieldset :disabled="!canEdit">
      <div class="segmented"><button :class="{active:mode==='brightfield'}" @click="mode='brightfield'">明场</button><button :class="{active:mode==='fluorescence'}" @click="mode='fluorescence'">荧光</button></div>
      <button class="secondary" @click="input?.click()"><Upload :size="15"/>{{file?'更换视野图':'导入视野图'}}</button>
      <small>{{file?.name||'PNG / JPEG / TIFF · ≤ 64 MB'}}</small>
      <label>图像通道<select v-model="channel"><option value="gray">灰度</option><option value="r">红 R</option><option value="g">绿 G</option><option value="b">蓝 B</option></select></label>
      <label>TIFF 页码<input type="number" min="1" v-model.number="plane"/></label>
      <label>预计直径 · px<input type="number" min="6" max="512" v-model.number="diameter"/></label>
      <label>检测阈值<input type="number" min=".25" max="2.5" step=".05" v-model.number="sensitivity"/></label>
      <label>分离接触目标<input type="checkbox" v-model="split"/></label>
      <button class="secondary" @click="detect" :disabled="!file">重新检测</button>
      <template v-if="field">
        <button v-if="mode==='fluorescence'" class="secondary" @click="combineNearby">尝试合并相邻亮区</button>
        <label v-if="tool==='add'">补框边长 · px<input type="number" min="8" v-model.number="manualSize"/></label>
        <label>标定 · μm/px<input type="number" step="any" min="0" v-model.number="pixel" placeholder="未标定"/></label>
        <label>实验组<input v-model="group" maxlength="40" placeholder="未分组"/></label>
      </template>
    </fieldset>
    <button class="primary" v-if="!running" :disabled="!count||count>5000||projectBusy||!!pixel&&pixel<0" @click="analyze">批量分析 {{count}} 个目标</button>
    <button v-else class="secondary" @click="batchBusy?cancelBatch():cancelled=true">取消 · {{preparingField?'裁剪 '+prepared+'/'+count:'批次累计 '+batchProgress}}</button>
    <p v-if="count>5000" role="alert">请将选区缩减到 5000 个目标以内。</p>
    <p>按整张图的灰度范围映射至 8 位，再裁剪到 66 × 66 px。模型仅在 BBBC048 内部验证，外部图像均需复核。</p>
  </aside>
  <section>
    <header v-if="field">
      <b>{{count}} / {{boxes.length}} 已选</b>
      <div class="segmented"><button :disabled="running" :class="{active:tool==='toggle'}" @click="tool='toggle'">点选 / 排除</button><button :disabled="running" :class="{active:tool==='add'}" @click="tool='add'">补框</button>
      <button :disabled="running" :class="{active:tool==='merge'}" @click="tool='merge'">{{first?'点击第二框':'手动合框'}}</button>
      <button v-if="results.size" :class="{active:tool==='inspect'}" @click="tool='inspect'">查看结果</button></div>
      <button :disabled="running" @click="select(true)">全选</button><button :disabled="running" @click="select(false)">清空选择</button>
      <button :disabled="running||!previous.length" @click="undo"><Undo2 :size="14"/>撤销 / 重做</button>
      <button @click="saveBoxes">坐标 CSV</button>
      <select v-model.number="zoom" aria-label="视野缩放"><option v-for="z in [1,1.5,2,3,4]" :value="z" :key="z">{{z===1?'适合宽度':z+'×'}}</option></select>
    </header>
    <div v-if="field" class="scroll field-canvas">
      <div :style="{width:zoom*100+'%'}" @click="edit">
        <img ref="photo" :src="field.preview" alt="视野原图预览" draggable="false"/>
        <svg :viewBox="'0 0 '+field.width+' '+field.height">
          <g v-for="(b,i) in boxes" :key="i" :transform="'translate('+b.x+' '+b.y+')'" :opacity="b.selected?1:.5">
            <rect :width="b.size" :height="b.size" fill="none" :stroke="first===b?'#fff':b.selected?(b.merged?'#df91ff':'#42ffe3'):b.edge?'#ffbd68':'#aaa'" vector-effect="non-scaling-stroke" :stroke-dasharray="b.selected?'none':'4 2'"/>
            <text :font-size="Math.max(3,b.size*.14)" fill="white" stroke="#071921" :stroke-width="b.size*.035" paint-order="stroke" :y="b.size*.15">{{i+1}} {{results.get(b.x+','+b.y+','+b.size)?.result?.prediction?.stage}}</text>
          </g>
        </svg>
      </div>
    </div>
    <footer v-if="field">{{field.width}} × {{field.height}} · {{field.dtype}} · 第 {{field.plane}} / {{field.pages}} 页 · {{field.pixel?'OME 标定 '+field.pixel+' μm/px':'无等距 OME 标定'}}<br/>{{boxes.length?'实线已选 · 紫色为合框，请确认是同一细胞 · 橙色虚线可能截断。':'未检测到候选。尝试降低阈值、修改直径或点击图像补框。'}}</footer>
    <div v-else class="field-idle"><Scan :size="52"/><h2>{{busy?'正在检测候选区域…':error|| (file?'参数已更改，点击重新检测':'把完整显微图拖到这里')}}</h2>
    <p>可使用 8 / 16 位 TIFF，彩色图可选择单独通道。先检查直径与背景，再排除杂质或补上漏检。</p>
    <button v-if="!busy" class="primary" @click="file?detect():input?.click()">{{file?'重新检测':'选择显微图像'}}</button></div>
  </section>
  <div v-if="active" class="file-drop-overlay">松开以检测视野</div>
</main>
</template>