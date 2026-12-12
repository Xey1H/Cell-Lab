<script setup lang="ts">
import {computed,ref,onMounted,watch,nextTick} from 'vue';import {useRoute} from 'vue-router';
import {Atom,Github,Scan,Box,Microscope,FlaskConical,BrainCircuit,FolderOpen,Save,Download,HelpCircle,FilePlus2,ChevronDown,Pencil} from 'lucide-vue-next';
import {session,saveStatus,storageError,initializeSession,refreshServices,health,projectFile,importProject,exportBundle,newProject,projectBusy} from './session';
import { confirmAction, notify } from './feedback';
import ProjectLibrary from './components/ProjectLibrary.vue';
const library=ref<InstanceType<typeof ProjectLibrary>>();
import AppFeedback from './components/AppFeedback.vue';
const route=useRoute(),boot=ref(false),help=ref(false),projectInput=ref<HTMLInputElement>();
const menu = ref<HTMLDetailsElement>(), nameInput = ref<HTMLInputElement>();
const renaming = ref(false), draftName = ref('');
const fluorescenceRoute=computed(()=>route.name==='fluorescence');
const serviceReady=computed(()=>fluorescenceRoute.value?health.value?.fluorescence_ready:health.value?.model_ready);
const serviceLabel=computed(()=>{
 if(!health.value)return fluorescenceRoute.value?'服务离线':'离线 · 可预览示意';
 if(fluorescenceRoute.value)return health.value.fluorescence_ready?'荧光模型已加载':'荧光模型未加载';
 return health.value.model_ready?'模型已加载 · 研究基线':'模型未训练';
});
onMounted(async()=>{await initializeSession();await refreshServices();boot.value=true;});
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
  if (session.samples.length && !await confirmAction('新建项目', '当前项目的样本和审核记录将被清空。可先导出项目文件留存。', '新建项目')) return;
  try {
    newProject();
    notify('已新建项目。');
  } catch (error) {
    notify((error as Error).message, 'error');
  }
}
</script>
<template><div class="app-shell">
<header class="topbar"><RouterLink class="brand" to="/studio"><Atom :size="23"/><strong>CellCycle<span>Lab</span></strong><span class="version">0.4</span></RouterLink>
<nav aria-label="主导航"><RouterLink to="/studio" :class="{active:route.name==='studio'}"><Box :size="16"/>细胞识别 <span>明场</span></RouterLink><RouterLink to="/fluorescence" :class="{active:fluorescenceRoute}"><Microscope :size="16"/>荧光识别</RouterLink><RouterLink to="/field" :class="{active:route.name==='field'}"><Scan :size="16"/>视野分析</RouterLink><RouterLink to="/analysis" :class="{active:route.name==='analysis'}"><FlaskConical :size="16"/>分析与评估</RouterLink><RouterLink to="/training" :class="{active:route.name==='training'}"><BrainCircuit :size="16"/>模型训练</RouterLink><RouterLink to="/guide" :class="{active:route.name==='guide'}">入门 / Guide</RouterLink></nav>
<div class="project-actions">
  <a class="repo-link" href="https://github.com/Xey1H/Cell-Lab" target="_blank" rel="noopener noreferrer" title="GitHub 仓库" aria-label="GitHub 仓库">
    <Github :size="18" :stroke-width="1.9" aria-hidden="true"/>
  </a>
  <span class="save-state" :title="storageError||saveStatus"><Save :size="13"/>{{saveStatus}}</span>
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
      <button @click="closeMenu();library?.open()"><FolderOpen :size="16"/>本机项目库<small>SQLite</small></button>
      <button aria-label="新建项目" :disabled="projectBusy" @click="fresh"><FilePlus2 :size="16"/>新建项目</button>
      <button aria-label="打开本地项目" :disabled="projectBusy" @click="closeMenu(); projectInput?.click()"><FolderOpen :size="16"/>打开本地项目</button>
      <button aria-label="保存项目文件" @click="closeMenu(); projectFile()"><Save :size="16"/>保存项目文件</button>
      <button aria-label="导出完整结果包" :disabled="!session.samples.length" @click="closeMenu(); exportBundle().catch(e=>notify(e.message, 'error'))"><Download :size="16"/>导出完整结果包<small>ZIP</small></button>
    </div>
  </details>
  <button title="使用帮助" aria-label="使用帮助" @click="help=!help"><HelpCircle :size="17"/></button>
</div>
<button class="service" @click="refreshServices" title="刷新服务状态"><i :class="{ready:serviceReady}"></i>{{serviceLabel}}</button><input ref="projectInput" type="file" accept=".json" hidden @change="load"/>
</header>
<AppFeedback /><ProjectLibrary ref="library"/>
<div v-if="help" class="help-panel"><button class="quiet" @click="help=false">关闭帮助</button><h2>从图像证据开始</h2><ol><li>完整视野、彩色图或 16 位 TIFF 请先使用「视野分析」，选好通道与直径后核对候选框。</li><li>导入单细胞明场裁剪图，先检查原图与分割遮罩。</li><li>预测、参考标签与人工审核分别保留；概率很高也可能预测错误。</li><li>在图像证据面板调整阈值或描绘轮廓，重新分析后再次审核。</li><li>工作自动保存在此浏览器；保存项目文件可跨浏览器恢复，结果包包含全部特征与来源。</li></ol><p>快捷键：← / → 切换阶段，空格播放或暂停，R 重置视角，F 适合画布，Esc 退出聚焦展示。三维模型是结构示意；其他阶段预览不是当前细胞的时间序列。空间标定只用于单位换算，不改变模型输入。</p><p>参考数据：BBBC048，Andrew Filby，CC BY-NC-SA 3.0；未经外部细胞系或批次验证。</p></div>
<RouterView v-if="boot" v-slot="{Component}"><KeepAlive><component :is="Component" :key="route.name"/></KeepAlive></RouterView><div v-else class="boot-state">正在恢复本地项目与服务状态…</div>
</div></template>
