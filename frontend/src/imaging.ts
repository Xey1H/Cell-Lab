import type { FluorescenceResult, Modality, Result } from './types';

export const imaging = {
  brightfield: {
    title: '细胞识别',
    label: '明场',
    library: '样本库',
    upload: '导入单细胞图像',
    predictionEndpoint: 'predict',
    samplesEndpoint: 'samples',
    hint: '仅适用于单细胞明场裁剪图。',
  },
  fluorescence: {
    title: '荧光识别',
    label: '荧光',
    library: '荧光示范案例',
    upload: '导入单细胞荧光图像',
    predictionEndpoint: 'fluorescence/predict',
    samplesEndpoint: 'fluorescence/samples',
    hint: '仅适用于 BBBC048 Ch4 同类暗背景单细胞荧光图 · 66 × 66 px · 8 位灰度。',
  },
} satisfies Record<Modality, {
  title: string; label: string; library: string; upload: string; predictionEndpoint: string; samplesEndpoint: string; hint: string;
}>;

export function fluorescenceResult(raw: FluorescenceResult): Result {
  const predicted = raw.prediction;
  const probabilities = predicted?.probabilities;
  return {
    sample_id: raw.sample_id,
    image_sha256: raw.image_sha256,
    image_size: raw.image_size,
    preview_png: raw.preview_png,
    quality: { status: raw.warnings.length ? 'warning' : 'ok', warnings: raw.warnings },
    contour: raw.contours[0] ?? [],
    contours: raw.contours,
    features: raw.measurements,
    segmentation: raw.segmentation,
    prediction: predicted && probabilities ? {
      ...predicted,
      uncertain: predicted.review_reasons.length > 0,
      accepted: predicted.review_reasons.length === 0,
      four_phase_summary: {
        G1: probabilities.G1, S: probabilities.S, G2: probabilities.G2,
        M: probabilities.Prophase + probabilities.Metaphase + probabilities.Anaphase + probabilities.Telophase,
      },
    } : null,
    model_info: raw.model_version ? {name:'XGBoost',version:raw.model_version,probability_calibrated:true} : null,
    // Fluorescence foreground describes the nuclear signal, not the cell outline.
    render_params: { area_scale:1, aspect_ratio:1, orientation_rad:0, predicted_stage:predicted?.stage ?? null },
  };
}

export function resultContours(result?: Result | null) {
  return result?.contours ?? (result?.contour.length ? [result.contour] : []);
}
