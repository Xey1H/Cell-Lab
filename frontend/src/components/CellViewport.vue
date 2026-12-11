<script setup lang="ts">
import {ref,onMounted,onBeforeUnmount,watch} from 'vue';import {CellEngine} from '../renderer/engine';import type {RenderOptions} from '../types';
const props=defineProps<{options:RenderOptions}>();const host=ref<HTMLElement>();const failure=ref('');let engine:CellEngine|undefined;
const emit=defineEmits<{select:[id:string]}>();
onMounted(()=>{try{engine=new CellEngine(host.value!,id=>emit('select',id));engine.update(props.options);}catch{failure.value='当前设备无法创建 WebGL 视口，请切换 2D 细胞插图。';}});
watch(()=>props.options,o=>engine?.update(o),{deep:true});onBeforeUnmount(()=>engine?.destroy());
defineExpose({reset:()=>engine?.reset(),focus:(id:string)=>engine?.focus(id),fit:(preset?:'perspective'|'front'|'side'|'top')=>engine?.fit(preset),zoom:(factor:number)=>engine?.zoom(factor),png:(w:number,b:string)=>engine?.png(w,b)});
</script>
<template><div ref="host" class="webgl-host"><p v-if="failure" class="viewport-failure">{{failure}}</p></div></template>
