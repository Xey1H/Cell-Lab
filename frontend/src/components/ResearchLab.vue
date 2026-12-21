<script setup lang="ts">
import {computed,ref,watch,nextTick} from 'vue';
import {useRouter} from 'vue-router';
import {starterMode,session,gateIds,activeField,selectSample,finalStage,projectBusy,type CellRecord} from '../session';
import {stages,type Modality} from '../types';
import {api} from '../services';
import {notify,confirmAction} from '../feedback';
import {colors,category,graphic,mapped} from '../spatial';
import {featureLabels} from '../metrics';
import {summarize} from '../replicates';
import {chartColor} from '../chartTheme';
import SuperPlot from './SuperPlot.vue';
import CycleTrajectory, {type Trajectory} from './CycleTrajectory.vue';
import SpatialMap from './SpatialMap.vue';

const props=defineProps<{rows:CellRecord[];channel:Modality;labels:string[];active:boolean}>();
const emit=defineEmits<{methods:[string]}>();
const router=useRouter(),mode=ref('散点设门'),stack=ref(false),target=ref('G1');
const chart=ref<SVGSVGElement>(),film=ref<SVGSVGElement>(),figure=ref<SVGSVGElement>();
const preset=ref('钛黑展示'),fieldKey=ref(''),compose=ref(false),group=ref(''),rep=ref('');
const ink=computed(()=>preset.value==='钛黑展示'?chartColor('text'):'#111827');
const paper=computed(()=>preset.value==='钛黑展示'?chartColor('chart'):'#ffffff');
const plotAccent=computed(()=>preset.value==='钛黑展示'?chartColor('accent'):'#0284c7');
const plotWarning=computed(()=>preset.value==='钛黑展示'?chartColor('warning'): '#d97706');
const size=computed(()=>preset.value==='学术汇报'?17:14);
const rows=computed(()=>props.rows.filter(s=>s.result&&!s.error&&!s.disposition&&s.result.quality?.status!=='failed'&&
  !['out_of_domain','rejected'].includes(s.result.applicability?.status||'')));
const fields=computed(()=>session.fields.filter(f=>props.rows.some(s=>s.field?.key===f.key)));
const field=computed(()=>fields.value.find(f=>f.key===fieldKey.value)||fields.value[0]);
const keys=computed(()=>[...new Set(rows.value.flatMap(s=>Object.keys(s.result!.features)))]);
const xKey=ref(''),yKey=ref('');
const hist=computed(()=>mode.value==='DNA 双峰'),pca=computed(()=>mode.value==='PCA 形态投影');
const cycle=computed(()=>mode.value==='周期轨迹');
const trajectory=ref<Trajectory|null>(null);
const superplot=computed(()=>mode.value==='重复对比');
const box=computed(()=>mode.value==='箱线图');
const xName=computed(()=>pca.value?'PC 1':hist.value?'积分灰度':featureLabels[xKey.value]||xKey.value);
const yName=computed(()=>pca.value?'PC 2':hist.value?'细胞数':featureLabels[yKey.value]||yKey.value);
const summary=computed(()=>summarize(rows.value,props.labels));
const eligible=computed(()=>summary.value.canTest&&!rows.value.some(s=>!!s.exampleId||s.policyAdopted));
const validReps=computed(()=>summary.value.series.reduce((n,g)=>n+g.members.length,0));
const candidates=computed(()=>rows.value.map(s=>s.result!.feature_vector));
const vectors=computed(()=>candidates.value.every(x=>x?.length===(props.channel==='fluorescence'?50:222))?
  candidates.value:rows.value.map(s=>keys.value.map(k=>s.result!.features[k]??0)));
