export const stages = ['G1','S','G2','Prophase','Metaphase','Anaphase','Telophase'] as const;
export type Stage = typeof stages[number];
export interface Result {sample_id:string;image_size:{width:number;height:number};quality:{status:'ok'|'warning'|'failed';warnings:string[]};contour:number[][];features:Record<string,number|null>;prediction:{stage:Stage;stage_zh:string;max_probability:number;uncertain:boolean;accepted?:boolean;review_reasons?:string[];probabilities:Record<Stage,number>;four_phase_summary:Record<string,number>}|null;render_params:{area_scale:number;aspect_ratio:number;orientation_rad:number;predicted_stage:Stage|null};model_info:{name:string;version:string;probability_calibrated?:boolean}|null;image_sha256?:string;preview_png?:string;segmentation?:{threshold:number;polarity:string;method:string;modified:boolean}}
export interface Layer {id:string;name:string;en:string;color:string;visible:boolean}
export interface RenderOptions {stage:Stage;fluorescent:boolean;layers:Layer[];membrane:number;nucleus:number;rotate:boolean;motion:boolean;labels:boolean;scale:number;aspect:number;orientation:number;highlight:string;replication?:boolean}

export interface FluorescenceExample {
  id: string;
  file: string;
  reference_stage: Stage;
}

export interface FluorescenceResult {
  sample_id: string;
  image_sha256: string;
  image_size: { width: number; height: number };
  channel: string;
  model_version: string | null;
  preview_png: string;
  contours: number[][][];
  measurements: { foreground_px2: number; regions: number; mean_gray: number };
  warnings: string[];
  prediction: {
    stage: Stage;
    stage_zh: string;
    probabilities: Record<Stage, number>;
    max_probability: number;
    review_reasons: string[];
  } | null;
}

export interface FluorescenceReport {
  version: string;
  split_counts: Record<'train' | 'calibration' | 'policy' | 'test', number>;
  excluded_by_split: Record<'train' | 'calibration' | 'policy' | 'test', number>;
  test: {
    accuracy: number;
    macro_f1: number;
    balanced_accuracy: number;
    classes: Record<Stage, {precision: number; recall: number; 'f1-score': number; support: number}>;
  };
}
