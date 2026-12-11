import {test,expect,type Download} from '@playwright/test';
import {readFileSync} from 'node:fs';import {unzipSync,strFromU8} from 'fflate';
async function projectAction(page:any,name:string){const menu=page.locator('.project-menu');if(!await menu.getAttribute('open')){if(!await menu.evaluate((el:HTMLDetailsElement)=>el.open))await menu.locator('summary').click();}await page.getByRole('button',{name,exact:true}).click();}
async function bytes(d:Download){const stream=await d.createReadStream();const parts:Buffer[]=[];for await(const p of stream!)parts.push(p);return Buffer.concat(parts);}
const sample={name:'34551_Ch3.ome.jpg',mimeType:'image/jpeg',buffer:readFileSync('data/examples/34551_Ch3.ome.jpg')};

test('reference conflict, manual review, IndexedDB reload and editable exports',async({page,request})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 expect((await (await request.get('/api/health')).json()).model_version).toMatch(/^0\.3\./);const examples=await (await request.get('/api/samples')).json();let chosen:any;for(const example of [...examples].reverse()){const raw=await (await request.get('/api/samples/'+example.file)).body();const result=await (await request.post('/api/predict',{multipart:{file:{name:example.file,mimeType:'image/jpeg',buffer:raw}}})).json();if(result.prediction&&result.prediction.stage!==example.reference_stage){chosen=example;break;}}expect(chosen).toBeTruthy();await page.goto('/?sample='+chosen.id);await expect(page.locator('.prob-value')).toBeVisible();await expect(page.locator('.reference-conflict')).toContainText('参考 '+chosen.reference_stage);
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await page.screenshot({path:'docs/screenshots/v3-studio/1366x768.png'});await page.setViewportSize({width:1920,height:1080});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await page.screenshot({path:'docs/screenshots/v3-studio/1920x1080.png'});await page.setViewportSize({width:390,height:844});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await page.screenshot({path:'docs/screenshots/v3-studio/390x844.png'});await page.setViewportSize({width:1366,height:768});const predicted=await page.locator('.prediction-title').innerText();await page.locator('.timeline-stages button').filter({hasText:'Metaphase'}).click();expect(await page.locator('.prediction-title').innerText()).toBe(predicted);
 await page.locator('.review-form select').selectOption('Telophase');await page.locator('.review-form textarea').fill('原图存在两个子核，保留末期人工判断');await page.locator('.review-form input[type=checkbox]').check();
 await expect(page.locator('.save-state')).toContainText('已保存到此浏览器');await page.reload();await expect(page.locator('.review-form select')).toHaveValue('Telophase');await expect(page.locator('.review-form textarea')).toHaveValue('原图存在两个子核，保留末期人工判断');await expect(page.locator('.reference-conflict')).toBeVisible();
 await page.getByRole('button',{name:'导出',exact:true}).click();await page.locator('.inspector-content select').first().selectOption('#ffffff');await page.locator('.inspector-content input[type=checkbox]').check();const svgEvent=page.waitForEvent('download');await page.getByRole('button',{name:'导出矢量 SVG',exact:true}).click();const svg=(await bytes(await svgEvent)).toString();expect(svg).toContain('<path');expect(svg).toContain('#273648');expect(svg).not.toContain('data:image/png');
 const pngEvent=page.waitForEvent('download');await page.getByRole('button',{name:'导出 PNG',exact:true}).click();const png=await bytes(await pngEvent);expect(png.readUInt32BE(16)).toBe(1920);
 await page.getByRole('button',{name:'原图与轮廓',exact:true}).click();await expect(page.getByRole('button',{name:'导出 PNG',exact:true})).toBeDisabled();expect(errors).toEqual([]);
});

