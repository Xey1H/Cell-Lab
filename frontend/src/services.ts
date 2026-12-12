export async function api(path:string,options?:RequestInit){const res=await fetch('/api/'+path,options);const data=await res.json();if(!res.ok)throw new Error(data.error?.message||'服务请求失败');return data;}
export function download(url:string,name:string){const a=document.createElement('a');a.href=url;a.download=name;a.click();}
export function textFile(text:string,name:string,type='text/plain'){const url=URL.createObjectURL(new Blob([text],{type}));download(url,name);setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function serializeSvg(svg: SVGSVGElement, background: string, stage?: string) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('xmlns','http://www.w3.org/2000/svg');
  copy.setAttribute('width','1440');
  copy.setAttribute('height','1120');
  copy.querySelector(':scope > rect')?.setAttribute('fill', background === 'transparent' ? 'none' : background);
  const ink = background === '#06090f' ? '#e4edf5' : '#273648';
  for (const label of Array.from(copy.querySelectorAll('[data-annotation]'))) {
    label.querySelector('path')?.setAttribute('stroke', ink);
    label.querySelector('text')?.setAttribute('fill', ink);
  }
  if (stage) {
    const caption = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    for (const [key, value] of Object.entries({x:'24', y:'533', fill:ink, 'font-family':'sans-serif', 'font-size':'12'})) {
      caption.setAttribute(key, value);
    }
    caption.textContent = stage + ' · 生物学示意 · 结构数量与位置非实测';
    copy.append(caption);
  }
  return new XMLSerializer().serializeToString(copy);
}

export function imageContourSvg(source: string, width: number, height: number, contours: number[][][], pixelCentered = false) {
  const safe = source.replaceAll('&','&amp;').replaceAll('"','&quot;');
  const lines = contours.map(points => `<polygon points="${points.map(p => p.join(',')).join(' ')}" fill="none" stroke="#45d6c5" stroke-width=".35"/>`).join('');
  const outlines = pixelCentered ? `<g transform="translate(.5 .5)">${lines}</g>` : lines;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width*8}" height="${height*8}" viewBox="0 0 ${width} ${height}"><image href="${safe}" width="${width}" height="${height}" style="image-rendering:pixelated"/>${outlines}</svg>`;
}
export async function svgPng(svg:string,width:number){const img=new Image();const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));try{img.src=url;await img.decode();const canvas=document.createElement('canvas');canvas.width=width;canvas.height=Math.round(width*560/720);canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/png');}finally{URL.revokeObjectURL(url);}}
