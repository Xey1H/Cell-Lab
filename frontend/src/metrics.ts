export const keyFeatures = ['area_px2', 'perimeter_px', 'aspect_ratio', 'circularity'] as const;

export const featureLabels: Record<string, string> = {
  aux_mean:'辅助通道均值',aux_integral:'辅助通道积分',center_distance_px:'双区间距 · px',
  area_px2: '面积 · px²',
  perimeter_px: '周长 · px',
  equivalent_diameter_px: '等效直径 · px',
  major_axis_px: '长轴 · px',
  minor_axis_px: '短轴 · px',
  aspect_ratio: '长宽比',
  orientation_rad: '主轴角度 · rad',
  circularity: '圆度',
  eccentricity: '偏心率',
  solidity: '实心度',
  mean_intensity: '平均灰度',
  intensity_std: '灰度标准差',
  intensity_p10: '灰度第 10 百分位',
  intensity_p50: '灰度中位数',
  intensity_p90: '灰度第 90 百分位',
  shannon_entropy: '信息熵',
  glcm_contrast: 'GLCM 对比度',
  glcm_homogeneity: 'GLCM 同质性',
  glcm_energy: 'GLCM 能量',
  glcm_correlation: 'GLCM 相关性',
  foreground_px2: '荧光前景 · px²',
  regions: '分割区域数',
  integrated_gray:'积分灰度 · 8 位',
  mean_gray: '平均灰度 · 0–255',
};

export const fluorescenceFeatures = ['foreground_px2', 'regions', 'mean_gray', 'integrated_gray'] as const;

export const formatF1 = (value: number) => value.toFixed(3);
export const formatPercent = (value: number, digits = 1) => (value * 100).toFixed(digits) + '%';