test('batch survives recognition workspace, history and project export/import; full report includes all evidence',async({page})=>{
 await page.goto('/');await page.getByRole('link',{name:/分析与评估/}).click();await page.locator('.analysis-page input[type=file]').setInputFiles([sample,{name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('invalid')}]);await expect(page.locator('.batch-toolbar')).toContainText('2 / 2');await expect(page.locator('.batch-cell')).toHaveCount(2);
 await page.locator('.batch-cell').first().click();await expect(page.locator('.prediction-title')).toContainText('G1');await page.getByRole('link',{name:/分析与评估/}).click();await expect(page.locator('.batch-cell')).toHaveCount(2);
 await page.goBack();await expect(page).toHaveURL(/#\/studio$/);await expect(page.locator('.workspace:visible')).toHaveCount(1);await page.goForward();await expect(page.locator('.analysis-page:visible')).toHaveCount(1);
 const csvEvent=page.waitForEvent('download');await page.getByRole('button',{name:'导出 CSV',exact:true}).click();const csv=(await bytes(await csvEvent)).toString();expect(csv).toContain('glcm_correlation');expect(csv).toContain('p_Telophase');expect(csv).toContain('image_sha256');
 const zipEvent=page.waitForEvent('download');await projectAction(page,'导出完整结果包');const zip=unzipSync(await bytes(await zipEvent));expect(zip['features-and-predictions.csv']).toBeTruthy();const data=JSON.parse(strFromU8(zip['project.cellcycle.json']));expect(data.samples).toHaveLength(2);expect(data.samples[0].result.image_sha256).toHaveLength(64);
 const projectEvent=page.waitForEvent('download');await projectAction(page,'保存项目文件');const project=await bytes(await projectEvent);page.once('dialog',d=>d.accept());await projectAction(page,'新建项目');await expect(page.locator('.batch-cell')).toHaveCount(0);await page.locator('.topbar input[type=file]').setInputFiles({name:'restore.cellcycle.json',mimeType:'application/json',buffer:project});await expect(page.locator('.batch-cell')).toHaveCount(2);
 await page.getByRole('button',{name:'模型评价',exact:true}).click();await expect(page.locator('.calibration-report')).toContainText('ECE');await page.locator('.evaluation-toolbar select').selectOption({label:'Random Forest'});await expect(page.locator('.evaluation-grid .chart-panel').nth(2)).toContainText('Random Forest');
});

test('manual polygon remeasures real image and preserves source hash and model prediction history',async({page})=>{
 await page.goto('/?sample=34551');await expect(page.locator('.prob-value')).toBeVisible();await page.getByRole('button',{name:'原图与轮廓',exact:true}).click();await page.locator('.original-host summary').click();await page.getByRole('button',{name:'点选轮廓顶点',exact:true}).click();const svg=page.locator('.original-host .evidence-image svg');const box=await svg.boundingBox();for(const [x,y] of [[.3,.3],[.7,.3],[.7,.7],[.3,.7]])await svg.click({position:{x:box!.width*x,y:box!.height*y}});
 const response=page.waitForResponse(r=>r.url().endsWith('/api/predict')&&r.request().method()==='POST');await page.getByRole('button',{name:'应用轮廓',exact:true}).click();const measured=await(await response).json();expect(measured.segmentation.method).toBe('manual polygon');expect(measured.prediction.accepted).toBe(false);expect(measured.image_sha256).toHaveLength(64);const projectEvent=page.waitForEvent('download');await projectAction(page,'保存项目文件');const project=JSON.parse((await bytes(await projectEvent)).toString());expect(project.samples[0].history).toHaveLength(1);expect(project.samples[0].history[0].result.segmentation.method).toBe('Otsu');expect(measured.quality.warnings.join(' ')).toContain('人工调整');
 const rerunResponse=page.waitForResponse(r=>r.url().endsWith('/api/predict')&&r.request().method()==='POST');await page.getByRole('button',{name:'使用当前模型重新分析',exact:true}).click();const rerun=await(await rerunResponse).json();expect(rerun.model_info.version).toBe((await(await page.request.get('/api/health')).json()).model_version);expect(rerun.image_sha256).toBe(measured.image_sha256);expect(rerun.segmentation.method).toBe('manual polygon');await page.getByRole('spinbutton',{name:'空间标定',exact:true}).fill('0.2');await page.getByRole('button',{name:'分析',exact:true}).click();await expect(page.locator('.calibrated-size')).toContainText('μm²');
});

test('all mitochondria stay inside stage envelope and display changes reuse geometry',async({page})=>{
 await page.goto('/?stage=Telophase#atlas');await expect(page.locator('.webgl-host canvas')).toBeVisible();
 const geometry=await page.evaluate(async()=>{const T=await import('/node_modules/three/build/three.module.js' as any);const {buildCell,cellContains,dispose}=await import('/src/renderer/cell.ts' as any);const {defaultLayers}=await import('/src/renderer/stages.ts' as any);const result:any[]=[];for(const stage of ['G1','S','G2','Prophase','Metaphase','Anaphase','Telophase']){const root=buildCell({stage,layers:defaultLayers(),membrane:.16,nucleus:.13,rotate:false,motion:false,labels:false,fluorescent:false,scale:1,aspect:1,orientation:0,highlight:''});root.updateMatrixWorld(true);let outside=0,total=0;root.userData.groups.mitochondria.traverse((mesh:any)=>{if(!mesh.isMesh)return;const p=mesh.geometry.attributes.position;for(let i=0;i<p.count;i++){const v=new T.Vector3().fromBufferAttribute(p,i);mesh.localToWorld(v);total++;if(!cellContains(v,stage))outside++;}});result.push({stage,outside,total});root.userData.texture.dispose();dispose(root);}return result;});expect(geometry.every(s=>s.total>0&&s.outside===0)).toBe(true);
 const before=await page.locator('.webgl-host').getAttribute('data-geometry-builds');await page.getByRole('button',{name:'图层',exact:true}).click();await page.locator('.range-label input').first().focus();await page.keyboard.press('ArrowRight');expect(await page.locator('.webgl-host').getAttribute('data-geometry-builds')).toBe(before);
 await expect(page.getByRole('link',{name:/Cell Atlas/})).toHaveCount(0);await page.locator('.timeline-stages button').filter({hasText:'Metaphase'}).click();await page.getByRole('button',{name:'2D 细胞插图',exact:true}).click();await expect(page.locator('.cell-illustration')).toHaveAttribute('aria-label','Metaphase 生物学示意图');
});

test('mobile controls and offline schematic previews remain accessible',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.route('**/api/**',r=>r.abort());await page.goto('/#atlas');await expect(page.locator('.service')).toContainText('离线 · 可预览示意');await page.locator('.timeline-stages button').filter({hasText:'Telophase'}).click();await expect(page.locator('.timeline-stages button.active')).toContainText('Telophase');await page.getByRole('button',{name:'参数与图层',exact:true}).click();await expect(page.locator('.inspector')).toBeVisible();await page.getByRole('button',{name:'关闭参数面板'}).click();await page.getByRole('link',{name:/细胞识别/}).click();await page.getByRole('button',{name:'展开样本库',exact:true}).click();const choose=page.waitForEvent('filechooser');await page.getByRole('button',{name:'导入单细胞图像',exact:true}).click();expect((await choose).isMultiple()).toBe(false);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight)).toBe(true);
});

