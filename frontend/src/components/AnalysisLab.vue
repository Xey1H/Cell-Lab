<script setup lang="ts">
import {ref,computed,watch} from 'vue';import {Upload,Download,ArrowUpRight,FlaskConical,Trash2} from 'lucide-vue-next';import Chart from './Chart.vue';import {stages,type Stage} from '../types';
import {useRouter,useRoute} from 'vue-router';import {starterMode,session,canAdopt,batchBusy as busy,batchProgress as progress,batchNotice as notice,runBatch,cancelBatch,retryBatch,clearBatch,exportCsv,projectBusy,removeSample,recordModality,selectSample} from '../session';
import ExperimentSummary from './ExperimentSummary.vue';
import { finalStage, outcome, pairStatus, type ImportMode } from '../session';
import { imaging } from '../imaging';
const mode=ref<ImportMode>('brightfield'), group=ref(''), scope=ref('all');
const hints={
  brightfield:'明场 · 单细胞裁剪图，保持轮廓完整，避免粘连或多细胞视野。',
  fluorescence:'荧光 · 与 BBBC048 Ch4 相近的暗背景单细胞图。',
  paired:'双通道 · 同一细胞使用相同编号，如 01_Ch3.ome.jpg（明场）和 01_Ch4.ome.jpg（荧光）。一次最多 2500 对。'
};
import { useFileDrop } from '../fileDrop';
import { notify,confirmAction } from '../feedback';
import { featureLabels, keyFeatures, fluorescenceFeatures } from '../metrics';
const router=useRouter(),route=useRoute();
const tab=ref('batch'),input=ref<HTMLInputElement>(),filter=ref('all'),compareIds=ref<string[]>([]),compareOpen=ref(false);
watch(()=>session.samples.length,n=>{if(!n){group.value='';scope.value='all';filter.value='all';}});

