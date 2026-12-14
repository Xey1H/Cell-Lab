<script setup lang="ts">
import {chartTheme} from '../chartTheme';
import {onMounted,onBeforeUnmount,watch,ref} from 'vue';import * as echarts from 'echarts';
const props=defineProps<{option:echarts.EChartsOption}>();const host=ref<HTMLElement>();let chart:echarts.ECharts;let ro:ResizeObserver;
const emit = defineEmits<{ selectCategory: [name: string] }>();
onMounted(()=>{
  const {palette} = chartTheme();
  const axis = {axisLabel:{color:palette.secondary},nameTextStyle:{color:palette.text},
    axisLine:{lineStyle:{color:palette.secondary}},splitLine:{lineStyle:{color:palette.grid}}};
  chart=echarts.init(host.value!,{categoryAxis:axis,valueAxis:axis},{renderer:'svg'});
  chart.setOption(props.option);
  chart.on('click', 'series.bar', event => { if (event.name) emit('selectCategory', event.name); });
  ro=new ResizeObserver(()=>chart.resize());
  ro.observe(host.value!);
});
watch(()=>props.option,o=>chart?.setOption(o,true),{deep:true});onBeforeUnmount(()=>{ro?.disconnect();chart?.dispose();});
</script>
<template><div ref="host" class="chart"/></template>
