<script setup lang="ts">
import {chartTheme} from "../chartTheme";
import {ref,computed,watch} from 'vue';
import {AlertTriangle} from 'lucide-vue-next';
import Chart from './Chart.vue';
import {metrics} from '../session';
import {stages} from '../types';
import {formatF1,formatPercent} from '../metrics';
const props={get metrics(){return metrics.value}};
const {initialModel=''}=defineProps<{initialModel?:string}>();
const four=ref(false),normalized=ref(false),model=ref(initialModel);
watch(()=>initialModel,value=>model.value=value);
const chosen=computed(()=>model.value||props.metrics?.selected_model);const evaluation=computed(()=>props.metrics?.models[chosen.value]?.test[four.value?'four':'seven']);
const {base, palette} = chartTheme();
const confusion = computed(() => {
  const e = evaluation.value;
  if (!e) return {};
  const values: number[][] = e.confusion_matrix.flatMap((row: number[], y: number) => {
    const total = Math.max(1, row.reduce((a,b) => a+b, 0));
    return row.map((count, x) => [x, y, normalized.value ? +(count/total).toFixed(3) : count]);
  });
  const max = normalized.value ? 1 : Math.max(1, ...values.map(v => v[2]));
  // On this sRGB ramp black and white reach equal contrast (4.58:1) at 67.8%.
  const data = values.map(value => ({
    value, label: {color: value[2] / max >= 0.678 ? '#000' : '#fff'},
  }));
  return {
    ...base,
    grid: {left:86, right:18, top:32, bottom:105},
    xAxis: {type:'category' as const, data:e.classes, axisLabel:{rotate:30,fontSize:11}, name:'预测', nameGap:5},
    yAxis: {type:'category' as const, data:e.classes, name:'真实', axisLabel:{fontSize:11}},
    visualMap: {
      min:0, max, calculable:true, orient:'horizontal' as const, left:'center', bottom:0,
      inRange:{color:['#0c1118', '#075985', palette.series[0]]}, textStyle:{color:palette.secondary},
    },
    series: [{type:'heatmap' as const, data, label:{show:true,fontSize:11},
      itemStyle:{borderColor:palette.panel,borderWidth:2}}],
  };
});
const comparison=computed(()=>({...base,grid:{...base.grid,bottom:75},legend:{bottom:0,textStyle:{color:palette.secondary}},xAxis:{type:'category' as const,data:Object.keys(props.metrics?.models||{})},yAxis:{type:'value' as const,max:1,splitLine:{lineStyle:{color:palette.grid}}},series:['accuracy','macro_f1','balanced_accuracy'].map((key,i)=>({name:['Accuracy','Macro-F1','Balanced Acc.'][i],type:'bar' as const,data:Object.values(props.metrics?.models||{}).map((m:any)=>m.test[four.value?'four':'seven'][key]),itemStyle:{color:palette.series[i]},barMaxWidth:30}))}));
const importance=computed(()=>({...base,grid:{left:155,right:20,top:15,bottom:25},xAxis:{type:'value' as const,splitLine:{lineStyle:{color:palette.grid}}},yAxis:{type:'category' as const,inverse:true,data:props.metrics?.models[chosen.value]?.feature_importance?.slice(0,10).map((x:any)=>x.feature),axisLabel:{fontSize:11}},series:[{type:'bar' as const,data:props.metrics?.models[chosen.value]?.feature_importance?.slice(0,10).map((x:any)=>x.importance),itemStyle:{color:palette.series[1]},barMaxWidth:12}]}));
const classF1=computed(()=>({...base,xAxis:{type:'category' as const,data:evaluation.value?.classes,axisLabel:{rotate:20,fontSize:11}},yAxis:{type:'value' as const,max:1,splitLine:{lineStyle:{color:palette.grid}}},series:[{type:'bar' as const,data:evaluation.value?.classes.map((s:string)=>evaluation.value.per_class[s]['f1-score']),itemStyle:{color:palette.series[0]},barMaxWidth:24}]}));
</script>
<template>
 <div v-if="!metrics" class="batch-empty"><AlertTriangle :size="34"/><h2>暂无真实评价报告</h2><p>请检查评价文件后刷新。</p></div><template v-else><div class="evaluation-toolbar"><label>模型 <select v-model="model"><option value="">{{metrics.selected_model}} · 验证集选中</option><option v-for="name in Object.keys(metrics.models)" :key="name">{{name}}</option></select></label><div class="segmented"><button :class="{active:!four}" @click="four=false">七阶段评价</button><button :class="{active:four}" @click="four=true">四阶段汇总</button></div><span>内部留出测试集 · seed {{metrics.metadata.seed}} · v{{metrics.metadata.version}}</span></div><div v-if="four||chosen!==metrics.selected_model" class="metric-strip"><div v-for="(label,key) in {accuracy:'Accuracy',macro_f1:'Macro-F1',balanced_accuracy:'Balanced Accuracy'}" :key="key"><span>{{label}}</span><strong>{{key==='macro_f1'?formatF1(evaluation[key]):formatPercent(evaluation[key], 2)}}</strong></div><p>以验证集七分类 Macro-F1 选择模型。<br/>四阶段结果由七阶段概率求和后重新判定。</p></div>
 <section class="chart-panel class-performance"><h2>逐阶段识别表现 · {{chosen}}</h2><table><thead><tr><th>阶段</th><th>测试数</th><th>精确率</th><th>召回率</th><th>F1</th></tr></thead><tbody><tr v-for="s in evaluation.classes" :key="s"><td>{{s}}</td><td>{{evaluation.per_class[s].support}} <span v-if="evaluation.per_class[s].support<20" class="metric-warning">样本少</span></td><td>{{(evaluation.per_class[s].precision*100).toFixed(1)}}%</td><td>{{(evaluation.per_class[s].recall*100).toFixed(1)}}%</td><td>{{formatF1(evaluation.per_class[s]['f1-score'])}} <span v-if="evaluation.per_class[s]['f1-score']<.5" class="metric-warning">偏低</span></td></tr></tbody></table></section>
 <div v-if="metrics.calibration&&chosen===metrics.selected_model" class="calibration-report"><h2>概率与复核规则 · 独立验证子集</h2><p>校准 / 策略子集：{{metrics.calibration.validation_role_counts.calibration}} / {{metrics.calibration.validation_role_counts.policy}} 个样本。测试集 ECE：{{metrics.calibration.test_raw.top_label_ece.toFixed(3)}} → {{metrics.calibration.test_calibrated.top_label_ece.toFixed(3)}}。规则接受比例：{{(metrics.calibration.selective_test.coverage*100).toFixed(1)}}%。</p><p>内部校准不等于外部验证，稀有阶段验证不足时始终要求复核。</p><details><summary>查看拒判策略与校准评价</summary><pre>{{JSON.stringify(metrics.calibration,null,2)}}</pre></details></div><div class="evaluation-grid"><section class="chart-panel"><div class="chart-title"><h2>混淆矩阵 · {{chosen}}</h2><label><input type="checkbox" v-model="normalized"/>按真实类别归一化</label></div><Chart :option="confusion"/></section><section class="chart-panel"><h2>Random Forest / XGBoost</h2><Chart :option="comparison"/></section><section class="chart-panel"><h2>全局特征重要性 · {{chosen}} · TOP 10</h2><Chart :option="importance"/><p class="muted">patch / hog / lbp 为图像空间和纹理描述，不表示已检测到细胞器。</p></section><section class="chart-panel"><h2>各类别 F1-score</h2><Chart :option="classF1"/></section></div>
 <section class="chart-panel split-table"><h2>原始划分与类别分布</h2><table><thead><tr><th>集合</th><th v-for="s in stages" :key="s">{{s}}</th><th>总计</th></tr></thead><tbody><tr v-for="(counts,key) in metrics.split_counts" :key="key"><td>{{key}}</td><td v-for="s in stages" :key="s" :data-column="s">{{counts[s]}}</td><td data-column="总计">{{Object.values(counts).reduce((a:any,b:any)=>a+b,0)}}</td></tr></tbody></table><p class="muted">分割后实际评价样本：验证 {{metrics.processed_counts.validation}} / 测试 {{metrics.processed_counts.test}}。分割失败 {{metrics.segmentation_failures.length}} 张，原因保存在报告中。</p></section><section class="chart-panel"><h2>评价边界</h2><p v-for="l in metrics.limitations" :key="l" class="muted">{{l}}</p><details><summary>模型参数与版本</summary><pre>{{JSON.stringify({metadata:metrics.metadata,parameters:metrics.models[chosen].parameters},null,2)}}</pre></details></section></template></template>
