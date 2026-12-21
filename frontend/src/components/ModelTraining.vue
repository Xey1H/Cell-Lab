<script setup lang="ts">
import BaselineEvaluation from './BaselineEvaluation.vue';
import ModelDiagnostics from './ModelDiagnostics.vue';
import JointDiagnostics from './JointDiagnostics.vue';
import LocalTraining from './LocalTraining.vue';
import { featureLabels, formatF1 } from '../metrics';
import {computed,onMounted,ref,watch} from 'vue';
import {useRoute} from 'vue-router';
import {ArrowRight,Download,RefreshCw,AlertTriangle} from 'lucide-vue-next';
import {api,textFile} from '../services';
import {notify} from '../feedback';
type StageMetrics={stage:string;training_count?:number;class_weight?:number;test_count:number;precision:number;recall:number;f1:number;review_threshold?:number|null};
type Model={id:string;name:string;kind:string;status:string;channel?:'fluorescence';version:string|null;description:string;training_summary:string;dataset:any;features:{count:number;description:string}|null;metrics:any;stage_metrics?:StageMetrics[];selection_macro_f1?:number;settings:{label:string;value:string}[];importance:{feature:string;importance:number}[];limits:string[];confusion_matrix?:InstanceType<typeof ModelDiagnostics>['$props']['matrix'];feature_groups?:InstanceType<typeof ModelDiagnostics>['$props']['groups']};
type Catalog={joint?:any;training_enabled:boolean;deployed_version:string|null;deployed_model_id:string|null;artifact_version:string|null;models:Model[]};
const route=useRoute();
const activeTab=ref<'diagnostics'|'local'>('diagnostics');
const expanded=ref(route.query.evaluation==='1');
watch(()=>route.query.evaluation,v=>{if(v==='1'){activeTab.value='diagnostics';selectedId.value='brightfield-current';expanded.value=true}});
const modelViews=[{id:'brightfield-current',label:'明场模型'},{id:'fluorescence-current',label:'荧光模型'},{id:'joint',label:'双通道联合'}] as const;
type ModelView=typeof modelViews[number]['id'];
const report=ref<Catalog|null>(null),selectedId=ref<ModelView>('brightfield-current'),loading=ref(true),error=ref('');
const evaluationModel=ref('');
const selected=computed(()=>report.value?.models.find(m=>m.id===selectedId.value));
const stagePerformance=computed<StageMetrics[]>(()=>{
  const model=selected.value;
  if(model?.stage_metrics)return model.stage_metrics;
  const metrics=model?.metrics;
  if(!metrics?.classes||!metrics.per_class)return [];
  return metrics.classes.map((stage:string)=>{
    const row=metrics.per_class[stage];
    return {stage,test_count:row.support,precision:row.precision,recall:row.recall,f1:row['f1-score']};
  });
});
const deployed=computed(()=>report.value?.models.filter(model=>model.status==='deployed')??[]);
const statusLabel=(m:Model)=>({deployed:'当前识别使用',trained:'已训练 · 未加载'}[m.status]||m.status);
const percent=(value:number)=>`${(value*100).toFixed(2)}%`;
function featureName(name: string) {
  const spectral = /^level_(\d+)_(area|components|second_fraction|separation|major|minor)$/.exec(name);
  const names: Record<string,string> = {area_px2:'面积', regions:'前景区域数', signal_sum:'背景校正信号总和', signal_mean:'平均信号', signal_std:'信号标准差', signal_p25:'信号第 25 百分位', signal_p50:'信号中位数', signal_p75:'信号第 75 百分位', signal_p95:'信号第 95 百分位', gradient_mean:'平均梯度', gradient_p90:'梯度第 90 百分位', laplace_mean:'局部细节强度', radius_iqr:'径向距离四分位距', background:'边缘背景中位数', background_p90:'边缘背景第 90 百分位', saturated_fraction:'饱和像素比例', major_px:'荧光前景长轴', minor_px:'荧光前景短轴'};
  return spectral ? `${spectral[1]}% 强度层 · ${({ area:'前景面积',components:'区域数',second_fraction:'次区域面积比',separation:'区域间距',major:'长轴',minor:'短轴' })[spectral[2] as 'area'|'components'|'second_fraction'|'separation'|'major'|'minor']}` : names[name] ?? featureLabels[name] ?? name;
}
function selectFromRoute() {
 const requested = route.query.model;
 if (requested==='fluorescence-current'||requested==='brightfield-current'||requested==='joint') selectedId.value=requested;
 else if (requested==='random-forest-reference') {
   selectedId.value='brightfield-current';expanded.value=true;evaluationModel.value='Random Forest';
 }
}
watch(()=>route.query.model, ()=>{activeTab.value='diagnostics';selectFromRoute()});
async function load(){loading.value=true;error.value='';try{report.value=await api('model-catalog');if(!report.value?.models.some(m=>m.id===selectedId.value)&&selectedId.value!=='joint'&&report.value?.models.some(m=>m.id==='fluorescence-current'))selectedId.value='fluorescence-current';selectFromRoute();}catch(e){error.value=(e as Error).message;}finally{loading.value=false;}}
async function downloadFluorescenceReport() {
  try {
    const data = await api('fluorescence/info');
    if (!data.report) throw new Error('荧光评价报告暂不可用。');
    textFile(JSON.stringify(data.report,null,2),'CellCycleLab-fluorescence-evaluation.json','application/json');
  } catch (error) { notify((error as Error).message, 'error'); }
}
onMounted(load);
</script>

