<script setup lang="ts">
import {computed,ref} from 'vue';
import {zipSync,strToU8} from 'fflate';
import {api,download} from '../services';
import {finalStage,recordModality,session,projectBusy,localHead,health,fullCsv} from '../session';
import {stages,type Modality} from '../types';
import {notify} from '../feedback';
const mode=ref<Modality>('brightfield'),busy=ref(false),error=ref('');
const head=computed(()=>localHead(mode.value));
const labels=computed(()=>session.samples.filter(s=>!s.exampleId&&recordModality(s)===mode.value&&finalStage(s)));
const version=computed(()=>mode.value==='brightfield'?health.value?.model_version:health.value?.fluorescence_version);
const rows=computed(()=>labels.value.filter(s=>s.result?.prediction&&s.result.image_sha256&&s.result.model_info?.version===version.value));
async function fit(){
  busy.value=true;error.value='';
  const project=session.samples;
  try{
    const data=await api('experiments/fit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
      modality:mode.value,version:version.value,rows:rows.value.map(s=>({
        stage:finalStage(s),digest:s.result!.image_sha256,source:s.field?.sha256||s.result!.image_sha256,
        scores:stages.map(k=>s.result!.prediction!.probabilities[k])
      }))
    })});
    if(session.samples===project){
      session.settings['head_'+mode.value]=data;
      notify('本地适配模型已保存到当前项目。');
    }
  }catch(e){error.value=(e as Error).message}finally{busy.value=false}
}
async function exportLabels(){
  busy.value=true;
  try{
    const samples=labels.value.slice(),files:Record<string,Uint8Array>={},paths=['path,label,image_sha256'];
    for(const [i,s] of samples.entries()){
      const blob=await(await fetch(s.image)).blob();
      const ext=blob.type==='image/png'?'png':blob.type==='image/jpeg'?'jpg':'tif';
      const path=mode.value+'/'+finalStage(s)+'/'+(i+1)+'.'+ext;
      files[path]=new Uint8Array(await blob.arrayBuffer());
      paths.push([path,finalStage(s),s.result?.image_sha256].join(','));
    }
    files['labels.csv']=strToU8(paths.join('\r\n'));
    files['measurements.csv']=strToU8(fullCsv(samples));
    const url=URL.createObjectURL(new Blob([new Uint8Array(zipSync(files,{level:1}))],{type:'application/zip'}));
    download(url,'CellCycleLab-'+mode.value+'-labels.zip');
    setTimeout(()=>URL.revokeObjectURL(url),3000);
  }catch(e){notify((e as Error).message,'error')}finally{busy.value=false}
}
</script>
<template>
<section class="local-tools">
  <h2>用本项目的审核标签训练</h2>
  <div class="batch-toolbar">
    <select aria-label="本地训练通道" v-model="mode" :disabled="busy" @change="error=''"><option value="brightfield">明场</option><option value="fluorescence">荧光</option></select>
    <button class="secondary" @click="exportLabels" :disabled="busy||projectBusy||!labels.length">导出标注 ZIP · {{labels.length}} 张</button>
    <button class="primary" :disabled="busy||projectBusy||!rows.length" @click="fit">{{busy?'处理中…':head?'重新训练':'训练本地适配层'}}</button>
    <button v-if="head" :disabled="busy" class="secondary" @click="delete session.settings['head_'+mode]">停用并移除适配层</button>
  </div>
  <p>当前版本 {{version||'未加载'}} · {{rows.length}} 张已采用。每阶段至少 3 张不同图像，不含内置示例。导出包含按阶段分目录的图像与 CSV。</p>
  <div class="label-counts"><span v-for="k in stages" :key="k">{{k}} <b>{{new Set(rows.filter(s=>finalStage(s)===k).map(s=>s.result?.image_sha256)).size}}</b></span></div>
  <details><summary>训练方法与限制</summary><p>冻结原模型，在七阶段对数概率上拟合类别均衡的逻辑回归。按原始视野或单图指纹分组做三折验证。人工判断如受原预测影响，验证可能偏高。仅在同版本新来源图上增加对照候选，原始预测不会被覆盖。改标后需重新训练。</p></details>
  <p v-if="error" role="alert" class="quality-warning">{{error}}</p>
  <p v-if="head">已保存 · {{head.version}} · {{head.n}} 张 · {{head.macro_f1==null?'独立来源不足，未计算验证分数':'分组三折 Macro-F1 '+head.macro_f1.toFixed(3)+' · 同批原模型 '+head.base_f1?.toFixed(3)}}</p>
</section>
</template>