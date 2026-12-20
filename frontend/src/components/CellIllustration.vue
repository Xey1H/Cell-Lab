<script setup lang="ts">
import {computed,ref,useId} from 'vue';import type {RenderOptions} from '../types';
import {layerColor} from '../renderer/stages';
const uid=useId().replace(/:/g,'');
const props=defineProps<{options:RenderOptions;background:string}>();
const emit = defineEmits<{select:[id:string]}>();
const mito=computed(()=>['Prophase','Metaphase','Anaphase'].includes(props.options.stage));
const late=computed(()=>props.options.stage==='Telophase');
const outline=computed(()=>{
 const loft=props.options.loft;
 if(!loft?.contour.length)return;
 const pts=loft.contour,n=pts.length;
 const x=pts.reduce((s,p)=>s+p[0],0)/n,y=pts.reduce((s,p)=>s+p[1],0)/n;
 const k=props.options.scale*196*n/pts.reduce((s,p)=>s+Math.hypot(p[0]-x,p[1]-y),0);
 return {points:pts.map(p=>[360+(p[0]-x)*k,280+(p[1]-y)*k]).join(' '),k,x,y};
});
const centers=computed(()=>late.value?[240,480]:[335]);
const layer=(id:string)=>props.options.layers.find(l=>l.id===id)!;
const tone = (id: string) => layerColor(id, layer(id).color, props.options.fluorescent && props.background !== '#ffffff');
const glow = (id: string) => props.options.fluorescent && props.background !== '#ffffff' && ['dna','spindle','centrosome'].includes(id) ? `url(#${uid}halo)` : undefined;
function opacity(id: string, base = 1) {
 const highlighted = props.options.layers.some(item => item.id === props.options.highlight && item.visible &&
   !(item.id === 'nucleus' && mito.value) && !(item.id === 'spindle' && !mito.value && !late.value));
 return base * (highlighted && props.options.highlight !== id ? .24 : 1);
}
function select(event: MouseEvent) {
 const target = event.target as Element;
 if (target.closest('[data-annotation]')) return;
 emit('select', target.closest('[data-layer]')?.getAttribute('data-layer') ?? '');
}
const fibers=computed(()=>Array.from({length:32},(_,j)=>{const a=j*2.399,ox=Math.cos(a)*Math.sqrt(j/32)*82,oy=Math.sin(a)*Math.sqrt(j/32)*76;return Array.from({length:24},(_,k)=>{const t=k/23*3.8;return `${k?'L':'M'}${ox+Math.cos(t+a)*12+Math.sin(t*2.3+j)*4} ${oy+Math.sin(t*1.2+a)*16}`}).join(' ')}));
const chromosomes=computed(()=>Array.from({length:8},(_,j)=>({y:props.options.stage==='Prophase'?280+Math.sin(j*2.399)*Math.sqrt((j+1)/8)*85:186+j*27,x:props.options.stage==='Prophase'?360+Math.cos(j*2.399)*Math.sqrt((j+1)/8)*82:360+Math.sin(j*2.399)*21,angle:Math.sin(j*7)*24,length:12+(j%3)*2})));
function chromatid(length:number,sign:number){return `M${-sign*10} ${-length*.8} C${-sign*12} ${-length*.6} ${-sign*4} -4 ${sign*1.8} 0 C${sign*5} 6 ${sign*13} ${length*.8} ${sign*9} ${length}`;}
const svg=ref<SVGSVGElement>(),drag=ref<number|null>(null),labelPositions=ref([[568,112],[72,130],[568,433]]);const ink=computed(()=>props.background==='#ffffff'?'#273648':'#b7c8d9');
function move(e:PointerEvent){if(drag.value===null||!svg.value)return;const p=svg.value.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const q=p.matrixTransform(svg.value.getScreenCTM()!.inverse());labelPositions.value[drag.value]=[Math.max(30,Math.min(620,q.x)),Math.max(36,Math.min(510,q.y))];}
const mitochondria=computed(()=>Array.from({length:16},(_,i)=>{const a=i*2.4;if(late.value)return {x:(i<8?240:480)+Math.cos(a)*77,y:280+Math.sin(a)*112,angle:i*41};return{x:360+Math.cos(a)*(169+Math.sin(i*3)*8),y:280+Math.sin(a)*(151+Math.cos(i*4)*10),angle:i*41};}));
</script>
<template>
<svg ref="svg" @pointermove="move" @pointerup="drag=null" @pointerleave="drag=null" @click="select" class="cell-illustration" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 560" role="img" :aria-label="`${options.stage} 生物学示意图`">
 <defs><radialGradient :id="uid+'cytoplasm'"><stop offset="0" :stop-color="tone('membrane')" stop-opacity=".04"/><stop offset=".86" :stop-color="tone('membrane')" stop-opacity=".12"/><stop offset="1" :stop-color="tone('membrane')" stop-opacity=".3"/></radialGradient><radialGradient :id="uid+'nuclear'"><stop :stop-color="tone('nucleus')" stop-opacity=".08"/><stop offset="1" :stop-color="tone('nucleus')" stop-opacity=".22"/></radialGradient><filter :id="uid+'halo'" x="-25%" y="-28%" width="150%" height="156%"><feGaussianBlur in="SourceGraphic" stdDeviation="2.7" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
 <rect width="720" height="560" :fill="background==='transparent'?'none':background"/>
 <g :transform="`translate(360 280) rotate(${options.orientation*180/Math.PI}) scale(${Math.sqrt(options.aspect)*options.scale} ${options.scale/Math.sqrt(options.aspect)}) translate(-360 -280)`">
 <path v-if="layer('membrane').visible" data-layer="membrane" :d="late?'M360 191 C290 84 132 116 130 280 C132 444 290 476 360 369 C430 476 588 444 590 280 C588 116 430 84 360 191 Z':'M573 280 C579 393 492 472 365 474 C244 477 146 402 149 281 C144 165 239 84 354 86 C473 80 576 164 573 280 Z'" :fill="`url(#${uid}cytoplasm)`" :stroke="tone('membrane')" stroke-width="2.4" :opacity="opacity('membrane', Math.min(1,options.membrane*3))"><title>{{layer('membrane').name}}</title></path>
 <g v-if="layer('nucleus').visible&&!mito" data-layer="nucleus" :opacity="opacity('nucleus')" v-for="cx in centers" :key="cx" :transform="`translate(${cx} 280) scale(${late?.69:1})`"><title>{{layer('nucleus').name}}</title><path d="M126 0 C130 75 71 111 0 112 C-82 115 -130 65 -127 0 C-130 -73 -68 -116 0 -113 C75 -115 128 -65 126 0 Z" :fill="`url(#${uid}nuclear)`" :stroke="tone('nucleus')" :opacity="Math.min(1,options.nucleus*4)" stroke-width="1.5"/><circle cx="35" cy="21" r="24" :fill="tone('nucleus')" opacity=".65"/></g>
 <g v-if="layer('dna').visible&&!mito" data-layer="dna" :opacity="opacity('dna')" :filter="glow('dna')" v-for="cx in centers" :key="cx" :transform="`translate(${cx} 280) scale(${late?.69:1})`" fill="none" :stroke="tone('dna')" stroke-width=".95"><title>{{layer('dna').name}}</title><path v-for="(f,i) in fibers" :key="i" :d="f" opacity=".75"/></g>
 <g v-if="layer('spindle').visible&&mito" data-layer="spindle" fill="none" :stroke="tone('spindle')" stroke-width=".8" :opacity="opacity('spindle', .75)" :filter="glow('spindle')">
  <title>{{layer('spindle').name}}</title>
  <template v-for="(c,i) in chromosomes" :key="i"><template v-for="sign in [-1,1]" :key="sign"><path v-if="options.stage!=='Prophase'||(i%2===0)===(sign<0)" :d="`M${sign<0?185:535} 280 Q${sign<0?247:473} ${280+(c.y-280)*.72} ${options.stage==='Anaphase'?(sign<0?264:456):c.x} ${c.y}`"/></template></template>
  <path v-for="i in 8" :key="i" :d="`M185 280 C265 ${150+i*27} 455 ${150+i*27} 535 280`" opacity=".24"/>
 </g>
 <g v-if="layer('spindle').visible&&late" data-layer="spindle" :opacity="opacity('spindle',.6)" :filter="glow('spindle')" fill="none" :stroke="tone('spindle')" stroke-width="1.4">
  <title>{{layer('spindle').name}}</title>
  <path d="M330 269 Q360 276 390 269 M330 280 H390 M330 291 Q360 284 390 291"/>
 </g>
 <g v-if="layer('dna').visible&&mito" data-layer="dna" :opacity="opacity('dna')" :filter="glow('dna')" :stroke="tone('dna')" fill="none" stroke-linecap="round" stroke-linejoin="round"><title>{{layer('dna').name}}</title>
  <g v-for="(c,i) in chromosomes" :key="i"><g v-if="options.stage!=='Anaphase'" :transform="`translate(${c.x} ${c.y}) rotate(${c.angle})`">
   <path v-for="sign in [-1,1]" :key="sign" :d="chromatid(c.length,sign)" stroke-width="8"/>
   <path v-for="sign in [-1,1]" :key="'light'+sign" :d="chromatid(c.length,sign)" stroke="#f1dcf4" stroke-width="1.2" opacity=".28"/>
  </g><template v-else><path :d="`M281 ${c.y-c.length*.6} Q267 ${c.y-3} 264 ${c.y} Q268 ${c.y+4} 282 ${c.y+c.length*.65} M439 ${c.y-c.length*.6} Q453 ${c.y-3} 456 ${c.y} Q452 ${c.y+4} 438 ${c.y+c.length*.65}`" stroke-width="6"/></template></g>
 </g>
 <g v-if="layer('centrosome').visible" data-layer="centrosome" :opacity="opacity('centrosome')" :filter="glow('centrosome')" :fill="tone('centrosome')"><title>{{layer('centrosome').name}}</title><g v-for="cx in (mito||late||options.stage==='G2')?[185,535]:[505]" :key="cx" :transform="`translate(${cx} 280)`"><rect x="-7" y="-5" width="14" height="6" rx="2"/><rect x="2" y="1" width="6" height="14" rx="2"/></g></g>
 <g v-if="layer('mitochondria').visible" data-layer="mitochondria" :opacity="opacity('mitochondria')" :fill="tone('mitochondria')" :stroke="tone('mitochondria')" stroke-linecap="round"><title>{{layer('mitochondria').name}}</title>
  <g v-for="(m,i) in mitochondria" :key="i" :transform="`translate(${m.x} ${m.y}) rotate(${m.angle}) scale(${.8+(i%4)*.12})`"><path d="M-12 -4 C-5 -10 9 -10 13 -3 C16 4 7 9 1 6 C-5 3 -11 8 -14 3 C-16 0 -15 -2 -12 -4Z" stroke-width=".6"/><path d="M-9 -3 Q-5 2 -7 3 M-3 -5 Q0 0 -2 3 M4 -5 Q7 0 4 4 M10 -2 L8 2" stroke="#604735" stroke-width="1" fill="none" opacity=".65"/></g>
 </g>
 </g>
 <g v-if="options.stage==='S'&&options.replication" fill="#f59e0b"><circle v-for="i in 16" :key="i" :cx="335+Math.cos(i*2.4)*Math.sqrt(i)*20" :cy="280+Math.sin(i*2.4)*Math.sqrt(i)*20" r="2.2"/><text x="300" y="420" font-size="12">复制位点示意 · 非实测</text></g>
 <g v-if="outline&&layer('membrane').visible" pointer-events="none" stroke="#38bdf8" stroke-dasharray="4 3" fill="none" data-source="Measured">
   <polygon :points="outline.points"><title>实测外轮廓投影</title></polygon>
   <circle v-for="r in options.loft?.regions" :cx="360+(r.x-outline.x)*outline.k" :cy="280+(r.y-outline.y)*outline.k" :r="Math.sqrt(r.area_px2/Math.PI)*outline.k" stroke="#f59e0b"/>
 </g>
 <g data-annotation v-if="options.labels" v-for="(label,i) in ['细胞膜',mito?'染色体':'染色质','纺锤体']" :key="i" :style="{display:i===2&&!mito?'none':undefined}"><path :d="`M${[[500,143],[345,240],[440,314]][i].join(' ')} L${labelPositions[i][0]} ${labelPositions[i][1]+8} h48`" fill="none" :stroke="ink" stroke-width="1"/><text :x="labelPositions[i][0]" :y="labelPositions[i][1]" :fill="ink" font-family="sans-serif" font-size="14" style="cursor:move" @pointerdown.stop="drag=i">{{label}}</text></g>
</svg>
</template>
