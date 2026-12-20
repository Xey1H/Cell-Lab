<script setup lang="ts">
import ResearchLab from './ResearchLab.vue';
import { computed, ref, watch } from 'vue';
import GroupPlot from './GroupPlot.vue';
import { Download } from 'lucide-vue-next';
import { stages, type Modality } from '../types';
import { imaging } from '../imaging';

import { starterMode, predictedLabel, exportCsv, finalStage, outcome, pairStatus, projectBusy, recordModality, session, type CellRecord } from '../session';
import { textFile } from '../services';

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
const rows = computed(()=>pool.value.filter(s=>recordModality(s)===channel.value));
const labels = computed(()=>four.value ? ['G1','S','G2','M'] : [...stages]);
const modelLabels=computed(()=>!four.value&&rows.value.some(s=>predictedLabel(s)==='M')?[...labels.value,'M']:labels.value);
const table = ref<HTMLElement>();
function distribution(items:CellRecord[], reviewed:boolean) {
  const values=items.map(s=>reviewed?finalStage(s):predictedLabel(s,four.value))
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
const referenceCount=computed(()=>rows.value.filter(s=>outcome(s)==='示例参考').length);
const adopted=computed(()=>rows.value.filter(s=>s.policyAdopted&&finalStage(s)).length);
function report(){
  if(!table.value) return;
  const content = table.value.cloneNode(true) as HTMLElement;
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
  textFile('<!doctype html><meta charset="utf-8"><style>body{font:14px/1.7 system-ui;color:#172839;margin:4%}h2{color:#12665f;margin-top:28px}table{table-layout:fixed;border-collapse:collapse;width:100%;font-size:12px}td,th{text-align:left;padding:7px;border-bottom:1px solid #ccd8dc;overflow-wrap:anywhere}th{background:#eaf4f4}tr{break-inside:avoid}small{display:block;color:#48586e}section{margin-bottom:22px}.totals{display:flex;gap:20px;flex-wrap:wrap} @page{size:landscape}</style>'+doc.body.innerHTML,
    'CellCycleLab-'+channel.value+'-report.html','text/html;charset=utf-8');
}
</script>
<template>
  <div class="batch-toolbar">
    <div class="segmented"><button v-for="(p,key) in imaging" :key="key" :class="{active:channel===key}" @click="channel=key">{{p.label}} · {{pool.filter(s=>recordModality(s)===key).length}}</button></div>
    <div v-if="rows.length" class="segmented"><button :class="{active:!four}" @click="four=false">七阶段</button><button :class="{active:four}" @click="four=true">四阶段</button></div>
    <label v-if="exampleCount&&!starterMode" class="checkbox-label"><input type="checkbox" v-model="includeExamples"/>纳入内置示例（{{exampleCount}}）</label>
    <button v-if="rows.length" class="secondary" :disabled="projectBusy" @click="exportCsv(rows)">导出明细 CSV</button>
    <button v-if="rows.length" class="primary" :disabled="projectBusy" @click="report"><Download :size="15"/>下载 HTML 报告</button>
  </div>
  <div v-if="!rows.length" class="batch-empty"><h2>暂无{{imaging[channel].label}}样本</h2>{{exampleCount&&!includeExamples?"示例默认排除，勾选「纳入内置示例」可练习统计。":"导入样本后，可在这里对比各实验组。"}}</div>
  <ResearchLab v-if="rows.length" :rows="rows" :channel="channel" :labels="labels"/>
  <GroupPlot v-if="preview&&pending.length" preview :groups="preliminary" :labels="modelLabels" :rows="rows" :fluorescence="false"/>
  <article v-if="rows.length" ref="table" class="lab-report" :class="{'has-chart':groups[0].final.total}">
    <section class="report-overview">
      <h2>{{session.name}} · {{imaging[channel].label}}</h2>
      <small class="report-meta">{{new Date(session.updated).toLocaleString("zh-CN",{hour12:false})}} · 按图像计数</small>
      <small v-if="includeExamples&&exampleCount">BBBC048 / Andrew Filby · CC BY-NC-SA 3.0 · 示例占比不代表原始群体。</small>
      <div class="totals"><div>总样本 <b>{{rows.length}}</b></div><div>已采用 <b>{{groups[0].final.total}}</b><small v-if="referenceCount">示例参考 {{referenceCount}}</small><small v-if="adopted">策略采用 {{adopted}}</small></div><div v-for="s in stats" :key="s.name" :class="{zero:!s.n}">{{s.name}} <b>{{s.n}}</b></div></div>
      <div class="review-links" data-controls v-if="pending.length">
    <RouterLink :to="{path:'/analysis',query:{review:'1',channel}}">{{groups[0].final.total?'去审核队列':'还有 '+pending.length+' 张待审核，审核后生成统计'}} →</RouterLink>
    <label class="checkbox-label"><input v-model="preview" type="checkbox"/>预览未复核的模型分布</label>
  </div>
    </section>
    <GroupPlot v-if="groups[0].final.total" :groups="groups" :labels="labels" :rows="rows" :fluorescence="channel==='fluorescence'"/>
    <section :class="{'model-totals':kind==='model'}" v-for="kind in (['final','model'] as const)" :key="kind">
      <details :open="kind==='final'&&groups[0].final.total>0">
      <summary>{{kind==='final'?'已采用阶段':'模型原始预测'}}</summary>
      <small>{{kind==='final'?referenceCount?'示例参考取自 BBBC048 标签，未标成人工审核。':'包含人工审核与策略采用，后者未经人工确认。':'包括未采用的候选，剔除超范围和不合格样本。'}}百分比按本行纳入数计算。{{four?'M 合并前期、中期、后期和末期的标签。':kind==='model'&&modelLabels.length>7?'M 表示子阶段待复核。':''}}</small>
      <table><thead><tr><th>实验组</th><th>纳入 / 总数</th><th v-for="label in (kind==='model'?modelLabels:labels)"  :key="label">{{label}}</th></tr></thead>
        <tbody><tr v-for="(g,i) in groups" :key="i"><th>{{g.name}}</th><td data-column="纳入 / 总数">{{g[kind].total}} / {{g.n}}</td>
          <td v-for="(n,j) in g[kind].counts" :key="j" :data-column="(kind==='model'?modelLabels:labels)[j]" >{{n}} <small>{{g[kind].total?(100*n/g[kind].total).toFixed(1)+'%':'—'}}</small><i :style="{width:100*n/(g[kind].total||1)+'%'}"/></td>
        </tr></tbody>
      </table>
      </details>
    </section>

    <section><details><summary>逐图记录 · {{rows.length}} 张</summary><small>模型在 BBBC048 内部评价。概率不代表单例可靠性。{{channel==='fluorescence'?'修正信号轮廓仅更新测量，分类使用自动分割。':''}}</small>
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
