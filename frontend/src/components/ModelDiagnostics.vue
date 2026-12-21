<script setup lang="ts">
defineProps<{matrix?:{labels:string[];counts:number[][];normalized:(number|null)[][]};groups?:{label:string;count:number;share:number|null;top:{feature:string;importance:number}[]}[];featureName:(s:string)=>string}>();
const short=['G1','S','G2','Pro','Meta','Ana','Telo'];
</script>
<template>
  <details v-if="matrix||groups?.length" class="training-section model-diagnostics" open>
    <summary>模型诊断 · 混淆矩阵 / 特征贡献</summary>
    <div class="diagnostic-grid">
      <div v-if="matrix">
        <h3>7×7 归一化混淆矩阵</h3>
        <small>行 = 真实阶段 · 列 = 预测阶段 · 格内比例 / 原始计数</small>
        <svg class="confusion-heatmap" viewBox="0 0 438 420" role="img" aria-label="7×7 归一化混淆矩阵" font-family="Arial,sans-serif" font-size="11">
          <rect width="438" height="420" fill="var(--chart)"/>
          <text v-for="(label,i) in short" :key="label" :x="66+i*52+25" y="25" text-anchor="middle" fill="var(--detail)">{{label}}</text>
          <g v-for="(row,i) in matrix.counts" :key="i">
            <text x="58" :y="48+i*52+25" text-anchor="end" fill="var(--detail)">{{short[i]}}</text>
            <g v-for="(count,j) in row" :key="j" :transform="'translate('+(66+j*52)+' '+(38+i*52)+')'">
              <rect width="50" height="50" rx="2" fill="var(--accent)" :fill-opacity=".04+.9*(matrix.normalized[i][j]??0)" stroke="var(--border)"/>
              <g :fill="(matrix.normalized[i][j]??0)>.6?'var(--button-ink)':'var(--text)'" text-anchor="middle">
                <text x="25" y="22" font-size="12">{{matrix.normalized[i][j]===null?'—':(matrix.normalized[i][j]!*100).toFixed(1)+'%'}}</text><text x="25" y="37">{{count}}</text>
              </g>
              <title>{{matrix.labels[i]}} → {{matrix.labels[j]}} · n={{count}}</title>
            </g>
          </g>
        </svg>
      </div>
      <div v-if="groups?.length">
        <h3>生物学分组特征贡献</h3>
        <small>完整评估报告中的全局重要性归一化汇总</small>
        <div v-for="g in groups" :key="g.label" class="feature-group">
          <div><b>{{g.label}}</b><span>{{g.share===null?'—':(g.share*100).toFixed(1)+'%'}}</span></div>
          <div class="importance-track"><i :style="{width:(g.share??0)*100+'%'}"/></div>
          <small>{{g.count}} 项 · {{g.top.map(t=>featureName(t.feature)+' '+(t.importance*100).toFixed(1)+'%').join(' / ')}}</small>
        </div>
      </div>
    </div>
  </details>
</template>
<style scoped>
.diagnostic-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px}.diagnostic-grid>div{min-width:0}.diagnostic-grid svg{width:100%;max-width:438px;display:block;margin-top:8px}.feature-group{padding:9px 0;border-bottom:1px solid var(--divider)}.feature-group>div:first-child{display:flex;justify-content:space-between;gap:8px}.feature-group b{font-weight:500}.importance-track{height:5px;background:var(--hover);margin:5px 0}.importance-track i{height:100%;display:block;background:var(--accent)}small{color:var(--secondary);overflow-wrap:anywhere}
@media(max-width:720px){.diagnostic-grid{grid-template-columns:1fr}}
</style>
