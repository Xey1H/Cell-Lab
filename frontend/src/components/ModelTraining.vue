<script setup lang="ts">
import BaselineEvaluation from './BaselineEvaluation.vue';
import LocalTraining from './LocalTraining.vue';
import { featureLabels, formatF1 } from '../metrics';
import {computed,onMounted,ref,watch} from 'vue';
import {useRoute} from 'vue-router';
import {ArrowRight,CheckCircle2,Download,RefreshCw,Wrench,Info,AlertTriangle} from 'lucide-vue-next';
import {api,textFile} from '../services';
import {notify} from '../feedback';
type StageMetrics={stage:string;training_count:number;class_weight:number;test_count:number;precision:number;recall:number;f1:number;review_threshold:number|null};
type Model={id:string;name:string;kind:string;status:string;channel?:'fluorescence';version:string|null;description:string;training_summary:string;dataset:any;features:{count:number;description:string}|null;metrics:any;stage_metrics?:StageMetrics[];selection_macro_f1?:number;settings:{label:string;value:string}[];importance:{feature:string;importance:number}[];limits:string[]};
type Catalog={training_enabled:boolean;deployed_version:string|null;deployed_model_id:string|null;artifact_version:string|null;models:Model[]};
const route=useRoute();
const expanded=ref(route.query.evaluation==='1');
watch(()=>route.query.evaluation,v=>{if(v==='1'){selectedId.value='brightfield-current';expanded.value=true}});
const report=ref<Catalog|null>(null),selectedId=ref('brightfield-current'),loading=ref(true),error=ref('');
const selected=computed(()=>report.value?.models.find(m=>m.id===selectedId.value));
const deployed=computed(()=>report.value?.models.filter(model=>model.status==='deployed')??[]);
const statusLabel=(m:Model)=>({deployed:'当前识别使用',trained:'已训练 · 未加载',reference:'已训练 · 对照',planned:'待开发'}[m.status]||m.status);
const percent=(value:number)=>`${(value*100).toFixed(2)}%`;
function featureName(name: string) {
  const spectral = /^level_(\d+)_(area|components|second_fraction|separation|major|minor)$/.exec(name);
  const names: Record<string,string> = {area_px2:'面积', regions:'前景区域数', signal_sum:'背景校正信号总和', signal_mean:'平均信号', signal_std:'信号标准差', signal_p25:'信号第 25 百分位', signal_p50:'信号中位数', signal_p75:'信号第 75 百分位', signal_p95:'信号第 95 百分位', gradient_mean:'平均梯度', gradient_p90:'梯度第 90 百分位', laplace_mean:'局部细节强度', radius_iqr:'径向距离四分位距', background:'边缘背景中位数', background_p90:'边缘背景第 90 百分位', saturated_fraction:'饱和像素比例', major_px:'荧光前景长轴', minor_px:'荧光前景短轴'};
  return spectral ? `${spectral[1]}% 强度层 · ${({ area:'前景面积',components:'区域数',second_fraction:'次区域面积比',separation:'区域间距',major:'长轴',minor:'短轴' })[spectral[2] as 'area'|'components'|'second_fraction'|'separation'|'major'|'minor']}` : names[name] ?? featureLabels[name] ?? name;
}
function selectFromRoute() {
 const requested = route.query.model;
 if (typeof requested === 'string' && report.value?.models.some(model => model.id === requested)) selectedId.value = requested;
}
watch(()=>route.query.model, selectFromRoute);
async function load(){loading.value=true;error.value='';try{report.value=await api('model-catalog');if(!report.value?.models.some(m=>m.id===selectedId.value))selectedId.value=report.value?.models[0]?.id||'';selectFromRoute();}catch(e){error.value=(e as Error).message;}finally{loading.value=false;}}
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
  <header class="training-heading"><div><h1>模型与微调</h1><p>用人工标签适配本项目，或查看内置模型的测试表现</p></div><span class="development-state training-development"><Wrench :size="14"/>本地训练</span></header>
  <LocalTraining/>
  <h2 class="baseline-heading">当前基线模型评估</h2>
  <div v-if="loading" class="training-loading" role="status"><RefreshCw class="spin" :size="20"/>正在读取真实模型资料…</div>
  <section v-else-if="error" class="training-error" role="alert"><AlertTriangle :size="24"/><h2>模型资料暂时无法读取</h2><p>{{error}}</p><button class="secondary" @click="load"><RefreshCw :size="14"/>重新读取资料</button></section>
  <template v-else-if="report">
   <section class="training-deployment"><div><CheckCircle2 v-if="deployed.length" :size="18"/><AlertTriangle v-else :size="18"/><p><strong>{{deployed.length?'识别服务已加载模型':'识别服务暂未加载已评价模型'}}</strong><span v-if="deployed.length">{{deployed.map(model=>(model.channel==='fluorescence'?'荧光 ':'明场 ')+model.version).join(' · ')}}</span></p></div><RouterLink :to="selected?.channel==='fluorescence'?'/fluorescence':'/studio'">前往{{selected?.channel==='fluorescence'?'荧光识别':'细胞识别'}}<ArrowRight :size="15"/></RouterLink></section>
   <div class="training-selector"><label for="training-model">查看模型</label><select id="training-model" v-model="selectedId" aria-label="查看模型"><option v-for="model in report.models" :key="model.id" :value="model.id">{{model.name}}</option></select><span v-if="selected" class="training-model-status" :class="selected.status">{{statusLabel(selected)}}</span></div>
   <section v-if="selected" class="training-model" :key="selected.id">
    <div class="training-model-heading"><h2>{{selected.kind}}</h2><span v-if="selected.version">{{selected.version}}</span></div><p class="training-model-description">{{selected.description}}</p>
    <div class="training-sections">
     <section class="training-section"><h3>数据说明</h3><template v-if="selected.dataset"><dl class="training-data"><div><dt>数据来源</dt><dd>{{selected.dataset.source}}</dd></div><div><dt>输入图像</dt><dd>{{selected.dataset.modality}} · {{selected.dataset.image_shape}}</dd></div><div><dt>有效训练图像</dt><dd>{{selected.dataset.training_count.toLocaleString()}}</dd></div><div><dt>验证 / 测试图像</dt><dd>{{selected.dataset.validation_count.toLocaleString()}} / {{selected.dataset.test_count.toLocaleString()}}</dd></div><div v-if="selected.dataset.calibration_count!=null"><dt>校准 / 复核验证</dt><dd>{{selected.dataset.calibration_count.toLocaleString()}} / {{selected.dataset.policy_count.toLocaleString()}}</dd></div><div><dt>类别</dt><dd>{{selected.dataset.classes.join(' · ')}}</dd></div><div><dt>数据许可</dt><dd>{{selected.dataset.license}}</dd></div></dl><p class="training-footnote">{{selected.dataset.note}}</p></template><p v-else class="training-empty">尚未配置训练数据。后续将支持明场图像、阶段标签和训练划分设置。</p></section>
     <section class="training-section"><h3>指标说明 <span v-if="selected.metrics">七阶段 · 内部留出测试集</span></h3><table v-if="selected.metrics" class="training-metrics"><thead><tr><th>指标</th><th>实际结果</th><th>含义</th></tr></thead><tbody><tr><th>准确率</th><td>{{percent(selected.metrics.accuracy)}}</td><td>全部测试图像中预测正确的比例</td></tr><tr><th>Macro-F1</th><td>{{formatF1(selected.metrics.macro_f1)}}</td><td>对各阶段 F1 取平均，兼顾稀有阶段</td></tr><tr><th>平衡准确率</th><td>{{percent(selected.metrics.balanced_accuracy)}}</td><td>各阶段召回率的平均值</td></tr></tbody></table><p v-else class="training-empty">尚无训练或评价结果。完成训练后才会生成真实指标。</p><p v-if="selected.dataset" class="training-footnote">{{selected.dataset.scope}}</p></section>
     <section class="training-section"><h3>训练情况与参数</h3><p class="training-summary">{{selected.training_summary}}</p><dl v-if="selected.features" class="training-data"><div><dt>模型输入</dt><dd>{{selected.features.count}} 维特征</dd></div><div><dt>特征构成</dt><dd>{{selected.features.description}}</dd></div><div v-for="setting in selected.settings" :key="setting.label"><dt>{{setting.label}}</dt><dd>{{setting.value}}</dd></div></dl><p v-else class="training-footnote">参数编辑、开始训练与模型部署功能尚未开放。</p></section>
     <section class="training-section"><h3>全局特征重要性 <span>已有模型的前六项</span></h3><table v-if="selected.importance.length" class="training-importance"><thead><tr><th>输入特征</th><th>相对重要性</th></tr></thead><tbody><tr v-for="feature in selected.importance" :key="feature.feature"><th>{{featureName(feature.feature)}}</th><td>{{percent(feature.importance)}}</td></tr></tbody></table><p v-else class="training-empty">完成训练后显示模型的特征重要性。</p><p v-if="selected.importance.length" class="training-footnote">这是模型整体的特征评分，不是单个细胞的解释，也不是概率组合权重。</p></section>
    </div>
    <section v-if="selected.stage_metrics" class="training-stage-data">
      <h3>各阶段训练与留出集表现</h3>
      <div class="training-table-scroll">
        <table class="training-metrics">
          <thead><tr><th scope="col">阶段</th><th scope="col">训练数</th><th scope="col">类别权重</th><th scope="col">测试数</th><th scope="col">精确率</th><th scope="col">召回率</th><th scope="col">F1</th><th scope="col">复核门槛</th></tr></thead>
          <tbody><tr v-for="row in selected.stage_metrics" :key="row.stage"><th scope="row">{{row.stage}}</th><td>{{row.training_count.toLocaleString()}}</td><td>{{row.class_weight.toFixed(3)}}</td><td>{{row.test_count}} <span v-if="row.test_count<20" class="metric-warning">样本少</span></td><td>{{percent(row.precision)}}</td><td>{{percent(row.recall)}}</td><td>{{formatF1(row.f1)}}</td><td>{{row.review_threshold==null?'须复核':percent(row.review_threshold)}}</td></tr></tbody>
        </table>
      </div>
      <p class="training-footnote">类别权重影响训练时不同阶段的损失贡献。复核门槛由策略验证集确定，作为内部筛查依据。</p>
    </section>
    <div class="training-limits"><AlertTriangle :size="16"/><div><p v-for="limit in selected.limits" :key="limit">{{limit}}</p></div></div>
    <button v-if="selected.channel==='fluorescence'" class="secondary training-evaluation-link" @click="downloadFluorescenceReport"><Download :size="15"/>下载完整荧光评价 JSON</button>
    <template v-else-if="selected.id==='brightfield-current'">
      <button class="secondary training-evaluation-link" :aria-expanded="expanded" @click="expanded=!expanded">{{expanded?'收起明场评价':'查看完整模型评价'}}</button>
      <BaselineEvaluation v-if="expanded"/>
    </template>
   </section>
  </template>
 </main>
</template>
