<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, useId, watch } from 'vue';
import { Columns2, Download, Minus, PenLine, Plus, RefreshCw, ScanLine, Undo2, ZoomIn } from 'lucide-vue-next';
import { session,analyzeRecord, projectBusy, recordModality, type CellRecord } from '../session';
import { api,imageContourSvg, textFile } from '../services';
import { useImageView } from '../imageView';
import { notify } from '../feedback';
import { measureFluorescenceContours, resultContours } from '../imaging';

import SignalProfile from './SignalProfile.vue';

const props = defineProps<{record?: CellRecord; large?: boolean; startDrawing?: boolean; comparison?: {id:string;file:string;src?:string}}>();
const emit = defineEmits<{updated: []; edit: []}>();
const active = computed(() => props.record);
const isFluorescence = computed(() => !!active.value && recordModality(active.value) === 'fluorescence');
type Point = [number, number];
const svg = ref<SVGSVGElement>();
const size = computed(() => active.value?.result?.image_size ?? { width: 66, height: 66 });
const rawField=computed(()=>session.fields.find(f=>f.key===active.value?.field?.key)?.data);
const source = computed(() => active.value?.result?.preview_png || active.value?.image || '');
const { zoom, viewBox, point, wheel, panFrom, reset: resetView } = useImageView(svg, size);
const pairedImageStyle = computed(() => {
  const [x, y] = viewBox.value.split(' ').map(Number);
  return {
    width: `${zoom.value * 100}%`,
    height: `${zoom.value * 100}%`,
    left: `${-x * zoom.value / size.value.width * 100}%`,
    top: `${-y * zoom.value / size.value.height * 100}%`,
  };
});
const zoomPercent = computed(() => Math.round(zoom.value * 100) + '%');
function adjustZoom(factor: number) {
  zoom.value = Math.max(1, Math.min(4, zoom.value * factor));
}
const contrast = ref(1), showMask = ref(true), sharpPixels = ref(true);
const brightness = ref(1), gamma = ref(1), lut = ref('gray');
const inspectedPixel = ref<{x:number; y:number} | null>(null);
const enhanced = computed(() => brightness.value !== 1 || gamma.value !== 1 || lut.value !== 'gray');
function resetEnhancement() {
  brightness.value = 1;
  gamma.value = 1;
  lut.value = 'gray';
}
function originalOnly() {
  overlay.value = false;
  showMask.value = false;
  manualThreshold.value = false;
  resetEnhancement();
}
const lutId = useId() + '-signal';
const colorMatrix = computed(() =>
  (lut.value === 'green' ? [.21,1,.38] : lut.value === 'cyan' ? [.16,.95,1] : [1,1,1])
    .map(channel => `${.2126*channel} ${.7152*channel} ${.0722*channel} 0 0`).join(' ') + ' 0 0 0 1 0',
);
const drawing = ref(false), closed = ref(false), points = ref<Point[]>([]), ghost = ref<Point | null>(null);
const completedContours = ref<Point[][]>([]);
const canApply = computed(() => points.value.length >= 3 || (points.value.length === 0 && completedContours.value.length > 0));
const measuredContours = computed(() => resultContours(active.value?.result));
const fluorescenceDetail = computed(() => isFluorescence.value && props.large);
const signal = computed(() => fluorescenceDetail.value ? measureFluorescenceContours(active.value?.result) : null);
const pairOpen = ref(false), pairUnavailable = ref(false);
const shift=computed(()=>active.value?.alignment||{dx:0,dy:0});
function adjust(k:'dx'|'dy',e:Event){
  if(active.value)active.value.alignment={...shift.value,[k]:Number((e.target as HTMLInputElement).value)};
}
async function align(){
  const row=active.value,c=props.comparison;if(!row||!c)return;
  try{
    const body=new FormData();
    body.append('bright',await (await fetch(c.src||'/api/samples/'+encodeURIComponent(c.file))).blob());
    body.append('signal',await (await fetch(row.image)).blob());
    row.alignment=await api('register',{method:'POST',body});
  }catch(e){notify((e as Error).message,'error')}
}
const overlay = ref(false), blend = ref(.5);
const fused = computed(() => pairOpen.value && props.comparison && overlay.value && !pairUnavailable.value);
function togglePair() {
  overlay.value = false;
  if (!pairOpen.value) pairUnavailable.value = false;
  pairOpen.value = !pairOpen.value;
}
const busy = ref(false), error = ref(''), correctionsOpen = ref(false);
const manualThreshold = ref(false), threshold = ref(.5), polarity = ref('auto');
const thresholdOverlay = ref('');
const pixels = shallowRef<{ values: Uint8Array; width: number; height: number; dark: boolean }>();
let thresholdFrame = 0;
let gesture: {
  id: number; startX: number; startY: number; moved: boolean;
  pan: ((event: PointerEvent) => void) | null; vertex: number | null;
} | null = null;

