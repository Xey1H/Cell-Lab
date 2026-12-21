<script setup lang="ts">
import {computed,ref,onMounted,watch,nextTick} from 'vue';import {useRoute} from 'vue-router';
import {Atom,Github,Scan,Box,FlaskConical,BrainCircuit,FolderOpen,Save,Download,HelpCircle,FilePlus2,ChevronDown,Pencil} from 'lucide-vue-next';
import {archiveProject} from './archive';
import {starterMode,starterLink,session,saveStatus,storageError,initializeSession,refreshServices,health,projectFile,importProject,exportBundle,newProject,projectBusy} from './session';
import { confirmAction, notify } from './feedback';
import ProjectLibrary from './components/ProjectLibrary.vue';
const library=ref<InstanceType<typeof ProjectLibrary>>();
import AppFeedback from './components/AppFeedback.vue';
const route=useRoute(),boot=ref(false),projectInput=ref<HTMLInputElement>();
const menu = ref<HTMLDetailsElement>(), nameInput = ref<HTMLInputElement>();
const renaming = ref(false), draftName = ref('');
const fluorescenceRoute=computed(()=>route.name==='studio'&&route.query.channel==='fluorescence');
const studioPath=ref('/studio');
watch(()=>route.fullPath,()=>{if(route.name==='studio')studioPath.value=fluorescenceRoute.value?'/studio?channel=fluorescence':'/studio'},{immediate:true});
const serviceReady=computed(()=>route.name!=='studio'?health.value?.fluorescence_ready&&health.value?.model_ready:fluorescenceRoute.value?health.value?.fluorescence_ready:health.value?.model_ready);
const serviceLabel=computed(()=>{
 if(!health.value)return fluorescenceRoute.value?'服务离线':'离线 · 可预览示意';
 if(route.name!=='studio')return serviceReady.value?'双通道模型已加载':health.value.model_ready?'仅明场模型已加载':health.value.fluorescence_ready?'仅荧光模型已加载':'模型未加载';
 if(fluorescenceRoute.value)return health.value.fluorescence_ready?'荧光模型已加载':'荧光模型未加载';
 return health.value.model_ready?'模型已加载 · 研究基线':'模型未训练';
});
const bootError=ref('');
onMounted(async()=>{
  try{await initializeSession();await refreshServices();boot.value=true}
  catch(error){bootError.value=(error as Error).message}
});
function leaveStarter(){
  window.close();
  setTimeout(()=>location.replace(location.pathname+'#/field'),100);
}
async function resetStarter(){
  if(await confirmAction('重置示例','清除本次练习的改动，恢复原始示例。','重置')){history.replaceState(null,'',starterLink);location.reload()}
}
watch(storageError, message => { if (message) notify(message, 'error'); });
function closeMenu() { if (menu.value) menu.value.open = false; }
async function rename() {
  draftName.value = session.name;
  renaming.value = true;
  await nextTick();
  nameInput.value?.select();
}
function saveName() {
  const name = draftName.value.trim();
  if (!name) {
    nameInput.value?.focus();
    notify('请输入项目名称。', 'warning');
    return;
  }
  session.name = name;
  renaming.value = false;
  notify('已更新项目名称。');
}
async function load(event: Event) {
  const input = event.target as HTMLInputElement;
  try {
    if (!input.files?.[0]) return;
    await importProject(input.files[0]);
    notify('项目已恢复。');
  } catch (error) {
    notify((error as Error).message, 'error');
  } finally {
    input.value = '';
  }
}
async function fresh() {
  closeMenu();
  if ((session.samples.length||session.fields.length) && !await confirmAction('新建项目', '当前项目的样本和审核记录将被清空。可先导出项目文件留存。', '新建项目')) return;
  try {
    newProject();
    notify('已新建项目。');
  } catch (error) {
    notify((error as Error).message, 'error');
  }
}
</script>
<template><div class="app-shell">
<header class="topbar"><RouterLink class="brand" to="/field"><Atom :size="23"/><strong>CellCycle<span>Lab</span></strong><span class="version">0.5</span></RouterLink>
<nav aria-label="主导航">
  <RouterLink to="/field" active-class="active" title="导入多细胞显微视野图，自动框选和裁剪"><Scan :size="16"/>视野分析</RouterLink>
  <RouterLink :to="studioPath" active-class="active" title="导入单细胞裁剪图，查看周期、测量和示意"><Box :size="16"/>单细胞工作台</RouterLink>
  <RouterLink to="/analysis" active-class="active" title="批量导入单细胞图，逐张复核并统计出图"><FlaskConical :size="16"/>批量与统计</RouterLink>
  <RouterLink to="/training" active-class="active" title="查看内置模型表现，按需用已审核样本微调"><BrainCircuit :size="16"/>模型与微调</RouterLink>
