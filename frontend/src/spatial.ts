import {type CellRecord,type Instance,predictedLabel,finalStage,session,pairStatus} from './session';
import {stages} from './types';
import {download,textFile} from './services';
export const colors:Record<string,string>={G1:'#689ac4',S:'#68aa99',G2:'#a293c9',M:'#b47f99',Prophase:'#a777af',Metaphase:'#c2797e',Anaphase:'#c39465',Telophase:'#b5aa65','—':'#94a3b8'};
export const coord=(b:Pick<Instance,'x'|'y'|'size'>)=>[b.x,b.y,b.size].join(',');
export function mapped(key:string){
  return new Map(session.samples.filter(s=>s.field?.key===key).map(s=>[coord(s.field!),s]));
}
export function category(s?:CellRecord,four=false){
  if(!s)return '—';
  const manual=finalStage(s);
  if(manual)return four&&stages.indexOf(manual)>2?'M':manual;
  return s.disposition?'—':predictedLabel(s,four)||'—';
}
export function qualityLabel(s?:CellRecord){
  if(!s)return '未分析';
  if(s.error)return '不合格';
  const status=s.result?.applicability?.status;
  return status?({analyzable:'可分析',review_recommended:'待复核',out_of_domain:'超范围',rejected:'不合格'})[status]:'未定';
}
export function spatialLabel(s?:CellRecord,four=false){
  const label=category(s,four);
  if(label!=='—')return label;
  if(!s)return '未分析';
  if(s.disposition)return s.disposition==='excluded'?'已排除':'未定';
  if(s.error||s.result?.applicability?.status==='rejected')return '不合格';
  if(s.result?.applicability?.status==='out_of_domain')return '超范围';
  return '未定';
}
export function flagged(s?:CellRecord){
  return !s||!finalStage(s)||pairStatus(s)==='预测分歧'||['out_of_domain','rejected'].includes(s.result?.applicability?.status||'');
}
export function geojson(boxes:Instance[],rows:Map<string,CellRecord>,four:boolean){
  const features=boxes.filter(b=>b.polygon?.length).map(b=>{
    const row=rows.get(coord(b)),name=spatialLabel(row,four),hex=colors[name]||colors['—'];
    return {type:'Feature',geometry:{type:'Polygon',coordinates:[b.polygon]},properties:{
      objectType:'detection',classification:{name,color:hex.slice(1).match(/../g)!.map(s=>parseInt(s,16))},
      instance:b.instance,reviewed:row?.reviewed,manual:row?.manualStage,prediction:row?.result?.prediction?.stage,
      quality:row?.result?.applicability?.status,measurements:{...row?.result?.features,source_area:b.area,source_diameter:b.equivalent_diameter,aux_mean:b.aux_mean,aux_integral:b.aux_integral}
    }};
  });
  textFile(JSON.stringify({type:'FeatureCollection',features}),'instances.geojson','application/geo+json');
}
function png300(bytes:Uint8Array){
  // Insert PNG pHYs before IDAT. 11811 pixels/metre = 300 pixels/inch.
  const chunk=new Uint8Array(21),view=new DataView(chunk.buffer);
  view.setUint32(0,9);chunk.set([112,72,89,115],4);view.setUint32(8,11811);view.setUint32(12,11811);chunk[16]=1;
  let crc=-1;
  for(const v of chunk.slice(4,17)){
    crc^=v;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  view.setUint32(17,~crc);
  return new Blob([bytes.slice(0,33),chunk,bytes.slice(33)],{type:'image/png'});
}
export async function graphic(svg:SVGSVGElement,name:string,png=false){
  const copy=svg.cloneNode(true) as SVGSVGElement;
  const {width,height}=svg.viewBox.baseVal;
  copy.setAttribute('width',String(width));copy.setAttribute('height',String(height));
  const xml=new XMLSerializer().serializeToString(copy);
  if(!png)return textFile(xml,name+'.svg','image/svg+xml');
  const im=new Image();im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);await im.decode();
  const c=document.createElement('canvas'),k=Math.min(4000/width,5000/height);
  c.width=width*k;c.height=height*k;c.getContext('2d')!.drawImage(im,0,0,c.width,c.height);
  c.toBlob(async blob=>{
    if(!blob)return;
    const url=URL.createObjectURL(png300(new Uint8Array(await blob.arrayBuffer())));
    download(url,name+'.png');setTimeout(()=>URL.revokeObjectURL(url),5000);
  });
}