function clearDrawing() {
  drawing.value = false;
  closed.value = false;
  points.value = [];
  completedContours.value = [];
  ghost.value = null;
}

watch(() => active.value?.id, () => {
  resetView();
  clearDrawing();
  error.value = '';
  contrast.value = 1;
  resetEnhancement();
  inspectedPixel.value = null;
  if (isFluorescence.value) showMask.value = true;
  pairOpen.value = false;
  overlay.value = false;
  blend.value = .5;
  pairUnavailable.value = false;
  manualThreshold.value = false;
  threshold.value = active.value?.result?.segmentation?.threshold ?? .5;
  polarity.value = isFluorescence.value ? 'bright' : 'auto';
}, { immediate: true });

function startDrawing() {
  if (!active.value?.result || busy.value) return;
  if (!props.large) { emit('edit'); return; }
  correctionsOpen.value = true;
  drawing.value = true;
  manualThreshold.value = false;
}

watch(() => props.startDrawing, shouldDraw => { if (shouldDraw) startDrawing(); }, { immediate: true });

function imagePoint(event: PointerEvent): Point | null {
  const mapped = point(event);
  if (!mapped) return null;
  return [Math.max(0, Math.min(size.value.width - 1, mapped.x)), Math.max(0, Math.min(size.value.height - 1, mapped.y))];
}

function pointerDown(event: PointerEvent) {
  if (event.button !== 0 && event.button !== 2 || busy.value || gesture) return;
  const panning = event.button === 2 || event.shiftKey || !drawing.value;
  if (panning && zoom.value === 1) return;
  const target = (event.target as Element).closest('[data-vertex]');
  gesture = {
    id: event.pointerId, startX: event.clientX, startY: event.clientY, moved: false,
    pan: panning ? panFrom(event) : null,
    vertex: !panning && target ? Number(target.getAttribute('data-vertex')) : null,
  };
  svg.value?.setPointerCapture(event.pointerId);
}

function pointerMove(event: PointerEvent) {
  const next = imagePoint(event);
  if (drawing.value && !closed.value) ghost.value = next;
  if (!gesture || gesture.id !== event.pointerId) return;
  if (Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY) > 2) gesture.moved = true;
  if (gesture.pan) gesture.pan(event);
  else if (gesture.moved && gesture.vertex !== null && next) points.value[gesture.vertex] = next;
}

function pointerUp(event: PointerEvent) {
  if (!gesture || event.pointerId !== gesture.id) return;
  const completed = gesture;
  gesture = null;
  if (completed.pan || completed.moved || !drawing.value || closed.value) return;
  if (completed.vertex === 0 && points.value.length >= 3) {
    closeContour();
  } else if (completed.vertex === null && points.value.length < 1000) {
    const next = imagePoint(event);
    if (!next) return;
    const last = points.value.at(-1);
    if (!last || Math.hypot(last[0] - next[0], last[1] - next[1]) > .15) points.value.push(next);
  }
}

function closeContour() {
  if (!drawing.value || points.value.length < 3) return;
  closed.value = true;
  ghost.value = null;
}

function secondContour() {
  if (!closed.value || completedContours.value.length) return;
  completedContours.value.push(points.value);
  points.value = [];
  closed.value = false;
}

const svgPoints = (vertices: number[][]) => vertices.map(p => p.join(',')).join(' ');
const polygon = computed(() => svgPoints(points.value));
const rubberBand = computed(() => {
  const last = points.value.at(-1);
  return ghost.value && last ? [last, ghost.value].map(p => p.join(',')).join(' ') : '';
});
const handleRadius = computed(() => Math.max(size.value.width, size.value.height) / (115 * zoom.value));

