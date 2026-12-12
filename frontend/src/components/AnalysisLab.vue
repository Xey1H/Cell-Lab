<script setup lang="ts">
import {ref,computed,watch} from 'vue';import {Upload,Download,ArrowUpRight,FlaskConical,AlertTriangle,Trash2} from 'lucide-vue-next';import Chart from './Chart.vue';import {stages,type Stage} from '../types';
import {useRouter,useRoute} from 'vue-router';import {session,metrics,batchBusy as busy,batchProgress as progress,batchNotice as notice,runBatch,cancelBatch,retryBatch,clearBatch,exportCsv,projectBusy,removeSample,recordModality,selectSample} from '../session';
import ExperimentSummary from './ExperimentSummary.vue';
import { finalStage, outcome, pairStatus, type ImportMode } from '../session';
import { imaging } from '../imaging';
const mode=ref<ImportMode>('brightfield'), group=ref(''), scope=ref('all');
const hints={
  brightfield:'明场 · 单细胞裁剪图，保持轮廓完整，避免粘连或多细胞视野。',
  fluorescence:'荧光 · 与 BBBC048 Ch4 相近的暗背景单细胞图，66 × 66 px、8 位灰度。',
  paired:'双通道 · 同一细胞使用相同编号，如 01_Ch3.ome.jpg（明场）和 01_Ch4.ome.jpg（荧光）。一次最多 2500 对。'
};
import { useFileDrop } from '../fileDrop';
import { notify } from '../feedback';
import { featureLabels, keyFeatures, fluorescenceFeatures, formatF1, formatPercent } from '../metrics';
const router=useRouter(),route=useRoute();const props={get metrics(){return metrics.value}};
const tab=ref(new URLSearchParams(location.search).get('evaluation')==='1'?'evaluation':'batch'),input=ref<HTMLInputElement>(),filter=ref('all'),four=ref(false),normalized=ref(false),model=ref(''),compareIds=ref<string[]>([]),compareOpen=ref(false);
watch(()=>route.query.summary,value=>{if(value==='1')tab.value='summary';},{immediate:true});
watch(tab,value=>{
  if(route.name==='analysis' && (value==='summary'||route.query.summary)){
    router.replace({query:{...route.query,summary:value==='summary'?'1':undefined,evaluation:undefined}});
  }
});
watch(()=>session.samples.length,n=>{if(!n){group.value='';scope.value='all';filter.value='all';}});