const batchKeys=computed(()=>new Set(session.batchIds));
const items=computed(()=>session.samples.filter(s=>(scope.value==='all'||recordModality(s)===scope.value)&&(filter.value==='review'?outcome(s)==='待审核':batchKeys.value.has(s.id))).map(s=>({record:s,file:{name:s.name},url:s.result?.preview_png||s.image,result:s.result,error:s.error})));
const filtered=computed(()=>items.value.filter(i=>filter.value==='all'||filter.value==='failed'&&i.error||filter.value==='review'||filter.value==='disagreement'&&pairStatus(i.record)==='预测分歧'||filter.value==='uncertain'&&i.result?.prediction?.uncertain||i.result?.prediction?.stage===filter.value));
function showBatch(){
  tab.value='batch';filter.value='all';
  if(route.name==='analysis'&&(route.query.summary||route.query.review))void router.replace('/analysis');
}
function showReview(){
  tab.value='batch';filter.value='review';scope.value='all';
  void router.replace('/analysis?review=1');
}
watch(()=>route.fullPath,()=>{
  if(route.name!=='analysis')return;
  if(route.query.summary){tab.value='summary';return}
  tab.value='batch';
  if(route.query.review){
    filter.value='review';scope.value=String(route.query.channel||'all');
  }else if(route.query.batch||filter.value==='review'){
    filter.value='all';scope.value='all';
  }
},{immediate:true});
const eligible=computed(()=>filtered.value.map(i=>i.record).filter(canAdopt));
const pending=computed(()=>filtered.value.filter(i=>outcome(i.record)==='待审核').length);
const lastAdopted=ref<string[]>([]);
watch(()=>session.samples,()=>{lastAdopted.value=[]});
async function adopt(){
  const selection=eligible.value.slice();
  if(!selection.length||projectBusy.value)return;
  if(!await confirmAction('批量采用预测','当前筛选中有 '+selection.length+' 张通过策略门槛。将标为“策略采用”并计入统计，不作为人工训练标签。','采用预测'))return;
  const records=new Set(session.samples);
  const chosen=selection.filter(s=>records.has(s)&&canAdopt(s));
  lastAdopted.value=chosen.map(s=>s.id);
  for(const s of chosen)s.policyAdopted=true;
  notify('已采用 '+chosen.length+' 张预测。');
}
function undoAdopt(){
  const ids=new Set(lastAdopted.value);
  for(const s of session.samples)if(ids.has(s.id))delete s.policyAdopted;
  lastAdopted.value=[];
}
async function importFiles(files: File[]) {
  if(starterMode){notify('请在自己的项目中导入图片。','warning');return}
  if (!files.length || projectBusy.value) return;
  showBatch();
  scope.value='all';
  await runBatch(files,mode.value,group.value);
}
function upload(e:Event){const target=e.target as HTMLInputElement;const files=Array.from(target.files||[]);target.value='';void importFiles(files);}
const { active: dragging, events: dropEvents } = useFileDrop(files => { if (tab.value === 'batch' && filter.value!=='review') void importFiles(files); });
watch(notice, message => { if (message) notify(message, message.startsWith('已取消') ? 'warning' : 'error'); });
function csv(){exportCsv(filtered.value.map(i=>i.record));}
const compared = computed(() => compareIds.value.flatMap(id => session.samples.find(sample => sample.id === id) ?? []));
const comparisonFeatures = computed(() => compared.value.every(sample => recordModality(sample) === 'fluorescence') ? fluorescenceFeatures : keyFeatures);
function compareDisabled(id: string) {
  if (compareIds.value.includes(id)) return false;
  const item = session.samples.find(sample => sample.id === id);
  return compareIds.value.length >= 2 || (!!item && compared.value.some(sample => recordModality(sample) !== recordModality(item)));
}
watch(() => session.samples.map(sample => sample.id), ids => {
  compareIds.value = compareIds.value.filter(id => ids.includes(id));
  if (compareIds.value.length !== 2) compareOpen.value = false;
});
function delta(key: string) {
  const [a, b] = compared.value.map(sample => sample.result?.features[key]);
  if (a == null || b == null) return '—';
  const difference = (b - a).toFixed(3);
  return +difference === 0 ? '0.000' : +difference > 0 ? '+' + difference : difference;
}
function filterDistribution(name: string) {
  if (stages.includes(name as Stage)) filter.value = filter.value === name ? 'all' : name;
}
const base={backgroundColor:'transparent',textStyle:{color:'#94a3b8',fontFamily:'system-ui',fontSize:12},tooltip:{trigger:'item' as const},grid:{left:65,right:25,top:30,bottom:55}};
const page=ref(1);
const currentPage=computed(()=>filtered.value.slice((page.value-1)*60,page.value*60));
watch([scope,filter,()=>session.batchIds.length],()=>{page.value=1});
watch(()=>filtered.value.length,n=>{page.value=Math.min(page.value,Math.max(1,Math.ceil(n/60)))});
const mixed=computed(()=>new Set(items.value.map(i=>recordModality(i.record))).size>1);
const distribution=computed(()=>({...base,xAxis:{type:'category' as const,data:[...stages],axisLabel:{fontSize:11}},yAxis:{type:'value' as const,minInterval:1,splitLine:{lineStyle:{color:'#25303d'}}},legend:{show:mixed.value,textStyle:{color:'#a3b3c5'}},
  series:([...new Set(items.value.map(i=>recordModality(i.record)))]).map(channel=>({
    name:imaging[channel].label,type:'bar' as const,
    data:stages.map(s=>({
      value:items.value.filter(i=>recordModality(i.record)===channel&&!i.error&&i.result?.prediction?.stage===s).length,
      itemStyle:{color:filter.value===s||filter.value==='all'?(channel==='brightfield'?'#45d6c5':'#a2aef1'):'#547987'}
    })),cursor:'pointer',barMaxWidth:40
  }))}));