test('cancelled batch can retry and two real samples can be compared',async({page})=>{
 await page.goto('/');await page.getByRole('link',{name:/分析与评估/}).click();
 await page.route('**/api/predict',async route=>{await new Promise(r=>setTimeout(r,800));await route.continue().catch(()=>{});});
 await page.locator('.analysis-page input[type=file]').setInputFiles([sample,{...sample,name:'second.jpg'}]);
 await page.getByRole('button',{name:'取消剩余任务',exact:true}).click();await expect(page.getByRole('button',{name:'重试失败样本',exact:true})).toBeVisible();await page.unroute('**/api/predict');await page.getByRole('button',{name:'重试失败样本',exact:true}).click();await expect(page.locator('.batch-toolbar')).toContainText('2 / 2');await expect(page.locator('.batch-cell')).toHaveCount(2);await expect(page.locator('.batch-cell').first()).toContainText('G1');
 await page.locator('.compare-check input').nth(0).check();await page.locator('.compare-check input').nth(1).check();await page.getByRole('button',{name:'比较所选两个样本',exact:true}).click();await expect(page.locator('.sample-comparison>div')).toHaveCount(2);await expect(page.locator('.sample-comparison')).toContainText('area_px2');
});

test('canvas controls offer clear camera views, render modes and reversible presentation',async({page})=>{
 await page.goto('/');await expect(page.locator('.start-guide')).toBeVisible();await page.getByRole('button',{name:'G1 样本',exact:true}).click();await expect(page.locator('.prob-value')).toBeVisible();await expect(page.locator('.start-guide')).toHaveCount(0);
 await page.getByRole('combobox',{name:'模型视角',exact:true}).selectOption('side');await page.getByRole('button',{name:'适合画布',exact:true}).click();await page.getByRole('button',{name:'放大模型',exact:true}).click();await page.locator('.render-mode-switch').getByRole('button',{name:'模拟荧光',exact:true}).click();await expect(page.locator('.render-mode-switch button.active')).toContainText('模拟荧光');
 await page.getByRole('button',{name:'聚焦示意图',exact:true}).click();await expect(page.locator('.workspace')).toHaveClass(/presentation-mode/);await expect(page.locator('.inspector')).toBeHidden();await page.keyboard.press('Escape');await expect(page.locator('.inspector')).toBeVisible();
 const prediction=await page.locator('.prediction-title').innerText();await page.locator('.timeline-stages button').filter({hasText:'Anaphase'}).click();await expect(page.locator('.preview-stage')).toContainText('其他阶段示意预览');expect(await page.locator('.prediction-title').innerText()).toBe(prediction);await page.getByRole('button',{name:'2D 细胞插图',exact:true}).click();await expect(page.locator('.cell-illustration')).toHaveCount(1);await page.getByRole('button',{name:/返回模型预测/}).click();await expect(page.locator('.preview-stage')).toContainText('预测对应示意');await page.getByRole('button',{name:'3D 细胞示意',exact:true}).click();await expect(page.locator('.stage-comparison')).toHaveCount(0);await expect(page.locator('.webgl-host canvas')).toBeVisible();
});


