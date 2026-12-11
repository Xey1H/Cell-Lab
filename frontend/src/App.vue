<script setup lang="ts">
import {computed,ref,onMounted} from 'vue';import {useRoute} from 'vue-router';
import {Atom,Box,Microscope,FlaskConical,BrainCircuit,FolderOpen,Save,Download,HelpCircle,FilePlus2,ChevronDown} from 'lucide-vue-next';
import {session,saveStatus,storageError,initializeSession,refreshServices,health,projectFile,importProject,exportBundle,newProject,batchBusy} from './session';
const route=useRoute(),boot=ref(false),help=ref(false),notice=ref(''),projectInput=ref<HTMLInputElement>();
const fluorescenceRoute=computed(()=>route.name==='fluorescence');
const serviceReady=computed(()=>fluorescenceRoute.value?health.value?.fluorescence_ready:health.value?.model_ready);
const serviceLabel=computed(()=>{
 if(!health.value)return '服务离线';
 if(fluorescenceRoute.value)return health.value.fluorescence_ready?'荧光模型已加载':'荧光模型未加载';
 return health.value.model_ready?'模型已加载 · 研究基线':'模型未训练';
});
onMounted(async()=>{await initializeSession();await refreshServices();boot.value=true;});
async function load(e:Event){const input=e.target as HTMLInputElement;try{if(batchBusy.value)throw new Error('请先取消正在处理的批次');if(input.files?.[0])await importProject(input.files[0]);notice.value='项目已恢复，原始预测与人工审核分别保留。';}catch(e){notice.value=(e as Error).message;}input.value='';}
function fresh(){if(session.samples.length&&!confirm('先导出项目文件即可保留副本。确定建立空白项目？'))return;try{newProject();}catch(e){notice.value=(e as Error).message;}}
</script>
<template><div class="app-shell">
<header class="topbar"><RouterLink class="brand" to="/studio"><Atom :size="23"/><strong>CellCycle<span>Lab</span></strong><span class="version">0.3</span></RouterLink>
<nav aria-label="主导航"><RouterLink to="/studio" :class="{active:route.name==='studio'}"><Box :size="16"/>细胞识别 <span>成像工作台</span></RouterLink><RouterLink to="/analysis" :class="{active:route.name==='analysis'}"><FlaskConical :size="16"/>分析与评估 <span>批量 / 模型</span></RouterLink><RouterLink to="/fluorescence" :class="{active:fluorescenceRoute}"><Microscope :size="16"/>荧光识别</RouterLink><RouterLink to="/training" :class="{active:route.name==='training'}"><BrainCircuit :size="16"/>模型训练 <span class="nav-development">开发中</span></RouterLink></nav>
<div class="project-actions"><span class="save-state" :title="storageError||saveStatus"><Save :size="13"/>{{saveStatus}}</span><details class="project-menu" @keydown.esc="($event.currentTarget as HTMLDetailsElement).open=false"><summary><FolderOpen :size="16"/>项目<ChevronDown :size="13"/></summary><div class="project-menu-panel" @click="($event.target as HTMLElement).closest('button')&&(($event.currentTarget as HTMLElement).parentElement as HTMLDetailsElement).removeAttribute('open')"><div class="project-menu-title">{{session.name}}<small>{{session.samples.length}} 个样本 · {{saveStatus}}</small></div><button aria-label="新建项目" @click="fresh"><FilePlus2 :size="16"/>新建项目</button><button aria-label="打开本地项目" @click="projectInput?.click()"><FolderOpen :size="16"/>打开本地项目</button><button aria-label="保存项目文件" @click="projectFile"><Save :size="16"/>保存项目文件</button><button aria-label="导出完整结果包" :disabled="!session.samples.length" @click="exportBundle().catch(e=>notice=e.message)"><Download :size="16"/>导出完整结果包<small>ZIP</small></button></div></details><button title="使用帮助" aria-label="使用帮助" @click="help=!help"><HelpCircle :size="17"/></button></div>
<button class="service" @click="refreshServices" title="刷新服务状态"><i :class="{ready:serviceReady}"></i>{{serviceLabel}}</button><input ref="projectInput" type="file" accept=".json" hidden @change="load"/>
</header>
<div v-if="notice||storageError" class="app-notice" role="status">{{notice||storageError}}<button @click="notice='';storageError=''">关闭</button></div>
<div v-if="help" class="help-panel"><button class="quiet" @click="help=false">关闭帮助</button><h2>从图像证据开始</h2><ol><li>导入单细胞明场裁剪图，先检查原图与分割遮罩。</li><li>预测、参考标签与人工审核分别保留；概率很高也可能预测错误。</li><li>在图像证据面板调整阈值或描绘轮廓，重新分析后再次审核。</li><li>工作自动保存在此浏览器；保存项目文件可跨浏览器恢复，结果包包含全部特征与来源。</li></ol><p>快捷键：← / → 切换阶段，R 重置视角，F 适合画布，Esc 退出聚焦展示。三维模型是结构示意；其他阶段预览不是当前细胞的时间序列。空间标定只用于单位换算，不改变模型输入。</p><p>参考数据：BBBC048，Andrew Filby，CC BY-NC-SA 3.0；未经外部细胞系或批次验证。</p></div>
<RouterView v-if="boot" v-slot="{Component}"><KeepAlive><component :is="Component" :key="route.name"/></KeepAlive></RouterView><div v-else class="boot-state">正在恢复本地项目与服务状态…</div>
</div></template>
