<script setup lang="ts">
import {onMounted,onBeforeUnmount,watch,ref} from 'vue';import * as echarts from 'echarts';
const props=defineProps<{option:echarts.EChartsOption}>();const host=ref<HTMLElement>();let chart:echarts.ECharts;let ro:ResizeObserver;
const emit = defineEmits<{ selectCategory: [name: string] }>();
onMounted(()=>{
  chart=echarts.init(host.value!,null,{renderer:'svg'});
  chart.setOption(props.option);
  chart.on('click', 'series.bar', event => { if (event.name) emit('selectCategory', event.name); });
  ro=new ResizeObserver(()=>chart.resize());
  ro.observe(host.value!);
});
watch(()=>props.option,o=>chart?.setOption(o,true),{deep:true});onBeforeUnmount(()=>{ro?.disconnect();chart?.dispose();});
</script>
<template><div ref="host" class="chart"/></template>
