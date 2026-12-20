<script setup lang="ts">
import {computed,ref} from 'vue';
import {zipSync,strToU8} from 'fflate';
import {api,download} from '../services';
import {finalStage,recordModality,session,projectBusy,localHead,health,fullCsv} from '../session';
import {stages,type Modality} from '../types';
import {notify} from '../feedback';
const mode=ref<Modality>('brightfield'),busy=ref(false),error=ref('');
const phases=ref<4|7>(4);
const classes=computed(()=>phases.value===4?['G1','S','G2','M']:[...stages]);
const history=computed(()=>(session.settings['curve_'+mode.value+phases.value]||[]) as string[]);
const head=computed(()=>localHead(mode.value));
const labels=computed(()=>session.samples.filter(s=>!s.exampleId&&s.reviewed&&!s.policyAdopted&&recordModality(s)===mode.value&&finalStage(s)));
const version=computed(()=>mode.value==='brightfield'?health.value?.model_version:health.value?.fluorescence_version);
const rows=computed(()=>labels.value.filter(s=>s.result?.prediction&&s.result.image_sha256&&s.result.model_info?.version===version.value));
const readiness=computed(()=>{
  const unique=new Map<string,string>();
  let conflict=false;
  for(const row of rows.value){
    const id=row.result!.image_sha256!, stage=finalStage(row);
    const label=classes.value.includes(stage)?stage:'M';
    if(unique.has(id)&&unique.get(id)!==label)conflict=true;
    unique.set(id,label);
  }
  const counts=classes.value.map(label=>({label,n:[...unique.values()].filter(k=>k===label).length}));
  const missing=counts.reduce((sum,c)=>sum+Math.max(0,3-c.n),0);
  return {counts,missing,conflict,total:unique.size};
});
const blocked=computed(()=>!version.value?'模型未加载':rows.value.length>20000?'单次最多使用 20000 张标注图像':readiness.value.conflict?'同一图像有不同标签，请先核对':readiness.value.missing?'还缺 '+readiness.value.missing+' 张不同图像':'');
async function fit(){
  if(blocked.value||projectBusy.value||busy.value)return;
  busy.value=true;error.value='';
  const project=session.samples;
  try{
    const data=await api('experiments/fit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
      phases:phases.value,modality:mode.value,version:version.value,rows:rows.value.map(s=>({
        stage:finalStage(s),digest:s.result!.image_sha256,source:s.field?.sha256||s.result!.image_sha256,
        features:s.result!.feature_vector,scores:stages.map(k=>s.result!.prediction!.probabilities[k])
      }))
    })});
    if(data.coef?.length!==phases.value)throw Error('适配阶段与服务返回不一致，请更新并重启服务。');
    if(session.samples===project){
      session.settings['head_'+mode.value]=data;
      if(data.macro_f1!=null)session.settings['curve_'+mode.value+phases.value]=[...history.value,data.n+' 张 / '+data.macro_f1.toFixed(3)];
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
  <h2 class="training-development">本地训练</h2>
  <div class="batch-toolbar">
    <select aria-label="本地训练通道" v-model="mode" :disabled="busy" @change="error=''"><option value="brightfield">明场</option><option value="fluorescence">荧光</option></select>
    <select aria-label="微调阶段" v-model.number="phases" :disabled="busy" @change="error=''"><option :value="4">四阶段 · G1 / S / G2 / M</option><option :value="7">七阶段 · 细分分裂期</option></select>
    <button class="secondary" @click="exportLabels" :disabled="busy||projectBusy||!labels.length">导出标注 ZIP · {{labels.length}} 张</button>
    <button class="primary" :disabled="busy||projectBusy||!!blocked" @click="fit">{{busy?'处理中…':head?'重新训练':'训练本地适配层'}}</button>
    <button v-if="head" :disabled="busy" class="secondary" @click="delete session.settings['head_'+mode]">停用并移除适配层</button>
  </div>
  <p>每阶段至少 3 张人工确认的不同图像。示例和策略采用不计入。{{phases===4?'M 含全部分裂期。':''}}</p>
  <div class="label-counts"><span v-for="c in readiness.total?readiness.counts:[]" :key="c.label" :class="{scarce:c.n<3}">{{c.label}} <b>{{c.n}}</b>{{c.n<3?' · 缺 '+(3-c.n):''}}</span><strong role="status">{{blocked||'样本已齐，可以训练'}}</strong></div>
  <details><summary>训练方法与限制</summary><p>当前模型 {{version||'未加载'}}，可用标注 {{readiness.total}} 张。冻结原模型，按选定阶段汇总概率，将对数概率与 222 维明场或 50 维荧光特征标准化，拟合类别均衡的 L2 逻辑回归。历史记录缺少特征时仅用概率。以折外概率校准温度。按原始视野或单图指纹分组做三折验证。人工判断如受原预测影响，验证可能偏高。仅在同版本新来源图上增加对照候选，原始预测不会被覆盖。改标后需重新训练。</p></details>
  <p v-if="error" role="alert" class="quality-warning">{{error}}</p>
  <RouterLink :to="{path:'/analysis',query:{review:'1',priority:'1',channel:mode}}">高价值优先审核 →</RouterLink>
  <p v-if="history.length">三折 Macro-F1 · {{history.join(' → ')}}</p>
  <p v-if="head">已保存 · {{head.coef.length}} 阶段 · {{head.width?head.width+' 维特征 + 概率':'仅概率'}} · {{head.version}} · {{head.n}} 张 · {{head.macro_f1==null?'独立来源不足，未计算验证分数':'分组三折 Macro-F1 '+head.macro_f1.toFixed(3)+' · 同批原模型 '+head.base_f1?.toFixed(3)}}</p>
</section>
</template>