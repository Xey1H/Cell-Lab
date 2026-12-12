import type {Stage} from '../types';
export const biology:Record<Stage,{zh:string;title:string;description:string;dna:string}> = {
 G1:{zh:'第一间隙期',title:'生长与准备',description:'核膜完整，染色质以松散纤维状态分布于细胞核内。细胞生长，为 DNA 复制做准备。',dna:'2C'},
 S:{zh:'DNA 合成期',title:'遗传物质复制',description:'DNA 在细胞核内复制，核膜保持完整。这里的染色质排列为结构示意，不表示复制起点或实际进度。',dna:'2C → 4C'},
 G2:{zh:'第二间隙期',title:'进入分裂前的检查',description:'DNA 复制已完成，核膜仍保持完整，中心体已复制。细胞大小并不必然大于 G1。',dna:'4C'},
 Prophase:{zh:'前期',title:'染色质凝聚',description:'染色质逐渐凝聚为可辨认的染色体。中心体分离，纺锤体开始组装；本示意表现晚前期的核膜解体。',dna:'4C'},
 Metaphase:{zh:'中期',title:'在赤道板汇合',description:'复制后的染色体排列于赤道板附近，来自相反两极的纺锤丝与动粒连接，为姐妹染色单体分离做准备。',dna:'4C'},
 Anaphase:{zh:'后期',title:'姐妹染色单体分离',description:'姐妹染色单体分离并移向细胞两极，极间微管推动细胞伸长。图中为分离的染色单体，不再呈完整 X 形。',dna:'4C / 整个细胞'},
 Telophase:{zh:'末期',title:'两个新细胞核形成',description:'染色体到达两极并开始解凝聚，核膜重新形成。连续细胞膜上的分裂沟示意胞质分裂。',dna:'2C / 子核'}
};
export const defaultLayers=()=>[
 {id:'membrane',name:'细胞膜',en:'Cell membrane',color:'#49ccdb',visible:true},
 {id:'nucleus',name:'细胞核',en:'Nucleus',color:'#a58cef',visible:true},
 {id:'dna',name:'染色质 / 染色体',en:'Chromatin / Chromosomes',color:'#c07bf6',visible:true},
 {id:'centrosome',name:'中心体',en:'Centrosomes',color:'#ebc477',visible:true},
 {id:'spindle',name:'纺锤体',en:'Spindle microtubules',color:'#69dff7',visible:true},
 {id:'mitochondria',name:'线粒体',en:'Mitochondria',color:'#f79454',visible:true}
];

const defaultColors = new Map(defaultLayers().map(layer => [layer.id, layer.color]));
// Projects saved before the palette update still use these defaults.
const priorColors: Record<string, string> = {
  membrane: '#68bdb6', nucleus: '#9a83c7', dna: '#c79adb',
  spindle: '#79c9e8', mitochondria: '#da9b67',
};
const fluorescenceColors: Record<string, string> = {
  membrane: '#39776b', nucleus: '#7e58b2', dna: '#d490fb',
  centrosome: '#edc879', spindle: '#53e1dd', mitochondria: '#a57553',
};

export function layerColor(id: string, color: string, fluorescent: boolean) {
  const useDefault = defaultColors.get(id) === color || priorColors[id] === color;
  return fluorescent && useDefault ? fluorescenceColors[id] ?? color : color;
}