test('fluorescence predicts held-out examples and uploads independently of the brightfield project', async ({ page, request }) => {
  await page.goto('/?sample=34551');
  await expect(page.locator('.prob-value')).toBeVisible();
  const brightfieldStage = await page.locator('.prediction-title').textContent();
  await page.getByRole('link', { name: /荧光识别/ }).click();
  await expect(page.locator('.service')).toContainText('荧光模型已加载');
  await expect(page.getByRole('heading', { name: '荧光识别', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '分析示例' })).toBeEnabled();
  const telophase = await page.getByRole('option', { name: /末期/ }).getAttribute('value');
  await page.getByLabel('BBBC048 测试集示例').selectOption(telophase!);
  const predictionResponse = page.waitForResponse(response => response.url().endsWith('/api/fluorescence/predict'));
  await page.getByRole('button', { name: '分析示例' }).click();
  const result = await (await predictionResponse).json();
  expect(result.model_version).toBe('fl-1.0.0');
  expect(Object.values(result.prediction.probabilities).reduce((a: number, b) => a + Number(b), 0)).toBeCloseTo(1);
  await expect(page.locator('.fl-reference')).toContainText('Telophase');
  await expect(page.getByRole('list', { name: '七阶段模型概率' }).locator('li')).toHaveCount(7);
  await expect(page.locator('.fl-schematic svg')).toBeVisible();
  await expect(page.locator('.fl-image polygon').first()).toBeVisible();
  await page.getByRole('checkbox', { name: '显示轮廓' }).uncheck();
  await expect(page.locator('.fl-image polygon')).toHaveCount(0);

  await page.getByLabel('荧光图像文件').setInputFiles(sample);
  await expect(page.getByRole('alert')).toContainText('通道不符');
  await expect(page.locator('.fl-prediction-stage')).toHaveCount(0);
  const valid = await request.get('/api/fluorescence/samples/' + result.sample_id);
  await page.getByLabel('荧光图像文件').setInputFiles({
    name: 'upload.jpg', mimeType: 'image/jpeg', buffer: await valid.body(),
  });
  await expect(page.locator('.fl-image-caption')).toContainText('upload.jpg');
  await expect(page.locator('.fl-reference')).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.querySelector('.fluorescence-workbench')!.scrollWidth <= innerWidth)).toBe(true);

  await page.getByRole('link', { name: /细胞识别/ }).click();
  await expect(page.locator('.prediction-title')).toHaveText(brightfieldStage!);
  await page.goBack();
  await expect(page.locator('.fl-image-caption')).toContainText('upload.jpg');
  await page.reload();
  await expect(page.getByRole('button', { name: '分析示例' })).toBeEnabled();
});


