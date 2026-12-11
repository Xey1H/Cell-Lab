import * as T from 'three';
import type {RenderOptions} from '../types';
import {layerColor} from './stages';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function random(seed=42){return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;}}
export function cellContains(p:T.Vector3,stage:string,margin=0){const x=stage==='Telophase'?p.x/1.24:p.x;const waist=stage==='Telophase'?.42+.58*(1-Math.exp(-x*x/1.1)):1;return x*x+(p.y/waist)**2+(p.z/waist)**2<(2.45-margin)**2;}
export function dispose(root:T.Object3D){const geo=new Set<T.BufferGeometry>(),mat=new Set<T.Material>();root.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Points){geo.add(o.geometry);(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>mat.add(m));}});geo.forEach(g=>g.dispose());mat.forEach(m=>m.dispose());}
export function buildCell(o:RenderOptions){
 const root=new T.Group(),rand=random(),groups:Record<string,T.Group>={};
 const colors=Object.fromEntries(o.layers.map(l=>[l.id,l.color]));
 for(const l of o.layers){const group=new T.Group();group.name=l.id;group.userData.layer=l.id;groups[l.id]=group;root.add(group);}
 const mitotic=['Prophase','Metaphase','Anaphase'].includes(o.stage),late=o.stage==='Telophase',ana=o.stage==='Anaphase';
 const material = (id: string) => new T.MeshStandardMaterial({color: colors[id], roughness: .62, envMapIntensity: .2});
 const dnaMat=material('dna'),spindleMat=material('spindle'),mitoMat=material('mitochondria'),centerMat=material('centrosome');
 function tube(points:T.Vector3[],radius:number,mat:T.Material,parent:T.Object3D,segments=36,caps=false){const mesh=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),segments,radius,7,false),mat);mesh.renderOrder=parent===groups.dna?1:parent===groups.spindle?3:4;parent.add(mesh);if(caps)for(const point of [points[0],points[points.length-1]]){const end=new T.Mesh(new T.SphereGeometry(radius,10,8),mat);end.position.copy(point);parent.add(end);}return mesh;}
 // A chromatid is a tapered, constricted body, not a constant-width cylinder.
 function chromatid(points:T.Vector3[],radius:number){
  const curve=new T.CatmullRomCurve3(points),segments=56,sides=10;
  const geometry=new T.TubeGeometry(curve,segments,radius,sides,false),position=geometry.attributes.position;
  for(let i=0;i<=segments;i++){const t=i/segments,center=curve.getPointAt(t);
   const rounded=Math.pow(Math.sin(Math.PI*t),.32),constriction=1-.48*Math.exp(-Math.pow((t-.5)/.085,2));
   const width=.08+.92*rounded*constriction*(1+.035*Math.sin(t*63));
   for(let j=0;j<=sides;j++){const index=i*(sides+1)+j;const point=new T.Vector3().fromBufferAttribute(position,index).sub(center).multiplyScalar(width).add(center);position.setXYZ(index,point.x,point.y,point.z);}
  }
  geometry.computeVertexNormals();const mesh=new T.Mesh(geometry,dnaMat);mesh.renderOrder=2;groups.dna.add(mesh);
 }
 function shell(radius:number,id:string,position=V()){
  const geometry=new T.SphereGeometry(radius,96,64),p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const noise=1+.008*Math.sin(x*4+y*2)*Math.sin(z*3+x*2)+.002*Math.cos(y*17-z*8);x*=noise;y*=noise;z*=noise;if(id==='membrane'&&late){const waist=.42+.58*(1-Math.exp(-x*x/1.1));y*=waist;z*=waist;x*=1.24;}p.setXYZ(i,x,y,z);}
  geometry.computeVertexNormals();const mat=new T.MeshPhysicalMaterial({color:colors[id],transparent:true,opacity:id==='membrane'?o.membrane:o.nucleus,depthWrite:false,roughness:.62,metalness:0,envMapIntensity:.18,clearcoat:.08,side:T.FrontSide});
  mat.userData.shell=id;mat.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <premultiplied_alpha_fragment>','float edge = pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.3); gl_FragColor.a *= 0.16+1.7*edge; gl_FragColor.rgb += vec3(0.05,0.09,0.09)*edge;\n#include <premultiplied_alpha_fragment>');};
  const mesh=new T.Mesh(geometry,mat);mesh.position.copy(position);mesh.renderOrder=id==='membrane'?10:6;groups[id].add(mesh);return mesh;
 }
 shell(2.45,'membrane');
 const centers=late?[V(-1.28,0,0),V(1.28,0,0)]:[V(-.18,.08,0)];
 if(!mitotic){for(const center of centers){const radius=late?.77:1.31;shell(radius,'nucleus',center);
   const nucleolusMaterial = new T.MeshStandardMaterial({color:'#735e91',roughness:.8});
   nucleolusMaterial.userData.tintFactor = .64;
   const nucleolus=new T.Mesh(new T.SphereGeometry(radius*.17,30,24),nucleolusMaterial);nucleolus.scale.set(1,.85,.92);nucleolus.position.copy(center).add(V(.28,-.2,.3));nucleolus.renderOrder=2;groups.nucleus.add(nucleolus);
  for(let j=0;j<(late?26:40);j++){
   let pos=V((rand()-.5)*1.5,(rand()-.5)*1.5,(rand()-.5)*1.5).clampLength(0,.78).multiplyScalar(radius);let dir=V(rand()-.5,rand()-.5,rand()-.5).normalize();const pts=[];
   for(let k=0;k<25;k++){dir.add(V((rand()-.5)*.8,(rand()-.5)*.8,(rand()-.5)*.8)).normalize();pos=pos.clone().addScaledVector(dir,radius*.047);if(pos.length()>radius*.86){dir.addScaledVector(pos.clone().normalize(),-.8).normalize();pos.setLength(radius*.86);}pts.push(pos.clone().add(center));}
   tube(pts,(.007+rand()*.006)*(late?.8:1),dnaMat,groups.dna,42);
  }
  if(o.stage==='S'&&o.replication){const positions=[];for(let j=0;j<28;j++){const p=V((rand()-.5)*1.7,(rand()-.5)*1.7,(rand()-.5)*1.7).clampLength(0,1.1).add(center);positions.push(p.x,p.y,p.z);}const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));groups.dna.add(new T.Points(geometry,new T.PointsMaterial({color:'#f0bf69',size:.048})));}
 }}
 const chromosomeCenters:T.Vector3[]=[];
 if(mitotic){for(let j=0;j<10;j++){
  const a=j*2.39996,r=.18+Math.sqrt(j/10)*1.08;
  const center=o.stage==='Prophase'?V((rand()-.5)*1.7,Math.cos(a)*r*.9,Math.sin(a)*r*.9):V((rand()-.5)*.12,Math.cos(a)*r,Math.sin(a)*r);
  chromosomeCenters.push(center);const rotation=rand()*1.1-.55,length=.25+rand()*.1;
  for(const sign of [-1,1]){const origin=center.clone();if(ana)origin.x=sign*1.12;
   const pts=[];for(let k=0;k<=20;k++){const t=k/20*2-1;
    const point=V(ana?-sign*Math.abs(t)*.21:sign*(t*.17+.025*Math.sin(t*Math.PI)),t*length*(t<0?.83:1.1),Math.sin(t*Math.PI)*.04).applyAxisAngle(V(1,0,0),rotation).add(origin);pts.push(point);
   }chromatid(pts,.057+rand()*.009);
  }
 }}
 const pole=mitotic?1.96:late?2.05:1.63;
 for(const sign of (o.stage==='G1'||o.stage==='S'?[1]:[-1,1])){const cp=V(sign*pole,.03,0);for(let k=0;k<2;k++){const centriole=new T.Group();for(let j=0;j<9;j++){const a=j/9*Math.PI*2;const rod=new T.Mesh(new T.CylinderGeometry(.012,.012,.15,6),centerMat);rod.position.set(Math.cos(a)*.045,0,Math.sin(a)*.045);centriole.add(rod);}centriole.position.copy(cp).add(V(0,k*.11,0));centriole.rotation.z=k*Math.PI/2;groups.centrosome.add(centriole);}
  if(mitotic){for(const chromosome of chromosomeCenters){for(let k=0;k<2;k++){if(o.stage==='Prophase'&&((chromosome.x>0)!==(sign>0)))continue;const end=chromosome.clone();end.x=ana?sign*1.12:o.stage==='Prophase'?chromosome.x:sign*.025;end.y+=(k-1)*.016;tube([cp,V(sign*1.2,end.y*.67,end.z*.67),end],.0035+(k===1?.001:0),spindleMat,groups.spindle,40);}}
   for(let j=0;j<9;j++){const a=j/9*Math.PI*2;const end=V(sign*1.7,Math.cos(a)*.7,Math.sin(a)*.7);tube([cp,V(sign*2,end.y*.35,end.z*.35),end],.004,spindleMat,groups.spindle,24);}
  }
 }
 if(mitotic)for(let j=0;j<8;j++){const a=j/12*Math.PI*2;const r=.5+rand()*.55;tube([V(-1.96,0,0),V(-.8,Math.cos(a)*r,Math.sin(a)*r),V(.8,Math.cos(a)*r,Math.sin(a)*r),V(1.96,0,0)],.0035,spindleMat,groups.spindle,60);}
 if(late)for(let j=0;j<10;j++){const a=j/10*Math.PI*2;const offset=V(0,Math.cos(a)*.14,Math.sin(a)*.14);tube([V(-.62,0,0).add(offset),V(0,0,0).add(offset.clone().multiplyScalar(.5)),V(.62,0,0).add(offset)],.005,spindleMat,groups.spindle,28);}
 const nucleusInside=(p:T.Vector3)=>!mitotic&&centers.some(c=>p.distanceTo(c)<(late?.94:1.5));
 let count=0,attempt=0;const cristaMat=new T.MeshStandardMaterial({color:'#624a39',roughness:.8});
 cristaMat.userData.tintFactor = .27;
 mitoMat.roughness = .83;
 while(count<20&&attempt++<3000){const center=V((rand()-.5)*(late?5.6:4.6),(rand()-.5)*4.4,(rand()-.5)*4.4);if(!cellContains(center,o.stage,.3)||nucleusInside(center))continue;
  const direction=V(rand()-.5,rand()-.5,rand()-.5).normalize();const perpendicular=direction.clone().cross(V(0,0,1)).normalize();const length=.18+rand()*.2,radius=.045+rand()*.025;const pts=[center.clone().addScaledVector(direction,-length/2),center.clone().addScaledVector(perpendicular,.025+rand()*.04),center.clone().addScaledVector(direction,length/2)];
  if(pts.some(p=>!cellContains(p,o.stage,.14)||nucleusInside(p)))continue;
  const body = tube(pts,radius,mitoMat,groups.mitochondria,22,true);
  const { normals, binormals, parameters } = body.geometry;
  for (let band = 0; band < 4; band++) {
   const index = 5 + band * 4;
   const centerline = parameters.path.getPointAt(index / 22);
   const fold = Array.from({length: 9}, (_, i) => {
    const angle = band * 1.6 + (i / 8 - .5) * Math.PI * 1.3;
    const ringRadius = radius * 1.007;
    return centerline.clone()
     .addScaledVector(normals[index], Math.cos(angle) * ringRadius)
     .addScaledVector(binormals[index], Math.sin(angle) * ringRadius);
   });
   tube(fold,.0035,cristaMat,groups.mitochondria,12);
  }
  count++;
 }
 const particles=[];for(let j=0;j<700&&particles.length<600;j++){const p=V((rand()-.5)*(late?5.5:4.6),(rand()-.5)*4.6,(rand()-.5)*4.6);if(cellContains(p,o.stage,.12)&&!nucleusInside(p))particles.push(p.x,p.y,p.z);}
 const pg=new T.BufferGeometry();pg.setAttribute('position',new T.Float32BufferAttribute(particles,3));const canvas=document.createElement('canvas');canvas.width=canvas.height=32;const ctx=canvas.getContext('2d')!;const gradient=ctx.createRadialGradient(16,16,0,16,16,16);gradient.addColorStop(0,'white');gradient.addColorStop(1,'transparent');ctx.fillStyle=gradient;ctx.fillRect(0,0,32,32);const texture=new T.CanvasTexture(canvas);const points=new T.Points(pg,new T.PointsMaterial({color:'#80aaa8',size:.034,transparent:true,opacity:.3,map:texture,depthWrite:false}));points.renderOrder=5;root.add(points);root.userData.texture=texture;
 root.userData.groups=groups;root.userData.mitochondriaCount=count;
 root.userData.particles = points;
 addFluorescenceHalos(root, groups, texture);
 root.scale.set(o.scale*Math.sqrt(o.aspect)*(ana?1.1:1),o.scale/Math.sqrt(o.aspect),o.scale);root.rotation.z=-o.orientation;
 applyCellAppearance(root,o);return root;
}

