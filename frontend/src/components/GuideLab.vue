<script setup lang="ts">
import {computed,onDeactivated,onBeforeUnmount,ref} from 'vue';
import {biology,defaultLayers} from '../renderer/stages';
import {stages,type Stage,type RenderOptions} from '../types';
import CellIllustration from './CellIllustration.vue';
const english=ref(false);
const t=(zh:string,en:string)=>english.value?en:zh;
const index=ref(0),quiz=ref(false),answer=ref<Stage>(),playing=ref(false);
const sequence:Stage[]=['Anaphase','G1','Metaphase','G2','Telophase','S','Prophase'];
const current=computed(()=>quiz.value?sequence[index.value]:stages[index.value]);
const descriptions:Record<Stage,string>={
 G1:'The nuclear envelope is intact and the cell grows before DNA synthesis.',
 S:'DNA is being copied. A single drawing cannot show how much has already been copied.',
 G2:'DNA replication is complete. The cell prepares to enter mitosis.',
 Prophase:'Chromatin condenses, the spindle assembles and the nuclear envelope begins to break down.',
 Metaphase:'Chromosomes align near the middle of the cell, attached to opposite spindle poles.',
 Anaphase:'Sister chromatids separate and move towards opposite poles.',
 Telophase:'Two nuclei re-form as the cell begins to divide.'
};
const options=computed<RenderOptions>(()=>({stage:current.value,scale:1,aspect:1,orientation:0,highlight:'',
  rotate:false,labels:false,fluorescent:false,motion:false,layers:defaultLayers(),membrane:.18,nucleus:.12}));
let timer:number|undefined;
function stop(){window.clearInterval(timer);playing.value=false}
function start(){
  if(playing.value){stop();return}
  playing.value=true;
  timer=window.setInterval(()=>index.value=(index.value+1)%7,6000);
}
function change(){stop();quiz.value=!quiz.value;answer.value=undefined;index.value=0}
onDeactivated(stop);onBeforeUnmount(stop);
</script>
<template>
<main class="guide-lab scroll" :lang="english?'en':'zh-CN'">
  <header><h1>{{t('入门与教学','Learn CellCycleLab')}}</h1><button class="secondary" @click="english=!english">{{t('English','简体中文')}}</button></header>
  <nav>
    <RouterLink to="/field"><strong>01 · {{t('导入视野','Import a field')}}</strong>{{t('多细胞或 16 位 TIFF，先选成像方式，设定直径并检查选框。','Choose brightfield or fluorescence, set the expected diameter and check each box before cropping.')}}</RouterLink>
    <RouterLink to="/analysis"><strong>02 · {{t('复核样本','Review images')}}</strong>{{t('从审核队列核对原图和分割。Ctrl + Enter 保存并继续。','Check the original and mask. Use Ctrl + Enter to save a decision and move on.')}}</RouterLink>
    <RouterLink to="/analysis?summary=1"><strong>03 · {{t('统计与导出','Compare groups')}}</strong>{{t('查看已采用的阶段占比，按实验组导出报告和 SVG 图。','Compare reviewed proportions and download the report and SVG plot.')}}</RouterLink>
  </nav>
  <section>
    <div class="lesson-art"><Transition name="lesson" ><CellIllustration :key="current" :options="options" background="#06090f"/></Transition></div>
    <article>
      <small>{{quiz?t('阶段测验','Quiz'):t('周期导览','Cell cycle')}} · {{index+1}} / 7</small>
      <h2>{{quiz?t('描述对应哪个阶段？','Which stage fits this description?'):t(biology[current].zh,current)}}</h2>
      <p>{{t(biology[current].description,descriptions[current])}}</p>
      <div class="lesson-list"><button v-for="(s,i) in stages" :key="s" :class="{chosen:quiz?answer===s:current===s}" @click="quiz?answer=s:index=i">{{t(i<3?s:biology[s].zh,s)}}</button></div>
      <p v-if="quiz&&answer" role="status">{{answer===current?t('回答正确。','Correct.'):t('再看一次结构变化，试试其他阶段。','Look at the structural changes and try again.')}}</p>
      <button v-if="!quiz" class="primary" @click="start">{{playing?t('暂停','Pause'):t('播放讲解','Play tour')}}</button>
      <button v-else class="primary" :disabled="answer!==current" @click="index=(index+1)%7;answer=undefined">{{t('下一题','Next')}}</button>
      <button @click="change">{{quiz?t('返回导览','Back to tour'):t('开始测验','Take quiz')}}</button>
      <p><small>{{t('概念插图用于比较阶段特征，不代表实测细胞的连续变化。','These illustrations show typical features, not a time series of a measured cell.')}}</small></p>
    </article>
  </section>
</main>
</template>
<style scoped>
.guide-lab{width:min(1200px,97%);margin:0 auto;padding:26px 18px}
header,nav,section{display:flex;justify-content:space-between;align-items:center;gap:16px}
h1,h2{font-size:22px;font-weight:550}
nav{margin:24px 0;align-items:stretch}
nav a{flex:1;background:var(--panel);color:var(--secondary);line-height:1.7;padding:15px 20px;border-radius:8px;border:1px solid var(--border)}
nav a:hover{border-color:var(--accent)}
strong{display:block;color:var(--accent);margin-bottom:5px}
section{background:#06090f;border-radius:8px;overflow:hidden}
.lesson-art{position:relative;width:53%;aspect-ratio:720/560}
.lesson-art :deep(svg){position:absolute;inset:0;width:100%;height:100%}
article{flex:1;padding:24px}
h2,p{margin:12px 0;line-height:1.75}
p{color:var(--secondary);font-size:15px}
.lesson-list{display:flex;flex-wrap:wrap;gap:6px;margin:18px 0}
.lesson-list button{border:1px solid var(--border);padding:6px 10px}
.chosen{color:var(--accent);background:#193538}
@media(prefers-reduced-motion:no-preference){.lesson-enter-active,.lesson-leave-active{transition:opacity .35s}.lesson-enter-from,.lesson-leave-to{opacity:0}}
</style>