watch(()=>route.query.evaluation,value=>{if(value==='1')tab.value='evaluation';},{immediate:true});
const batchKeys=computed(()=>new Set(session.batchIds));
const items=computed(()=>session.samples.filter(s=>(scope.value==='all'||recordModality(s)===scope.value)&&(filter.value==='review'?outcome(s)==='待审核':batchKeys.value.has(s.id))).map(s=>({record:s,file:{name:s.name},url:s.result?.preview_png||s.image,result:s.result,error:s.error})));
const filtered=computed(()=>items.value.filter(i=>filter.value==='all'||filter.value==='failed'&&i.error||filter.value==='review'||filter.value==='disagreement'&&pairStatus(i.record)==='预测分歧'||filter.value==='uncertain'&&i.result?.prediction?.uncertain||i.result?.prediction?.stage===filter.value));
watch(()=>route.query.batch,v=>{if(v==='1'){scope.value='all';showBatch()}},{immediate:true});
function showBatch() { tab.value = 'batch'; filter.value = 'all'; }
function showReview() { tab.value = 'batch'; filter.value = 'review'; scope.value='all'; }
async function importFiles(files: File[]) {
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
const chosen=computed(()=>model.value||props.metrics?.selected_model);const evaluation=computed(()=>props.metrics?.models[chosen.value]?.test[four.value?'four':'seven']);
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
const confusion=computed(()=>{const e=evaluation.value;if(!e)return {};const data=e.confusion_matrix.flatMap((row:number[],y:number)=>row.map((v:number,x:number)=>[x,y,normalized.value?+(v/Math.max(1,row.reduce((a,b)=>a+b,0))).toFixed(3):v]));return {...base,grid:{left:90,right:25,top:20,bottom:95},xAxis:{type:'category' as const,data:e.classes,axisLabel:{rotate:25,fontSize:11},name:'预测'},yAxis:{type:'category' as const,data:e.classes,name:'真实',axisLabel:{fontSize:11}},visualMap:{min:0,max:normalized.value?1:Math.max(...data.map((a:number[])=>a[2])),calculable:true,orient:'horizontal' as const,left:'center',bottom:0,inRange:{color:['#18242e','#296961','#45d6c5']},textStyle:{color:'#94a3b8'}},series:[{type:'heatmap' as const,data,label:{show:true,color:'#e4edf5',fontSize:11},itemStyle:{borderColor:'#141c26',borderWidth:2}}]};});
const comparison=computed(()=>({...base,legend:{textStyle:{color:'#94a3b8'}},xAxis:{type:'category' as const,data:Object.keys(props.metrics?.models||{})},yAxis:{type:'value' as const,max:1,splitLine:{lineStyle:{color:'#25303d'}}},series:['accuracy','macro_f1','balanced_accuracy'].map((key,i)=>({name:['Accuracy','Macro-F1','Balanced Acc.'][i],type:'bar' as const,data:Object.values(props.metrics?.models||{}).map((m:any)=>m.test[four.value?'four':'seven'][key]),itemStyle:{color:['#45d6c5','#8295e8','#e6b86a'][i]},barMaxWidth:30}))}));
const importance=computed(()=>({...base,grid:{left:155,right:20,top:15,bottom:25},xAxis:{type:'value' as const,splitLine:{lineStyle:{color:'#25303d'}}},yAxis:{type:'category' as const,inverse:true,data:props.metrics?.models[chosen.value]?.feature_importance?.slice(0,10).map((x:any)=>x.feature),axisLabel:{fontSize:11}},series:[{type:'bar' as const,data:props.metrics?.models[chosen.value]?.feature_importance?.slice(0,10).map((x:any)=>x.importance),itemStyle:{color:'#8295e8'},barMaxWidth:12}]}));
const classF1=computed(()=>({...base,xAxis:{type:'category' as const,data:evaluation.value?.classes,axisLabel:{rotate:20,fontSize:11}},yAxis:{type:'value' as const,max:1,splitLine:{lineStyle:{color:'#25303d'}}},series:[{type:'bar' as const,data:evaluation.value?.classes.map((s:string)=>evaluation.value.per_class[s]['f1-score']),itemStyle:{color:'#45d6c5'},barMaxWidth:24}]}));
function open(item: typeof items.value[number]) {
  selectSample(item.record);
  router.push(recordModality(item.record) === 'fluorescence' ? '/fluorescence' : '/studio');
}
</script>
<template>
<main class="analysis-page scroll" v-on="dropEvents">
 <div v-if="dragging&&tab==='batch'&&filter!=='review'" class="file-drop-overlay" role="status"><Upload :size="25"/>松开以上传单细胞图像 · 最多 5000 张</div>
 <div class="analysis-header"><div><h1>分析与评估</h1><p>{{session.name}} · {{session.samples.length}} 张图像</p></div><div class="segmented"><button :class="{active:tab==='batch'&&filter!=='review'}" :aria-pressed="tab==='batch'&&filter!=='review'" @click="showBatch">批量分析</button><button :class="{active:tab==='batch'&&filter==='review'}" :aria-pressed="tab==='batch'&&filter==='review'" @click="showReview">审核队列</button><button :class="{active:tab==='summary'}" @click="tab='summary'">实验统计</button><button :class="{active:tab==='evaluation'}" @click="tab='evaluation'">模型评价</button></div></div>
 <ExperimentSummary v-if="tab==='summary'"/>
 <template v-else-if="tab==='batch'">
 <section v-if="filter!=='review'" class="lab-import"><RouterLink to="/field">整图自动裁剪 →</RouterLink>
   <div class="segmented"><button v-for="(label,key) in {brightfield:'明场',fluorescence:'荧光',paired:'双通道配对'}" :key="key" :aria-pressed="mode===key" :class="{active:mode===key}" :disabled="busy" @click="mode=key">{{label}}</button></div>
   <input v-model="group" maxlength="40" placeholder="实验组名称（可选）" aria-label="导入实验组" :disabled="busy"/>
<button class="primary" :disabled="busy" @click="input?.click()"><Upload :size="15"/>导入图像 · 最多 5000 张</button><input ref="input" type="file" accept="image/png,image/jpeg,image/tiff" multiple hidden @change="upload"/><small>{{hints[mode]}}</small></section>
 <div class="batch-toolbar"><select aria-label="结果通道" v-model="scope"><option value="all">全部通道</option><option value="brightfield">仅明场</option><option value="fluorescence">仅荧光</option></select><select v-model="filter" aria-label="筛选批量结果"><option value="all">全部样本</option><option v-for="s in stages" :key="s">{{s}}</option><option value="disagreement">双通道预测分歧</option><option value="review">待人工审核</option><option value="uncertain">不确定预测</option><option value="failed">处理失败</option></select><button v-if="busy" class="secondary" @click="cancelBatch">取消剩余任务</button><button v-else-if="items.some(i=>i.error)" class="secondary" @click="retryBatch">重试失败样本</button><button v-if="items.length&&!busy&&filter!=='review'" class="quiet" @click="clearBatch">清空批次视图</button><span v-if="filter==='review'">{{items.length}} 张待审核 · 含单图和批量样本</span><span v-else-if="items.length">{{progress}} / {{session.batchIds.length}} 已处理或返回状态</span><button class="secondary" :disabled="!filtered.length||busy" @click="csv"><Download :size="14"/>导出 CSV</button></div><button v-if="compareIds.length===2" class="secondary" @click="compareOpen=!compareOpen">{{compareOpen?'关闭样本比较':'比较所选两个样本'}}</button><progress v-if="busy" :value="progress" :max="items.length"/>
 <section v-if="compareOpen&&compared.length===2" class="sample-comparison"><div v-for="(s, index) in compared" :key="s.id"><img :src="s.result?.preview_png||s.image" :alt="s.name"/><h2>{{index===0?'A':'B'}} · {{s.name}}</h2><p>参考 {{s.reference||'未知'}} / 模型 {{s.result?.prediction?.stage||'未预测'}}</p><p>人工 {{s.manualStage||'未定'}} · {{s.reviewed?'已审核':'待审核'}}</p><div v-for="key in comparisonFeatures" :key="key" class="feature-row"><span>{{featureLabels[key]}}</span><b>{{s.result?.features[key]?.toFixed(3)??'—'}}</b></div></div><div class="comparison-delta"><h2>差值 Δ（B − A）</h2><div v-for="key in comparisonFeatures" :key="key" class="feature-row"><span>{{featureLabels[key]}}</span><b :class="{changed:delta(key)!=='0.000'&&delta(key)!=='—'}">{{delta(key)}}</b></div></div></section><div v-if="!items.length" class="batch-empty"><FlaskConical :size="38"/><h2>{{filter==='review'?'当前通道没有待审核样本':'选择或拖入一组图像'}}</h2><p>{{filter==='review'?'处理失败的图像请返回批量分析重试。':hints[mode]}}</p><span v-if="filter!=='review'">PNG / JPEG / TIFF · 每张最大 10 MB · 可将一组图像拖入此页</span></div>
 <template v-else><p v-if="!filtered.length" class="muted pad">没有符合筛选条件的样本。</p><div v-if="filtered.length>60" class="batch-toolbar"><button class="secondary" :disabled="page===1" @click="page--">上一页</button>{{page}} / {{Math.ceil(filtered.length/60)}} · {{filtered.length}} 张<button class="secondary" :disabled="page*60>=filtered.length" @click="page++">下一页</button></div><div class="batch-grid"><div v-for="item in currentPage" :key="item.record.id" class="batch-item"><label class="compare-check"><input v-model="compareIds" type="checkbox" :value="item.record.id" :disabled="compareDisabled(item.record.id)" :aria-label="'选择比较 '+item.file.name"/>比较</label><button type="button" class="sample-remove" :disabled="projectBusy" :aria-label="'删除样本 '+item.file.name" @click="removeSample(item.record)"><Trash2 :size="15"/></button><button class="batch-cell" :disabled="!item.result || busy" @click="open(item)"><img :src="item.url" :alt="item.file.name"/><div><strong>{{item.file.name}}</strong><small v-if="item.record.field">视野裁剪 · 需核对</small><small>{{imaging[recordModality(item.record)].label}} · {{item.record.group||'未分组'}} · {{outcome(item.record)}} {{finalStage(item.record)}}</small><small v-if="item.record.pairId" :class="{'pair-conflict':pairStatus(item.record)==='预测分歧'}">{{pairStatus(item.record)}}</small><span v-if="item.error" class="quality-warning">{{item.error}}</span><span v-else-if="item.result">{{item.result.prediction?.stage||'模型未就绪'}} · {{item.result.prediction?(item.result.prediction.max_probability*100).toFixed(1)+'%':'仅实测'}}</span><span v-else>等待处理</span></div><ArrowUpRight :size="14"/></button></div></div><section v-if="!busy&&filter!=='review'" class="chart-panel"><h2>预测周期分布</h2><Chart :option="distribution" @select-category="filterDistribution"/><p class="muted">点击阶段柱筛选批量样本，再次点击清除筛选。按通道分别计数，配对样本各计一次。按通道查看复核后分布请进入「实验统计」。</p></section></template>
 </template>
 <template v-else><div v-if="!metrics" class="batch-empty"><AlertTriangle :size="34"/><h2>暂无真实评价报告</h2><p>完成数据准备与训练后，重新进入分析实验室。<br/>这里不会使用演示指标代替实际评价。</p></div><template v-else><div class="evaluation-toolbar"><label>模型 <select v-model="model"><option value="">{{metrics.selected_model}} · 验证集选中</option><option v-for="name in Object.keys(metrics.models)" :key="name">{{name}}</option></select></label><div class="segmented"><button :class="{active:!four}" @click="four=false">七阶段评价</button><button :class="{active:four}" @click="four=true">四阶段汇总</button></div><span>内部留出测试集 · seed {{metrics.metadata.seed}} · v{{metrics.metadata.version}}</span></div><div class="metric-strip"><div v-for="(label,key) in {accuracy:'Accuracy',macro_f1:'Macro-F1',balanced_accuracy:'Balanced Accuracy'}" :key="key"><span>{{label}}</span><strong>{{key==='macro_f1'?formatF1(evaluation[key]):formatPercent(evaluation[key], 2)}}</strong></div><p>以验证集七分类 Macro-F1 选择模型。<br/>四阶段结果由七阶段概率求和后重新判定。</p></div>
 <section v-if="metrics.baseline_comparison" class="training-comparison"><h2>扩训对照 · 相同测试集</h2><p>成功提取特征的训练图像：{{metrics.baseline_comparison.processed_counts.train.toLocaleString()}} → {{metrics.processed_counts.train.toLocaleString()}}。当前部署模型 {{metrics.selected_model}}；按固定选择子集 Macro-F1 选出。</p><div class="comparison-values"><span v-for="(label,key) in {accuracy:'准确率',macro_f1:'Macro-F1',balanced_accuracy:'平衡准确率'}" :key="key">{{label}} <b>{{key==='macro_f1'?formatF1(metrics.baseline_comparison.test.seven[key]):formatPercent(metrics.baseline_comparison.test.seven[key])}} → {{key==='macro_f1'?formatF1(metrics.models[metrics.selected_model].test.seven[key]):formatPercent(metrics.models[metrics.selected_model].test.seven[key])}}</b></span></div><p>整体指标改善不代表每一阶段都改善。中期、后期和末期测试样本很少；请结合下表逐类判断。</p></section>
 <section class="chart-panel class-performance"><h2>逐阶段识别表现 · {{chosen}}</h2><table><thead><tr><th>阶段</th><th>测试数</th><th>精确率</th><th>召回率</th><th>F1</th></tr></thead><tbody><tr v-for="s in evaluation.classes" :key="s"><td>{{s}}</td><td>{{evaluation.per_class[s].support}} <span v-if="evaluation.per_class[s].support<20" class="metric-warning">样本少</span></td><td>{{(evaluation.per_class[s].precision*100).toFixed(1)}}%</td><td>{{(evaluation.per_class[s].recall*100).toFixed(1)}}%</td><td>{{formatF1(evaluation.per_class[s]['f1-score'])}} <span v-if="evaluation.per_class[s]['f1-score']<.5" class="metric-warning">偏低</span></td></tr></tbody></table></section>
 <section v-if="metrics.rare_supplement" class="training-comparison"><h2>稀有阶段样本恢复</h2><p>恢复 {{metrics.rare_supplement.recovered_training_cells}} 张曾因分割失败被排除的训练图像，训练量 {{metrics.rare_supplement.training_before}} → {{metrics.rare_supplement.training_prepared}}。外部新增细胞 {{metrics.rare_supplement.new_external_cells}}，原参考标签与验证/测试划分保留。</p><p><span v-for="s in ['Prophase','Metaphase','Anaphase','Telophase']" :key="s" class="curation-count">{{s}} {{metrics.rare_supplement.training_counts_before?.[s]??'—'}} → {{metrics.rare_supplement.training_counts[s]}}</span>。随机森林对照沿用上一轮训练，本次补充仅重训 XGBoost。</p></section><div v-if="metrics.calibration" class="calibration-report"><h2>概率与复核规则 · 独立验证子集</h2><p>校准 / 策略子集：{{metrics.calibration.validation_role_counts.calibration}} / {{metrics.calibration.validation_role_counts.policy}} 个样本。测试集 ECE：{{metrics.calibration.test_raw.top_label_ece.toFixed(3)}} → {{metrics.calibration.test_calibrated.top_label_ece.toFixed(3)}}。规则接受比例：{{(metrics.calibration.selective_test.coverage*100).toFixed(1)}}%。</p><p>模型原始分类指标见下方；温度校准不改变七分类 argmax。内部校准不等于外部验证，稀有阶段验证不足时始终要求复核。</p><details><summary>查看拒判策略与校准评价</summary><pre>{{JSON.stringify(metrics.calibration,null,2)}}</pre></details></div><div class="evaluation-grid"><section class="chart-panel"><div class="chart-title"><h2>混淆矩阵 · {{chosen}}</h2><label><input type="checkbox" v-model="normalized"/>按真实类别归一化</label></div><Chart :option="confusion"/></section><section class="chart-panel"><h2>Random Forest / XGBoost</h2><Chart :option="comparison"/></section><section class="chart-panel"><h2>全局特征重要性 · {{chosen}} · TOP 10</h2><Chart :option="importance"/><p class="muted">patch / hog / lbp 为图像空间和纹理描述，不表示已检测到细胞器。</p></section><section class="chart-panel"><h2>各类别 F1-score</h2><Chart :option="classF1"/></section></div>
 <section class="chart-panel split-table"><h2>原始划分与类别分布</h2><table><thead><tr><th>集合</th><th v-for="s in stages" :key="s">{{s}}</th><th>总计</th></tr></thead><tbody><tr v-for="(counts,key) in metrics.split_counts" :key="key"><td>{{key}}</td><td v-for="s in stages" :key="s">{{counts[s]}}</td><td>{{Object.values(counts).reduce((a:any,b:any)=>a+b,0)}}</td></tr></tbody></table><p class="muted">分割后实际评价样本：验证 {{metrics.processed_counts.validation}} / 测试 {{metrics.processed_counts.test}}。分割失败 {{metrics.segmentation_failures.length}} 张，原因保存在报告中。</p></section><section class="chart-panel"><h2>评价边界</h2><p v-for="l in metrics.limitations" :key="l" class="muted">{{l}}</p><details><summary>模型参数与版本</summary><pre>{{JSON.stringify({metadata:metrics.metadata,parameters:metrics.models[chosen].parameters},null,2)}}</pre></details></section></template></template>
</main>
</template>

