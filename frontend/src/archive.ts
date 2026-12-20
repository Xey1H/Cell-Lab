import {zipSync,strToU8,unzipSync,strFromU8} from 'fflate';
import {session,fullCsv,dataUrl} from './session';
import {download} from './services';

type Tree=Record<string,any>;
async function digest(bytes:Uint8Array){
  const hash=await crypto.subtle.digest('SHA-256',new Uint8Array(bytes));
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
async function visit(obj:Tree,action:(obj:Tree,k:string)=>Promise<void>){
  for(const k of Object.keys(obj)){
    const value=obj[k];
    if(value && typeof value==='object'){
      if(value.$asset)await action(obj,k);
      else if(!Array.isArray(value)||typeof value[0]==='object')await visit(value,action);
    }else if(typeof value==='string'&&(value.startsWith('data:')&&value.includes(';base64,')||k==='label_tiff'))await action(obj,k);
  }
}
export async function archiveProject(source=session){
  const tree=JSON.parse(JSON.stringify(source));
  const files:Record<string,Uint8Array>={'reports/results.csv':strToU8(fullCsv(source.samples))};
  const paths=new Map<string,string>();
  await visit(tree,async (o,k)=>{
    const mask=k==='label_tiff',url=mask?'data:image/tiff;base64,'+o[k]:o[k];
    const bytes=new Uint8Array(await (await fetch(url)).arrayBuffer());
    const sha=await digest(bytes);
    const path=paths.get(sha)??((mask?'masks/':k==='original'?'originals/':'crops/')+sha+(mask?'.tif':''));
    paths.set(sha,path);files[path]=bytes;
    o[k]={$asset:path,sha,mime:url.slice(5,url.indexOf(';'))};
  });
  files['project.json']=strToU8(JSON.stringify(tree));
  const url=URL.createObjectURL(new Blob([new Uint8Array(zipSync(files,{level:2}))],{type:'application/zip'}));
  download(url,source.name+'.celllab');setTimeout(()=>URL.revokeObjectURL(url),3000);
}
export async function unpack(file:File){
  let size=0;
  const files=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:f=>{
    size+=f.originalSize;
    if(size>512*1024**2)throw Error('解压内容超过 512 MB');
    return true;
  }});
  const tree=JSON.parse(strFromU8(files['project.json']));
  await visit(tree,async(o,k)=>{
    const a=o[k],bytes=files[a.$asset];
    if(!bytes||await digest(bytes)!==a.sha)throw Error('归档缺少图像或校验失败');
    const url=await dataUrl(new Blob([new Uint8Array(bytes)],{type:a.mime}));
    o[k]=k==='label_tiff'?url.split(',')[1]:url;
  });
  return tree;
}
