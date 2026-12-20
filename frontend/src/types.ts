export const stages = ['G1','S','G2','Prophase','Metaphase','Anaphase','Telophase'] as const;
export type Stage = typeof stages[number];
export type Modality = 'brightfield' | 'fluorescence';
export type Segmentation = {threshold:number;polarity:string;method:string;modified:boolean;input_contours?:number[][][]};
export interface Decision {coarse:string;m:number;fallback:boolean;candidates:string[]}
export interface Evidence {
  feature_vector?:number[];
  applicability?:{status:'analyzable'|'review_recommended'|'out_of_domain'|'rejected';reasons:string[];focus:number;snr:number;offset:number;secondary:number;saturation:number;border:number;ood:number|null};
  explanation?:{name:string;value:number|null;contribution:number}[]
}
export interface Result extends Evidence {sample_id:string;image_size:{width:number;height:number};quality:{status:'ok'|'warning'|'failed';warnings:string[]};contour:number[][];contours?:number[][][];features:Record<string,number|null>;prediction:{decision?:Decision;stage:Stage;stage_zh:string;max_probability:number;uncertain:boolean;accepted?:boolean;review_reasons?:string[];probabilities:Record<Stage,number>;four_phase_summary:Record<string,number>}|null;render_params:{area_scale:number;aspect_ratio:number;orientation_rad:number;predicted_stage:Stage|null};model_info:{name:string;version:string;probability_calibrated?:boolean}|null;image_sha256?:string;preview_png?:string;segmentation?:Segmentation}
export interface Layer {id:string;name:string;en:string;color:string;visible:boolean}
export interface Loft {contour:number[][];width:number;height:number;image:string;pixel?:number|null;regions?:{x:number;y:number;area_px2:number}[]}
export interface RenderOptions {loft?:Loft;base?:boolean;cut?:number;stage:Stage;fluorescent:boolean;layers:Layer[];membrane:number;nucleus:number;rotate:boolean;motion:boolean;labels:boolean;scale:number;aspect:number;orientation:number;highlight:string;replication?:boolean}

export interface SampleExample {
  src?: string;
  id: string;
  file: string;
  reference_stage: Stage;
}

export interface FluorescenceResult extends Evidence {
  sample_id: string;
  image_sha256: string;
  image_size: { width: number; height: number };
  channel: string;
  model_version: string | null;
  preview_png: string;
  contours: number[][][];
  measurements: { foreground_px2: number; regions: number; integrated_gray?:number; mean_gray: number };
  warnings: string[];
  segmentation?: Segmentation;
  prediction: {
    decision?:Decision;
    stage: Stage;
    stage_zh: string;
    probabilities: Record<Stage, number>;
    max_probability: number;
    review_reasons: string[];
  } | null;
}
