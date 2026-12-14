<script setup lang="ts">
import type {Modality} from '../types';

const mode = defineModel<Modality>({required: true});
</script>

<template>
  <div class="segmented" role="group" aria-label="成像方式">
    <button v-for="(label, key) in {brightfield:'明场', fluorescence:'荧光'}" :key="key"
      :class="{active: mode === key}" :aria-pressed="mode === key" @click="mode = key">{{label}}</button>
  </div>
</template>
