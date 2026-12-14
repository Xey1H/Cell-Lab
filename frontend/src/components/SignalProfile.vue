<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Download } from 'lucide-vue-next';
import { textFile } from '../services';

type Point = { x: number; y: number };
const props = defineProps<{
  pixels: { values: Uint8Array; width: number; height: number };
  regions: Point[];
  sampleName: string;
}>();
const emit = defineEmits<{ inspect: [point: Point | null] }>();
const index = ref<number | null>(null);

// Extend the line through both centroids to the image edges. With one region
// sample the horizontal row through its center, keeping image-pixel coordinates.
const profile = computed(() => {
  const { values, width, height } = props.pixels;
  const [a, b] = props.regions;
  const dx = b ? b.x - a.x : 1;
  const dy = b ? b.y - a.y : 0;
  const vertical = Math.abs(dy) > Math.abs(dx);
  const length = vertical ? height : width;
  const samples = [];
  for (let i = 0; i < length; i++) {
    const x = vertical ? Math.round(a.x + (i - a.y) * dx / dy) : i;
    const y = vertical ? i : Math.round(a.y + (i - a.x) * dy / (dx || 1));
    if (x >= 0 && y >= 0 && x < width && y < height) samples.push({ x, y, value: values[y * width + x] });
  }
  return samples;
});
const current = computed(() => index.value === null ? null : profile.value[index.value]);
const points = computed(() => profile.value.map((p, i) => i + ',' + (255 - p.value)).join(' '));
const span = computed(() => Math.max(1, profile.value.length - 1));
const axis = computed(() => {
  const [a,b] = props.regions;
  return b && Math.abs(b.y-a.y) > Math.abs(b.x-a.x) ? 'y' : 'x';
});
const markers = computed(() => props.regions.map(point =>
  (point[axis.value] - profile.value[0][axis.value]) / span.value * 100
));

function saveProfile() {
  const rows = profile.value.map(({x, y, value}) => [x, y, value].join(','));
  textFile(['x_px,y_px,gray_8bit', ...rows].join('\r\n'), props.sampleName + '-Ch4-profile.csv', 'text/csv');
}

function inspect(next: number | null) {
  index.value = next;
  emit('inspect', current.value ?? null);
}
watch(profile, () => inspect(null));
function move(event: PointerEvent) {
  const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
  inspect(Math.round(Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)) * span.value));
}
</script>

<template>
  <section class="signal-profile" aria-label="原始灰度剖面">
    <header>
      <strong>灰度剖面</strong>
      <span>{{regions.length===2?'沿 A、B 连线':'水平穿过 A'}} · {{axis==='x'?'左 → 右':'上 → 下'}}</span>
      <button type="button" title="导出原图像素坐标与灰度" aria-label="导出灰度剖面 CSV" @click="saveProfile"><Download :size="12"/>CSV</button>
    </header>
    <div class="profile-chart">
      <div class="profile-axis"><span>255</span><span>0</span></div>
      <div class="profile-plot" role="slider" aria-label="沿剖面查看原图灰度" tabindex="0"
           :aria-valuemax="span" :aria-valuenow="index??0" :aria-valuetext="current ? '灰度 '+current.value : '按方向键查看灰度'"
           @pointermove="move" @pointerleave="inspect(null)" @focus="inspect(index??0)" @blur="inspect(null)"
           @keydown.left.stop.prevent="inspect(Math.max(0,(index??0)-1))"
           @keydown.right.stop.prevent="inspect(Math.min(span,(index??0)+1))"
           @keydown.home.prevent="inspect(0)" @keydown.end.prevent="inspect(span)">
        <svg :viewBox="'0 0 '+span+' 255'" preserveAspectRatio="none" aria-hidden="true">
          <polygon :points="'0,255 '+points+' '+span+',255'" fill="currentColor" fill-opacity=".12"/>
          <polyline :points="points" fill="none" stroke="currentColor" stroke-width="1.8" vector-effect="non-scaling-stroke"/>
        </svg>
        <span v-for="(left,i) in markers" :key="i" class="marker" :class="i?'signal-b':'signal-a'" :style="{left:left+'%'}" aria-hidden="true">{{i?'B':'A'}}</span>
        <i v-if="index!==null" :style="{left:(index/span*100)+'%'}"></i>
      </div>
    </div>
    <output v-if="current">X {{current.x}} · Y {{current.y}}　灰度 {{current.value}}</output>
    <small v-else>悬停定位像素 · 读取原始灰度</small>
  </section>
</template>

<style scoped>
.signal-profile { padding-block: 14px 10px; border-bottom: 1px solid var(--border); }
header { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 5px; align-items: center; }
header button { padding: 2px 5px; gap: 4px; font-size: 11px; min-height: 24px; color: var(--accent); }
header span, .profile-axis { color: var(--secondary); font-size: 11px; }
.profile-chart { display: flex; gap: 9px; margin: 10px 0 6px; }
.profile-axis { display: grid; align-content: space-between; text-align: right; }
.profile-plot {
  position: relative;
  flex: 1;
  height: 68px;
  margin: 5px 0;
  color: var(--accent);
  cursor: crosshair;
  background: repeating-linear-gradient(to bottom, var(--chart-grid) 0 1px, transparent 1px 33.333%);
  border-bottom: 1px solid var(--control-border);
}
.profile-plot:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
svg { width: 100%; height: 100%; }
.marker {
  position: absolute;
  inset-block: 0;
  padding-left: 4px;
  border-left: 1px dashed var(--signal-color);
  color: var(--signal-color);
  font: bold 12px Consolas, monospace;
  text-shadow: 0 1px 3px #000;
  pointer-events: none;
}
i { position: absolute; inset-block: 0; width: 1px; background: var(--warning); }
output, small { display: block; line-height: 18px; font-size: 12px; }
output { color: var(--warning); font-family: Consolas, monospace; }
</style>