</nav>
<div class="project-actions">
  <a class="repo-link" href="https://github.com/Xey1H/Cell-Lab" target="_blank" rel="noopener noreferrer" title="GitHub 仓库" aria-label="GitHub 仓库">
    <Github :size="18" :stroke-width="1.9" aria-hidden="true"/>
  </a>
  <span v-if="!starterMode" class="save-state" :title="storageError||saveStatus"><Save :size="13"/>{{saveStatus}}</span>
  <details ref="menu" class="project-menu" @keydown.esc="closeMenu">
    <summary><FolderOpen :size="16"/>项目<ChevronDown :size="13"/></summary>
    <div class="project-menu-panel">
      <div class="project-menu-title">
        <form v-if="renaming" class="project-rename" @submit.prevent="saveName" @keydown.esc.stop.prevent="renaming=false">
          <input ref="nameInput" v-model="draftName" aria-label="项目名称" maxlength="120" required />
          <div><button type="button" @click="renaming=false">取消</button><button type="submit">保存名称</button></div>
        </form>
        <template v-else><span>{{session.name}}</span><button class="rename-button" type="button" aria-label="重命名项目" @click="rename"><Pencil :size="15"/></button></template>
        <small>{{session.samples.length}} 个样本 · {{saveStatus}}</small>
      </div>
      <template v-if="!starterMode">
      <a class="starter-menu" :href="starterLink" target="_blank" rel="noopener" @click="closeMenu"><Box :size="16"/>打开完整示例<small>BBBC048 ↗</small></a>
      <button @click="closeMenu();library?.open()"><FolderOpen :size="16"/>本机项目管理</button>
      <button aria-label="新建项目" :disabled="projectBusy" @click="fresh"><FilePlus2 :size="16"/>新建项目</button>
      <button aria-label="打开本地项目" :disabled="projectBusy" @click="closeMenu(); projectInput?.click()"><FolderOpen :size="16"/>打开本地项目</button>
      </template>
      <button :disabled="projectBusy" @click="closeMenu();archiveProject().catch(e=>notify(e.message,'error'))"><Download :size="16"/>完整归档 .celllab</button>
      <button aria-label="保存项目文件" @click="closeMenu(); projectFile()"><Save :size="16"/>保存项目文件</button>
      <button aria-label="导出完整结果包" :disabled="!session.samples.length" @click="closeMenu(); exportBundle().catch(e=>notify(e.message, 'error'))"><Download :size="16"/>导出完整结果包<small>ZIP</small></button>
    </div>
  </details>
  <RouterLink class="guide-link" to="/guide"><HelpCircle :size="16"/>入门</RouterLink>
</div>
<button class="service" @click="refreshServices" title="刷新服务状态"><i :class="{ready:serviceReady}"></i>{{serviceLabel}}</button><input ref="projectInput" type="file" accept=".json,.celllab" hidden @change="load"/>
</header>
<AppFeedback /><ProjectLibrary v-if="!starterMode" ref="library"/>
<div v-if="starterMode&&boot" class="starter-strip">
  <strong>示例项目 · 刷新重置</strong>
  <RouterLink v-if="!route.query.review" to="/analysis?review=1">练习审核</RouterLink>
  <RouterLink v-if="!route.query.summary" :to="{path:'/analysis',query:{summary:'1',channel:studioPath.includes('fluorescence')?'fluorescence':'brightfield'}}">查看统计</RouterLink>
  <button :disabled="projectBusy" @click="resetStarter">重置示例</button>
  <button :disabled="projectBusy" @click="leaveStarter">退出示例</button>
</div>
<RouterView v-if="boot" v-slot="{Component}"><KeepAlive><component :is="Component" :key="fluorescenceRoute?'fluorescence':route.name"/></KeepAlive></RouterView><div v-else class="boot-state">{{bootError||'正在恢复本地项目与服务状态…'}}</div>
</div></template>
