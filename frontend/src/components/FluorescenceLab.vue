<script setup lang="ts">
import { computed, onActivated, ref } from 'vue';
import { AlertTriangle, ImagePlus, ScanLine, Upload } from 'lucide-vue-next';
import CellIllustration from './CellIllustration.vue';
import { biology, defaultLayers } from '../renderer/stages';
import { api } from '../services';
import { health, refreshServices } from '../session';
import { stages } from '../types';
import type { FluorescenceExample, FluorescenceReport, FluorescenceResult, RenderOptions, Stage } from '../types';

const input = ref<HTMLInputElement>();
const examples = ref<FluorescenceExample[]>([]);
const selected = ref('');
const report = ref<FluorescenceReport | null>(null);
const result = ref<FluorescenceResult | null>(null);
const reference = ref<Stage | null>(null);
const busy = ref(false);
const showContour = ref(true);
const failure = ref('');
const infoFailure = ref(false);
const prediction = computed(() => result.value?.prediction);
const review = computed(() => {
  const reasons = prediction.value?.review_reasons ?? result.value?.warnings ?? [];
  return reference.value && prediction.value && reference.value !== prediction.value.stage
    ? ['模型预测与官方参考阶段不同', ...reasons]
    : reasons;
});
const probabilities = computed(() => {
  const p = prediction.value?.probabilities;
  return p ? [...stages].sort((a, b) => p[b] - p[a]) : [];
});
const diagramOptions = computed<RenderOptions | null>(() => prediction.value ? {
  stage: prediction.value.stage,
  layers: defaultLayers(),
  fluorescent: false,
  membrane: .20,
  nucleus: .17,
  rotate: false,
  motion: false,
  labels: false,
  scale: 1,
  aspect: 1,
  orientation: 0,
  highlight: '',
} : null);
const percent = (value: number) => (value * 100).toFixed(1) + '%';
const path = (points: number[][]) => points.map(([x, y]) => x + ',' + y).join(' ');

async function loadInfo() {
  infoFailure.value = false;
  try {
    const data: { report: FluorescenceReport | null; examples: FluorescenceExample[] } = await api('fluorescence/info');
    report.value = data.report;
    examples.value = data.examples;
    if (!examples.value.some(example => example.id === selected.value)) {
      selected.value = examples.value[0]?.id ?? '';
    }
  } catch {
    infoFailure.value = true;
  }
}

onActivated(loadInfo);

async function analyze(file: File | (() => Promise<File>), stage: Stage | null = null) {
  if (busy.value) return;
  busy.value = true;
  failure.value = '';
  result.value = null;
  reference.value = null;
  try {
    const image = typeof file === 'function' ? await file() : file;
    if (image.size > 10 * 1024 * 1024) throw new Error('每张图像最大 10 MB');
    const form = new FormData();
    form.append('file', image);
    result.value = await api('fluorescence/predict', { method: 'POST', body: form });
    reference.value = stage;
  } catch (error) {
    failure.value = error instanceof SyntaxError || error instanceof TypeError
      ? '暂时无法连接分析服务，请刷新服务状态后重试。'
      : (error as Error).message;
  } finally {
    busy.value = false;
  }
}

function pick(event: Event) {
  const field = event.currentTarget as HTMLInputElement;
  const image = field.files?.[0];
  if (image) void analyze(image);
  field.value = '';
}

function drop(event: DragEvent) {
  if (busy.value) return;
  const files = event.dataTransfer?.files;
  if (!files?.length) return;
  if (files.length !== 1) {
    failure.value = '请一次拖入一张单细胞荧光图像。';
    return;
  }
  void analyze(files[0]!);
}

function loadExample() {
  const choice = examples.value.find(example => example.id === selected.value);
  if (!choice) return;
  void analyze(async () => {
    const response = await fetch('/api/fluorescence/samples/' + encodeURIComponent(choice.file));
    if (!response.ok) throw new Error('无法加载示例，请重试或上传本地图像。');
    return new File([await response.blob()], choice.file, { type: 'image/jpeg' });
  }, choice.reference_stage);
}
</script>