function open(item: typeof items.value[number]) {
  selectSample(item.record);
  router.push(recordModality(item.record) === 'fluorescence' ? '/fluorescence' : '/studio');
}
</script>
<template>
<main class="analysis-page scroll" v-on="dropEvents">
 <div v-if="dragging&&tab==='batch'&&filter!=='review'" class="file-drop-overlay" role="status"><Upload :size="25"/>松开以上传单细胞图像 · 最多 5000 张</div>
 <div class="analysis-header"><div><h1>批量与统计</h1><p>{{session.name}} · {{session.samples.length}} 张图像</p></div><div class="segmented"><button :class="{active:tab==='batch'&&filter!=='review'}" :aria-pressed="tab==='batch'&&filter!=='review'" @click="showBatch">批量列表</button><button :class="{active:tab==='batch'&&filter==='review'}" :aria-pressed="tab==='batch'&&filter==='review'" @click="showReview">审核队列</button><button :class="{active:tab==='summary'}" @click="router.replace('/analysis?summary=1')">实验统计</button></div></div>
 <ExperimentSummary v-if="tab==='summary'" :initial-channel="String(route.query.channel||scope)"/>
 <template v-else-if="tab==='batch'">
 <section v-if="!starterMode&&filter!=='review'" class="lab-import"><RouterLink to="/field">整图自动裁剪 →</RouterLink>
   <div class="segmented"><button v-for="(label,key) in {brightfield:'明场',fluorescence:'荧光',paired:'双通道配对'}" :key="key" :aria-pressed="mode===key" :class="{active:mode===key}" :disabled="busy" @click="mode=key">{{label}}</button></div>
   <input v-model="group" maxlength="40" placeholder="实验组名称（可选）" aria-label="导入实验组" :disabled="busy"/>
