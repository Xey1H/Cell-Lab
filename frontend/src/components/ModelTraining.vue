<script setup lang="ts">
import {computed,onMounted,ref} from 'vue';
import {ArrowRight,CheckCircle2,RefreshCw,Wrench,Info,AlertTriangle} from 'lucide-vue-next';
import {api} from '../services';
type Model={id:string;name:string;kind:string;status:string;version:string|null;description:string;training_summary:string;dataset:any;features:{count:number;description:string}|null;metrics:any;selection_macro_f1?:number;settings:{label:string;value:string}[];importance:{feature:string;importance:number}[];limits:string[]};
type Catalog={training_enabled:boolean;deployed_version:string|null;deployed_model_id:string|null;artifact_version:string;models:Model[]};
const report=ref<Catalog|null>(null),selectedId=ref('brightfield-current'),loading=ref(true),error=ref('');
const selected=computed(()=>report.value?.models.find(m=>m.id===selectedId.value));
const statusLabel=(m:Model)=>({deployed:'当前识别使用',trained:'已训练 · 未加载',reference:'已训练 · 对照',planned:'待开发'}[m.status]||m.status);
const percent=(value:number)=>`${(value*100).toFixed(2)}%`;
const featureName=(name:string)=>({area_px2:'细胞面积',aspect_ratio:'长宽比',solidity:'实心度',eccentricity:'偏心率',equivalent_diameter_px:'等效直径',major_axis_px:'主轴长度',minor_axis_px:'次轴长度',circularity:'圆度',perimeter_px:'周长'}[name]||name);
async function load(){loading.value=true;error.value='';try{report.value=await api('model-catalog');if(!report.value?.models.some(m=>m.id===selectedId.value))selectedId.value=report.value?.models[0]?.id||'';}catch(e){error.value=(e as Error).message;}finally{loading.value=false;}}
onMounted(load);
</script>

<template>
 <main class="training-page scroll">
  <header class="training-heading"><div><h1>模型训练</h1><p>查看模型、训练数据与评价记录</p></div><span class="development-state training-development"><Wrench :size="14"/>正在开发中</span></header>
  <div class="training-notice" role="status"><Info :size="17"/><p>训练操作正在开发中。本阶段仅查看已有模型资料；选择模型不会切换当前识别模型，也不会启动新的训练。</p></div>
  <div v-if="loading" class="training-loading" role="status"><RefreshCw class="spin" :size="20"/>正在读取真实模型资料…</div>
  <section v-else-if="error" class="training-error" role="alert"><AlertTriangle :size="24"/><h2>模型资料暂时无法读取</h2><p>{{error}}</p><button class="secondary" @click="load"><RefreshCw :size="14"/>重新读取资料</button></section>
  <template v-else-if="report">
   <section class="training-deployment"><div><CheckCircle2 v-if="report.deployed_model_id" :size="18"/><AlertTriangle v-else :size="18"/><p><strong>{{report.deployed_model_id?'当前识别使用已训练的明场组合模型':'当前没有与资料版本一致的已加载模型'}}</strong><span>{{report.deployed_version?'服务版本 v'+report.deployed_version:'识别服务尚未加载模型'}} · 资料版本 v{{report.artifact_version}}</span></p></div><RouterLink to="/studio">前往细胞识别<ArrowRight :size="15"/></RouterLink></section>
   <div class="training-selector"><label for="training-model">查看模型</label><select id="training-model" v-model="selectedId" aria-label="查看模型"><option v-for="model in report.models" :key="model.id" :value="model.id">{{model.name}}</option></select><span v-if="selected" class="training-model-status" :class="selected.status">{{statusLabel(selected)}}</span></div>
   <section v-if="selected" class="training-model" :key="selected.id">
    <div class="training-model-heading"><h2>{{selected.kind}}</h2><span v-if="selected.version">{{selected.version}}</span></div><p class="training-model-description">{{selected.description}}</p>
    <div class="training-sections">
     <section class="training-section"><h3>数据说明</h3><template v-if="selected.dataset"><dl class="training-data"><div><dt>数据来源</dt><dd>{{selected.dataset.source}}</dd></div><div><dt>输入图像</dt><dd>{{selected.dataset.modality}} · {{selected.dataset.image_shape}}</dd></div><div><dt>有效训练图像</dt><dd>{{selected.dataset.training_count.toLocaleString()}}</dd></div><div><dt>验证 / 测试图像</dt><dd>{{selected.dataset.validation_count.toLocaleString()}} / {{selected.dataset.test_count.toLocaleString()}}</dd></div><div><dt>类别</dt><dd>{{selected.dataset.classes.join(' · ')}}</dd></div><div><dt>数据许可</dt><dd>{{selected.dataset.license}}</dd></div></dl><p class="training-footnote">{{selected.dataset.note}}</p></template><p v-else class="training-empty">尚未配置训练数据。后续将支持明场图像、阶段标签和训练划分设置。</p></section>
     <section class="training-section"><h3>指标说明 <span v-if="selected.metrics">七阶段 · 内部留出测试集</span></h3><table v-if="selected.metrics" class="training-metrics"><thead><tr><th>指标</th><th>实际结果</th><th>含义</th></tr></thead><tbody><tr><th>准确率</th><td>{{percent(selected.metrics.accuracy)}}</td><td>全部测试图像中预测正确的比例</td></tr><tr><th>Macro-F1</th><td>{{selected.metrics.macro_f1.toFixed(3)}}</td><td>对各阶段 F1 取平均，兼顾稀有阶段</td></tr><tr><th>平衡准确率</th><td>{{percent(selected.metrics.balanced_accuracy)}}</td><td>各阶段召回率的平均值</td></tr></tbody></table><p v-else class="training-empty">尚无训练或评价结果。完成训练后才会生成真实指标。</p><p v-if="selected.dataset" class="training-footnote">{{selected.dataset.scope}}</p></section>
     <section class="training-section"><h3>训练情况与参数</h3><p class="training-summary">{{selected.training_summary}}</p><dl v-if="selected.features" class="training-data"><div><dt>模型输入</dt><dd>{{selected.features.count}} 维特征</dd></div><div><dt>特征构成</dt><dd>{{selected.features.description}}</dd></div><div v-for="setting in selected.settings" :key="setting.label"><dt>{{setting.label}}</dt><dd>{{setting.value}}</dd></div></dl><p v-else class="training-footnote">参数编辑、开始训练与模型部署功能尚未开放。</p></section>
     <section class="training-section"><h3>全局特征重要性 <span>已有模型的前六项</span></h3><table v-if="selected.importance.length" class="training-importance"><thead><tr><th>输入特征</th><th>相对重要性</th></tr></thead><tbody><tr v-for="feature in selected.importance" :key="feature.feature"><th>{{featureName(feature.feature)}}</th><td>{{percent(feature.importance)}}</td></tr></tbody></table><p v-else class="training-empty">完成训练后显示模型的特征重要性。</p><p v-if="selected.importance.length" class="training-footnote">这是模型整体的特征评分，不是单个细胞的解释，也不是概率组合权重。</p></section>
    </div>
    <div class="training-limits"><AlertTriangle :size="16"/><div><p v-for="limit in selected.limits" :key="limit">{{limit}}</p></div></div>
    <RouterLink v-if="selected.metrics" class="training-evaluation-link" :to="{path:'/analysis',query:{evaluation:'1'}}">查看完整模型评价<ArrowRight :size="15"/></RouterLink>
   </section>
  </template>
 </main>
</template>