function addFluorescenceHalos(root: T.Group, groups: Record<string, T.Group>, texture: T.Texture) {
 root.updateMatrixWorld(true);
 for (const id of ['dna', 'spindle', 'centrosome']) {
  const positions: number[] = [];
  const point = new T.Vector3();
  groups[id].traverse(object => {
   if (!(object instanceof T.Mesh)) return;
   const vertices = object.geometry.getAttribute('position');
   const step = Math.max(1, Math.floor(vertices.count / 9));
   for (let i = 0; i < vertices.count; i += step) {
    point.fromBufferAttribute(vertices, i).applyMatrix4(object.matrixWorld);
    positions.push(point.x, point.y, point.z);
   }
  });
  if (!positions.length) continue;
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  const material = new T.PointsMaterial({
   map: texture, size: id === 'spindle' ? .12 : .19, opacity: .105,
   depthWrite: false, transparent: true, blending: T.AdditiveBlending,
  });
  const halo = new T.Points(geometry, material);
  halo.userData.fluorescenceHalo = true;
  halo.renderOrder = 7;
  groups[id].add(halo);
 }
}

export function applyCellAppearance(root:T.Group,o:RenderOptions){
 const groups = root.userData.groups as Record<string,T.Group>;
 const focused = o.layers.some(layer => layer.id === o.highlight && layer.visible && groups[layer.id].children.length);
 root.userData.particles.material.opacity = o.fluorescent ? .07 : focused ? .11 : .3;
 for (const layer of o.layers) {
  const group = groups[layer.id];
  group.visible = layer.visible;
  const selected = focused && layer.id === o.highlight;
  const dim = focused && !selected ? .27 : 1;
  const color = layerColor(layer.id, layer.color, o.fluorescent);
  const touched = new Set<T.Material>();
  group.traverse(object => {
   if (object instanceof T.Points) {
    if (object.userData.fluorescenceHalo) {
     object.visible = o.fluorescent;
     object.material.color.set(color);
     object.material.opacity = .105 * dim * (selected ? 1.35 : 1);
    }
    return;
   }
   if (!(object instanceof T.Mesh)) return;
   const materials = Array.isArray(object.material) ? object.material : [object.material];
   for (const material of materials) {
    if (!(material instanceof T.MeshStandardMaterial) || touched.has(material)) continue;
    touched.add(material);
    material.emissive.set(color);
    if (material.userData.shell) {
     material.color.set(color);
     const baseOpacity = layer.id === 'membrane' ? o.membrane : o.nucleus;
     material.opacity = Math.min(1, baseOpacity * (selected ? 1.5 : 1) * dim * (o.fluorescent ? .75 : 1));
     material.emissiveIntensity = selected ? .16 : o.fluorescent ? .055 * dim : 0;
    } else {
     const tint = material.userData.tintFactor ?? 1;
     material.color.set(color).multiplyScalar((o.fluorescent ? .17 : .52) * tint * dim);
     const emission = selected ? .48 : o.fluorescent ? .56 : .01;
     material.emissiveIntensity = emission * tint * dim;
    }
   }
  });
 }
 root.scale.set(o.scale*Math.sqrt(o.aspect)*(o.stage==='Anaphase'?1.1:1),o.scale/Math.sqrt(o.aspect),o.scale);root.rotation.z=-o.orientation;
}
