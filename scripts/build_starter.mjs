// Maintainers only. Run from the repository root with Node 24 and the local API running.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fluorescenceResult } from '../frontend/src/imaging.ts';
import { stages } from '../frontend/src/types.ts';

const port = Number(process.argv[2] ?? 8011);
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const bright = read('data/examples.json');
const fluor = read('data/fluorescence-examples/index.json');
const focus = '32898';
const created = new Date().toISOString();
const samples = [];
for (const {id,reference_stage:reference} of bright) {
  const pair = fluor.find(item=>item.id===id);
  if (!/^\d+$/.test(id) || pair?.reference_stage!==reference || !stages.includes(reference))
    throw Error('Unmatched BBBC048 label for '+id);
  for(const ch of [3,4]){
    const name = id+'_Ch'+ch+'.ome.jpg';
    const modality = ch===3?'brightfield':'fluorescence';
    const bytes = readFileSync('data/'+(ch===3?'examples':'fluorescence-examples')+'/'+name);
    const form = new FormData();
    form.append('file',new Blob([bytes],{type:'image/jpeg'}),name);
    const url = 'http://127.0.0.1:'+port+'/api/'+(ch===3?'predict':'fluorescence/predict');
    const response = await fetch(url,{method:'POST',body:form});
    if(!response.ok)throw Error(name+' '+response.status);
    const raw = await response.json();
    const result = ch===3?raw:fluorescenceResult(raw);
    if(!result.prediction || result.image_sha256!==createHash('sha256').update(bytes).digest('hex'))
      throw Error('Prediction or image hash missing for '+name);
    samples.push({
      id:'bbbc048-'+id+'-'+ch, name, modality, exampleId:id, pairId:'bbbc048-'+id,
      image:'data:image/jpeg;base64,'+bytes.toString('base64'), result, reference,
      error:null, checked:false, reviewed:false, manualStage:'', notes:'', pixelSize:null,
      created, referenceAdopted:id!==focus
    });
  }
}
if(new Set(samples.map(s=>s.pairId)).size!==20 || samples.length!==40 ||
   stages.some(k=>!samples.some(s=>s.reference===k && s.referenceAdopted)))
  throw Error('Expected 20 pairs covering all seven stages');
const project = {
  version:2, name:'BBBC048 · 双通道周期示例', updated:created,
  activeId:'bbbc048-'+focus+'-3', fluorescenceActiveId:'bbbc048-'+focus+'-4',
  batchIds:samples.map(s=>s.id), samples,
  settings:{starter:'BBBC048', source:'Andrew Filby · https://bbbc.broadinstitute.org/BBBC048',
    license:'CC BY-NC-SA 3.0 · https://creativecommons.org/licenses/by-nc-sa/3.0/'}
};
writeFileSync('frontend/src/assets/BBBC048.cellcycle.json',JSON.stringify(project,null,2)+'\n');
console.log('Prepared',samples.length,'images. Review exercise:',samples.filter(s=>!s.referenceAdopted)
  .map(s=>[s.name,s.reference,s.result.prediction.stage,s.result.model_info.version]));
