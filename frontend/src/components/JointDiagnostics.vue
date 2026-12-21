<script setup lang="ts">
import {computed} from 'vue';
const props=defineProps<{report:{weight:number;selection:Record<string,{n:number;seven:number;four:number}>;test:Record<string,{n:number;seven:number;four:number}>}}>();
const points=computed(()=>Object.entries(props.report.selection).map(([w,m])=>({w:+w,...m})).sort((a,b)=>a.w-b.w));
const x=(w:number)=>52+w*365;
const y=(v:number)=>205-v*165;
const modelNames:Record<string,string>={brightfield:'明场',fluorescence:'荧光',joint:'双通道联合'};
</script>
<template>
  <section class="joint-card" aria-label="双通道联合 · 配对样本">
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
        <div class="training-table-scroll">
          <table class="training-metrics">
            <caption>同批 {{Object.values(report.test)[0]?.n.toLocaleString()}} 对测试细胞</caption>
            <thead><tr><th scope="col">模型</th><th scope="col">七阶段 Macro-F1</th><th scope="col">四阶段 Macro-F1</th></tr></thead>
            <tbody><tr v-for="(m,k) in report.test" :key="k"><th scope="row">{{modelNames[k]||k}}</th><td>{{m.seven.toFixed(3)}}</td><td>{{m.four.toFixed(3)}}</td></tr></tbody>
          </table>
        </div>
      </div>
    </div>
  </section>
</template>
<style scoped>
.joint-grid > div { min-width: 0; }
.joint-grid svg { width: 100%; max-width: 450px; display: block; margin: 8px 0; }
.joint-grid h3 { font-size: 14px; font-weight: 550; }
</style>
