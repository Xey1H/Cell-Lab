<script setup lang="ts">
import {computed} from 'vue';
import {type FieldData,type Instance,type CellRecord} from '../session';
import {colors,coord,qualityLabel,spatialLabel,flagged} from '../spatial';
const props=defineProps<{field:FieldData;boxes:Instance[];rows:Map<string,CellRecord>;four:boolean;quality?:boolean;filter?:string;gate?:string[];pixel?:number|null}>();
const unit=computed(()=>props.pixel||1);
const scale=computed(()=>10**Math.floor(Math.log10(props.field.width*unit.value*.25)));
const cells=computed(()=>props.boxes.map(b=>{
  const row=props.rows.get(coord(b)),phase=spatialLabel(row,props.four);
  const risk=flagged(row),status=row?.result?.applicability?.status;
  const tag=props.quality?qualityLabel(row):phase;
  return {b,tag,
    muted:props.filter&&tag!==props.filter||props.gate?.length&&!props.gate.includes(row?.id||''),
    color:props.quality?(status==='analyzable'?'#38bdf8':'#f59e0b'):colors[phase]||colors['—'],risk};
}));
</script>
<template>
<image :href="field.preview" :width="field.width" :height="field.height"/>
<g v-for="({b,tag,color,muted,risk},i) in cells" :key="i" :opacity="muted ? .08 : 1">
  <polygon :points="(b.polygon||[[b.x,b.y],[b.x+b.size,b.y],[b.x+b.size,b.y+b.size],[b.x,b.y+b.size]]).join(' ')"
    :fill="color" fill-opacity=".25" :stroke="risk?'#f59e0b':color" :stroke-width="field.width/650" :stroke-dasharray="risk?field.width/200+' '+field.width/350:'none'"/>
  <text :x="b.x+b.size/2" :y="b.y+b.size/2" text-anchor="middle" :font-size="b.size*.14" fill="white" stroke="#020305" :stroke-width="b.size*.035" paint-order="stroke">{{tag==='未分析'?'·':tag}}</text>
</g>
<g :transform="'translate('+field.width*.035+','+field.height*.94+')'" stroke="#020305" :stroke-width="field.width*.006" paint-order="stroke">
  <text fill="white" :font-size="field.width*.021" :y="-field.width*.012">{{scale}} {{pixel?'µm':'px'}}</text>
  <path :d="'M0 0H'+scale/unit" /><path stroke="white" :stroke-width="field.width*.004" :d="'M0 0H'+scale/unit"/>
</g>
</template>
