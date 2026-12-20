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
    hint: '暗背景单细胞荧光裁剪图。',
  },
} satisfies Record<Modality, {
  title: string; label: string; library: string; upload: string; predictionEndpoint: string; samplesEndpoint: string; hint: string;
}>;

export function fluorescenceResult(raw: FluorescenceResult): Result {
  const predicted = raw.prediction;
  const probabilities = predicted?.probabilities;
  return {
    applicability:raw.applicability,feature_vector:raw.feature_vector,explanation:raw.explanation,
    sample_id: raw.sample_id,
    image_sha256: raw.image_sha256,
    image_size: raw.image_size,
    preview_png: raw.preview_png,
    quality: { status: raw.warnings.length ? 'warning' : 'ok', warnings: raw.warnings },
    contour: raw.contours[0] ?? [],
    contours: raw.contours,
    features: {...raw.measurements,center_distance_px:measureFluorescenceContours({features:raw.measurements,contours:raw.contours} as unknown as Result)?.center_distance_px??null},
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

export function measureFluorescenceContours(result?: Result | null) {
  const contours = resultContours(result);
  // An extra path can be a hole, or a diagonal connection can have two paths.
  // Only label separate signals when the paths agree with the mask's region count.
  if (contours.length < 1 || contours.length > 2 || contours.length !== result?.features.regions) return null;
  const regions = [];
  for (const points of contours) {
    if (points.length < 3 || points.some(point => point.length !== 2 || !point.every(Number.isFinite))) return null;
    let twiceArea = 0, momentX = 0, momentY = 0;
    for (let i = 0; i < points.length; i++) {
      const [x, y] = points[i], [nextX, nextY] = points[(i + 1) % points.length];
      const cross = x * nextY - nextX * y;
      twiceArea += cross;
      momentX += (x + nextX) * cross;
      momentY += (y + nextY) * cross;
    }
    if (!twiceArea) return null;
    regions.push({ x: momentX / (3 * twiceArea), y: momentY / (3 * twiceArea), area_px2: Math.abs(twiceArea) / 2 });
  }
  if (regions.length === 2) {
    const [a, b] = regions;
    const horizontal = Math.abs(a.x - b.x) >= Math.abs(a.y - b.y);
    regions.sort((left, right) => horizontal ? left.x - right.x : left.y - right.y);
  }
  const [a, b] = regions;
  return {
    regions,
    center_distance_px: b ? Math.hypot(a.x - b.x, a.y - b.y) : null,
    small_to_large_area_ratio: b ? Math.min(a.area_px2, b.area_px2) / Math.max(a.area_px2, b.area_px2) : null,
  };
}