const peaks=ref<number[][]>([]),projection=ref<number[][]>([]),test=ref<{h:number|null;p:number|null;small:boolean;groups:{n:number;mean:number;sd:number}[];difference?:number;welch?:{t:number;p:number}|null;mann_whitney?:{u:number;p:number}}>();
const independent=ref(false),pending=ref(false);
let seq=0;
watch([()=>props.active,vectors,summary,target,independent],async()=>{
  const id=++seq;
  pending.value=false;
  if(!props.active||!rows.value.length)return;
  test.value=undefined;peaks.value=[];projection.value=[];trajectory.value=null;
  const {series}=summary.value;
  const signal=rows.value.map(s=>s.result!.features.integrated_gray).filter(v=>typeof v==='number');
  const groups=independent.value&&eligible.value?series.map(g=>g.bars.find(b=>b.label===target.value)?.values||[]):[];
  pending.value=true;
  try{
    const data=await api('experiments/projection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({signal,vectors:vectors.value,groups,probabilities:rows.value.map(s=>{const p=s.result!.prediction;if(!p)return null;const seven=stages.map(k=>p.probabilities?.[k]);const four=['G1','S','G2','M'].map(k=>p.four_phase_summary?.[k]);return seven.every(v=>typeof v==='number')?seven:four.every(v=>typeof v==='number')?four:null}),signals:Object.fromEntries(keys.value.map(k=>[k,rows.value.map(s=>s.result!.features[k]??null)]))})});
    if(id===seq){projection.value=data.pca;peaks.value=data.peaks;test.value=data.test;trajectory.value=data.trajectory}
  }catch(e){if(seq===id)notify((e as Error).message,'error')}finally{if(seq===id)pending.value=false}
},{immediate:true});
watch(()=>props.channel,()=>{xKey.value=keys.value[0];yKey.value=keys.value.includes('integrated_gray')?'integrated_gray':keys.value[1];mode.value='散点设门';independent.value=false},{immediate:true});
watch(()=>props.labels,()=>target.value='G1');
const points=computed(()=>rows.value.flatMap((s,i)=>{
  const x=pca.value?projection.value[i]?.[0]:s.result!.features[hist.value?'integrated_gray':xKey.value];
  const y=pca.value?projection.value[i]?.[1]:hist.value?0:s.result!.features[yKey.value];
  return typeof x==='number'&&typeof y==='number'?[{s,x,y}]:[];
}));
function extent(a:number[]){
  if(!a.length)return [0,1];
  const lo=Math.min(...a),hi=Math.max(...a);
  return lo===hi?[lo-.5,hi+.5]:[lo,hi];
}
const X=computed(()=>extent(points.value.map(p=>p.x))),Y=computed(()=>extent(points.value.map(p=>p.y)));
const px=(v:number)=>75+(v-X.value[0])/(X.value[1]-X.value[0])*680;
const py=(v:number)=>260-(v-Y.value[0])/(Y.value[1]-Y.value[0])*210;
const bins=computed(()=>{
  const a=Array(28).fill(0);
  for(const p of points.value)a[Math.min(27,Math.floor((px(p.x)-75)*28/680))]++;
  return a;
});
const boxes=computed(()=>Array.from(new Set(points.value.map(p=>p.s.group||'未分组'))).map(name=>{
  const a=points.value.filter(p=>(p.s.group||'未分组')===name).map(p=>p.y).sort((a,b)=>a-b);
  return {name,q:[0,.25,.5,.75,1].map(f=>py(a[Math.floor(f*(a.length-1))]))};
}));
const brush=ref<number[]>(),drag=ref(false);
function start(e:PointerEvent){
  if(superplot.value||box.value||!chart.value)return;
  chart.value.setPointerCapture(e.pointerId);
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(chart.value.getScreenCTM()!.inverse());
  brush.value=[p.x,p.y,p.x,p.y];drag.value=true;
}
function move(e:PointerEvent){
  if(!drag.value||!brush.value)return;
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(chart.value!.getScreenCTM()!.inverse());
  brush.value=[...brush.value.slice(0,2),p.x,p.y];
}
const bounds=computed(()=>{
  if(!brush.value)return;
  const [a,b,c,d]=brush.value;
  return {x:Math.min(a,c),y:hist.value?40:Math.min(b,d),width:Math.abs(a-c),height:hist.value?220:Math.abs(b-d)};
});
const selected=computed(()=>{
  const r=bounds.value;
  return r?points.value.filter(p=>px(p.x)>=r.x&&px(p.x)<=r.x+r.width&&(hist.value||py(p.y)>=r.y&&py(p.y)<=r.y+r.height)).map(p=>p.s):[];
});
watch([mode,xKey,yKey,rows],()=>{brush.value=undefined;gateIds.value=[]});
const chosen=computed(()=>new Set(selected.value.map(s=>s.id)));
function detail(s:CellRecord){selectSample(s);void router.push({path:'/studio',query:{channel:props.channel,view:'original'}})}
function locate(){
  gateIds.value=[...chosen.value];activeField.value=selected.value.find(s=>s.field)?.field?.key||'';
  void router.push('/field');
}
async function apply(action:string){
  const items=selected.value;
  if(!items.length||!await confirmAction(action,'将修改 '+items.length+' 张样本，保留操作记录。','确认'))return;
  for(const s of items){
    (s.audit??=[]).push({time:new Date().toISOString(),action,stage:s.manualStage,notes:s.notes});
    if(action==='归组'){s.group=group.value.trim();s.replicate=rep.value.trim();continue}
    delete s.referenceAdopted;delete s.policyAdopted;s.manualStage='';s.checked=false;
    s.reviewed=action==='排除';s.disposition=s.reviewed?'excluded':undefined;
  }
  brush.value=undefined;
  if(action==='送审')await router.push({path:'/analysis',query:{review:'1',channel:props.channel}});
}
const strip=computed(()=>stages.map(k=>{
  const list=rows.value.filter(s=>category(s)===k);
  return {k,s:list.find(s=>finalStage(s))||list[0]};
}));
const stats=computed(()=>{
  const t=test.value;
  if(!t)return '';
  const parts=[t.h===null?'Kruskal–Wallis: 恒定重复值':'Kruskal–Wallis H = '+t.h.toFixed(3)+', p = '+t.p!.toPrecision(4)];
  if(t.groups.length===2){
    parts.push(t.welch?'Welch t = '+t.welch.t.toFixed(3)+', p = '+t.welch.p.toPrecision(4):'Welch t: 方差为零，无法估计');
    if(t.mann_whitney)parts.push('Mann–Whitney U = '+t.mann_whitney.u.toFixed(2)+', p = '+t.mann_whitney.p.toPrecision(4));
    parts.push('Δ (第2组 − 第1组) = '+t.difference!.toFixed(2)+' pp');
  }
  return target.value+' · '+parts.join(' · ')+(t.small?' · exploratory':'');
});
watch(stats,v=>emit('methods',v),{immediate:true});

const legend=computed(()=>{
  const versions=[...new Set(rows.value.map(s=>s.result?.model_info?.version).filter(Boolean))].join(', ')||'—';
  const n=rows.value.length,confirmed=rows.value.filter(s=>finalStage(s)).length;
  const counts='n = '+n+', '+confirmed+' adopted, '+validReps.value+' replicate IDs';
  const repSummary=summary.value.series.map(g=>g.name+' (n='+g.members.length+')').join(', ');
  const gateInfo=selected.value.length?' · Gate n = '+selected.value.length:'';
  const marker=field.value?.data.pixel?' µm':' px';
  const scale=field.value?10**Math.floor(Math.log10(field.value.data.width*(field.value.data.pixel||1)*.25))+marker:'—';
  const plotted=superplot.value?confirmed-summary.value.missing:points.value.length;
  const c=superplot.value?'replicate means'+(stack.value?' (stacked)':' ± SD, dots = replicates'):'scatter ('+xName.value+' × '+yName.value+')';
  return 'CellCycleLab 0.5.0 · '+props.channel+' · '+versions+'\n方法：剔除分析失败、超出范围、不合格、排除或无法判断的记录 '+(props.rows.length-n)+' 张。纳入 '+n+' 张，已采用 '+confirmed+' 张，分组重复编号 '+validReps.value+' 个。'+repSummary+gateInfo+'。'+(stats.value||'未执行组间检验。')+
    '\n图注：A '+(field.value?.name||'未提供视野')+'，比例尺 '+scale+'，虚线标记待核对目标。B 按阶段排列的独立细胞，含候选标签，非时间序列。C (n = '+plotted+') '+(superplot.value?'按重复汇总已采用阶段比例':'实测特征散点图')+
    '\nMethods: Failed, out-of-domain, rejected, excluded and unresolved records were omitted ('+(props.rows.length-n)+'). '+counts+'. '+repSummary+gateInfo+'. '+(stats.value||'No group test.')+
    '\nFigure: A, '+(field.value?.name||'field unavailable')+' (scale bar '+scale+', dashed outlines require review). B, representative cells ordered by phase, including provisional calls, not a time series. C (n = '+plotted+'), '+c+'.';
});
const panelB=ref<SVGSVGElement>(),panelC=ref<SVGSVGElement>();
watch([mode,preset,summary,target,stack,brush,xKey,yKey,field],()=>compose.value=false);
async function make(){
  if(!superplot.value&&mode.value!=='散点设门')mode.value='散点设门';
  await nextTick();compose.value=true;
  await nextTick();
  for(const [el,src] of [[panelB.value,film.value],[panelC.value,chart.value]]){
    if(el&&src)el.replaceChildren(...Array.from(src.children,c=>c.cloneNode(true)));
  }
}
async function copy(){await navigator.clipboard.writeText(legend.value);notify('图注已复制')}
</script>
<template>
<section class="research" v-show="active">
  <div class="batch-toolbar research-modes">
    <button v-for="m in ['散点设门','DNA 双峰','箱线图','PCA 形态投影','周期轨迹','重复对比']" :aria-pressed="mode===m" :disabled="m==='DNA 双峰'&&channel!=='fluorescence'" @click="mode=m;compose=false">{{m}}</button>
    <select v-model="preset" aria-label="图表预设"><option>科研论文</option><option>学术汇报</option><option>钛黑展示</option></select>
  </div>
  <p>可探索 {{rows.length}} / {{props.rows.length}} 张 · 含待审核预测 · 排除不合格、越界及人工排除项{{pending?'正在计算…':''}}</p>
  <CycleTrajectory v-if="cycle" :rows="rows" :data="trajectory" :channel="channel" :ink="ink" :paper="paper" :pending="pending" @detail="detail"/>
  <template v-else>
  <div class="batch-toolbar" v-if="superplot">
    <button @click="stack=!stack">{{stack?'100% 堆叠':'分组均值 ± SD'}}</button>
    <select v-model="target" aria-label="检验阶段"><option v-for="l in labels">{{l}}</option></select>
    <label v-if="eligible"><input type="checkbox" v-model="independent"/>各组重复独立，按重复检验</label>
    <span v-if="stats">{{stats}}</span>
    <span v-else-if="eligible&&independent&&!pending">重复占比无差异，无法计算秩检验。</span>
    <span v-if="!eligible">检验条件：人工审核 · 每组 ≥ 2 独立重复 · 完整组与重复编号</span>
    <small v-if="summary.missing">{{summary.missing}} 张缺少组名或重复编号，未计入重复对比。</small>
    <p v-for="(g,i) in summary.series">{{g.name}} · {{g.members.map(r=>r.id+' / '+r.fields+' 视野 / '+r.n+' 张').join('，')}}<template v-if="test?.groups[i]"> · {{test.groups[i].mean.toFixed(2)}} ± {{test.groups[i].sd.toFixed(2)}}%</template></p>
  </div>
  <div v-else-if="!hist&&!pca" class="batch-toolbar">
    <label v-if="!box">X <select v-model="xKey" aria-label="横轴"><option v-for="k in keys" :value="k">{{featureLabels[k]||k}}</option></select></label>
    <label>Y <select v-model="yKey" aria-label="纵轴"><option v-for="k in keys" :value="k">{{featureLabels[k]||k}}</option></select></label>
  </div>
  <p v-if="hist">{{peaks.length?peaks.map(([m,w],i)=>(i?'≈4N ':'≈2N ')+m.toFixed(1)+' · '+(w*100).toFixed(1)+'%').join(' / '):'至少 20 张且双峰拟合优于单峰才标注'}} · 灰度仅作参考，需同曝光、染色与 DNA 对照校准</p>
  <svg ref="chart" class="gate-chart" viewBox="0 0 800 330" :font-size="size" :fill="ink" @pointerdown="start" @pointermove="move" @pointerup="move($event);drag=false" @pointercancel="drag=false">
    <rect width="800" height="330" :fill="paper"/>
    <SuperPlot v-if="superplot&&summary.series.length&&!summary.conflict" :series="summary.series" :ink="ink" :stack="stack"/>
    <text v-else-if="superplot" x="90" y="150">{{summary.conflict?'检测到重复图像或跨重复使用同一视野，请检查分组':'请先为已采用样本填写实验组与重复编号'}}</text>
    <g v-else>
      <path d="M65 35V268H770" fill="none" :stroke="ink"/>
      <text x="68" y="24" font-size="13">{{hist?'每箱细胞数，峰值 '+Math.max(...bins):yName}}</text>
      <text v-if="!box" x="385" y="313">{{xName}}</text>
      <g v-for="t in [0,.25,.5,.75,1]">
        <text v-if="!box" :x="75+t*680" y="288" text-anchor="middle">{{+(X[0]+t*(X[1]-X[0])).toPrecision(3)}}</text>
        <text v-if="!hist" x="59" text-anchor="end" :y="265-t*210">{{+(Y[0]+t*(Y[1]-Y[0])).toPrecision(3)}}</text>
      </g>
      <g v-if="hist">
        <rect v-for="(n,i) in bins" :x="75+i*680/28" :y="260-210*n/Math.max(1,...bins)" width="22" :height="210*n/Math.max(1,...bins)" :fill="plotAccent"/>
        <path v-for="peak in peaks" :d="'M'+px(peak[0])+' 34v230'" :stroke="plotWarning" stroke-width="2" stroke-dasharray="6 4"/>
      </g>
      <g v-else-if="box" v-for="(b,j) in boxes" :transform="'translate('+(80+660*(j+.5)/boxes.length)+' 0)'">
        <path :d="'M0 '+b.q[0]+'V'+b.q[4]" :stroke="ink"/>
        <rect x="-20" width="40" :y="b.q[3]" :height="b.q[1]-b.q[3]" :fill="plotAccent"/>
        <path :d="'M-20 '+b.q[2]+'h40'" :stroke="ink"/><text y="290" text-anchor="middle">{{b.name}}</text>
      </g>
      <g v-else>
        <g v-for="(l,i) in labels" :transform="'translate('+(210+i*82)+' 17)'">
          <circle r="4" :fill="colors[l]"/><text x="8" y="4" font-size="12">{{l}}</text>
        </g>
        <circle v-for="p in points" class="measurement-dot" :cx="px(p.x)" :cy="py(p.y)" r="4" :opacity="bounds&&!chosen.has(p.s.id)?.1:.8" :stroke="ink" stroke-width=".45" :fill="colors[category(p.s,labels.length===4)]"><title>{{p.s.name}} · {{category(p.s)}}</title></circle>
      </g>
      <rect v-if="bounds"  :x="Math.max(65,bounds.x)" :y="Math.max(32,bounds.y)" :width="Math.max(0,Math.min(770,bounds.x+bounds.width)-Math.max(65,bounds.x))" :height="Math.max(0,Math.min(267,bounds.y+bounds.height)-Math.max(32,bounds.y))" :stroke="plotAccent" :fill="plotAccent" fill-opacity=".18"/>
    </g>
  </svg>
  <div v-if="!box&&!superplot" class="batch-toolbar">
    <b>拖动框选 · {{selected.length}} 张</b>
    <button v-if="bounds" @click="brush=undefined">清空设门</button>
    <button :disabled="!selected.some(s=>s.field?.key)" @click="locate">定位视野</button>
    <template v-if="!starterMode&&selected.length&&!projectBusy">
      <input v-model="group" placeholder="新分组"/><input v-model="rep" placeholder="重复编号"/>
      <button :disabled="!group.trim()" @click="apply('归组')">归组</button><button @click="apply('排除')">排除碎片</button><button @click="apply('送审')">送入审核</button>
    </template>
  </div>
  <div class="gate-cards"><button v-for="s in selected.slice(0,120)" @click="detail(s)" :title="s.name"><img width="48" :src="s.result?.preview_png||s.image" :alt="s.name"/></button></div>
  <small v-if="selected.length>120">预览 120 张 · 操作应用全部选中项</small>
  </template>
  <div class="batch-toolbar"><b>真实细胞 · 阶段排序，非连续追踪</b>
    <button @click="graphic(film!,'montage')">胶片 SVG</button><button @click="graphic(film!,'montage',true)">胶片 PNG</button>
    <template v-if="!cycle"><button @click="graphic(chart!,'plot')">图表 SVG</button><button @click="graphic(chart!,'plot',true)">图表 PNG</button></template>
  </div>
  <svg ref="film" viewBox="0 0 800 135" :font-size="size" :fill="ink">
    <rect width="800" height="135" :fill="paper"/>
    <g v-for="({s,k},i) in strip" :transform="'translate('+(10+i*112)+' 6)'" @click="s&&detail(s)" style="cursor:pointer">
      <image v-if="s" :href="s.result?.preview_png||s.image" width="102" height="96" style="image-rendering:pixelated"/>
      <text v-else x="48" y="54">—</text><rect y="97" width="102" height="3" :fill="colors[k]"/>
      <text x="51" y="120" text-anchor="middle">{{k}}</text>
    </g>
  </svg>
  <div class="batch-toolbar">
    <select v-if="fields.length" v-model="fieldKey" aria-label="拼版视野"><option value="">首个视野</option><option v-for="f in fields" :value="f.key">{{f.name}}</option></select>
    <button class="secondary" :disabled="!field||!rows.length||superplot&&(summary.conflict||!summary.series.length||pending)"  @click="make">{{cycle?'生成论文组合图（散点）':'生成论文组合图'}}</button>
    <small v-if="!field">A 图需要从视野裁剪的样本</small>
  </div>
  <template v-if="compose&&field">
    <svg ref="figure" viewBox="0 0 1280 620" :fill="ink" :font-size="size">
      <rect width="1280" height="620" :fill="paper"/>
      <g font-size="28" font-weight="bold"><text x="18" y="36">A</text><text x="590" y="36">B</text><text x="590" y="243">C</text></g>
      <svg x="17" y="50" width="550" height="535" :viewBox="'0 0 '+field.data.width+' '+field.data.height">
        <SpatialMap :field="field.data" :boxes="field.boxes" :pixel="field.data.pixel" :rows="mapped(field.key)" :four="labels.length===4"/>
      </svg>
      <svg x="595" y="50" width="665" height="139" viewBox="0 0 800 135" ref="panelB"/>
      <svg x="595" y="255" width="665" height="335" viewBox="0 0 800 330" ref="panelC"/>
    </svg>
    <div class="batch-toolbar"><button @click="graphic(figure!,'Figure-ABC')">拼版 SVG</button>
    <button @click="graphic(figure!,'Figure-ABC',true)">300 DPI PNG</button><button @click="copy">复制双语图注</button></div>
    <textarea readonly rows="7" :value="legend" aria-label="Methods & Figure Legend"/>
  </template>
</section>
</template>
<style scoped>
.research{padding:10px 0;border-block:1px solid var(--divider);margin:12px 0;max-width:100%;min-width:0}

.research>svg{width:100%;display:block;max-width:990px;margin:auto;font-family:Arial,sans-serif}
.gate-chart{touch-action:none;cursor:crosshair;user-select:none}
p{color:var(--secondary);margin:6px 0}
.gate-cards{display:flex;gap:4px;overflow:auto}
.gate-cards button{flex:none}
input:not([type=checkbox]){width:118px}
textarea{width:100%}
button[aria-pressed=true]{color:var(--accent);background:var(--selected)}
.batch-toolbar{gap:6px;margin-block:6px}.research-modes{border-bottom:1px solid var(--divider);padding-bottom:8px}.research-modes button{padding-inline:8px}.research-modes select{margin-left:auto;max-width:100%}.batch-toolbar label{min-width:0}.batch-toolbar select{max-width:180px}.batch-toolbar input{max-width:100%}
</style>
