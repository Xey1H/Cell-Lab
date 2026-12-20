<script setup lang="ts">
import {archiveProject} from '../archive';
const search=ref(''),editing=ref(''),title=ref('');
import {ref} from 'vue';
import {api} from '../services';
import {session,projectBusy,assignProject,validProject,saveProject} from '../session';
import {notify,confirmAction} from '../feedback';
const modal=ref<HTMLDialogElement>(),busy=ref(false);
const list=ref<{id:string;name:string;count:number;fields:number;reviewed:number;saved:string}[]>([]);
const headers={'X-Cell-Lab':'local','Content-Type':'application/json'};
async function action(fn:()=>Promise<void>){
  busy.value=true;
  try{await fn();list.value=await api('projects')}
  catch(e){modal.value?.close();notify((e as Error).message,'error')}
  finally{busy.value=false}
}
function open(){modal.value?.showModal();void action(async()=>{})}
defineExpose({open});
function save(){
  void action(async()=>{await api('projects',{method:'POST',headers,body:JSON.stringify(session)})});
}
async function load(id:string){
  if((session.samples.length||session.fields.length)&&!await confirmAction('打开项目快照','将替换浏览器当前项目，请确认已保存需要保留的内容。','打开'))return;
  await action(async()=>{
    const data=await api('projects/'+id);
    if(!validProject(data)||projectBusy.value)throw Error('项目不可用或正在分析。');
    assignProject(data);
    await saveProject();
    modal.value?.close();
  });
}
async function remove(id:string){
  if(await confirmAction('删除快照','仅删除此版本，当前工作台不受影响。','删除'))await action(async()=>{await api('projects/'+id,{method:'DELETE',headers})});
}
function change(id:string,kind:string){
  void action(async()=>{
    const path='projects/'+id;
    if(kind==='rename'){
      await api(path+'?name='+encodeURIComponent(title.value),{method:'PATCH',headers});editing.value='';return;
    }
    const data=await api(path);
    if(kind==='backup')await archiveProject(data);
    else await api('projects',{method:'POST',headers,body:JSON.stringify({...data,name:data.name+' 副本'})});
  });
}
</script>
<template>
  <dialog class="project-library" ref="modal" aria-label="本机项目管理">
    <header><h2>本机项目管理</h2><input aria-label="搜索项目" placeholder="搜索项目" v-model="search"/><button @click="modal?.close()">关闭</button></header>
    <p>浏览器自动保存当前工作。每次手动保存都会在运行服务的电脑上创建一份快照。</p>
    <button class="primary" :disabled="busy||projectBusy||!session.samples.length&&!session.fields.length" @click="save">保存当前快照 · {{session.samples.length}} 张</button>
    <p v-if="busy">正在读取或写入…</p>
    <p v-else-if="!list.length">尚未保存项目快照。</p>
    <div class="project-row" v-for="row in list.filter(x=>x.name.includes(search))" :key="row.id">
      <form v-if="editing===row.id" @submit.prevent="change(row.id,'rename')"><input v-model="title" maxlength="120" required/><button>保存</button></form>
      <span v-else>{{row.name}}<small>{{row.count}} 张 · 已审核 {{row.reviewed??'—'}} · 视野 {{row.fields??'—'}} · {{new Date(row.saved.replace(' ','T')+'Z').toLocaleString('zh-CN')}}</small></span>
      <button class="secondary" :disabled="busy||projectBusy" @click="load(row.id)">打开</button>
      <button :disabled="busy" @click="editing=row.id;title=row.name">改名</button>
      <button :disabled="busy" @click="change(row.id,'copy')">复制</button>
      <button :disabled="busy" @click="change(row.id,'backup')">备份</button>
      <button :disabled="busy" @click="remove(row.id)">删除</button>
    </div>
  </dialog>
</template>