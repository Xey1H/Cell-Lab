import * as T from 'three';
import type {Loft,RenderOptions} from '../types';

const R=2.45,N=256,tau=Math.PI*2;
// Truncated Fourier series of the outer radius. A single radius cannot resolve overhangs.
export function envelope(data:Loft){
  const pts=data.contour, valid=pts.length>5;
  const cx=valid?pts.reduce((s,p)=>s+p[0],0)/pts.length:(data.width-1)/2;
  const cy=valid?pts.reduce((s,p)=>s+p[1],0)/pts.length:(data.height-1)/2;
  const rr=new Float64Array(N);
  if(valid)for(let j=0;j<N;j++){
    const dx=Math.cos(tau*j/N),dy=Math.sin(tau*j/N);
    for(let i=0;i<pts.length;i++){
      const [x,y]=pts[i],[u,v]=pts[(i+1)%pts.length];
      const d=(u-x)*dy+(v-y)*dx;
      if(Math.abs(d)<1e-9)continue;
      const t=((cx-x)*dy+(cy-y)*dx)/d;
      if(t>=0&&t<=1)rr[j]=Math.max(rr[j],(x-cx+t*(u-x))*dx+(cy-y-t*(v-y))*dy);
    }
  }
  const mean=valid?Math.max(1,rr.reduce((a,b)=>a+b,0)/N):Math.min(data.width,data.height)*.35;
  const radius=new Float64Array(N).fill(R);
  for(let k=1;k<=14&&valid;k++){
    let a=0,b=0;
    for(let i=0;i<N;i++){a+=rr[i]*Math.cos(tau*i*k/N);b+=rr[i]*Math.sin(tau*i*k/N)}
    for(let i=0;i<N;i++)radius[i]+=2*R*(a*Math.cos(tau*i*k/N)+b*Math.sin(tau*i*k/N))/(N*mean);
  }
  return {cx,cy,unit:R/mean,at:(x:number,y:number)=>{
    const u=(1+Math.atan2(y,x)/tau)*N,j=Math.floor(u);
    return Math.max(.12*R,T.MathUtils.lerp(radius[j%N],radius[(j+1)%N],u-j));
  }};
}

export function loftCell(root:T.Group,opts:RenderOptions,ready:()=>void){
  const data=opts.loft!;
  const {cx,cy,unit,at}=envelope(data);
  const late=opts.stage==='Telophase',regions=data.regions;
  const seen=new Set<T.BufferGeometry>();
  root.updateMatrixWorld(true);
  root.traverse(o=>{
    if(!(o instanceof T.Mesh||o instanceof T.Points)||seen.has(o.geometry))return;
    seen.add(o.geometry);
    const p=o.geometry.attributes.position,v=new T.Vector3();
    const inv=o.matrixWorld.clone().invert(),shell=o.material.userData.shell;
    const layer=o.parent?.name;
    const cell=layer==='membrane'&&shell;
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
      if(cell){
        if(late){
          v.x/=1.24;
          const waist=.42+.58*(1-Math.exp(-v.x*v.x/1.1));
          v.y/=waist;v.z/=waist;
        }
        v.setLength(R);
        const scale=at(v.x,v.y)/R;v.x*=scale;v.y*=scale;
      }else{
        if((layer==='nucleus'||layer==='dna')&&regions?.length===(late?2:1)&&
          ['Telophase','G1','S','G2'].includes(opts.stage)){
          const j=late&&v.x>0?1:0,r=regions[j];
          v.sub(late?new T.Vector3(j?1.28:-1.28,0,0):new T.Vector3(-.18,.08,0));
          v.multiplyScalar(unit*Math.sqrt(r.area_px2/Math.PI)/(late?.77:1.31));
          v.x+=(r.x-cx)*unit;v.y+=(cy-r.y)*unit;
        }
        const length=Math.hypot(Math.hypot(v.x,v.y)/at(v.x,v.y),v.z/R);
        if(length>.95)v.multiplyScalar(.95/length);
      }
      v.applyMatrix4(inv);p.setXYZ(i,v.x,v.y,v.z);
    }
    p.needsUpdate=true;
    if(o instanceof T.Mesh)o.geometry.computeVertexNormals();
    o.geometry.computeBoundingSphere();
  });
  if(!opts.base)return;
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=Math.round(1024*data.height/data.width);
  const ctx=canvas.getContext('2d')!,tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  const im=new Image();
  im.onload=()=>{
    ctx.imageSmoothingEnabled=false;ctx.drawImage(im,0,0,1024,canvas.height);
    const calibrated=data.pixel||1,span=Math.pow(10,Math.floor(Math.log10(calibrated*data.width*.3)));
    ctx.fillStyle='white';ctx.font='bold 32px sans-serif';ctx.shadowBlur=6;ctx.shadowColor='black';
    ctx.fillText(span+(data.pixel?' µm':' px'),30,canvas.height-52);ctx.fillRect(30,canvas.height-40,span*1024/(data.width*calibrated),7);
    tex.needsUpdate=true;ready();
  };
  im.src=data.image;
  const plane=new T.Mesh(new T.PlaneGeometry(data.width*unit,data.height*unit),new T.MeshBasicMaterial({
    map:tex,transparent:true,depthWrite:false,opacity:.62,side:T.DoubleSide,toneMapped:false}));
  plane.position.set(((data.width-1)/2-cx)*unit,(cy-(data.height-1)/2)*unit,-2.8);
  plane.name='microscopy';root.add(plane);
  const lines:T.Vector3[]=[];
  for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const r=at(x,y);lines.push(new T.Vector3(x*r,y*r,0),new T.Vector3(x*r,y*r,-2.8));
  }
  root.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(lines),new T.LineBasicMaterial({color:0x38bdf8,transparent:true,opacity:.5})));
}
