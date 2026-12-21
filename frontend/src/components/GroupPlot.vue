<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import {api,textFile} from '../services';
import {finalStage,type CellRecord} from '../session';

type Group={name:string;final:{total:number;counts:number[]}};
const emit=defineEmits<{methods:[string]}>();
const props=defineProps<{preview?:boolean;groups:Group[];labels:string[];rows:CellRecord[];fluorescence:boolean}>();
const plot=ref<SVGSVGElement>();
const groupIndex=ref(0),histogram=ref(false),independent=ref(false);
const result=ref(''),waiting=ref(false);
const method=ref('');
watch(method,v=>emit('methods',v),{immediate:true});
const selected=computed(()=>props.groups[groupIndex.value]??props.groups[0]);
const values=computed(()=>props.rows.filter(row=>finalStage(row)&&(!groupIndex.value||(row.group||'未分组')===selected.value.name))
  .map(row=>row.result?.features.integrated_gray).filter((x):x is number=>typeof x==='number'&&Number.isFinite(x)));
const hist=computed(()=>{
  const peak=values.value.reduce((a,b)=>Math.max(a,b),1);
  const step=Math.ceil(peak/12);
  const bins=new Array<number>(12).fill(0);
  for(const x of values.value)bins[Math.min(Math.floor(x/step),11)]++;
  return {step,bins};
});
const counts=computed(()=>histogram.value?hist.value.bins:selected.value.final.counts);
const total=computed(()=>histogram.value?values.value.length:selected.value.final.total);
const top=computed(()=>histogram.value?4*Math.ceil(Math.max(1,...counts.value)/4):100);
const width=computed(()=>828/counts.value.length);
function wilson(x:number,n:number,sign:number){
  if(!n)return 0;
  const z=1.96,p=x/n;
  return (p+z*z/(2*n)+sign*z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n)))/(1+z*z/n)*100;
}
const bars=computed(()=>counts.value.map((n,i)=>{
  const height=histogram.value?n:100*n/(total.value||1);
  const lower=wilson(n,total.value,-1),upper=wilson(n,total.value,1);
  return {x:66+width.value*(i+.5),height,n,lower,upper,label:histogram.value?i*hist.value.step:props.labels[i]};
}));
function y(v:number){return 252-180*v/top.value}
function save(){
  if(plot.value&&!props.preview)textFile(new XMLSerializer().serializeToString(plot.value),'CellCycleLab-'+(histogram.value?'intensity':'distribution')+'.svg','image/svg+xml');
}
const eligible=computed(()=>props.groups.slice(1).filter(g=>g.final.total>0));
const duplicated=computed(()=>{
  const sources=props.rows.filter(s=>finalStage(s)).map(s=>s.field?.sha256||s.result?.image_sha256);
  return props.rows.some(s=>s.replicate||s.field)||sources.includes(undefined)||sources.length!==new Set(sources).size;
});
let sequence=0;
watch(independent,()=>{sequence++;waiting.value=false;result.value='';method.value=''});
watch(()=>props.groups,()=>{sequence++;independent.value=false;result.value='';method.value='';waiting.value=false;groupIndex.value=0});
watch(()=>props.fluorescence,()=>histogram.value=false);
async function compare(){
  const request=++sequence;
  waiting.value=true;method.value='';
  try{
    const data=await api('experiments/compare',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rows:eligible.value.map(g=>g.final.counts)})});
    if(request===sequence){
      result.value=data.reason||(
        (data.method==='Pearson chi-square'?'Pearson χ² = '+data.chi.toFixed(3)+' · df = '+data.df:
          data.method==='Fisher exact'?'Fisher exact · OR = '+(data.odds_ratio?.toPrecision(4)??'∞ / undefined'):
          data.method+' · '+data.draws+' draws · seed '+data.seed)+' · p = '+data.p.toPrecision(4));
      method.value=data.reason?'':result.value;
    }
  }catch(e){if(request===sequence)result.value=(e as Error).message}
  finally{if(request===sequence)waiting.value=false}
}
</script>
<template>
<section class="group-plot" :class="{preliminary:preview}">
  <div class="batch-toolbar" data-controls>
    <h2>{{preview?'模型初步分布 · 待审核样本':'已采用样本'}}</h2>
    <select v-if="groups.length>1" aria-label="统计图分组" v-model.number="groupIndex"><option v-for="(g,i) in groups" :key="i" :value="i">{{g.name}}</option></select>
    <div v-if="fluorescence" class="segmented">
      <button :class="{active:!histogram}" @click="histogram=false">阶段占比</button>
      <button :class="{active:histogram}" @click="histogram=true">积分灰度直方图</button>
    </div>
    <button v-if="!preview" class="secondary" :disabled="!total" @click="save">导出 SVG</button>
  </div>
  <svg v-if="total" ref="plot" viewBox="0 0 920 330" width="920" height="330" style="width:100%;max-width:920px;height:auto" xmlns="http://www.w3.org/2000/svg" fill="#193448" font-family="Arial, sans-serif" font-size="13">
    <title>{{histogram?"积分灰度直方图":"误差线表示 Wilson 95% 置信区间"}}</title>
    <rect width="920" height="330" fill="#fff"/>
    <text x="24" y="33" font-size="17" font-weight="bold">{{selected.name}} · {{histogram?'积分灰度分布': '各阶段占比（95% 置信区间）'}} · n = {{total}}</text>
    <g v-for="step in [0,.25,.5,.75,1]" :key="step">
      <path :d="'M66 '+y(top*step)+' H894'" stroke="#d1dce4"/>
      <text x="57" :y="y(top*step)+4" text-anchor="end">{{+(top*step).toFixed(2)}}{{histogram?'':'%'}}</text>
    </g>
    <g v-for="bar in bars" :key="bar.x" :transform="'translate('+bar.x+' 0)'" text-anchor="middle">
      <rect :x="-width*.35" :width="width*.7" :height="252-y(bar.height)" :y="y(bar.height)" fill="#1c9189"/>
      <path v-if="!histogram" :d="'M-6 '+y(bar.upper)+'h12m-6 0V'+y(bar.lower)+'m-6 0h12'" stroke="#143749" stroke-width="1.6" fill="none"/>
      <text :y="y(histogram?bar.height:bar.upper)-8">{{histogram?bar.n:bar.height.toFixed(1)+'%'}}</text>
      <text y="276">{{bar.label}}</text>
      <title>{{histogram?bar.label+' – '+(+bar.label+hist.step):bar.lower.toFixed(1)+'% – '+bar.upper.toFixed(1)+'%'}} · n={{bar.n}}</title>
    </g>
    <text x="460" y="310" text-anchor="middle">{{histogram?'积分灰度 · 每组宽度 '+hist.step+' · 图像数':'周期阶段 · 按图像计数'}}</text>
  </svg>
  <p v-else>暂无{{histogram?'积分灰度':'阶段'}}数据。</p>
  <small v-if="preview">待审核预测 · 仅预览，不入报告</small>
  <small v-else-if="histogram">8 位积分灰度 · 跨图需同采集与处理条件 · DNA 未校准</small>
  <small v-else title="采用 Wilson 方法计算 95% 置信区间">置信区间 · 假设图像独立</small>
  <template v-if="!preview&&!histogram&&eligible.length>1">
    <p v-if="rows.some(r=>r.exampleId)">教学示例 · 暂停组间检验</p>
    <p v-else-if="rows.some(r=>r.policyAdopted)">策略采用样本需人工复核后检验</p>
    <p v-else-if="duplicated||rows.some(r=>!r.group&&finalStage(r))">待核对重复来源、同视野细胞或未分组记录</p>
    <div v-else class="batch-toolbar" data-controls>
      <label class="checkbox-label"><input type="checkbox" v-model="independent"/>已确认各组观测相互独立</label>
      <button class="secondary" :disabled="!independent||waiting" @click="compare">组间检验</button>
    </div>
    <p v-if="result">{{result}}</p>
  </template>
</section>
</template>