<template>
  <main class="fluorescence-workbench scroll">
    <header class="fl-header">
      <h1>荧光识别</h1>
      <p>分析 BBBC048 Ch4 同类型单细胞荧光图，查看分割、周期预测及阶段结构示意。</p>
    </header>

    <div v-if="!health?.fluorescence_ready" class="fl-notice" role="status">
      <AlertTriangle :size="17" aria-hidden="true" />
      <span>{{ health ? '荧光模型尚未加载。可上传图像查看分割和测量。' : '分析服务未连接。请启动后端后刷新状态。' }}</span>
      <button type="button" @click="refreshServices(); loadInfo()">刷新状态</button>
    </div>

    <section class="fl-input" aria-label="选择荧光图像" @dragover.prevent @drop.prevent="drop">
      <div class="fl-upload">
        <button type="button" class="import-button" :disabled="busy" @click="input?.click()">
          <Upload :size="17" aria-hidden="true" /> 上传荧光图像
        </button>
        <input ref="input" type="file" accept=".png,.jpg,.jpeg,.tif,.tiff" aria-label="荧光图像文件" hidden @change="pick" />
        <span>或拖到这里 · 66 × 66 px · 8 位灰度 · PNG / JPEG / TIFF</span>
      </div>
      <div v-if="examples.length" class="fl-examples">
        <label for="fl-example">BBBC048 测试集示例</label>
        <div>
          <select id="fl-example" v-model="selected" :disabled="busy">
            <option v-for="example in examples" :key="example.id" :value="example.id">
              {{ biology[example.reference_stage].zh }} · Cell {{ example.id }}
            </option>
          </select>
          <button type="button" :disabled="busy" @click="loadExample">分析示例</button>
        </div>
      </div>
      <button v-else-if="infoFailure" type="button" @click="loadInfo">重新加载示例与评价</button>
    </section>
    <p v-if="failure" class="fl-error" role="alert"><AlertTriangle :size="17" aria-hidden="true" />{{ failure }}</p>

    <div class="fl-workplane" :aria-busy="busy">
      <section class="fl-evidence" aria-labelledby="fl-evidence-title">
        <header class="fl-section-heading">
          <h2 id="fl-evidence-title">荧光图像</h2>
          <span class="fl-measured">实测 · Measured</span>
        </header>
        <template v-if="result">
          <svg viewBox="0 0 66 66" class="fl-image" role="img" aria-label="荧光原图及分割轮廓">
            <image :href="result.preview_png" width="66" height="66" />
            <g v-if="showContour" fill="#45d6c524" stroke="#45d6c5" stroke-width=".26">
              <polygon v-for="(contour, index) in result.contours" :key="index" :points="path(contour)" />
            </g>
          </svg>
          <div class="fl-image-caption">
            <span :title="result.sample_id">{{ result.sample_id }}</span>
            <label><input v-model="showContour" type="checkbox" />显示轮廓</label>
          </div>
          <dl class="fl-measurements">
            <div><dt>荧光前景</dt><dd>{{ result.measurements.foreground_px2 }} px²</dd></div>
            <div><dt>分割区域</dt><dd>{{ result.measurements.regions }}</dd></div>
            <div><dt>平均灰度</dt><dd>{{ result.measurements.mean_gray }} / 255</dd></div>
          </dl>
        </template>
        <div v-else class="fl-empty" role="status">
          <ScanLine v-if="busy" :size="32" aria-hidden="true" />
          <ImagePlus v-else :size="32" aria-hidden="true" />
          <strong>{{ busy ? '正在分析荧光图像…' : '导入单细胞荧光图' }}</strong>
          <p>{{ busy ? '提取荧光前景和图像特征' : '使用暗背景单通道裁剪图，或先分析一个测试集示例。' }}</p>
        </div>
      </section>

      <section class="fl-prediction" aria-labelledby="fl-prediction-title">
        <header class="fl-section-heading">
          <h2 id="fl-prediction-title">周期预测</h2>
          <span class="fl-predicted">预测 · Predicted</span>
        </header>
        <template v-if="prediction && result">
          <div class="fl-prediction-stage">
            <div><strong>{{ prediction.stage_zh }}</strong><small>{{ prediction.stage }}</small></div>
            <b>{{ percent(prediction.max_probability) }}</b>
          </div>
          <p class="fl-model">XGBoost · {{ result.model_version }} · 内部校准概率</p>
          <p v-if="reference" class="fl-reference">官方参考标签 <b>{{ reference }}</b></p>
          <div v-if="review.length" class="fl-review">
            <strong><AlertTriangle :size="15" aria-hidden="true" /> 建议复核</strong>
            <ul><li v-for="reason in review" :key="reason">{{ reason }}</li></ul>
          </div>
          <ul class="fl-probabilities" aria-label="七阶段模型概率">
            <li v-for="stage in probabilities" :key="stage" :class="{ 'fl-top-stage': stage === prediction.stage }">
              <span>{{ stage }}</span>
              <span class="fl-track" aria-hidden="true"><span :style="{ width: percent(prediction.probabilities[stage]) }"></span></span>
              <b>{{ percent(prediction.probabilities[stage]) }}</b>
            </li>
          </ul>
        </template>
        <template v-else>
          <p class="fl-pending">{{ result ? '荧光模型尚未加载，当前结果包含图像测量。' : '分析后显示周期阶段、概率和复核提示。' }}</p>
          <ul v-if="review.length" class="fl-review"><li v-for="reason in review" :key="reason">{{ reason }}</li></ul>
        </template>
      </section>

      <section v-if="diagramOptions" class="fl-schematic" aria-labelledby="fl-schematic-title">
        <header class="fl-section-heading">
          <h2 id="fl-schematic-title">预测阶段示意</h2>
          <span class="fl-illustrative">示意 · Illustrative</span>
        </header>
        <CellIllustration :options="diagramOptions" background="transparent" />
      </section>
    </div>

    <details v-if="report" class="fl-evaluation">
      <summary>模型评价与适用范围</summary>
      <p>BBBC048 Ch4 · ImageStream Jurkat · {{ report.split_counts.train.toLocaleString() }} 张训练图 · {{ report.split_counts.test.toLocaleString() }} 张有效留出图</p>
      <p>留出集准确率 <b>{{ percent(report.test.accuracy) }}</b> · Macro-F1 <b>{{ report.test.macro_f1.toFixed(3) }}</b> · 平衡准确率 <b>{{ percent(report.test.balanced_accuracy) }}</b></p>
      <p>模型只在该数据集内部验证。其他染料、平台、细胞系和曝光条件需要独立验证。评估前排除 {{ report.excluded_by_split.test }} 张未通过预处理检查的留出图。</p>
      <table>
        <thead><tr><th scope="col">阶段</th><th scope="col">测试数</th><th scope="col">精确率</th><th scope="col">召回率</th><th scope="col">F1</th></tr></thead>
        <tbody>
          <tr v-for="stage in stages" :key="stage">
            <th scope="row">{{ stage }}</th>
            <td>{{ report.test.classes[stage].support }}</td>
            <td>{{ percent(report.test.classes[stage].precision) }}</td>
            <td>{{ percent(report.test.classes[stage].recall) }}</td>
            <td>{{ report.test.classes[stage]['f1-score'].toFixed(3) }}</td>
          </tr>
        </tbody>
      </table>
    </details>
    <p class="fl-scope">输入范围为与 BBBC048 Ch4 采集条件相近的灰度荧光图。真实样本来源 Andrew Filby，CC BY-NC-SA 3.0。</p>
  </main>