<button class="primary" :disabled="busy" @click="input?.click()"><Upload :size="15"/>导入图像 · 最多 5000 张</button><input ref="input" type="file" accept="image/png,image/jpeg,image/tiff" multiple hidden @change="upload"/><small>{{hints[mode]}}</small></section>
 <div class="batch-toolbar"><select aria-label="结果通道" v-model="scope"><option value="all">全部通道</option><option value="brightfield">仅明场</option><option value="fluorescence">仅荧光</option></select><select v-model="filter" aria-label="筛选批量结果"><option value="all">全部样本</option><option v-for="s in stages" :key="s">{{s}}</option><option value="disagreement">双通道预测分歧</option><option value="review">待人工审核</option><option value="uncertain">不确定预测</option><option value="failed">处理失败</option></select><button v-if="busy" class="secondary" @click="cancelBatch">取消剩余任务</button><button v-else-if="items.some(i=>i.error)" class="secondary" @click="retryBatch">重试失败样本</button><button v-if="items.length&&!busy&&filter!=='review'" class="quiet" @click="clearBatch">清空批次视图</button><span v-if="filter==='review'">{{items.length}} 张待审核 · 含单图和批量样本</span><span v-else-if="items.length">{{progress}} / {{session.batchIds.length}} 已处理或返回状态</span><button class="secondary" :disabled="!filtered.length||busy" @click="csv"><Download :size="14"/>导出 CSV</button></div><button v-if="compareIds.length===2" class="secondary" @click="compareOpen=!compareOpen">{{compareOpen?'关闭样本比较':'比较所选两个样本'}}</button><progress v-if="busy" :value="progress" :max="items.length"/>
 <div v-if="!busy&&(pending||lastAdopted.length)" class="flow-notice">
    <span v-if="pending">{{pending}} 张待审核 · {{starterMode?"点开样本，比较两个通道后记录判断。":"仅采用通过策略的间期样本，视野裁剪和冲突样本需逐张复核。"}}</span>
    <button v-if="pending&&!starterMode" class="secondary" :disabled="!eligible.length||projectBusy" @click="adopt">采用通过策略的预测（{{eligible.length}}）</button>
    <button v-if="lastAdopted.length" @click="undoAdopt">撤销上次批量采用</button>
    <button v-if="pending&&filter!=='review'" @click="showReview">去审核队列 →</button>
    <button @click="router.replace('/analysis?summary=1')">查看统计 →</button>
  </div>
  <section v-if="compareOpen&&compared.length===2" class="sample-comparison"><div v-for="(s, index) in compared" :key="s.id"><img :src="s.result?.preview_png||s.image" :alt="s.name"/><h2>{{index===0?'A':'B'}} · {{s.name}}</h2><p>参考 {{s.reference||'未知'}} / 模型 {{s.result?.prediction?.stage||'未预测'}}</p><p>人工 {{s.manualStage||'未定'}} · {{outcome(s)}}</p><div v-for="key in comparisonFeatures" :key="key" class="feature-row"><span>{{featureLabels[key]}}</span><b>{{s.result?.features[key]?.toFixed(3)??'—'}}</b></div></div><div class="comparison-delta"><h2>差值 Δ（B − A）</h2><div v-for="key in comparisonFeatures" :key="key" class="feature-row"><span>{{featureLabels[key]}}</span><b :class="{changed:delta(key)!=='0.000'&&delta(key)!=='—'}">{{delta(key)}}</b></div></div></section><div v-if="!items.length" class="batch-empty"><FlaskConical :size="38"/><h2>{{filter==='review'?'当前通道没有待审核样本':'选择或拖入一组图像'}}</h2><p>{{filter==='review'?'处理失败的图像请返回批量列表重试。':hints[mode]}}</p><span v-if="filter!=='review'">PNG / JPEG / TIFF · 每张最大 10 MB · 可将一组图像拖入此页</span></div>
 <template v-else><p v-if="!filtered.length" class="muted pad">没有符合筛选条件的样本。</p><div v-if="filtered.length>60" class="batch-toolbar"><button class="secondary" :disabled="page===1" @click="page--">上一页</button>{{page}} / {{Math.ceil(filtered.length/60)}} · {{filtered.length}} 张<button class="secondary" :disabled="page*60>=filtered.length" @click="page++">下一页</button></div><div class="batch-grid"><div v-for="item in currentPage" :key="item.record.id" class="batch-item"><label class="compare-check"><input v-model="compareIds" type="checkbox" :value="item.record.id" :disabled="compareDisabled(item.record.id)" :aria-label="'选择比较 '+item.file.name"/>比较</label><button type="button" class="sample-remove" :disabled="projectBusy" :aria-label="'删除样本 '+item.file.name" @click="removeSample(item.record)"><Trash2 :size="15"/></button><button class="batch-cell" :disabled="!item.result || busy" @click="open(item)"><img :src="item.url" :alt="item.file.name"/><div><strong>{{item.file.name}}</strong><small v-if="item.record.field">视野裁剪{{item.record.exampleId?" · 示例":""}}</small><small>{{imaging[recordModality(item.record)].label}} · {{item.record.group||'未分组'}} · {{outcome(item.record)}} {{finalStage(item.record)}}</small><small v-if="item.record.pairId" :class="{'pair-conflict':pairStatus(item.record)==='预测分歧'}">{{pairStatus(item.record)}}</small><span v-if="item.error" class="quality-warning">{{item.error}}</span><span v-else-if="item.result">{{item.result.prediction?.stage||'模型未就绪'}} · {{item.result.prediction?(item.result.prediction.max_probability*100).toFixed(1)+'%':'仅实测'}}</span><span v-else>等待处理</span></div><ArrowUpRight :size="14"/></button></div></div><section v-if="!busy&&filter!=='review'" class="chart-panel"><h2>预测周期分布</h2><Chart :option="distribution" @select-category="filterDistribution"/><p class="muted">点击阶段柱筛选批量样本，再次点击清除筛选。按通道分别计数，配对样本各计一次。按通道查看已采用阶段分布请进入「实验统计」。</p></section></template>
 </template>
</main>
</template>

