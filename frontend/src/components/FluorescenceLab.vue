<script setup lang="ts">
import {ArrowLeft,Microscope,Wrench} from 'lucide-vue-next';
</script>

<template>
 <main class="fluorescence-page scroll">
  <section class="fluorescence-content" aria-labelledby="fluorescence-heading">
   <Microscope class="fluorescence-symbol" :size="52" :stroke-width="1.3" aria-hidden="true"/>
   <h1 id="fluorescence-heading">荧光识别</h1>
   <p class="development-state" role="status"><Wrench :size="15"/>正在开发中</p>
   <p class="fluorescence-description">未来将在这里分析荧光细胞图像，并展示对应阶段的细胞示意。</p>
   <p class="fluorescence-note">目前尚未提供荧光模型、图像上传或预测结果。现有细胞识别使用明场图像。</p>
   <RouterLink class="fluorescence-return" to="/studio"><ArrowLeft :size="16"/>前往明场细胞识别</RouterLink>
  </section>
 </main>
</template>