test('training overview is read only and model selection preserves deployed inference',async({page})=>{
 const requests:string[]=[];page.on('request',r=>{if(r.method()==='POST')requests.push(r.url());});
 await page.goto('/#/training');await expect(page.getByRole('heading',{name:'模型训练',exact:true})).toBeVisible();await expect(page.locator('.training-development')).toContainText('正在开发中');await expect(page.locator('.training-model-status')).toContainText('当前识别使用');
 await page.screenshot({path:'docs/screenshots/model-training/1366x768.png'});await page.setViewportSize({width:1920,height:1080});await page.screenshot({path:'docs/screenshots/model-training/1920x1080.png'});await page.setViewportSize({width:390,height:844});await page.screenshot({path:'docs/screenshots/model-training/390x844.png'});await page.setViewportSize({width:1366,height:768});
 const catalog=await(await page.request.get('/api/model-catalog')).json();const deployment=await page.locator('.training-deployment').innerText();await expect(page.locator('.training-data').first()).toContainText(catalog.models[0].dataset.training_count.toLocaleString());await expect(page.locator('.training-metrics')).toContainText((catalog.models[0].metrics.accuracy*100).toFixed(2)+'%');
 await page.getByRole('combobox',{name:'查看模型',exact:true}).selectOption('random-forest-reference');await expect(page.locator('.training-model-status')).toContainText('对照');await page.screenshot({path:'docs/screenshots/model-training/forest.png'});await expect(page.locator('.training-data').first()).toContainText(catalog.models[1].dataset.training_count.toLocaleString());expect(await page.locator('.training-deployment').innerText()).toBe(deployment);
 await page.getByRole('combobox',{name:'查看模型',exact:true}).selectOption('brightfield-planned');await expect(page.locator('.training-model-status')).toContainText('待开发');await page.screenshot({path:'docs/screenshots/model-training/planned.png'});await expect(page.locator('.training-model')).toContainText('尚无训练或评价结果');await expect(page.locator('.training-metrics')).toHaveCount(0);await expect(page.locator('.training-page input[type=file]')).toHaveCount(0);expect(requests).toEqual([]);
 await page.getByRole('combobox',{name:'查看模型',exact:true}).selectOption('brightfield-current');await page.getByRole('link',{name:'查看完整模型评价',exact:true}).click();await expect(page.locator('.evaluation-toolbar')).toBeVisible();await page.getByRole('link',{name:/模型训练/}).click();await page.setViewportSize({width:390,height:844});await expect(page.getByRole('combobox',{name:'查看模型',exact:true})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('training overview exposes a retry when model metadata cannot load',async({page})=>{
 await page.route('**/api/model-catalog',route=>route.abort());await page.goto('/#/training');await expect(page.getByRole('heading',{name:'模型资料暂时无法读取',exact:true})).toBeVisible();await expect(page.locator('.training-metrics')).toHaveCount(0);await page.unroute('**/api/model-catalog');await page.getByRole('button',{name:'重新读取资料',exact:true}).click();await expect(page.locator('.training-model-status')).toContainText('当前识别使用');
});
