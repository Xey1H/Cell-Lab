<script setup lang="ts">
import {computed,onDeactivated,onBeforeUnmount,ref} from 'vue';
import {examples,starterLink,starterMode} from '../session';
import {biology,defaultLayers} from '../renderer/stages';
import {stages,type Stage,type RenderOptions} from '../types';
import CellIllustration from './CellIllustration.vue';
const real=ref(false);
const subject=computed(()=>examples.fluorescence.find(e=>e.reference_stage===current.value));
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
const prompt=computed(()=>quiz.value?biology[current.value].description.replace(/[。；](这里|本示意|图中|细胞大小).*$/, '。'):biology[current.value].description);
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
  <p v-if="!starterMode"><a :href="starterLink" target="_blank" rel="noopener">{{t('打开完整示例 ↗','Open the sample project ↗')}}</a> · {{t('从 Cell 32898 开始，切换明场与荧光，核对阶段后导出统计图。','Start with Cell 32898, compare both channels, review the prediction and export a plot.')}}</p>
  <nav>
    <RouterLink to="/field"><strong>01 · {{t('导入视野','Import a field')}}</strong>{{t('多细胞或 16 位 TIFF，先选成像方式，设定直径并检查选框。','Choose brightfield or fluorescence, set the expected diameter and check each box before cropping.')}}</RouterLink>
    <RouterLink to="/analysis?review=1"><strong>02 · {{t('复核样本','Review images')}}</strong>{{t('从审核队列核对原图和分割。Ctrl + Enter 保存并继续。','Check the original and mask. Use Ctrl + Enter to save a decision and move on.')}}</RouterLink>
    <RouterLink to="/analysis?summary=1"><strong>03 · {{t('统计与导出','Compare groups')}}</strong>{{t('查看已采用的阶段占比，按实验组导出报告和 SVG 图。','Compare reviewed proportions and download the report and SVG plot.')}}</RouterLink>
  </nav>
  <details><summary>{{t('工作台快捷键','Workspace shortcuts')}}</summary><p>{{t('← / → 切换阶段 · 空格播放或暂停 · R 重置视角 · F 适合画布 · Esc 退出聚焦 · Ctrl + Enter 保存并继续审核','← / → change stage · Space play or pause · R reset · F fit · Esc exit focus · Ctrl + Enter save and advance')}}</p></details>
  <section>
    <div class="lesson-art"><img v-if="real&&quiz&&subject" :src="subject.src||'/api/fluorescence/samples/'+subject.file" alt="Ch4" style="object-fit:contain;width:100%;height:100%;image-rendering:pixelated"/><div v-else-if="quiz&&answer!==current" class="quiz-hidden">? <small>{{t('答对后显示插图','Answer correctly to reveal the diagram')}}</small></div><Transition v-else name="lesson"><CellIllustration :key="current" :options="options" background="#020305"/></Transition></div>
    <article>
      <small>{{quiz?t('阶段测验','Quiz'):t('周期导览','Cell cycle')}} · {{index+1}} / 7</small>
      <h2>{{real&&quiz?t('根据真实 Ch4 图判断参考阶段','Identify the Ch4 reference stage'):quiz?t('描述对应哪个阶段？','Which stage fits this description?'):t(biology[current].zh,current)}}</h2>
      <p v-if="!real||!quiz||answer===current">{{t(prompt,descriptions[current])}}</p>
      <div class="lesson-list"><button v-for="(s,i) in stages" :key="s" :class="{chosen:quiz?answer===s:current===s}" @click="quiz?answer=s:index=i">{{t(i<3?s:biology[s].zh,s)}}</button></div>
      <p v-if="quiz&&answer" role="status">{{answer===current?t('回答正确。','Correct.'):t('再看一次结构变化，试试其他阶段。','Look at the structural changes and try again.')}}</p>
      <button v-if="!quiz" class="primary" @click="start">{{playing?t('暂停','Pause'):t('播放讲解','Play tour')}}</button>
      <button v-else class="primary" :disabled="answer!==current" @click="index=(index+1)%7;answer=undefined">{{t('下一题','Next')}}</button>
      <button v-if="!quiz" @click="change();real=true">{{t('看真实细胞识阶段','Microscopy quiz')}}</button>
      <button @click="change();real=false">{{quiz?t('返回导览','Back to tour'):t('开始测验','Take quiz')}}</button>
      <p><small>{{t('概念插图用于比较阶段特征，不代表实测细胞的连续变化。','These illustrations show typical features, not a time series of a measured cell.')}}</small></p>
    </article>
  </section>
  <details><summary>{{t('易混淆阶段对照','Compare stages')}}</summary>
    <p>{{t('G1 / G2 · 形态可重叠，需结合校准的 DNA 含量。','G1 / G2 · Shapes overlap. Check calibrated DNA content.')}}</p>
    <p>{{t('G2 / 前期 · 观察染色质是否开始凝缩。','G2 / Prophase · Look for chromatin condensation.')}}</p>
    <p>{{t('后期 / 末期 · 区分染色体分离与两个核的重新形成。','Anaphase / Telophase · Separating chromosomes or two re-forming nuclei?')}}</p>
  </details>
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
details{margin:0 0 16px;color:var(--secondary)}
section{background:var(--viewport);border-radius:8px;overflow:hidden}
.lesson-art{position:relative;width:53%;aspect-ratio:720/560}
.lesson-art :deep(svg){position:absolute;inset:0;width:100%;height:100%}
article{flex:1;padding:24px}
h2,p{margin:12px 0;line-height:1.75}
p{color:var(--secondary);font-size:15px}
.lesson-list{display:flex;flex-wrap:wrap;gap:6px;margin:18px 0}
.lesson-list button{border:1px solid var(--border);padding:6px 10px}
.chosen{color:var(--accent);background:var(--selected)}
@media(prefers-reduced-motion:no-preference){.lesson-enter-active,.lesson-leave-active{transition:opacity .35s}.lesson-enter-from,.lesson-leave-to{opacity:0}}
.quiz-hidden{height:100%;display:grid;place-content:center;text-align:center;color:var(--accent);font-size:74px}
.quiz-hidden small{font-size:14px;color:var(--secondary)}
@media(max-width:767px){
  .guide-lab{padding:12px;min-height:0}
  nav,section{flex-direction:column;align-items:stretch}
  nav{margin:12px 0;gap:8px}
  nav a,article{padding:12px}
  .lesson-art{width:100%}
  .lesson-art:has(.quiz-hidden){aspect-ratio:auto;height:120px}
}
</style>