<script setup lang="ts">
import {computed, ref} from 'vue';
import {Images, X} from 'lucide-vue-next';
import {examples, recordModality, type CellRecord} from '../session';
import {imaging} from '../imaging';
import {biology} from '../renderer/stages';
import type {SampleExample} from '../types';

const props=defineProps<{record:CellRecord}>();
const emit=defineEmits<{open:[value:SampleExample]}>();
const dialog=ref<HTMLDialogElement>();
const channel=computed(()=>recordModality(props.record));
const source=computed(()=>props.record.result?.preview_png||props.record.image);
const loading=ref(false);
const failed=ref(0);
const selected=ref(0);
const matches=ref<{sample:SampleExample;url:string;distance:number}[]>([]);
const focus=computed(()=>matches.value[selected.value]);

// Normalize the intensity of a small spatial grid. Never use labels or predictions for ranking.
async function descriptor(url:string){
  const img=new Image();
  img.src=url;
  await img.decode();
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=24;
  const ctx=canvas.getContext('2d')!;
  ctx.drawImage(img,0,0,24,24);
  const pixels=ctx.getImageData(0,0,24,24).data.filter((_,i)=>i%4===0);
  const mean=pixels.reduce((sum,x)=>sum+x,0)/pixels.length;
  const scale=Math.sqrt(pixels.reduce((sum,x)=>sum+(x-mean)**2,0));
  if(!scale)throw new Error('无灰度变化');
  return Array.from(pixels,x=>(x-mean)/scale);
}
async function find(){
  loading.value=true;
  failed.value=0;
  selected.value=0;
  matches.value=[];
  dialog.value?.showModal();
  try{
    const query=await descriptor(source.value);
    const originalHash=props.record.result?.image_sha256;
    const results=await Promise.allSettled(examples[channel.value].map(async sample=>{
      const url=sample.src||'/api/'+imaging[channel.value].samplesEndpoint+'/'+encodeURIComponent(sample.file);
      const response=await fetch(url);
      if(!response.ok) throw new Error('无法读取参考图');
      const bytes=await response.arrayBuffer();
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
        byte=>byte.toString(16).padStart(2,'0')).join('');
      if(hash===originalHash||sample.id===props.record.exampleId)return null;
      const src=URL.createObjectURL(new Blob([bytes],{type:response.headers.get('content-type')||'image/jpeg'}));
      const vector=await descriptor(src).finally(()=>URL.revokeObjectURL(src));
      const distance=vector.reduce((sum,x,i)=>sum+(x-query[i])**2,0);
      return {sample,url,distance,vector};
    }));
    const seen=new Set<string>();
    for(const res of results){
      if(res.status==='rejected'){failed.value++;continue;}
      if(!res.value)continue;
      const {sample,url,distance,vector}=res.value;
      const key=vector.join(',');
      if(distance<1e-6||seen.has(key))continue;
      seen.add(key);
      matches.value.push({sample,url,distance});
    }
    matches.value.sort((a,b)=>a.distance-b.distance).splice(5);
  }catch{failed.value++;}
  finally{loading.value=false;}
}
</script>
<template>
  <button type="button" class="match-launch" :disabled="loading||!examples[channel].length" @click="find"><Images :size="14"/>相似真实案例</button>
  <dialog ref="dialog" class="match-dialog" aria-label="相似真实案例">
    <header><h2>相似真实案例 · {{imaging[channel].label}}</h2><button aria-label="关闭对照" @click="dialog?.close()"><X :size="18"/></button></header>
    <p v-if="loading">正在比较灰度分布…</p>
    <template v-else-if="focus">
      <div class="photo-pair">
        <figure><img :src="source" alt="当前样本"/><figcaption>当前 · {{record.name}}</figcaption></figure>
        <figure><img :src="focus.url" alt="参考样本"/><figcaption>Cell {{focus.sample.id}} · 参考 {{biology[focus.sample.reference_stage].zh}}</figcaption></figure>
      </div>
      <div class="match-list">
        <button v-for="(m,i) in matches" :key="m.sample.id" :aria-pressed="i===selected" @click="selected=i"><img :src="m.url" alt=""/>{{biology[m.sample.reference_stage].zh}} · {{m.sample.id}}</button>
      </div>
      <button class="secondary" @click="dialog?.close();emit('open',focus.sample)">在工作台打开参考样本</button>
    </template>
    <p v-else>没有可比较的案例。</p>
    <p>在 {{examples[channel].length}} 张 BBBC048 同通道示例中，按 24 × 24 灰度网格标准化后的距离排列。外观受方向和背景影响，仅供目视对照，标签不参与排序。</p>
    <small v-if="failed">有 {{failed}} 张图像无法读取或缺少灰度变化。</small>
  </dialog>
</template>