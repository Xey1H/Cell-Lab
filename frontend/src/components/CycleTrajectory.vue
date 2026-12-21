<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import {stages,type Modality} from '../types';
import {category,colors,graphic} from '../spatial';
import {featureLabels} from '../metrics';
import type {CellRecord} from '../session';
export type CyclePoint={theta:number;pseudotime:number;r:number};
type Trends=Record<string,{pseudotime:number;value:number|null;n:number}[]>;
export type Trajectory={points:(CyclePoint|null)[];trends:Trends;unsupervised_points:(CyclePoint|null)[];trends_unsupervised:Trends;agreement:{circular_corr:number|null;n:number};alignment:string};
const props=defineProps<{rows:CellRecord[];data:Trajectory|null;channel:Modality;ink:string;paper:string;pending:boolean}>();
const emit=defineEmits<{detail:[CellRecord]}>();
const ring=ref<SVGSVGElement>(),trend=ref<SVGSVGElement>(),key=ref('');
const unsupervised=ref(false);
const trendData=computed(()=>unsupervised.value?props.data?.trends_unsupervised:props.data?.trends);
const keys=computed(()=>Object.keys(trendData.value||{}));
watch([keys,()=>props.channel],()=>{if(!keys.value.includes(key.value))key.value=keys.value.includes(props.channel==='fluorescence'?'integrated_gray':'area_px2')?(props.channel==='fluorescence'?'integrated_gray':'area_px2'):keys.value[0]||''},{immediate:true});
watch(()=>props.channel,()=>key.value=props.channel==='fluorescence'?'integrated_gray':'area_px2');
const points=computed(()=>(unsupervised.value?props.data?.unsupervised_points:props.data?.points)?.flatMap((p,i)=>p&&props.rows[i]?[{...p,s:props.rows[i]}]:[])||[]);
const calibrated=computed(()=>props.rows.filter(s=>s.result?.prediction).every(s=>s.result?.model_info?.probability_calibrated===true));
const signal=computed(()=>points.value.flatMap(p=>{const v=p.s.result?.features[key.value];return typeof v==='number'&&Number.isFinite(v)?[{...p,v}]:[]}));
const averaged=computed(()=>trendData.value?.[key.value]||[]);
const range=computed(()=>{const v=signal.value.map(p=>p.v);if(!v.length)return [0,1];const a=Math.min(...v),b=Math.max(...v);return a===b?[a-.5,b+.5]:[a,b]});
const x=(p:number)=>65+p*3.95;
const y=(v:number)=>257-(v-range.value[0])/(range.value[1]-range.value[0])*189;
const polar=(theta:number,r:number)=>[190+r*Math.sin(theta),158-r*Math.cos(theta)];
const abbrev=['G1','S','G2','Pro','Meta','Ana','Telo'];
const sector=2*Math.PI/7;
function arc(i:number){const a=polar(i*sector+.016,112),b=polar((i+1)*sector-.016,112);return 'M'+a.join(' ')+' A112 112 0 0 1 '+b.join(' ')}
const line=computed(()=>{let move=true;return averaged.value.map(p=>{if(p.value===null){move=true;return ''}const d=(move?'M':'L')+x(p.pseudotime)+' '+y(p.value);move=false;return d}).join(' ')});
function exportChart(el:SVGSVGElement|undefined,name:string,png=false){if(el)void graphic(el,name,png)}
</script>
<template>
  <div class="cycle-panel">
    <div class="segmented view-tabs" aria-label="拟时序排序方法">
      <button :class="{active:!unsupervised}" :aria-pressed="!unsupervised" @click="unsupervised=false">概率相位排序（有监督）</button>
      <button :class="{active:unsupervised}" :aria-pressed="unsupervised" @click="unsupervised=true">特征空间环向（无监督对照）</button>
    </div>
    <p class="cycle-caption" v-if="unsupervised">标准化实测特征 → PCA (PC1, PC2) → 原始极角 · 起点及方向任意，未使用阶段标签或分类器概率 · 半径为归一化径向距离。</p>
    <p class="cycle-caption" v-else>静态单细胞图像拟时序 · {{calibrated?'校准概率':'现有概率（校准状态部分未核实）'}}圆均值 + 局部特征微调 · 半径表示一致性 r · 非活细胞连续追踪</p>
    <p v-if="data?.agreement" class="cycle-caption" aria-label="环向一致性">两法环向相关 r = {{data.agreement.circular_corr?.toFixed(2)??'不可估计'}} · 配对 n = {{data.agreement.n}} · 原始 PCA 方向可反转</p>
    <p v-if="pending">正在重建周期轨迹…</p>
    <p v-else-if="!points.length">{{unsupervised?'暂无可定位的特征极角数据。':'暂无可定位的概率数据。'}}</p>
    <template v-else>
      <div class="cycle-grid">
        <div>
          <div class="batch-toolbar"><b class="chart-label">{{unsupervised?'PCA 特征环':'环形周期轨迹'}} · {{points.length}} / {{rows.length}}</b><button @click="exportChart(ring,'cycle-ring')">环图 SVG</button><button @click="exportChart(ring,'cycle-ring',true)">环图 PNG</button></div>
          <svg ref="ring" viewBox="0 0 380 325" :fill="ink" font-family="Arial,sans-serif" font-size="12" role="img" aria-label="细胞周期环形轨迹图">
            <rect width="380" height="325" :fill="paper"/>
            <circle v-for="r in [35,65,95]" :key="r" cx="190" cy="158" :r="r" fill="none" :stroke="ink" stroke-opacity=".14"/>
            <g v-for="(s,i) in (unsupervised?[]:stages)" :key="s">
              <path :d="arc(i)" fill="none" :stroke="colors[s]" stroke-width="10"/>
              <text :x="polar((i+.5)*sector,135)[0]" :y="polar((i+.5)*sector,135)[1]+4" text-anchor="middle">{{abbrev[i]}}</text>
            </g>
            <circle v-for="p in points" :key="p.s.id" class="cycle-dot" :cx="polar(p.theta,95*p.r)[0]" :cy="polar(p.theta,95*p.r)[1]" r="4.5" :fill="colors[category(p.s)]" :stroke="ink" stroke-width=".6" opacity=".85" tabindex="0" role="button" :aria-label="'精审 '+p.s.name" @click="emit('detail',p.s)" @keydown.enter="emit('detail',p.s)"><title>{{p.s.name}} · {{category(p.s)}} · {{p.pseudotime.toFixed(1)}}% · r={{p.r.toFixed(3)}}</title></circle>
            <text x="190" y="314" text-anchor="middle">{{unsupervised?'0% 为 PC1 正轴 · 点击细胞精审':'0% 从 G1 扇区起点 · 点击细胞精审'}}</text>
          </svg>
        </div>
        <div>
          <div class="batch-toolbar"><label>信号 <select v-model="key" aria-label="拟时序信号"><option v-for="k in keys" :key="k" :value="k">{{featureLabels[k]||k}}</option></select></label><button @click="exportChart(trend,'cycle-trend')">趋势 SVG</button><button @click="exportChart(trend,'cycle-trend',true)">趋势 PNG</button></div>
          <svg ref="trend" viewBox="0 0 480 325" :fill="ink" font-family="Arial,sans-serif" font-size="12" role="img" aria-label="拟时序信号趋势图">
            <rect width="480" height="325" :fill="paper"/>
            <g v-for="(s,i) in stages" :key="s">
              <path v-if="i" :d="'M'+x(i*100/7)+' 60V258'" :stroke="ink" stroke-opacity=".18" stroke-dasharray="3 4" stroke-width=".8"/>
              <text :x="x((i+.5)*100/7)" y="49" text-anchor="middle" :fill="ink" opacity=".65">{{unsupervised?Math.round(i*100/7)+'%':abbrev[i]}}</text>
            </g>
            <text x="65" y="21">{{featureLabels[key]||key}} · n={{signal.length}}</text>
            <g v-for="t in [0,.25,.5,.75,1]" :key="t">
              <path :d="'M65 '+y(range[0]+t*(range[1]-range[0]))+'H460'" :stroke="ink" stroke-opacity=".15"/>
              <text x="58" :y="y(range[0]+t*(range[1]-range[0]))+4" text-anchor="end">{{+(range[0]+t*(range[1]-range[0])).toPrecision(3)}}</text>
              <text :x="x(t*100)" y="280" text-anchor="middle">{{t*100}}%</text>
            </g>
            <circle v-for="p in signal" :key="p.s.id" :cx="x(p.pseudotime)" :cy="y(p.v)" r="3" :fill="colors[category(p.s)]" opacity=".6"><title>{{p.s.name}} · {{p.v}}</title></circle>
            <path :d="line" fill="none" :stroke="ink" stroke-width="2"/>
            <text x="265" y="309" text-anchor="middle">{{unsupervised?'特征环向':'周期进展'}} · 28 分箱 / 环形三箱均值</text>
          </svg>
        </div>
      </div>
      <small>{{unsupervised?'等宽角度区间仅作参照，不能确定生物学阶段边界。':'扇区等宽；无绝对时间单位。'}}颜色表示阶段候选或已采用标签（M 为待复核分裂期），曲线汇总实测值，空窗口留白。</small>
    </template>
  </div>
</template>
<style scoped>
.cycle-panel,.cycle-grid>div{min-width:0}.cycle-grid{display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr);gap:14px;max-width:1060px;margin-inline:auto}.cycle-grid svg{width:100%;height:auto;display:block}.cycle-caption,small{color:var(--secondary);font-size:12px}.cycle-dot{cursor:pointer}.cycle-dot:focus{stroke-width:2}.cycle-grid select{max-width:180px}.cycle-grid .batch-toolbar{gap:4px;min-height:34px;margin:6px 0}.cycle-grid button{padding-inline:6px}.cycle-grid .chart-label{margin-right:auto}.cycle-grid svg{border-radius:4px}
@media(max-width:820px){.cycle-grid{grid-template-columns:1fr}.cycle-grid svg{font-size:15px}}
</style>
