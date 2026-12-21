<script setup lang="ts">
import ResearchLab from './ResearchLab.vue';
import { computed, ref, watch, onMounted, nextTick } from 'vue';
import GroupPlot from './GroupPlot.vue';
import { Download } from 'lucide-vue-next';
import { stages, type Modality } from '../types';
import { imaging } from '../imaging';
import {notify} from '../feedback';
import {summarize} from '../replicates';

import { starterMode, predictedLabel, exportCsv, finalStage, outcome, pairStatus, projectBusy, recordModality, session, type CellRecord } from '../session';
import { api, textFile } from '../services';

const starterOnly=computed(()=>session.settings.starter==='BBBC048'&&session.samples.every(s=>!!s.exampleId));
const includeExamples = ref(starterOnly.value);
watch(()=>session.samples,()=>{includeExamples.value=starterOnly.value});
watch(starterOnly,enabled=>{includeExamples.value=enabled});
const exampleCount=computed(()=>session.samples.filter(x=>!!x.exampleId).length);
const pool=computed(()=>session.samples.filter(x=>includeExamples.value || !x.exampleId));
const props=defineProps<{initialChannel?:string}>();
const channel = ref<Modality>(props.initialChannel==='brightfield'||props.initialChannel==='fluorescence'
  ?props.initialChannel:(pool.value.at(-1)??session.samples.at(-1))?.modality??'brightfield');