const needsPixels = computed(() => manualThreshold.value || (fluorescenceDetail.value && !!signal.value));
watch([source, needsPixels], async ([url, enabled], _, cleanup) => {
  let current = true;
  cleanup(() => { current = false; });
  pixels.value = undefined;
  thresholdOverlay.value = '';
  if (!url || !enabled) return;
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!current) return;
    const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0, width, height);
    const rgba = context.getImageData(0, 0, width, height).data;
    const values = new Uint8Array(width * height);
    let centerSum = 0, centerCount = 0, edgeSum = 0, edgeCount = 0;
    for (let i = 0; i < values.length; i++) {
      const value = values[i] = Math.round(.299 * rgba[i*4] + .587 * rgba[i*4+1] + .114 * rgba[i*4+2]);
      const x = i % width / width, y = Math.floor(i / width) / height;
      if (x > .35 && x < .65 && y > .35 && y < .65) { centerSum += value; centerCount++; }
      else if (x < .12 || x > .88 || y < .12 || y > .88) { edgeSum += value; edgeCount++; }
    }
    pixels.value = { values, width, height, dark: centerSum / centerCount < edgeSum / edgeCount };
  } catch {
    if (current) thresholdOverlay.value = '';
  }
}, { immediate: true });

const overlayCanvas = document.createElement('canvas');
watch([pixels, threshold, polarity, manualThreshold], () => {
  cancelAnimationFrame(thresholdFrame);
  if (!manualThreshold.value) { thresholdOverlay.value = ''; return; }
  thresholdFrame = requestAnimationFrame(() => {
    const preview = pixels.value;
    if (!preview) return;
    const { width, height, values } = preview;
    overlayCanvas.width = width;
    overlayCanvas.height = height;
    const context = overlayCanvas.getContext('2d')!;
    const rgba = context.createImageData(width, height);
    const dark = !isFluorescence.value && (polarity.value === 'auto' ? preview.dark : polarity.value === 'dark');
    const cutoff = threshold.value * 255;
    for (let i = 0; i < values.length; i++) {
      if (dark ? values[i] >= cutoff : values[i] <= cutoff) continue;
      rgba.data.set([245, 158, 11, 102], i * 4);
    }
    context.putImageData(rgba, 0, 0);
    thresholdOverlay.value = overlayCanvas.toDataURL('image/png');
  });
});
onBeforeUnmount(() => cancelAnimationFrame(thresholdFrame));

async function process(manual = false, reset = false) {
  const item = active.value;
  if (!item || busy.value || projectBusy.value || (manual && !canApply.value)) return;
  busy.value = true;
  error.value = '';
  try {
    await analyzeRecord(item, reset ? undefined : {
      threshold: !manual && manualThreshold.value ? threshold.value : undefined,
      polarity: polarity.value,
      contour: manual && !isFluorescence.value ? points.value.map(p => [...p]) : undefined,
      contours: manual && isFluorescence.value ? [...completedContours.value, points.value].filter(polygon => polygon.length >= 3) : undefined,
    });
    if (item.error) throw new Error(item.error);
    if (active.value?.id === item.id) {
      clearDrawing();
      showMask.value = true;
      manualThreshold.value = false;
      threshold.value = item.result?.segmentation?.threshold ?? .5;
      if (reset) polarity.value = isFluorescence.value ? 'bright' : 'auto';
      emit('updated');
    }
    notify('已更新分割与测量。');
  } catch (failure) {
    if (active.value?.id === item.id) error.value = (failure as Error).message;
  } finally {
    busy.value = false;
  }
}

function exportOverlay() {
  if (!active.value?.result) return;
  const { width, height } = size.value;
  textFile(imageContourSvg(source.value, width, height, measuredContours.value, isFluorescence.value),
    isFluorescence.value ? 'CellCycleLab-fluorescence-image-and-contours.svg' : 'CellCycleLab-measured-image-and-contour.svg',
    'image/svg+xml');
  notify('已导出原图与轮廓。');
}
</script>