<template>
 <main class="training-page scroll">
  <header class="training-heading">
    <div><h1>模型与微调</h1></div>
    <span v-if="report&&!error" class="training-deployment">
      {{deployed.length?'已加载 · '+deployed.map(m=>(m.channel==='fluorescence'?'荧光 ':'明场 ')+m.version).join(' · '):'模型未加载'}}
    </span>
  </header>
  <div class="segmented view-tabs" aria-label="模型视图">
    <button :class="{active:activeTab==='diagnostics'}" :aria-pressed="activeTab==='diagnostics'" @click="activeTab='diagnostics'">内置模型与诊断</button>
    <button :class="{active:activeTab==='local'}" :aria-pressed="activeTab==='local'" @click="activeTab='local'">本地适配微调</button>
  </div>
  <section v-show="activeTab==='local'">
    <LocalTraining/>
  </section>
  <section v-show="activeTab==='diagnostics'">
  <div v-if="loading" class="training-loading" role="status"><RefreshCw class="spin" :size="20"/>正在加载模型…</div>
  <section v-else-if="error" class="training-error" role="alert"><AlertTriangle :size="24"/><h2>模型资料暂时无法读取</h2><p>{{error}}</p><button class="secondary" @click="load"><RefreshCw :size="14"/>重新读取资料</button></section>
  <template v-else-if="report">
   <div class="training-selector">
     <div class="segmented model-views" role="group" aria-label="查看模型">
       <button v-for="model in modelViews" :key="model.id" :class="{active:selectedId===model.id}" :aria-pressed="selectedId===model.id" @click="selectedId=model.id">{{model.label}}</button>
     </div>
     <span v-if="selected" class="training-model-status" :class="selected.status">{{statusLabel(selected)}}</span>
     <RouterLink v-if="selected?.status==='deployed'" :to="selected.channel==='fluorescence'?'/fluorescence':'/studio'">
       前往{{selected.channel==='fluorescence'?'荧光识别':'细胞识别'}}<ArrowRight :size="15"/>
     </RouterLink>
   </div>
   <template v-if="selectedId==='joint'">
     <JointDiagnostics v-if="report.joint?.enabled&&activeTab==='diagnostics'" :report="report.joint"/>
     <p v-else-if="!report.joint?.enabled" class="training-empty">双通道联合评价暂不可用。</p>
   </template>
   <section v-else-if="selected" class="training-model" :key="selected.id">
    <div class="training-model-heading"><h2>{{selected.kind}}</h2><span v-if="selected.version">{{selected.version}}</span></div><p class="training-model-description">{{selected.description}}</p>
    <div class="training-sections">
     <section class="training-section"><h3>训练数据</h3><template v-if="selected.dataset"><dl class="training-data"><div><dt>数据来源</dt><dd>{{selected.dataset.source}}</dd></div><div><dt>输入图像</dt><dd>{{selected.dataset.modality}} · {{selected.dataset.image_shape}}</dd></div><div><dt>有效训练图像</dt><dd>{{selected.dataset.training_count.toLocaleString()}}</dd></div><div><dt>验证 / 测试图像</dt><dd>{{selected.dataset.validation_count.toLocaleString()}} / {{selected.dataset.test_count.toLocaleString()}}</dd></div><div v-if="selected.dataset.calibration_count!=null"><dt>校准 / 复核验证</dt><dd>{{selected.dataset.calibration_count.toLocaleString()}} / {{selected.dataset.policy_count.toLocaleString()}}</dd></div><div><dt>类别</dt><dd>{{selected.dataset.classes.join(' · ')}}</dd></div><div><dt>数据许可</dt><dd>{{selected.dataset.license}}</dd></div></dl><p class="training-footnote">{{selected.dataset.note}}</p></template><p v-else class="training-empty">暂无训练数据。</p></section>
     <section class="training-section"><h3>测试表现 <span v-if="selected.metrics">七阶段 · 内部留出测试集</span></h3><table v-if="selected.metrics" class="training-metrics"><thead><tr><th>指标</th><th>实际结果</th><th>含义</th></tr></thead><tbody><tr><th>准确率</th><td>{{percent(selected.metrics.accuracy)}}</td><td>预测正确比例</td></tr><tr><th>Macro-F1</th><td>{{formatF1(selected.metrics.macro_f1)}}</td><td>各阶段 F1 平均值</td></tr><tr><th>平衡准确率</th><td>{{percent(selected.metrics.balanced_accuracy)}}</td><td>各阶段召回率的平均值</td></tr></tbody></table><p v-else class="training-empty">暂无评价。</p><p v-if="selected.dataset" class="training-footnote">{{selected.dataset.scope}}</p></section>
     <ModelDiagnostics :matrix="selected.confusion_matrix" :groups="selected.feature_groups" :feature-name="featureName"/>
     <details class="training-section"><summary>训练情况与参数</summary><p class="training-summary">{{selected.training_summary}}</p><dl v-if="selected.features" class="training-data"><div><dt>模型输入</dt><dd>{{selected.features.count}} 维特征</dd></div><div><dt>特征构成</dt><dd>{{selected.features.description}}</dd></div><div v-for="setting in selected.settings" :key="setting.label"><dt>{{setting.label}}</dt><dd>{{setting.value}}</dd></div></dl><p v-else class="training-footnote">暂无参数。</p></details>
     <details class="training-section"><summary>全局特征重要性 · 前六项</summary><table v-if="selected.importance.length" class="training-importance"><thead><tr><th>输入特征</th><th>相对重要性</th></tr></thead><tbody><tr v-for="feature in selected.importance" :key="feature.feature"><th>{{featureName(feature.feature)}}</th><td>{{percent(feature.importance)}}</td></tr></tbody></table><p v-else class="training-empty">完成训练后显示模型的特征重要性。</p><p v-if="selected.importance.length" class="training-footnote">全局参考 · 非单例解释</p></details>
    </div>
    <section v-if="stagePerformance.length" class="training-stage-data">
      <h3>{{selected.stage_metrics?'各阶段训练与留出集表现':'各阶段留出集表现'}}</h3>
      <div class="training-table-scroll">
        <table class="training-metrics">
          <thead><tr><th scope="col">阶段</th><th v-if="selected.stage_metrics" scope="col">训练数</th><th v-if="selected.stage_metrics" scope="col">类别权重</th><th scope="col">测试数</th><th scope="col">精确率</th><th scope="col">召回率</th><th scope="col">F1</th><th v-if="selected.stage_metrics" scope="col">复核门槛</th></tr></thead>
          <tbody><tr v-for="row in stagePerformance" :key="row.stage"><th scope="row">{{row.stage}}</th><td v-if="selected.stage_metrics">{{row.training_count?.toLocaleString()}}</td><td v-if="selected.stage_metrics">{{row.class_weight?.toFixed(3)}}</td><td>{{row.test_count}} <span v-if="row.test_count<20" class="metric-warning">样本少</span></td><td>{{percent(row.precision)}}</td><td>{{percent(row.recall)}}</td><td>{{formatF1(row.f1)}}</td><td v-if="selected.stage_metrics">{{row.review_threshold==null?'须复核':percent(row.review_threshold)}}</td></tr></tbody>
        </table>
      </div>
      <p v-if="selected.stage_metrics" class="training-footnote">复核门槛 · 仅筛查</p>
    </section>
    <div v-if="selected.limits.length" class="training-limits"><AlertTriangle :size="16"/><div><p v-for="limit in selected.limits" :key="limit">{{limit}}</p></div></div>
    <button v-if="selected.channel==='fluorescence'" class="secondary training-evaluation-link" @click="downloadFluorescenceReport"><Download :size="15"/>下载完整荧光评价 JSON</button>
    <template v-else-if="selected.id==='brightfield-current'">
      <button class="secondary training-evaluation-link" :aria-expanded="expanded" @click="expanded=!expanded">{{expanded?'收起明场评价':'查看完整模型评价'}}</button>
      <BaselineEvaluation v-if="expanded" :initial-model="evaluationModel"/>
    </template>
   </section>
   <p v-else class="training-empty">当前通道的模型资料暂不可用。</p>
  </template>
  </section>
 </main>
</template>