const four = ref(false), preview=ref(false);
const view=ref<'overview'|'charts'|'details'>('overview');
const reportExport=ref(false);
const rows = computed(()=>pool.value.filter(s=>recordModality(s)===channel.value));
const labels = computed(()=>four.value ? ['G1','S','G2','M'] : [...stages]);
const modelLabels=computed(()=>!four.value&&rows.value.some(s=>predictedLabel(s)==='M')?[...labels.value,'M']:labels.value);
const table = ref<HTMLElement>();
function qcPass(s:CellRecord) {
  return !!s.result&&!s.error&&s.result.quality?.status!=='failed'&&!['out_of_domain','rejected'].includes(s.result.applicability?.status||'');
}
const qcRows=computed(()=>rows.value.filter(qcPass));
const acceptedRows=computed(()=>qcRows.value.filter(s=>!!finalStage(s)));
const funnel=computed(()=>[
  {label:'总样本',n:rows.value.length},{label:'质控通过',n:qcRows.value.length},
  {label:'已采用',n:acceptedRows.value.length},{label:'纳入统计',n:groups.value[0].final.total}
]);
function distribution(items:CellRecord[], reviewed:boolean) {
  const values=items.map(s=>qcPass(s)?(reviewed?finalStage(s):predictedLabel(s,four.value)):'')
    .filter(Boolean).map(v=>four.value && !['G1','S','G2'].includes(String(v))?'M':v);
  return { total:values.length, counts:(reviewed?labels.value:modelLabels.value).map(label=>values.filter(v=>v===label).length) };
}
function groupRows(source:CellRecord[]){
  const entries = new Map<string,CellRecord[]>();
  for(const s of source){
    const key=s.group || '';
    if(!entries.has(key)) entries.set(key,[]);
    entries.get(key)!.push(s);
  }
  return [{name:'全部样本', items:source}, ...(entries.size===1&&entries.has('')?[]:Array.from(entries,([key,items])=>({name:key||'未分组',items})))]
    .map(({name,items})=>({name,n:items.length,model:distribution(items,false),final:distribution(items,true)}));
}
const groups=computed(()=>groupRows(rows.value));
const stats = computed(()=>['待审核','无法判断','已排除','处理失败','等待处理'].map(name=>({name,n:rows.value.filter(x=>outcome(x)===name).length})));
const pending=computed(()=>rows.value.filter(s=>outcome(s)==='待审核'));
const preliminary=computed(()=>groupRows(pending.value).map(g=>({...g,final:g.model})));
const referenceCount=computed(()=>acceptedRows.value.filter(s=>outcome(s)==='示例参考').length);
const adopted=computed(()=>acceptedRows.value.filter(s=>outcome(s)==='策略采用').length);
const manualCount=computed(()=>acceptedRows.value.length-referenceCount.value-adopted.value);
const health=ref<any>(null),healthError=ref(false);
onMounted(async()=>{try{health.value=await api('health')}catch{healthError.value=true}});
const compareMethod=ref(''),repeatMethod=ref('');
watch([channel,four,rows],()=>{compareMethod.value='';repeatMethod.value=''});
const baseline=ref('');
const effects=computed(()=>groups.value.length>1?groups.value.slice(1):groups.value);
const named=computed(()=>groups.value.slice(1).filter(g=>g.name!=='未分组'&&g.final.total));
watch(named,g=>{if(!g.some(x=>x.name===baseline.value))baseline.value=g[0]?.name||''},{immediate:true});
const control=computed(()=>named.value.find(g=>g.name===baseline.value));
function metric(g:typeof groups.value[number],kind:'mi'|'ratio'){
  const {total,counts}=g.final;
  if(kind==='mi')return total?(counts.slice(3).reduce((a,b)=>a+b,0)/total*100).toFixed(2)+'%':'—';
  return counts[0]?(counts[2]/counts[0]).toFixed(3):'—';
}
function miDirection(g:typeof groups.value[number]){
  const b=control.value;
  if(!b||b.name===g.name||!g.final.total||g.name==='未分组')return '';
  const fraction=(v:typeof g)=>v.final.counts.slice(3).reduce((a,n)=>a+n,0)/v.final.total;
  const d=fraction(g)-fraction(b);
  return d>0?'M ↑':d<0?'M ↓':'M =';
}
function fold(g:typeof groups.value[number],i:number){
  const b=control.value;
  if(!b||b.name===g.name||!g.final.total||g.name==='未分组'||(!g.final.counts[i]&&!b.final.counts[i]))return null;
  // Jeffreys-style symmetric pseudocount across the displayed phases.
  const p=(g.final.counts[i]+.5)/(g.final.total+.5*labels.value.length);
  const q=(b.final.counts[i]+.5)/(b.final.total+.5*labels.value.length);
  return Math.log2(p/q);
}
const repSummary=computed(()=>summarize(qcRows.value,labels.value));
const methods=computed(()=>{
  const h=health.value;
  const filename=channel.value==='fluorescence'?'fluorescence/model.joblib':'model.joblib';
  const liveVersion=channel.value==='fluorescence'?h?.fluorescence_version:h?.model_version;
  const models=[...new Set(rows.value.map(s=>s.result?.model_info?.version).filter(Boolean))];
  const hash=h?.artifact_sha256?.[filename];
  const verified=hash&&h.sha256?.[filename]==='ok';
  const hashText=hash?'Loaded model SHA-256 '+hash+' ('+(verified?'verified':'unverified')+')':'SHA-256 unavailable';
  const methodText=[compareMethod.value,repeatMethod.value].filter(Boolean).join(' · ');
  const groupText=groups.value.slice(1).map(g=>g.name+' (n='+g.final.total+', replicate IDs='+ (repSummary.value.series.find(r=>r.name===g.name)?.members.length||0)+')').join(' · ')||'0 named groups, 0 assigned replicate IDs';
  const protocol='CellCycleLab '+(h?.version||'0.5.0')+' · '+channel.value+' · '+labels.value.length+' phases · model '+(models.join(', ')||'—')+' · loaded '+(liveVersion||'—')+' · '+hashText;
  const hashes= models.some(v=>v!==liveVersion)?'历史模型校验值未核实 / Historical model checksums unavailable.':'';
  const counts=funnel.value.map(f=>f.n).join(' → ');
  const baseText=named.value.length>1?' · Log2FC control '+baseline.value:'';
  return protocol+'\n中文：质控（总数 → 通过 → 采用 → 统计） '+counts+'；剔除失败、超范围及不合格图像，排除或无法判断及待审样本不计入采用统计。人工审核 '+manualCount.value+'，策略采用 '+adopted.value+'，示例参考 '+referenceCount.value+'。实验组与重复编号：'+groupText+baseText+'。统计方法：阶段比例、MI、G2/G1；Log2FC 使用每阶段 0.5 伪计数；双零显示 —。'+(methodText||'未执行组间推断检验。')+' '+hashes+' 可选拟时序对照：标准化实测特征 PCA 前两轴原始极角，未对齐阶段，配对圆形相关系数；原始概率相位经局部特征微调。'+
    '\nEnglish: QC (total → passed → adopted → analyzed) '+counts+'. Failed, out-of-domain and rejected images were screened out; excluded, unresolved and pending records were omitted. Manual review '+manualCount.value+', policy adoption '+adopted.value+', example references '+referenceCount.value+'. Groups and replicate IDs: '+groupText+baseText+'. Phase proportions, mitotic index and G2/G1; log2 fold change uses 0.5 pseudocount per phase; double-zero values are omitted. '+(methodText||'No inferential group test performed.')+' '+hashes+' Optional trajectory comparison: raw PC1/PC2 polar angles of standardized measured features, no phase alignment; paired circular correlation with locally refined probability phases. Cross-sectional ordering has no absolute time unit.';
});
async function copyMethods(){try{await navigator.clipboard.writeText(methods.value);notify('Methods 已复制')}catch{notify('无法访问剪贴板，请展开 Methods 并手动复制','error')}}
async function report(){
  if(!table.value) return;
  reportExport.value=true;
  await nextTick();
  const content = table.value.cloneNode(true) as HTMLElement;
  reportExport.value=false;
  content.querySelectorAll('[data-report-view]').forEach(el=> (el as HTMLElement).style.removeProperty('display'));
  content.querySelectorAll('[data-report-exclude]').forEach(el=>el.remove());
  content.style.removeProperty('display');
  content.querySelectorAll('button,[data-controls]').forEach(b=>b.remove());
  // The offline report includes records even when the on-screen tables are collapsed.
  content.querySelectorAll('details').forEach(group => {
    const heading = document.createElement('h2');
    heading.textContent = group.querySelector('summary')?.textContent ?? '';
    group.querySelector('summary')?.remove();
    group.replaceWith(heading, ...Array.from(group.childNodes));
  });
  const doc = document.implementation.createHTMLDocument('CellCycleLab · 实验报告');
  doc.body.append(content);
  // Only Vue-escaped text and static table markup, no embedded project files or scripts.
  textFile('<!doctype html><meta charset="utf-8"><style>body{font:14px/1.7 system-ui;color:#172839;margin:4%}h2{color:#12665f;margin-top:28px}table{table-layout:fixed;border-collapse:collapse;width:100%;font-size:12px}td,th{text-align:left;padding:7px;border-bottom:1px solid #ccd8dc;overflow-wrap:anywhere}th{background:#eaf4f4}tr{break-inside:avoid}small{display:block;color:#48586e}section{margin-bottom:22px}.methods-text{white-space:pre-wrap;overflow-wrap:anywhere}.qc-funnel{display:flex;gap:16px;flex-wrap:wrap}.qc-funnel b{font-size:18px}.qc-status{display:flex;gap:12px;flex-wrap:wrap} @page{size:landscape}</style>'+doc.body.innerHTML,
    'CellCycleLab-'+channel.value+'-report.html','text/html;charset=utf-8');
}
</script>
<template>
  <div class="batch-toolbar summary-toolbar">
    <div class="segmented"><button v-for="(p,key) in imaging" :key="key" :class="{active:channel===key}" @click="channel=key">{{p.label}} · {{pool.filter(s=>recordModality(s)===key).length}}</button></div>
    <div v-if="rows.length" class="segmented"><button :class="{active:!four}" @click="four=false">七阶段</button><button :class="{active:four}" @click="four=true">四阶段</button></div>
    <label v-if="exampleCount&&!starterMode" class="checkbox-label"><input type="checkbox" v-model="includeExamples"/>纳入内置示例（{{exampleCount}}）</label>
    <button v-if="rows.length" class="secondary" :disabled="projectBusy" @click="exportCsv(rows)">导出明细 CSV</button>
    <button v-if="rows.length" class="primary" :disabled="projectBusy" @click="report"><Download :size="15"/>下载 HTML 报告</button>
  </div>
  <div v-if="!rows.length" class="batch-empty"><h2>暂无{{imaging[channel].label}}样本</h2><span v-if="exampleCount&&!includeExamples">示例默认排除 · 勾选上方「纳入内置示例」</span><RouterLink v-else to="/analysis">先批量导入样本 →</RouterLink></div>
  <div v-if="rows.length" class="segmented view-tabs" aria-label="实验统计视图">
    <button :class="{active:view==='overview'}" :aria-pressed="view==='overview'" @click="view='overview'">概览与统计</button>
    <button :class="{active:view==='charts'}" :aria-pressed="view==='charts'" @click="view='charts'">交互图表与轨迹</button>
    <button :class="{active:view==='details'}" :aria-pressed="view==='details'" @click="view='details'">明细与 Methods</button>
  </div>
  <ResearchLab v-if="rows.length" :active="view==='charts'" :rows="rows" :channel="channel" :labels="labels" @methods="repeatMethod=$event"/>
  <GroupPlot v-if="view==='overview'&&preview&&pending.length" preview :groups="preliminary" :labels="modelLabels" :rows="rows" :fluorescence="false"/>
  <article v-if="rows.length" ref="table" class="lab-report" v-show="view!=='charts'" :class="{'has-chart':view==='overview'&&groups[0].final.total}">
    <section class="report-overview" v-show="view==='overview'" data-report-view>
      <h2>{{session.name}} · {{imaging[channel].label}}</h2>
      <small class="report-meta">{{new Date(session.updated).toLocaleString("zh-CN",{hour12:false})}} · 按图像计数</small>
      <div class="qc-funnel" aria-label="质控漏斗"><div v-for="(step,i) in funnel" :key="step.label"><small>{{step.label}}</small><b>{{step.n}}</b><small v-if="i">−{{funnel[i-1].n-step.n}}</small></div></div>
      <small>质控剔除 {{rows.length-qcRows.length}} 张（失败、超范围、不合格或未处理）；采用前损耗 {{qcRows.length-acceptedRows.length}} 张（排除、无法判断及待审）。</small>
      <small v-if="includeExamples&&exampleCount">BBBC048 / Andrew Filby · CC BY-NC-SA 3.0 · 示例占比不代表原始群体。</small>
      <div class="qc-status" aria-label="采用与审核状态"><span>人工审核 <b>{{manualCount}}</b></span><span>示例参考 <b>{{referenceCount}}</b></span><span>策略采用 <b>{{adopted}}</b></span><span v-for="s in stats" :key="s.name">{{s.name}} <b>{{s.n}}</b></span></div>
      <div class="review-links" data-controls v-if="pending.length">
    <RouterLink :to="{path:'/analysis',query:{review:'1',channel}}">{{groups[0].final.total?'去审核队列':'还有 '+pending.length+' 张待审核，审核后生成统计'}} →</RouterLink>
    <label class="checkbox-label"><input v-model="preview" type="checkbox"/>预览未复核的模型分布</label>
  </div>
    </section>
    <GroupPlot v-if="groups[0].final.total" v-show="view==='overview'" data-report-exclude :groups="groups" :labels="labels" :rows="qcRows" :fluorescence="channel==='fluorescence'" @methods="compareMethod=$event"/>
    <GroupPlot v-if="reportExport" data-report-view style="display:none" :groups="groups" :labels="labels" :rows="qcRows" :fluorescence="false"/>
    <section :class="{'model-totals':kind==='model'}" v-for="kind in (['final','model'] as const)" :key="kind" v-show="view===(kind==='final'?'overview':'details')" data-report-view>
      <details open>
      <summary>{{kind==='final'?'已采用阶段':'模型原始预测'}}</summary>
      <small>{{kind==='final'?referenceCount?'BBBC048 示例参考':'人工审核 / 策略采用（未人工确认）':'模型候选 · 排除超范围和不合格'}} · 占比按纳入数计{{four?' · M 合并四个分裂子期':kind==='model'&&modelLabels.length>7?' · M 子阶段待复核':''}}</small>
      <table><thead><tr><th>实验组</th><th>纳入 / 总数</th><th v-for="label in (kind==='model'?modelLabels:labels)"  :key="label">{{label}}</th></tr></thead>
        <tbody><tr v-for="(g,i) in groups" :key="i"><th>{{g.name}}</th><td data-column="纳入 / 总数">{{g[kind].total}} / {{g.n}}</td>
          <td v-for="(n,j) in g[kind].counts" :key="j" :data-column="(kind==='model'?modelLabels:labels)[j]" >{{n}} <small>{{g[kind].total?(100*n/g[kind].total).toFixed(1)+'%':'—'}}</small><i :style="{width:100*n/(g[kind].total||1)+'%'}"/></td>
        </tr></tbody>
      </table>
      </details>
    </section>

    <section class="cycle-effects" v-show="view==='overview'" data-report-view>
      <h2>周期生物学效应</h2>
      <div v-if="named.length>1" class="batch-toolbar" data-controls><label>基准对照 <select v-model="baseline" aria-label="基准对照组"><option v-for="g in named" :key="g.name">{{g.name}}</option></select></label></div>
      <small>MI = M / 纳入数 · G2/G1 = 计数比 · Log2FC（阶段比例，每阶段加 0.5 伪计数；双零显示 —）<template v-if="named.length>1"> · 对照 {{baseline}}</template></small>
      <table><thead><tr><th>实验组</th><th>MI</th><th>G2/G1</th><th v-if="named.length>1" v-for="label in labels" :key="label">{{label}} log₂FC</th></tr></thead>
        <tbody><tr v-for="g in effects" :key="g.name"><th>{{g.name}}</th><td data-column="MI">{{metric(g,'mi')}} <small v-if="miDirection(g)">{{miDirection(g)}}</small></td><td data-column="G2/G1">{{metric(g,'ratio')}}</td><template v-if="named.length>1"><td v-for="(label,i) in labels" :key="label" :data-column="label+' log₂FC'">{{fold(g,i)?.toFixed(2)??'—'}} <small v-if="fold(g,i)!==null">{{label}} {{fold(g,i)!>0?'↑':fold(g,i)!<0?'↓':'='}}</small></td></template></tr></tbody></table>
    </section>
    <section class="methods-summary" v-show="view==='details'" data-report-view><details open><summary>可复现 Methods · 中 / 英</summary><button class="secondary" @click="copyMethods">复制 Methods</button><small v-if="healthError">健康接口不可用，校验值未核实。</small><p class="methods-text">{{methods}}</p></details></section>
    <section v-show="view==='details'" data-report-view><details open><summary>逐图记录 · {{rows.length}} 张</summary><small>内部评价 · 仅筛查{{channel==='fluorescence'?' · 分类基于自动分割':''}}</small>
      <table><thead><tr><th>样本 / 实验组</th><th>模型 / 版本</th><th>测量 · px²</th><th>预测 / 参考</th><th>质量 / 分割</th><th>复核 / 采用</th><th>配对 / 备注</th></tr></thead>
        <tbody><tr v-for="s in rows" :key="s.id">
          <td data-column="样本 / 实验组">{{s.name}}<small>{{s.group||'未分组'}} {{s.exampleId?'· 示例':''}}</small></td>
          <td data-column="模型 / 版本">{{s.result?.model_info?.name||'—'}}<small>{{s.result?.model_info?.version}}</small></td>
          <td data-column="测量 · px²">{{channel==='fluorescence'?'荧光前景':'细胞面积'}}<small>{{(s.result?.features.foreground_px2??s.result?.features.area_px2)?.toFixed(1)??'—'}}</small></td>
          <td data-column="预测 / 参考">{{predictedLabel(s,four)||'—'}}<small>参考 {{s.reference||'—'}}</small></td>
          <td data-column="质量 / 分割">{{s.error||s.result?.quality?.warnings?.join('；')||s.result?.quality?.status||'—'}}<small v-if="s.result">{{s.result.segmentation?.modified?'人工修正':'自动分割'}}</small></td>
          <td data-column="复核 / 采用">{{outcome(s)}} <strong v-if="finalStage(s)">{{finalStage(s)}}</strong></td>
          <td data-column="配对 / 备注">{{pairStatus(s)}} {{s.notes||'—'}}<small v-if="s.pairId">配对 {{s.pairId}}</small></td>
        </tr></tbody>
      </table>
      </details>
    </section>
  </article>
</template>

<style scoped>
.qc-funnel{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0;margin:10px 0;border-block:1px solid var(--divider)}
.qc-funnel>div{min-width:0;padding:8px 6px;overflow-wrap:anywhere;border-right:1px solid var(--divider)}
.qc-funnel>div:last-child{border-right:0}
.qc-funnel>div:last-child b{color:var(--accent)}
.qc-funnel b{font-size:16px;font-variant-numeric:tabular-nums;display:block}
.qc-funnel small{font-size:11px}
.qc-status{display:flex;flex-wrap:wrap;gap:5px 16px;padding-top:10px;color:var(--secondary);font-size:12px}.qc-status b{color:var(--text);font-variant-numeric:tabular-nums}
.methods-text{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px;line-height:1.65;margin-top:8px;max-width:100ch}
.cycle-effects select{max-width:190px}
</style>