<template>
  <section class="evidence-panel" :class="{'evidence-editor':large,'fluorescence-evidence':fluorescenceDetail}" aria-label="图像证据与分割审核">
    <div class="evidence-heading"><ScanLine :size="15"/><h2>{{isFluorescence?'荧光图像证据':'图像证据'}}</h2><span>Measured</span></div>
    <template v-if="active">
      <div class="evidence-body">
      <div class="evidence-preview">
      <div v-if="fluorescenceDetail" class="signal-view-bar">
        <div class="segmented" role="group" aria-label="荧光图层">
          <button type="button" :class="{active:showMask&&!manualThreshold}" :aria-pressed="showMask&&!manualThreshold" :disabled="!active.result||drawing" @click="showMask=true;manualThreshold=false">信号轮廓</button>
          <button type="button" :class="{active:!showMask&&!enhanced&&!manualThreshold&&!fused}" :aria-pressed="!showMask&&!enhanced&&!manualThreshold&&!fused" :disabled="drawing" @click="originalOnly">纯原图</button>
        </div>
        <button v-if="comparison" type="button" class="quiet signal-compare" :aria-expanded="pairOpen" @click="togglePair">
          <Columns2 :size="14"/>{{pairOpen?'关闭明场对照':'明场对照'}}
        </button>
      </div>
      <div v-if="pairOpen&&comparison&&!pairUnavailable" class="blend-controls">
        <div class="segmented" role="group" aria-label="对照方式">
          <button :class="{active:!overlay}" :aria-pressed="!overlay" @click="overlay=false">并排</button>
          <button :class="{active:overlay}" :aria-pressed="overlay" @click="overlay=true">叠加</button>
        </div>
        <div v-if="fused" class="batch-toolbar">
          <button @click="align">自动对齐</button>
          <label v-for="k in (['dx','dy'] as const)">Δ{{k[1]}} px<input style="width:66px" type="number" step=".05" :value="shift[k]" @input="adjust(k,$event)"/></label>
        </div>
        <label v-if="fused">明场 {{Math.round(blend*100)}}%<input v-model.number="blend" type="range" aria-label="明场叠加透明度" min="0" max="1" step=".05"/></label>
        <span v-else>同步缩放与平移</span>
      </div>
      <div class="signal-frames" :class="{paired:pairOpen&&comparison&&!fused, fused}">
      <div class="signal-frame">
      <div class="evidence-image interactive-image" :class="{drawing, 'can-pan':zoom>1}">
        <svg ref="svg" :viewBox="viewBox" aria-label="原图、分割与轮廓编辑区"
             @wheel="wheel" @pointerdown="pointerDown" @pointermove="pointerMove" @pointerup="pointerUp"
             @pointercancel="gesture=null" @lostpointercapture="gesture=null" @pointerleave="ghost=null"
             @dblclick.prevent="closeContour" @contextmenu.prevent>
          <defs v-if="isFluorescence">
            <filter :id="lutId" color-interpolation-filters="sRGB">
              <feComponentTransfer>
                <feFuncR type="gamma" :amplitude="brightness" :exponent="1/gamma" offset="0"/>
                <feFuncG type="gamma" :amplitude="brightness" :exponent="1/gamma" offset="0"/>
                <feFuncB type="gamma" :amplitude="brightness" :exponent="1/gamma" offset="0"/>
              </feComponentTransfer>
              <feColorMatrix type="matrix" :values="colorMatrix"/>
            </filter>
          </defs>
          <image :href="source" :width="size.width" :height="size.height"
                 :class="{pixelated:sharpPixels}" :filter="isFluorescence&&enhanced?`url(#${lutId})`:undefined"
                 :style="isFluorescence?undefined:{filter:`contrast(${contrast})`}" />
          <image v-if="fused&&comparison" class="brightfield-overlay" :transform="'translate('+(-shift.dx)+' '+(-shift.dy)+')'" :class="{pixelated:sharpPixels}"
                 :href="comparison.src||'/api/samples/'+encodeURIComponent(comparison.file)" :width="size.width" :height="size.height"
                 :opacity="blend" style="mix-blend-mode:screen" @error="pairUnavailable=true"/>
          <image v-if="manualThreshold&&thresholdOverlay&&!drawing" :href="thresholdOverlay" :width="size.width" :height="size.height" class="pixelated" />
          <g v-else-if="showMask&&active.result" class="measured-contours" fill="var(--accent)" fill-opacity=".10" stroke="var(--accent)" :transform="isFluorescence?'translate(.5 .5)':undefined">
            <polygon v-for="(contour,index) in measuredContours" :key="index" :points="svgPoints(contour)" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
            <g v-if="signal&&!drawing" class="signal-centroids" role="img" aria-label="荧光区域形心">
              <line v-if="signal.regions.length===2" :x1="signal.regions[0].x" :y1="signal.regions[0].y" :x2="signal.regions[1].x" :y2="signal.regions[1].y" vector-effect="non-scaling-stroke"/>
              <g v-for="(region,i) in signal.regions" :key="i" :class="i?'signal-b':'signal-a'" :transform="`translate(${region.x} ${region.y})`">
                <circle :r=".62/zoom" vector-effect="non-scaling-stroke"/>
                <text :x="1.25/zoom" :y="-1/zoom" :font-size="3/zoom" vector-effect="non-scaling-stroke">{{i===0?'A':'B'}}</text>
              </g>
            </g>
          </g>
          <g v-if="inspectedPixel&&!manualThreshold&&!drawing" class="pixel-probe" :transform="`translate(${inspectedPixel.x+.5} ${inspectedPixel.y+.5}) scale(${1/zoom})`" fill="none" stroke="var(--warning)">
            <circle r="1" stroke="var(--panel)" stroke-width=".52"/>
            <circle r="1" stroke-width=".29"/>
            <path d="M-2.3 0h1 M1.3 0h1 M0 -2.3v1 M0 1.3v1" stroke-width=".26"/>
          </g>
          <polygon v-for="(contour,index) in completedContours" :key="index" :points="svgPoints(contour)" fill="var(--warning)" fill-opacity=".14" stroke="var(--warning)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
          <polygon v-if="closed" :points="polygon" fill="var(--warning)" fill-opacity=".14" stroke="var(--warning)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
          <template v-else>
            <polyline v-if="points.length" :points="polygon" fill="none" stroke="var(--warning)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
            <polyline v-if="rubberBand" :points="rubberBand" fill="none" stroke="var(--warning)" stroke-width="1.2" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>
          </template>
          <circle v-for="(p,i) in points" :key="i" :cx="p[0]" :cy="p[1]" :r="handleRadius*(i===0?1.3:1)"
                  :data-vertex="i" fill="var(--warning)" stroke="var(--warning-surface)" stroke-width="1" vector-effect="non-scaling-stroke"/>
        </svg>
      </div>
      <p v-if="pairOpen&&comparison" class="signal-frame-caption">{{fused?'Ch4 + Ch3 · 相对平移，仅供核对':enhanced?'荧光增强 · Ch4':'荧光 · Ch4'}}</p>
      </div>
      <div v-if="pairOpen&&comparison&&!fused" class="signal-frame">
        <div class="evidence-image signal-pair-image">
          <img v-if="!pairUnavailable" :src="comparison.src||'/api/samples/'+encodeURIComponent(comparison.file)" :alt="'Cell '+comparison.id+' 的明场原图'"
               :class="{pixelated:sharpPixels}" :style="pairedImageStyle" @error="pairUnavailable=true"/>
          <p v-else class="inline-empty" role="status">明场图加载失败</p>
        </div>
        <p class="signal-frame-caption">明场原图 · Ch3</p>
      </div>
      </div>
      <div v-if="large" class="canvas-zoom-strip">
        <div class="canvas-zoom" role="group" aria-label="原图视野">
          <button type="button" aria-label="缩小原图" title="缩小原图" :disabled="zoom<=1" @click="adjustZoom(1/1.25)"><Minus :size="15"/></button>
          <button type="button" aria-label="重置原图视野" :aria-description="'当前缩放 '+zoomPercent" title="重置原图视野" @click="resetView">{{zoomPercent}}</button>
          <button type="button" aria-label="放大原图" title="放大原图" :disabled="zoom>=4" @click="adjustZoom(1.25)"><Plus :size="15"/></button>
        </div>
        <span>{{pairOpen&&comparison&&!fused?'从荧光图拖动可同步平移':'滚轮缩放 · 放大后可拖动'}}</span>
      </div>
      <details v-if="rawField&&active.field" class="raw-field">
        <summary>核对未校正视野裁剪</summary>
        <svg width="136" height="136" style="image-rendering:pixelated" :viewBox="[active.field.x,active.field.y,active.field.size,active.field.size].join(' ')">
          <image :href="rawField.preview" :width="rawField.width" :height="rawField.height"/>
        </svg>
        <small>源平面映射预览 · 未去除邻胞</small>
      </details>
      <div class="evidence-meta"><strong>{{active.name}}</strong><span v-if="active.result">{{size.width}} × {{size.height}} px</span></div>
      <p v-if="pairOpen&&comparison" class="muted">{{comparison.src?'已配对':'配对案例 · Cell'}} {{comparison.id}}</p>
      <p v-if="active.reference" class="reference-label">官方参考标签 <b>{{active.reference}}</b></p>
      </div>
      <div class="evidence-settings">
      <div v-if="fluorescenceDetail&&active.result" class="signal-readout">
        <h3>荧光信号测量 <span>{{active.result.segmentation?.modified?'已人工修正':'自动分割'}}</span></h3>
        <dl class="measurement-grid">
          <div><dt>前景面积</dt><dd>{{active.result.features.foreground_px2}} px²</dd></div>
          <div><dt>分割区域</dt><dd>{{active.result.features.regions}} 个</dd></div>
          <template v-if="signal?.regions.length===1">
            <div><dt>前景平均灰度</dt><dd>{{active.result.features.mean_gray?.toFixed(1)??'—'}} / 255</dd></div>
            <div><dt>形心 A · x, y</dt><dd>{{signal.regions[0].x.toFixed(1)}}, {{signal.regions[0].y.toFixed(1)}} px</dd></div>
          </template>
          <div v-for="(region,i) in signal?.regions.length===2?signal.regions:[]" :key="i">
            <dt :class="i?'signal-b':'signal-a'">区域 {{i===0?'A':'B'}} · 轮廓面积</dt><dd>{{region.area_px2.toFixed(1)}} px²</dd>
          </div>
          <template v-if="signal?.center_distance_px!=null&&signal.small_to_large_area_ratio!=null">
            <div><dt>形心间距</dt><dd>{{signal.center_distance_px.toFixed(1)}} px</dd></div>
            <div><dt>小区 / 大区面积</dt><dd>{{(signal.small_to_large_area_ratio*100).toFixed(1)}}%</dd></div>
          </template>
        </dl>
        <p v-if="active.result.quality.warnings.length" class="quality-warning">{{active.result.quality.warnings[0]}}</p>
        <small>{{signal?.regions.length===2?'A、B 标记两处荧光区域的形心。':'轮廓标记荧光信号范围。'}}</small>
      </div>
      <SignalProfile v-if="signal?.regions.length&&pixels&&!manualThreshold&&!drawing" :sample-name="active.name" :pixels="pixels" :regions="signal.regions" @inspect="inspectedPixel=$event"/>
      <div class="evidence-display-controls">
        <label class="compact-slider canvas-zoom-slider"><ZoomIn :size="13"/>缩放 <input v-model.number="zoom" type="range" min="1" max="4" step=".1" aria-label="原图缩放"/></label>
        <button v-if="zoom>1" type="button" class="quiet canvas-zoom-slider" @click="resetView">重置视野</button>
        <label v-if="!isFluorescence" class="compact-slider">显示对比度<input v-model.number="contrast" type="range" min=".6" max="2.5" step=".1" aria-label="原图显示对比度"/></label>
        <label class="checkbox-label"><input v-model="sharpPixels" type="checkbox"/>像素锐利显示</label>
        <label v-if="fluorescenceDetail" class="quick-lut">伪彩<select v-model="lut" aria-label="荧光图伪彩"><option value="gray">灰度</option><option value="green">绿荧光</option><option value="cyan">青荧光</option></select></label>
        <label class="checkbox-label" :class="{'signal-overlay-option':fluorescenceDetail}"><input v-model="showMask" type="checkbox"/>显示分割遮罩与轮廓</label>
      </div>
      <small class="canvas-display-hint"><span>滚轮缩放，放大后可拖动。</span>{{isFluorescence?'显示增强不影响测量与预测。':'显示设置仅用于查看。'}}</small>
      <details v-if="isFluorescence" class="signal-settings">
        <summary>荧光图像显示设置</summary>
        <label class="compact-slider">亮度 <b>{{brightness.toFixed(1)}}</b><input v-model.number="brightness" type="range" min=".5" max="3" step=".1" aria-label="荧光图亮度"/></label>
        <label class="compact-slider">伽马 <b>{{gamma.toFixed(1)}}</b><input v-model.number="gamma" type="range" min=".5" max="2.5" step=".1" aria-label="荧光图伽马"/></label>
        <label v-if="!fluorescenceDetail" class="select-label">伪彩<select v-model="lut" aria-label="荧光图伪彩"><option value="gray">灰度</option><option value="green">绿荧光</option><option value="cyan">青荧光</option></select></label>
        <button class="quiet" :disabled="!enhanced" @click="resetEnhancement">重置显示增强</button>
      </details>
      <details :open="correctionsOpen" @toggle="correctionsOpen=($event.target as HTMLDetailsElement).open">
        <summary>修正分割</summary>
        <p v-if="isFluorescence" class="muted">修正仅更新荧光轮廓和测量。阶段预测使用自动分割。</p>
        <label class="checkbox-label"><input v-model="manualThreshold" type="checkbox" :disabled="drawing||!active.result||projectBusy"/>手动阈值</label>
        <template v-if="manualThreshold">
          <label class="compact-slider">阈值 <b>{{threshold.toFixed(2)}}</b><input v-model.number="threshold" type="range" min=".05" max=".95" step=".01" aria-label="分割阈值"/></label>
          <p class="threshold-hint">黄色为即时阈值预览。确认后由后端计算轮廓与测量。</p>
        </template>
        <label v-if="!isFluorescence" class="select-label">前景极性<select v-model="polarity"><option value="auto">自动判断</option><option value="dark">暗前景</option><option value="bright">亮前景</option></select></label>
        <div class="segmentation-actions">
          <button class="secondary" :disabled="projectBusy||drawing" @click="process()"><RefreshCw :size="13"/>重新分割</button>
          <button class="quiet" :disabled="!active.result||projectBusy" @click="drawing?clearDrawing():startDrawing()"><PenLine :size="13"/>{{drawing?'退出描绘':'点选轮廓顶点'}}</button>
        </div>
        <div v-if="drawing" class="draw-controls">
          <p>{{closed?'拖动顶点微调，再应用轮廓。':'点击添加顶点，点首点或双击闭合。Shift 拖动平移。'}}</p>
          <div class="polygon-tools"><span>{{points.length}} 个顶点</span><button type="button" aria-label="撤销轮廓顶点" :disabled="!points.length||projectBusy" @click="closed=false;points.pop()"><Undo2 :size="14"/></button><button type="button" :disabled="closed||points.length<3" @click="closeContour">闭合</button><button v-if="isFluorescence&&!completedContours.length&&closed" type="button" @click="secondContour">添加第二区域</button><button :disabled="projectBusy||!canApply" @click="process(true)">应用轮廓</button></div>
        </div>
        <button class="quiet" :disabled="projectBusy" @click="process(false,true)">恢复自动处理</button>
      </details>
      <label class="select-label">空间标定 · μm / px<input v-model.number="active.pixelSize" type="number" min="0.0001" max="1000" step=".01" placeholder="未标定" aria-label="空间标定"/></label>
      <button class="quiet" :disabled="!active.result" @click="exportOverlay"><Download :size="13"/>导出原图与轮廓</button>
      <p v-if="active.error||error" class="quality-warning" role="alert">{{error||active.error}}</p>
      <p v-if="busy" role="status">正在重新测量…</p>
      </div>
      </div>
    </template>
    <p v-else class="inline-empty">导入单细胞图像后可查看原图与分割。</p>
  </section>
</template>