</template>

<style scoped>
.fluorescence-workbench { flex: 1; padding: 28px clamp(16px, 4.2vw, 64px) 36px; }
.fluorescence-workbench > * { max-width: 1280px; margin-inline: auto; }
.fl-header h1 { font-size: 28px; font-weight: 600; }
.fl-header p, .fl-scope { margin-top: 7px; color: var(--secondary); line-height: 1.7; }
.fl-input { display: flex; align-items: flex-end; justify-content: space-between; flex-wrap: wrap; gap: 16px; padding: 18px 0; border-bottom: 1px solid var(--border); }
.fl-upload, .fl-examples { display: grid; justify-items: start; gap: 7px; color: var(--secondary); }
.fl-upload button { width: auto; min-height: 40px; padding-inline: 14px; }
.fl-examples > div { display: flex; gap: 8px; max-width: 100%; }
.fl-examples select { min-width: 0; }
.fl-examples button, .fl-input > button, .fl-notice button { min-height: 38px; padding: 7px 12px; border-color: var(--border); white-space: nowrap; }
.fl-error, .fl-notice { display: flex; align-items: center; gap: 9px; color: var(--warning); margin-top: 12px; line-height: 1.6; }
.fl-error svg, .fl-notice svg { flex: none; }
.fl-workplane { display: grid; grid-template-columns: minmax(0, 1.04fr) minmax(0, .96fr); margin-top: 20px; border: 1px solid var(--border); border-radius: 5px; background: var(--panel); }
.fl-workplane:has(.fl-schematic) { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, .92fr); }
.fl-prediction { border-left: 1px solid var(--border); }
.fl-workplane:has(.fl-schematic) .fl-prediction { grid-column: 3; grid-row: 1; }
.fl-schematic { grid-column: 2; grid-row: 1; border-left: 1px solid var(--border); }
.fl-workplane section { min-width: 0; padding: 16px; }
.fl-section-heading { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; margin-bottom: 14px; flex-wrap: wrap; }
.fl-section-heading h2 { font-size: 15px; }
.fl-section-heading span { font-size: 12px; }
.fl-measured { color: var(--accent); }
.fl-predicted { color: var(--purple); }
.fl-illustrative { color: var(--warning); }
.fl-image { display: block; width: 100%; max-height: 275px; background: #05090e; border: 1px solid var(--divider); border-radius: 4px; }
.fl-image-caption { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; color: var(--secondary); margin: 10px 0; }
.fl-image-caption span { overflow-wrap: anywhere; }
.fl-image-caption label { display: flex; align-items: center; gap: 6px; }
.fl-measurements { margin-bottom: 0; }
.fl-measurements > div { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 7px 0; border-top: 1px solid var(--divider); }
.fl-measurements dt, .fl-model, .fl-pending { color: var(--secondary); }
.fl-measurements dd { margin: 0; }
.fl-empty { display: grid; justify-items: center; align-content: center; text-align: center; gap: 10px; min-height: 270px; padding: 16px; color: var(--secondary); background: var(--viewport); border-radius: 4px; }
.fl-empty strong { color: #e4edf5; font-size: 15px; }
.fl-pending { padding-top: 9px; line-height: 1.7; }
.fl-prediction-stage { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.fl-prediction-stage strong { display: block; font-size: 22px; font-weight: 600; }
.fl-prediction-stage b { font-size: 22px; color: var(--accent); }
.fl-model, .fl-reference { margin-top: 10px; line-height: 1.6; }
.fl-reference b { margin-left: 8px; color: var(--purple); }
.fl-review { margin: 12px 0; color: var(--warning); line-height: 1.65; }
.fl-review strong { display: flex; align-items: center; gap: 6px; font-weight: 500; }
.fl-review ul { padding-left: 1.3em; list-style: disc; }
.fl-probabilities { display: grid; gap: 8px; margin: 14px 0 0; }
.fl-probabilities li { display: grid; grid-template-columns: 76px minmax(8px, 1fr) 56px; align-items: center; gap: 8px; }
.fl-probabilities b { text-align: right; }
.fl-track { height: 4px; background: var(--divider); border-radius: 3px; }
.fl-track span { display: block; height: 100%; background: var(--purple); border-radius: 3px; }
.fl-top-stage { color: var(--accent); }
.fl-top-stage .fl-track span { background: var(--accent); }
.fl-schematic .cell-illustration { display: block; height: auto; min-height: 185px; }
.fl-evaluation { margin-top: 16px; border: 1px solid var(--border); background: var(--panel); border-radius: 5px; padding: 12px 16px; }
.fl-evaluation summary { cursor: pointer; min-height: 24px; }
.fl-evaluation p { line-height: 1.7; margin-top: 8px; color: var(--secondary); }
.fl-evaluation table { width: 100%; margin-top: 12px; border-collapse: collapse; }
.fl-evaluation th, .fl-evaluation td { padding: 8px 4px; border-bottom: 1px solid var(--divider); text-align: right; font-weight: 400; }
.fl-evaluation th:first-child { text-align: left; }
.fl-scope { margin-top: 14px; }
@media (max-width: 940px) {
  .fl-workplane:has(.fl-schematic) { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .fl-workplane:has(.fl-schematic) .fl-prediction { grid-column: 2; }
  .fl-schematic { grid-row: 2; grid-column: 1 / -1; border-left: 0; border-top: 1px solid var(--border); }
  .fl-schematic svg { max-height: 300px; }
}
@media (max-width: 580px) {
  .fluorescence-workbench { padding-top: 20px; }
  .fl-header h1 { font-size: 24px; }
  .fl-workplane, .fl-workplane:has(.fl-schematic) { grid-template-columns: minmax(0, 1fr); }
  .fl-workplane:has(.fl-schematic) .fl-prediction, .fl-schematic { grid-column: 1; grid-row: auto; }
  .fl-prediction, .fl-schematic { border-left: 0; border-top: 1px solid var(--border); }
  .fl-empty { min-height: 175px; }
}
</style>
