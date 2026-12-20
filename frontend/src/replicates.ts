import {finalStage,type CellRecord} from './session';

export function summarize(rows:CellRecord[],labels:string[]){
  const groups=new Map<string,Map<string,Map<string,CellRecord[]>>>();
  const sources=new Map<string,string>(),digests=new Set<string>();
  let missing=0,conflict=false;
  for(const s of rows){
    const stage=finalStage(s);
    if(!stage)continue;
    const g=s.group?.trim(),rep=s.replicate?.trim(),digest=s.result?.image_sha256;
    const source=s.field?.sha256||digest;
    if(!g||!rep||!source||!digest){missing++;continue;}
    const key=JSON.stringify([g,rep]);
    if(digests.has(digest)||sources.has(source)&&sources.get(source)!==key)conflict=true;
    sources.set(source,key);digests.add(digest);
    if(!groups.has(g))groups.set(g,new Map());
    const reps=groups.get(g)!;
    if(!reps.has(rep))reps.set(rep,new Map());
    const fields=reps.get(rep)!;
    if(!fields.has(source))fields.set(source,[]);
    fields.get(source)!.push(s);
  }
  const series=Array.from(groups,([name,reps])=>{
    const members=Array.from(reps,([id,fields])=>{
      const cells=Array.from(fields.values()).flat();
      const counts=labels.map(label=>cells.filter(s=>label==='M'?!['G1','S','G2'].includes(finalStage(s)):finalStage(s)===label).length);
      return {id,n:cells.length,fields:fields.size,values:counts.map(n=>n/cells.length*100)};
    });
    const bars=labels.map((label,i)=>{
      const values=members.map(r=>r.values[i]);
      const mean=values.reduce((a,b)=>a+b,0)/values.length;
      const sd=Math.sqrt(values.reduce((s,v)=>s+(v-mean)**2,0)/Math.max(1,values.length-1));
      return {label,values,mean,sd};
    });
    return {name,members,bars};
  });
  return {missing,series,conflict,canTest:!conflict&&!missing&&series.length>1&&series.every(s=>s.members.length>=2)};
}
