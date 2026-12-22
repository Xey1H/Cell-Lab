<script setup lang="ts">
import {computed, onMounted, onActivated, onDeactivated, onBeforeUnmount} from 'vue';
import {useRouter} from 'vue-router';
import {finalStage, session, outcome, mate, projectBusy, recordModality, selectSample, type CellRecord} from '../session';
import {notify} from '../feedback';
import {stages} from '../types';
import {biology} from '../renderer/stages';
const props=defineProps<{sample:CellRecord}>();
const router=useRouter();
const s=computed(()=>props.sample);
const options=computed(()=>session.samples.filter(x=>!x.pairId&&x.result&&!x.error&&recordModality(x)!==recordModality(s.value)));
function connect(event:Event){
  const target=event.target as HTMLSelectElement;
  const other=options.value.find(x=>x.id===target.value);
  target.value='';
  if(!other)return;
  const id=crypto.randomUUID();
  delete s.value.policyAdopted;delete other.policyAdopted;
  s.value.pairId=id;
  other.pairId=id;
  s.value.group=other.group=s.value.group||other.group||'';
  notify('已关联两张图像，请核对通道和样本编号。');
}
function detach(){
  const other=mate(s.value);
  delete s.value.joint;delete s.value.alignment;if(other){delete other.joint;delete other.alignment;delete other.pairId;delete other.policyAdopted;}
  delete s.value.policyAdopted;
  delete s.value.pairId;
}
const next=computed(()=>{
  const rows=session.samples;
  const index=rows.findIndex(x=>x.id===s.value.id);
  return [...rows.slice(index+1),...rows.slice(0,index)].find(x=>
    recordModality(x)===recordModality(s.value)&&outcome(x)==='待审核');
});
function reopen(){
  delete s.value.policyAdopted;
  s.value.reviewed=false;
  delete s.value.disposition;
}
const explicit=computed(()=>['out_of_domain','rejected'].includes(s.value.result?.applicability?.status||'')||s.value.result?.prediction?.decision?.fallback);
const moreSummary=computed(()=>[
  s.value.group, s.value.replicate, s.value.pairId?'已配对':'', s.value.notes?.trim()?'已填备注':'',
].filter(Boolean).join(' · '));
function commit(disposition?:CellRecord['disposition']){
  const row=s.value;
  if(projectBusy.value||row.error||!row.result)return;
  if(!disposition){
    const stage=row.manualStage||(!explicit.value&&row.result.prediction?.stage);
    if(!stage){notify('请指定人工阶段。','warning');return;}
    row.manualStage=stage;
    row.checked=true;
  }else row.manualStage='';
  row.disposition=disposition;
  delete row.policyAdopted;
  row.reviewed=true;
  (row.audit??=[]).push({time:new Date().toISOString(),action:disposition||'确认',stage:row.manualStage,notes:row.notes});
  notify(row.name+' · '+outcome(row)+' '+finalStage(row));
}
function advance(){
  if(!next.value||projectBusy.value)return;
  selectSample(next.value);
}
function key(event:KeyboardEvent){
  if(event.ctrlKey&&event.key==='Enter'&&!event.repeat&&!document.querySelector('dialog[open]')&&
    router.currentRoute.value.name==='studio'){
    event.preventDefault();
    if(!s.value.reviewed) commit();
    if(s.value.reviewed) advance();
  }
}
onMounted(()=>window.addEventListener('keydown',key));
onActivated(()=>window.addEventListener('keydown',key));
onDeactivated(()=>window.removeEventListener('keydown',key));
onBeforeUnmount(()=>window.removeEventListener('keydown',key));
function groupChange(){
  const other=mate(s.value);
  if(other){other.group=s.value.group;other.replicate=s.value.replicate;}
}
</script>
<template>
  <label class="select-label review-stage">人工阶段标签<select v-model="s.manualStage" @change="reopen"><option value="">{{explicit||!s.result?.prediction?'请选择人工阶段':'默认按预测'}}</option><option v-for="stage in stages" :key="stage" :value="stage">{{biology[stage].zh}} · {{stage}}</option></select></label>
  <div v-if="s.result&&!s.error" class="decision-grid" :class="{'pending-decisions':!s.reviewed&&!s.policyAdopted}">
    <template v-if="!s.reviewed&&!s.policyAdopted">
      <button class="primary" :disabled="projectBusy||(!s.manualStage&&(explicit||!s.result.prediction))" @click="commit()">{{s.manualStage&&(explicit||s.manualStage!==s.result.prediction?.stage)?'采用 '+s.manualStage:'确认预测'}}</button>
      <button class="secondary" :disabled="projectBusy" @click="commit('excluded')">排除样本</button>
      <button class="secondary" :disabled="projectBusy" @click="commit('unknown')">无法判断</button>
    </template>
    <template v-else>
      <button class="secondary" @click="reopen">重新审核</button>
      <button v-if="next" class="primary" @click="advance">下一张</button>
      <RouterLink v-else :to="{path:'/analysis',query:{summary:'1',channel:recordModality(s)}}">查看实验统计 →</RouterLink>
    </template>
  </div>
  <small v-if="next&&s.result&&!s.error" class="review-shortcut">Ctrl + Enter {{s.reviewed?'下一张':'确认并下一张'}}</small>
  <details class="review-more">
    <summary>分组、配对与备注<span v-if="moreSummary" class="detail-status" :title="moreSummary">{{moreSummary}}</span></summary>
    <label class="group-name">实验组<input v-model.trim="s.group" maxlength="40" placeholder="未分组" @change="groupChange"/></label>
    <label class="group-name">生物学重复<input v-model.trim="s.replicate" maxlength="40" placeholder="如 Rep 1" @change="groupChange"/></label>
    <button v-if="s.pairId" class="quiet" :disabled="projectBusy" @click="detach">解除双通道配对</button>
    <label v-else-if="s.result&&!s.error&&options.length" class="group-name">
      通道配对
      <select aria-label="关联同一细胞" :disabled="projectBusy" @change="connect">
        <option value="">选择同一细胞的{{recordModality(s)==='fluorescence'?'明场':'荧光'}}图</option>
        <option v-for="o in options" :key="o.id" :value="o.id" :disabled="!!s.group&&!!o.group&&s.group!==o.group">{{o.name}} · {{o.group||'未分组'}}</option>
      </select>
    </label>
    <label>审核备注<textarea v-model="s.notes" rows="2" placeholder="分割质量、异常或判定依据"/></label>
  </details>
</template>
