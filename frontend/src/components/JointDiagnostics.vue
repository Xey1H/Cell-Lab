<script setup lang="ts">
import {computed,ref} from 'vue';
import {api} from '../services';
import starterAsset from '../assets/BBBC048.cellcycle.json?url';
import type {CellRecord} from '../session';
const props=defineProps<{report:{weight:number;selection:Record<string,{n:number;seven:number;four:number}>;test:Record<string,{n:number;seven:number;four:number}>}}>();
const points=computed(()=>Object.entries(props.report.selection).map(([w,m])=>({w:+w,...m})).sort((a,b)=>a.w-b.w));
const x=(w:number)=>52+w*365;
const y=(v:number)=>205-v*165;
const rows=ref<CellRecord[]>([]),joint=ref<any>(null),waiting=ref(false),error=ref('');
async function open(e:Event){
  if(!(e.target as HTMLDetailsElement).open||(rows.value.length&&!error.value)||waiting.value)return;
  waiting.value=true;error.value='';
  try{
    const response=await fetch(starterAsset);
    if(!response.ok)throw Error('真实配对示例读取失败');
    const data=await response.json();
    rows.value=(data.samples as unknown as CellRecord[]).filter(s=>s.name.startsWith('32898_Ch'));
    const bf=rows.value.find(s=>s.modality==='brightfield'),fl=rows.value.find(s=>s.modality==='fluorescence');
    if(!bf||!fl)throw Error('真实配对示例缺失');
    const form=new FormData();
    for(const [name,s] of [['bright',bf],['signal',fl]] as const)form.append(name,await (await fetch(s.image)).blob(),s.name);
    form.append('cell_id','32898');
    joint.value=await api('joint',{method:'POST',body:form});
  }catch(e){error.value=(e as Error).message}finally{waiting.value=false}
}
</script>
<template>
  <details class="joint-card" @toggle="open">
    <summary>双通道联合 · 配对样本</summary>
    <p>配对明场 / 荧光权重 {{report.weight}} / {{1-report.weight}} · 对数概率融合</p>
    <div class="joint-grid">
      <div>
        <h3>融合权重扫描 · 选择子集 n={{points[0]?.n}}</h3>
        <svg viewBox="0 0 450 250" role="img" aria-label="融合权重扫描曲线" font-size="11" font-family="Arial,sans-serif" fill="var(--detail)">
          <rect width="450" height="250" fill="var(--chart)"/>
          <g v-for="p in [0,.25,.5,.75,1]" :key="p"><path :d="'M52 '+y(p)+'H417'" stroke="var(--chart-grid)"/><text x="44" :y="y(p)+4" text-anchor="end">{{p}}</text><text :x="x(p)" y="223" text-anchor="middle">{{p}}</text></g>
          <path :d="'M'+x(report.weight)+' 40V205'" stroke="var(--secondary)" stroke-dasharray="4 4"/>
          <polyline :points="points.map(p=>x(p.w)+','+y(p.seven)).join(' ')" stroke="var(--accent)" stroke-width="2" fill="none"/>
          <polyline :points="points.map(p=>x(p.w)+','+y(p.four)).join(' ')" stroke="var(--purple)" stroke-width="2" fill="none"/>
          <circle v-for="p in points" :key="p.w" :cx="x(p.w)" :cy="y(p.seven)" r="2.5" fill="var(--accent)"><title>明场权重 {{p.w}} · 七阶段 Macro-F1 {{p.seven.toFixed(3)}}</title></circle>
          <text x="52" y="22" fill="var(--accent)">七阶段</text><text x="122" y="22" fill="var(--purple)">四阶段</text><text x="234" y="242" text-anchor="middle">明场权重 · Macro-F1</text>
        </svg>
        <p v-for="(m,k) of report.test" :key="k">{{k}} · 同批 {{m.n}} 对测试细胞 · 七阶段 Macro-F1 {{m.seven.toFixed(3)}} · 四阶段 {{m.four.toFixed(3)}}</p>
      </div>
      <div class="case-card">
        <h3>真实纠偏案例 · BBBC048 #32898</h3>
        <small v-if="waiting">正在计算联合预测…</small>
        <div class="case-pair">
          <figure v-for="s in rows" :key="s.name">
            <img :src="s.image" :alt="s.name"/>
            <figcaption>{{s.modality==='brightfield'?'明场':'荧光'}} · {{s.result?.prediction?.stage}}<br>{{((s.result?.prediction?.max_probability??0)*100).toFixed(1)}}%</figcaption>
            <small>{{s.result?.model_info?.version}}</small>
          </figure>
        </div>
        <p v-if="rows.length">参考标签 {{rows[0].reference}} · 单通道为仓库真实预计算预测。荧光分割得到 {{rows.find(s=>s.modality==='fluorescence')?.result?.features.regions}} 个前景区域，中心间距 {{rows.find(s=>s.modality==='fluorescence')?.result?.features.center_distance_px?.toFixed(2)}} px，核分离信号补充明场外形信息。</p>
        <p v-if="joint">实时联合 · <b>{{joint.stage}}</b> {{(joint.max_probability*100).toFixed(1)}}% · {{joint.version}} · 须结合原图复核</p>
        <small v-if="error">联合预测不可用 · {{error}}</small>
      </div>
    </div>
  </details>
</template>
<style scoped>
.joint-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px}.joint-grid>div{min-width:0}.joint-grid svg{width:100%;max-width:450px;display:block;margin:8px 0}.case-pair{display:flex;gap:12px;flex-wrap:wrap;margin:10px 0}.case-pair figure{margin:0;min-width:0;max-width:46%}.case-pair img{width:100px;max-width:100%;image-rendering:pixelated;display:block}.case-pair small,.case-card small{color:var(--secondary)}.case-card p{overflow-wrap:anywhere;margin-block:6px}.joint-grid h3{font-size:14px;font-weight:550}.joint-grid p{color:var(--detail);font-size:12px}
@media(max-width:720px){.joint-grid{grid-template-columns:1fr}}
</style>
