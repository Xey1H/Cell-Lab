<script setup lang="ts">
import type {summarize} from '../replicates';
import {colors} from '../spatial';
const props=defineProps<{series:ReturnType<typeof summarize>['series'];stack:boolean;ink:string}>();
function y(n:number){return 275-2*n}
function x(g:number,i:number){
  return 60+700/props.series.length*(g+.12+(props.stack?0:.76*i/props.series[g].bars.length));
}
const width=()=>700/props.series.length*.72/(props.stack?1:props.series[0]?.bars.length||1);
</script>
<template>
<g :fill="ink">
  <g v-for="t in [0,25,50,75,100]">
    <text x="50" text-anchor="end" :y="y(t)+5">{{t}}%</text>
    <path :d="'M60 '+y(t)+'h705'" :stroke="ink" opacity=".16"/>
  </g>
  <g v-for="(g,j) in series">
    <g v-for="(b,i) in g.bars" :transform="'translate('+x(j,i)+' '+(stack?-2*g.bars.slice(0,i).reduce((s,v)=>s+v.mean,0):0)+')'">
      <rect :y="y(b.mean)" :width="width()" :height="b.mean*2" :fill="colors[b.label]" opacity=".84"><title>{{b.label}} · {{b.mean.toFixed(1)}} ± {{b.sd.toFixed(1)}}%</title></rect>
      <g v-if="!stack&&b.values.length>1" :stroke="ink">
        <path :d="'M'+width()/2+' '+y(b.mean+b.sd)+'v'+4*b.sd+'m-4 0h8m-8 '+(-4*b.sd)+'h8'"/>
        <circle v-for="(p,l) in b.values" :cx="width()*(.2+.6*(l+.5)/b.values.length)" :cy="y(p)" r="3.4" :fill="l%2?'#334155':'#fff'"><title>{{g.members[l].id}} · {{p.toFixed(1)}}%</title></circle>
      </g>
    </g>
    <text :x="60+700/series.length*(j+.5)" y="305" text-anchor="middle">{{g.name}} · n={{g.members.length}}</text>
  </g>
  <g v-for="(b,i) in series[0]?.bars" :transform="'translate('+(55+i*105)+' 23)'">
    <circle :fill="colors[b.label]" r="5"/><text x="10" y="5">{{b.label}}</text>
  </g>
</g>
</template>
