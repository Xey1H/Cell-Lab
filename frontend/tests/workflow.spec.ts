import {test,expect,type Download} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {cell,importSingle,importCells} from './images';import {unzipSync,strFromU8} from 'fflate';
async function projectAction(page:any,name:string){const menu=page.locator('.project-menu');if(!await menu.getAttribute('open')){if(!await menu.evaluate((el:HTMLDetailsElement)=>el.open))await menu.locator(':scope > summary').click();}if(name==='仅导出项目 JSON')await menu.locator('.legacy-export > summary').click();await menu.getByRole('button',{name,exact:true}).click();}
async function bytes(d:Download){const stream=await d.createReadStream();const parts:Buffer[]=[];for await(const p of stream!)parts.push(p);return Buffer.concat(parts);}
const sample={name:'34551_Ch3.ome.jpg',mimeType:'image/jpeg',buffer:readFileSync(cell(34551))};

test('empty original view and mobile tools stay usable after previewing a stage', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('/#/studio');
  const repo = page.locator('.project-actions .repo-link');
  await expect(repo).toBeVisible();
  await expect(repo).toHaveAttribute('href','https://github.com/Xey1H/Cell-Lab');
  await expect(repo).toHaveAttribute('target','_blank');
  await expect(page.getByRole('button',{name:'重置视角',exact:true})).toHaveCount(0);
  await expect(page.locator('.inspector')).toHaveCount(0);
  await page.locator('.timeline-stages button').filter({hasText:'Metaphase'}).click();
  await expect(page.getByRole('group',{name:'三维视角方向'})).toBeVisible();
  await page.getByText('观察工具',{exact:true}).click();
  await expect(page.getByRole('button',{name:'重置视角',exact:true})).toBeVisible();
  const toolbar = (await page.locator('.studio-toolbar').boundingBox())!;
  const scene = (await page.locator('.studio-scene').boundingBox())!;
  expect(scene.y).toBeGreaterThanOrEqual(toolbar.y + toolbar.height - 1);
  await page.getByRole('button',{name:'原图与轮廓',exact:true}).click();
  await expect(page.getByRole('heading',{name:'暂无原图与轮廓'})).toBeVisible();
  await expect(page.locator('.studio-empty').getByRole('button',{name:'导入单细胞图像'})).toBeEnabled();
  await expect(page.getByRole('group',{name:'三维视角方向'})).toHaveCount(0);
  await page.getByRole('button',{name:'2D 示意',exact:true}).click();
  await expect(page.locator('.studio-scene svg')).toBeVisible();
  await expect(page.getByRole('button',{name:'重置视角',exact:true})).toHaveCount(0);
});

test('selects imported library samples, renames the project and safely deletes one sample', async ({page}) => {
  await importSingle(page,34551);
  await expect(page.locator('.prob-value')).toBeVisible();
  const example = page.locator('.recent-row').getByRole('button',{name:/34551_Ch3/}).first();
  await example.click();
  await example.click();
  await expect(page.locator('.recent-row')).toHaveCount(1);
  await projectAction(page,'重命名项目');
  await page.getByRole('textbox',{name:'项目名称'}).fill('双通道复核');
  await page.getByRole('button',{name:'保存名称'}).click();
  await expect(page.locator('.project-menu-title')).toContainText('双通道复核');
  await page.locator('.project-menu > summary').click();
  const remove = page.locator('.recent-row').getByRole('button',{name:/删除样本/});
  await remove.click();
  await page.getByRole('dialog').getByRole('button',{name:'取消'}).click();
  await expect(page.locator('.recent-row')).toHaveCount(1);
  await remove.click();
  await page.getByRole('dialog').getByRole('button',{name:'删除样本',exact:true}).click();
  await expect(page.locator('.recent-row')).toHaveCount(0);
  await expect(page.locator('.studio-empty')).toBeVisible();
  await expect(page.locator('.project-menu-title .save-state')).toContainText('已保存到此浏览器');
  await page.reload();
  await page.locator('.project-menu > summary').click();
  await expect(page.locator('.project-menu-title')).toContainText('双通道复核');
});

test('batch drag and drop accepts files, chart filters results, review tab is exclusive', async ({page}) => {
  await page.goto('/#/analysis');
  await expect(page.getByRole('heading',{name:'批量与统计'})).toBeVisible();
  await expect(page.getByLabel('筛选批量结果')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'导出 CSV'})).toHaveCount(0);
  const dataTransfer = await page.evaluateHandle(({name, mimeType, bytes}) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array(bytes)],name,{type:mimeType}));
    return transfer;
  }, {name:sample.name,mimeType:sample.mimeType,bytes:[...sample.buffer]});
  const pane = page.locator('.analysis-page');
  await pane.dispatchEvent('dragenter',{dataTransfer});
  await expect(pane.locator('.file-drop-overlay')).toBeVisible();
  await pane.dispatchEvent('drop',{dataTransfer});
  await expect(pane.locator('.file-drop-overlay')).toHaveCount(0);
  await expect(page.locator('.batch-cell')).toContainText('G1');
  const distribution = page.locator('.chart-panel').filter({hasText:'预测周期分布'});
  await distribution.locator('path[fill="#38bdf8"]').first().click();
  const filter = page.getByRole('combobox',{name:'筛选批量结果'});
  await expect(filter).toHaveValue('G1');
  const batch = page.getByRole('button',{name:'批量列表',exact:true});
  const review = page.getByRole('button',{name:'审核队列',exact:true});
  await review.click();
  await expect(batch).toHaveAttribute('aria-pressed','false');
  await expect(review).toHaveAttribute('aria-pressed','true');
  await batch.click();
  await expect(filter).toHaveValue('all');
  await expect(review).toHaveAttribute('aria-pressed','false');
});

test('manual review of discrepant prediction, IndexedDB reload and editable exports',async({page,request})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await importSingle(page,32898);
 await expect(page.locator('.prediction-title')).toContainText('G2');
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await page.screenshot({path:'frontend/test-results/visual-workflow/v3-studio/1366x768.png'});await page.setViewportSize({width:1920,height:1080});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await page.screenshot({path:'frontend/test-results/visual-workflow/v3-studio/1920x1080.png'});await page.setViewportSize({width:390,height:844});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await page.screenshot({path:'frontend/test-results/visual-workflow/v3-studio/390x844.png'});await page.setViewportSize({width:1366,height:768});const predicted=await page.locator('.prediction-title').innerText();await page.locator('.timeline-stages button').filter({hasText:'Metaphase'}).click();expect(await page.locator('.prediction-title').innerText()).toBe(predicted);
 const review=page.locator('.review-form');
 await expect(review.getByRole('checkbox')).toHaveCount(0);
 await expect(review.getByRole('button',{name:'确认预测',exact:true})).toBeEnabled();
 await expect(review.locator('.pending-decisions button')).toHaveText(['确认预测','排除样本','无法判断']);
 await expect(page.locator('.review-alert button')).toHaveCount(0);
 await expect(page.getByText('查看复核依据',{exact:true})).toHaveCount(0);
 await expect(page.locator('.inspector .biology')).toHaveCount(0);
 await expect(page.locator('.model-refresh')).toBeHidden();
 const alertReason=await page.locator('.review-alert small').innerText();
 const applicability=page.locator('.applicability-details');
 await applicability.locator('summary').click();
 const reasons=await applicability.locator('li').allTextContents();
 expect(reasons).toEqual([...new Set(reasons)]);
 expect(reasons).not.toContain(alertReason);
 await applicability.locator('summary').click();
 await expect(page.locator('.candidate-group details summary')).toHaveText(['完整七阶段概率','单样本预测依据 · TreeSHAP']);
 const granularity=page.getByRole('group',{name:'阶段粒度'});
 await expect(granularity.getByRole('button',{name:'七阶段'})).toHaveAttribute('aria-pressed','true');
 await granularity.getByRole('button',{name:'四阶段'}).click();
 await expect(granularity.getByRole('button',{name:'四阶段'})).toHaveAttribute('aria-pressed','true');
 await granularity.getByRole('button',{name:'七阶段'}).click();
 expect(await page.locator('.prediction-title').innerText()).toBe(predicted);
 await page.getByLabel('人工阶段标签').selectOption('Telophase');
 await expect(review.locator('.review-more textarea')).toBeHidden();
 await review.locator('.review-more summary').click();
 await review.locator('textarea').fill('原图存在两个子核，保留末期人工判断');
 await review.getByRole('button',{name:'采用 Telophase',exact:true}).click();
 await expect(page.locator('.project-menu-title .save-state')).toContainText('已保存到此浏览器');
 await page.reload();
 await expect(page.getByLabel('人工阶段标签')).toHaveValue('Telophase');
 await expect(review.locator('.review-more summary')).toContainText('已填备注');
 await expect(review.locator('.review-more textarea')).toBeHidden();
 await review.locator('.review-more summary').click();
 await expect(review.locator('textarea')).toHaveValue('原图存在两个子核，保留末期人工判断');
 const reviewedProject=page.waitForEvent('download');
 await projectAction(page,'仅导出项目 JSON');
 const reviewed=JSON.parse((await bytes(await reviewedProject)).toString()).samples[0];
 expect(reviewed).toMatchObject({checked:true,reviewed:true,manualStage:'Telophase',notes:'原图存在两个子核，保留末期人工判断'});
 await page.getByRole('button',{name:'导出',exact:true}).click();await page.locator('.inspector-content select').first().selectOption('#ffffff');await page.locator('.inspector-content input[type=checkbox]').check();const svgEvent=page.waitForEvent('download');await page.getByRole('button',{name:'导出矢量 SVG',exact:true}).click();const svg=(await bytes(await svgEvent)).toString();expect(svg).toContain('<path');expect(svg).toContain('#273648');expect(svg).not.toContain('data:image/png');
 const pngEvent=page.waitForEvent('download');await page.getByRole('button',{name:'导出 PNG',exact:true}).click();const png=await bytes(await pngEvent);expect(png.readUInt32BE(16)).toBe(1920);
 await page.getByRole('button',{name:'原图与轮廓',exact:true}).click();await expect(page.getByRole('button',{name:'导出 PNG',exact:true})).toBeDisabled();expect(errors).toEqual([]);
});

test('batch survives recognition workspace, history and project export/import; full report includes all evidence',async({page})=>{
 await page.goto('/');await page.locator('.topbar nav').getByRole('link',{name:/批量与统计/}).click();await page.locator('.analysis-page input[type=file]').setInputFiles([sample,{name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('invalid')}]);await expect(page.locator('.batch-toolbar')).toContainText('2 / 2');await expect(page.locator('.batch-cell')).toHaveCount(2);
 await page.locator('.batch-cell').first().click();await expect(page.locator('.prediction-title')).toContainText('G1');await page.locator('.topbar nav').getByRole('link',{name:/批量与统计/}).click();await expect(page.locator('.batch-cell')).toHaveCount(2);
 await page.goBack();await expect(page).toHaveURL(/#\/studio$/);await expect(page.locator('.workspace:visible')).toHaveCount(1);await page.goForward();await expect(page.locator('.analysis-page:visible')).toHaveCount(1);
 const csvEvent=page.waitForEvent('download');await page.getByRole('button',{name:'导出 CSV',exact:true}).click();const csv=(await bytes(await csvEvent)).toString();expect(csv).toContain('glcm_correlation');expect(csv).toContain('p_Telophase');expect(csv).toContain('image_sha256');
 const zipEvent=page.waitForEvent('download');await projectAction(page,'导出结果包 (.zip)');const zip=unzipSync(await bytes(await zipEvent));expect(zip['features-and-predictions.csv']).toBeTruthy();const data=JSON.parse(strFromU8(zip['project.cellcycle.json']));expect(data.samples).toHaveLength(2);expect(data.samples[0].result.image_sha256).toHaveLength(64);
 const projectEvent=page.waitForEvent('download');await projectAction(page,'仅导出项目 JSON');const project=await bytes(await projectEvent);await projectAction(page,'新建项目');await page.getByRole('dialog').getByRole('button',{name:'新建项目',exact:true}).click();await expect(page.locator('.batch-cell')).toHaveCount(0);await page.locator('.topbar input[type=file]').setInputFiles({name:'restore.cellcycle.json',mimeType:'application/json',buffer:project});await expect(page.locator('.batch-cell')).toHaveCount(2);
 await page.getByRole('link',{name:'模型与微调'}).click();await page.getByRole('button',{name:'查看完整模型评价'}).click();await expect(page.locator('.calibration-report')).toContainText('ECE');await page.locator('.evaluation-toolbar select').selectOption({label:'Random Forest'});await expect(page.locator('.evaluation-grid .chart-panel').nth(2)).toContainText('Random Forest');
});

test('manual polygon remeasures real image and preserves source hash and model prediction history',async({page})=>{
 await importSingle(page,34551);await expect(page.locator('.prob-value')).toBeVisible();await page.getByRole('button',{name:'原图与轮廓',exact:true}).click();
 const svg=page.locator('.original-host .evidence-image svg');
 await expect(svg.locator('image')).toHaveCSS('image-rendering','pixelated');
 const box=(await svg.boundingBox())!;
 await svg.hover({position:{x:box.width/2,y:box.height/2}});
 await page.mouse.wheel(0,-120);
 await expect(svg).not.toHaveAttribute('viewBox','0 0 66 66');
 const beforePan=await svg.getAttribute('viewBox');
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
 await page.mouse.down();await page.mouse.move(box.x+box.width/2+20,box.y+box.height/2,{steps:4});await page.mouse.up();
 await expect(svg).not.toHaveAttribute('viewBox',beforePan!);
 await page.getByRole('button',{name:'重置原图视野',exact:true}).click();
 await page.locator('.original-host summary').click();
 const manual=page.getByRole('checkbox',{name:'手动阈值'});
 await manual.check();
 await expect(svg.locator('image')).toHaveCount(2);
 const oldPreview=await svg.locator('image').last().getAttribute('href');
 await page.getByRole('slider',{name:'分割阈值'}).evaluate((slider:HTMLInputElement)=>{
   slider.value='.91';slider.dispatchEvent(new Event('input',{bubbles:true}));
 });
 await expect(svg.locator('image').last()).not.toHaveAttribute('href',oldPreview!);
 await manual.uncheck();
 await page.getByRole('button',{name:'点选轮廓顶点',exact:true}).click();
 for(const [x,y] of [[.3,.3],[.7,.3],[.7,.7],[.3,.7]])await svg.click({position:{x:box.width*x,y:box.height*y}});
 await page.getByRole('button',{name:'闭合',exact:true}).click();
 const vertex=svg.locator('[data-vertex="0"]');
 const beforeVertex=await vertex.getAttribute('cx');
 const handle=(await vertex.boundingBox())!;
 await page.mouse.move(handle.x+handle.width/2,handle.y+handle.height/2);
 await page.mouse.down();await page.mouse.move(handle.x+handle.width/2+8,handle.y+handle.height/2,{steps:3});await page.mouse.up();
 await expect(vertex).not.toHaveAttribute('cx',beforeVertex!);
 const response=page.waitForResponse(r=>r.url().endsWith('/api/predict')&&r.request().method()==='POST');await page.getByRole('button',{name:'应用轮廓',exact:true}).click();const measured=await(await response).json();expect(measured.segmentation.method).toBe('manual polygon');expect(measured.prediction.accepted).toBe(false);expect(measured.image_sha256).toHaveLength(64);const projectEvent=page.waitForEvent('download');await projectAction(page,'仅导出项目 JSON');const project=JSON.parse((await bytes(await projectEvent)).toString());expect(project.samples[0].history).toHaveLength(1);expect(project.samples[0].history[0].result.segmentation.method).toBe('Otsu');expect(measured.quality.warnings.join(' ')).toContain('人工调整');
 await page.locator('.applicability-details summary').click();
 await page.route('**/api/predict',route=>route.fulfill({status:503,json:{error:{message:'测试：重新分析暂时失败'}}}),{times:1});
 await page.getByRole('button',{name:'使用当前模型重新分析',exact:true}).click();
 await expect(page.locator('.review-alert')).toContainText('样本处理失败');
 await page.locator('.applicability-details summary').click();
 await expect(page.locator('.applicability-details li')).toContainText(['测试：重新分析暂时失败']);
 const rerunResponse=page.waitForResponse(r=>r.url().endsWith('/api/predict')&&r.request().method()==='POST');await page.getByRole('button',{name:'使用当前模型重新分析',exact:true}).click();const rerun=await(await rerunResponse).json();expect(rerun.model_info.version).toBe((await(await page.request.get('/api/health')).json()).model_version);expect(rerun.image_sha256).toBe(measured.image_sha256);expect(rerun.segmentation.method).toBe('manual polygon');await page.getByRole('spinbutton',{name:'空间标定',exact:true}).fill('0.2');await page.getByRole('button',{name:'分析',exact:true}).click();await expect(page.locator('.calibrated-size')).toContainText('μm²');
});

test('all mitochondria stay inside stage envelope and display changes reuse geometry',async({page})=>{
 await page.goto('/?stage=Telophase#atlas');await expect(page.locator('.webgl-host canvas')).toBeVisible();
 const geometry=await page.evaluate(async()=>{const T=await import('/node_modules/three/build/three.module.js' as any);const {buildCell,cellContains,dispose}=await import('/src/renderer/cell.ts' as any);const {defaultLayers}=await import('/src/renderer/stages.ts' as any);const result:any[]=[];for(const stage of ['G1','S','G2','Prophase','Metaphase','Anaphase','Telophase']){const root=buildCell({stage,layers:defaultLayers(),membrane:.16,nucleus:.13,rotate:false,motion:false,labels:false,fluorescent:false,scale:1,aspect:1,orientation:0,highlight:''});root.updateMatrixWorld(true);let outside=0,total=0;root.userData.groups.mitochondria.traverse((mesh:any)=>{if(!mesh.isMesh)return;const p=mesh.geometry.attributes.position;for(let i=0;i<p.count;i++){const v=new T.Vector3().fromBufferAttribute(p,i);mesh.localToWorld(v);total++;if(!cellContains(v,stage))outside++;}});result.push({stage,outside,total});root.userData.texture.dispose();dispose(root);}return result;});expect(geometry.every(s=>s.total>0&&s.outside===0)).toBe(true);
 const before=await page.locator('.webgl-host').getAttribute('data-geometry-builds');await page.getByRole('button',{name:'图层',exact:true}).click();await page.locator('.range-label input').first().focus();await page.keyboard.press('ArrowRight');expect(await page.locator('.webgl-host').getAttribute('data-geometry-builds')).toBe(before);
 await expect(page.getByRole('link',{name:/Cell Atlas/})).toHaveCount(0);await page.locator('.timeline-stages button').filter({hasText:'Metaphase'}).click();await page.getByRole('button',{name:'2D 示意',exact:true}).click();await expect(page.locator('.cell-illustration')).toHaveAttribute('aria-label','Metaphase 生物学示意图');
});

test('mobile controls and offline schematic previews remain accessible',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.route('**/api/**',r=>r.abort());await page.goto('/#atlas');await expect(page.locator('.service')).toContainText('离线 · 可预览示意');await expect(page.locator('.service span')).toBeVisible();await expect(page.locator('.service')).toHaveAttribute('aria-label',/离线/);await page.locator('.timeline-stages button').filter({hasText:'Telophase'}).click();await expect(page.locator('.timeline-stages button.active')).toContainText('Telophase');await page.getByRole('button',{name:'参数与图层',exact:true}).click();await expect(page.locator('.inspector')).toBeVisible();await page.getByRole('button',{name:'关闭参数面板'}).click();await page.locator('.topbar nav').getByRole('link',{name:/单细胞工作台/}).click();await page.getByRole('button',{name:'展开样本库',exact:true}).click();const choose=page.waitForEvent('filechooser');await page.getByRole('button',{name:'导入单细胞图像',exact:true}).click();expect((await choose).isMultiple()).toBe(false);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight)).toBe(true);
});

test('cancelled batch can retry and two real samples can be compared',async({page})=>{
 await page.goto('/');await page.locator('.topbar nav').getByRole('link',{name:/批量与统计/}).click();
 await page.route('**/api/predict',async route=>{await new Promise(r=>setTimeout(r,800));await route.continue().catch(()=>{});});
 await page.locator('.analysis-page input[type=file]').setInputFiles([sample,{...sample,name:'second.jpg'}]);
 await page.getByRole('button',{name:'取消剩余任务',exact:true}).click();await expect(page.getByRole('button',{name:'重试失败样本',exact:true})).toBeVisible();await page.unroute('**/api/predict');await page.getByRole('button',{name:'重试失败样本',exact:true}).click();await expect(page.locator('.batch-toolbar')).toContainText('2 / 2');await expect(page.locator('.batch-cell')).toHaveCount(2);await expect(page.locator('.batch-cell').first()).toContainText('G1');
 await page.locator('.compare-check input').nth(0).check();await page.locator('.compare-check input').nth(1).check();await page.getByRole('button',{name:'比较所选两个样本',exact:true}).click();await expect(page.locator('.sample-comparison>div')).toHaveCount(3);await expect(page.locator('.sample-comparison')).toContainText('面积');await expect(page.locator('.comparison-delta')).toContainText('0.000');
});

test('canvas controls offer clear camera views, render modes and reversible presentation',async({page})=>{
 await page.goto('/#/studio');await expect(page.locator('.studio-empty')).toBeVisible();await page.getByLabel('明场图像文件').setInputFiles(cell(34551));await expect(page.locator('.prob-value')).toBeVisible();await expect(page.locator('.studio-empty')).toHaveCount(0);await expect(page.getByRole('button',{name:'分析模式',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'可视化模式',exact:true})).toHaveCount(0);
 const canvas=page.locator('.webgl-host canvas');
 await canvas.hover();
 await expect(page.locator('.structure-tooltip')).toBeVisible();
 await canvas.click();
 await expect(page.locator('.layer.highlight')).toHaveCount(1);
 await canvas.click({position:{x:5,y:5}});
 await expect(page.locator('.layer.highlight')).toHaveCount(0);
 await page.getByRole('button',{name:'结构标注',exact:true}).click();
 const anchor=page.locator('.projected-label[data-layer="dna"]');
 await expect(anchor).toBeVisible();
 await anchor.evaluate(el=>el.setAttribute('data-reused','yes'));
 const axis=page.locator('.orientation-gizmo path').last();
 const direction=await axis.getAttribute('d');
 await page.getByRole('button',{name:'侧面视角',exact:true}).click();
 await expect(axis).not.toHaveAttribute('d',direction!);
 await expect(anchor).toHaveAttribute('data-reused','yes');
 await page.getByRole('combobox',{name:'模型视角',exact:true}).selectOption('side');await page.getByRole('button',{name:'适合画布',exact:true}).click();await page.getByRole('button',{name:'放大模型',exact:true}).click();await page.locator('.studio-render-modes').getByRole('button',{name:'模拟荧光',exact:true}).click();await expect(page.locator('.studio-render-modes button.active')).toContainText('模拟荧光');
 await page.getByRole('button',{name:'聚焦示意图',exact:true}).click();await expect(page.locator('.workspace')).toHaveClass(/presentation-mode/);await expect(page.locator('.inspector')).toBeHidden();await page.keyboard.press('Escape');await expect(page.locator('.inspector')).toBeVisible();
 const prediction=await page.locator('.prediction-title').innerText();await page.locator('.timeline-stages button').filter({hasText:'Anaphase'}).click();await expect(page.locator('.preview-stage')).toContainText('预览');expect(await page.locator('.prediction-title').innerText()).toBe(prediction);await page.getByRole('button',{name:'2D 示意',exact:true}).click();await expect(page.locator('.cell-illustration')).toHaveCount(1);await page.getByRole('button',{name:/返回模型预测/}).click();await expect(page.locator('.preview-stage')).toContainText('对应预测');await page.getByRole('button',{name:'3D 示意',exact:true}).click();await expect(page.locator('.stage-comparison')).toHaveCount(0);await expect(page.locator('.webgl-host canvas')).toBeVisible();
});

test('3D fluorescence runs the optical pass and exports a clean alpha channel', async ({page}) => {
  const shaderErrors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error' && /WebGL|shader/i.test(message.text())) shaderErrors.push(message.text());
  });
  await page.goto('/?stage=Metaphase');
  const host = page.locator('.webgl-host');
  await expect(host).toHaveAttribute('data-render-pass', 'direct');
  const builds = await host.getAttribute('data-geometry-builds');
  const sceneCalls = Number(await host.getAttribute('data-scene-draw-calls'));
  expect(sceneCalls).toBeGreaterThan(0);
  expect(sceneCalls).toBeLessThanOrEqual(15);

  await page.locator('.studio-render-modes').getByRole('button', {name: '模拟荧光', exact: true}).click();
  await expect(host).toHaveAttribute('data-render-pass', 'bloom');
  await expect(host).toHaveAttribute('data-geometry-builds', builds!);
  expect(Number(await host.getAttribute('data-draw-calls'))).toBeGreaterThan(sceneCalls);

  await page.getByRole('button', {name: '导出', exact: true}).click();
  const ready = page.waitForEvent('download');
  await page.getByRole('button', {name: '导出 PNG', exact: true}).click();
  const png = await bytes(await ready);
  const exportPixels = await page.evaluate(async base64 => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + base64;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const center = context.getImageData(image.width / 2 - 16, image.height / 2 - 16, 32, 32).data;
    return {width: image.width, corner: context.getImageData(0, 0, 1, 1).data[3],
      hasStructure: center.some((channel, index) => (index % 4 === 3) && channel > 30)};
  }, png.toString('base64'));
  expect(exportPixels).toEqual({width: 1920, corner: 0, hasStructure: true});
  await expect(host).toHaveAttribute('data-render-pass', 'bloom');
  expect(shaderErrors).toEqual([]);
});


test('fluorescence uses the shared views, preserves paired contours and keeps channel projects isolated', async ({ page, request }) => {
  await importCells(page,[32898],'paired');
  await page.locator('.batch-cell').filter({hasText:'32898_Ch3'}).click();
  await expect(page.locator('.prob-value')).toBeVisible();
  const brightfieldStage = await page.locator('.prediction-title').textContent();
  const navLinks = page.getByRole('navigation', {name:'主导航'}).getByRole('link');
  await expect(navLinks.nth(0)).toHaveAttribute('href', '#/field');
  await expect(navLinks.nth(1)).toHaveAttribute('href', '#/studio');
  await page.locator('.workspace-channel').getByText('荧光').click();
  const workspace = page.getByRole('main', {name:'荧光识别'});
  await expect(workspace).toBeVisible();
  const library = workspace.getByRole('complementary',{name:'荧光样本库'});
  await expect(library.locator('.recent-row')).toHaveCount(1);
  const filter = library.getByRole('searchbox');
  await filter.fill('missing');
  await expect(library.locator('.recent-row')).toHaveCount(0);
  await filter.fill('32898');
  await expect(library.locator('.recent-row')).toHaveCount(1);
  const predictionResponse = await request.post('/api/fluorescence/predict',{multipart:{file:{name:'32898_Ch4.ome.jpg',mimeType:'image/jpeg',buffer:readFileSync(cell(32898,4))}}});
  const result = await predictionResponse.json();
  expect(result.model_version).toBe('fl-1.0.0');
  const image = workspace.locator('.original-host .evidence-image').first();
  await expect(workspace.getByRole('button', { name: '原图与轮廓',exact:true })).toHaveAttribute('aria-pressed', 'true');
  await expect(workspace.locator('.webgl-host canvas')).toHaveCount(0);
  await expect(image.locator('.signal-centroids circle')).toHaveCount(2);
  await expect(workspace.locator('.signal-readout')).toContainText('形心间距');
  await expect(workspace.locator('.signal-readout')).toContainText('小区 / 大区面积');
  const profile = workspace.getByRole('slider',{name:'沿剖面查看原图灰度'});
  await profile.hover();
  await expect(image.locator('.pixel-probe')).toBeVisible();
  await profile.focus();
  await profile.press('Home');
  await profile.press('ArrowRight');
  await expect(profile).toHaveAttribute('aria-valuenow','1');
  await expect(workspace.locator('.signal-profile output')).toContainText('灰度');
  await profile.blur();
  const profileDownload = page.waitForEvent('download');
  await workspace.getByRole('button', {name:'导出灰度剖面 CSV'}).click();
  const csv = (await bytes(await profileDownload)).toString().trim().split(/\r?\n/);
  expect(csv[0]).toBe('x_px,y_px,gray_8bit');
  const decoded = await page.evaluate(async (src:string) => {
    const original = new Image();
    original.src = src;
    await original.decode();
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.drawImage(original,0,0);
    return Array.from(ctx.getImageData(0,0,66,66).data);
  },result.preview_png);
  expect(csv.length).toBe(67);
  for (const row of csv.slice(1)) {
    const [x,y,gray] = row.split(',').map(Number);
    expect(gray).toEqual(decoded[(y*66+x)*4]);
  }
  await workspace.getByRole('button',{name:'纯原图',exact:true}).click();
  await expect(image.locator('.measured-contours')).toHaveCount(0);
  await workspace.getByRole('button',{name:'信号轮廓',exact:true}).click();
  await expect(image.locator('.signal-centroids line')).toBeVisible();
  await workspace.getByRole('button',{name:'明场对照',exact:true}).click();
  const pair = workspace.getByRole('img',{name:'Cell 32898_Ch3.ome.jpg 的明场原图',exact:true});
  await expect(pair).toHaveAttribute('src', /^data:image/);
  await expect.poll(() => pair.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await workspace.getByRole('button',{name:'放大原图',exact:true}).click();
  expect(await pair.evaluate(img => img.getBoundingClientRect().width / img.parentElement!.clientWidth)).toBeCloseTo(1.25, 2);
  const zoomedViewBox = await image.locator('svg').getAttribute('viewBox');
  expect(zoomedViewBox?.split(' ').map(Number)[2]).toBeCloseTo(52.8);
  await workspace.getByRole('button',{name:'叠加',exact:true}).click();
  await expect(image.locator('.brightfield-overlay')).toHaveAttribute('href', /^data:image/);
  await expect(image.locator('svg')).toHaveAttribute('viewBox', zoomedViewBox!);
  await workspace.getByRole('slider',{name:'明场叠加透明度'}).press('End');
  await expect(image.locator('.brightfield-overlay')).toHaveAttribute('opacity','1');
  await workspace.getByRole('button',{name:'并排',exact:true}).click();
  await expect(pair).toBeVisible();
  await workspace.getByRole('button',{name:'关闭明场对照',exact:true}).click();
  await expect(pair).toHaveCount(0);
  await workspace.getByRole('group',{name:'成像视图',exact:true}).getByRole('button',{name:'3D 示意',exact:true}).click();
  await expect(workspace.locator('.webgl-host canvas')).toBeVisible();
  await workspace.getByRole('button', { name: '2D 示意',exact:true }).click();
  await expect(workspace.locator('.cell-illustration')).toHaveAttribute('aria-label', result.prediction.stage+' 生物学示意图');
  await workspace.getByRole('button', { name: '图层',exact:true }).click();
  await expect(workspace.locator('.layer-group')).toBeVisible();

  await workspace.getByRole('button', { name: '分析',exact:true }).click();
  await workspace.getByRole('group',{name:'成像视图',exact:true}).getByRole('button',{name:'原图与轮廓',exact:true}).click();
  await expect(workspace.getByRole('region',{name:'原图与轮廓',exact:true})).toBeVisible();
  await expect(image.locator('svg')).toHaveAttribute('viewBox', zoomedViewBox!);
  await workspace.getByRole('button',{name:'重置原图视野',exact:true}).click();
  await expect(image.locator('.measured-contours polygon')).toHaveCount(2);
  await expect(workspace.locator('.original-host .reference-label')).toHaveCount(0);
  await workspace.getByRole('button', { name: '纯原图',exact:true }).click();
  await expect(image.locator('.measured-contours')).toHaveCount(0);
  await workspace.getByText('荧光图像显示设置',{exact:true}).click();
  await workspace.getByRole('combobox',{name:'荧光图伪彩'}).selectOption('green');
  await expect(image.locator('feColorMatrix')).not.toHaveAttribute('values', /^0\.2126 /);
  await workspace.getByRole('slider',{name:'荧光图伽马'}).evaluate((slider:HTMLInputElement)=>{
    slider.value='1.6';slider.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await expect(image.locator('feFuncR')).toHaveAttribute('exponent','0.625');
  await workspace.getByRole('button',{name:'纯原图',exact:true}).click();
  await expect(image.locator('feFuncR')).toHaveAttribute('exponent','1');
  await expect(workspace.getByRole('combobox',{name:'荧光图伪彩'})).toHaveValue('gray');

  await workspace.getByText('修正分割',{exact:true}).click();
  await workspace.getByRole('checkbox',{name:'手动阈值'}).check();
  const adjusted=page.waitForResponse(r=>r.url().endsWith('/api/fluorescence/predict'));
  await workspace.getByRole('slider',{name:'分割阈值'}).evaluate((slider:HTMLInputElement)=>{
    slider.value='.6';slider.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await workspace.getByRole('button',{name:'重新分割',exact:true}).click();
  const updated=await (await adjusted).json();
  expect(updated.segmentation.modified).toBe(true);
  expect(updated.feature_vector).not.toEqual(result.feature_vector);
  expect(updated.feature_vector[0]).toBe(updated.measurements.foreground_px2);
  expect(updated.prediction.probabilities).not.toEqual(result.prediction.probabilities);
  expect(updated.explanation).not.toEqual(result.explanation);
  expect(updated.image_sha256).toBe(result.image_sha256);
  expect(updated.prediction.review_reasons.join(' ')).toContain('测量与预测均已按新轮廓重算');
  await expect(workspace.locator('.signal-readout')).toContainText('已人工修正');
  await expect(workspace.locator('.review-alert button')).toHaveCount(0);
  await workspace.getByLabel('人工阶段标签').selectOption('Telophase');

  const contourExport=page.waitForEvent('download');
  await workspace.getByRole('button',{name:'导出原图与轮廓',exact:true}).click();
  expect((await bytes(await contourExport)).toString()).toContain('<polygon');
  await workspace.getByRole('button',{name:'导出',exact:true}).click();
  const resultExport=page.waitForEvent('download');
  await workspace.getByRole('button',{name:'导出结果 JSON',exact:true}).click();
  const exported=JSON.parse((await bytes(await resultExport)).toString());
  expect(exported.model_version).toBe('fl-1.0.0');
  expect(exported.reference_stage).toBeNull();
  expect(exported.manual_stage).toBe('Telophase');
  expect(exported.fluorescence_signal_geometry.regions).toHaveLength(updated.measurements.regions);

  await workspace.getByLabel('荧光图像文件').setInputFiles(sample);
  await expect(page.locator('.toast.error')).toContainText('通道不符');
  await expect(workspace.locator('.prob-value')).toHaveCount(0);
  await workspace.getByLabel('荧光图像文件').setInputFiles({
    name: 'upload.jpg', mimeType: 'image/jpeg', buffer: readFileSync(cell(32898,4)),
  });
  await expect(workspace.locator('.original-host .evidence-meta')).toContainText('upload.jpg');
  await expect(workspace.locator('.prob-value')).toBeVisible();
  await expect(workspace.locator('.original-host .reference-label')).toHaveCount(0);
  await expect(workspace.getByRole('button',{name:'明场对照',exact:true})).toHaveCount(0);

  await page.setViewportSize({width:390,height:844});
  await expect(workspace.getByRole('button',{name:'原图与轮廓',exact:true})).toBeVisible();
  await expect(workspace.getByRole('region',{name:'荧光预测与复核'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('.workspace-channel').getByText('明场').click();
  await expect(page.locator('.prediction-title')).toHaveText(brightfieldStage!);
  await page.goBack();
  await expect(workspace.locator('.original-host .evidence-meta')).toContainText('upload.jpg');
  await expect(page.locator('.project-menu-title .save-state')).toContainText('已保存到此浏览器');
  await page.reload();
  await workspace.getByRole('button',{name:/参数与/}).click();
  await expect(workspace.locator('.prob-value')).toBeVisible();
  await workspace.getByRole('button',{name:'关闭参数面板'}).click();
  await workspace.getByRole('button',{name:'原图与轮廓',exact:true}).click();
  await expect(workspace.locator('.original-host .evidence-meta')).toContainText('upload.jpg');
});

test('project library filtering and selection reset the paired overlay', async ({page}) => {
  await importCells(page,[34551,24520],'paired');
  await page.locator('.batch-cell').filter({hasText:'34551_Ch4'}).click();
  const original=page.locator('.original-host');
  await expect(original.locator('.signal-readout')).toContainText('前景平均灰度');
  await expect(original.locator('.signal-profile .marker')).toHaveCount(1);
  await page.getByRole('button',{name:'明场对照',exact:true}).click();
  await page.getByRole('button',{name:'叠加',exact:true}).click();
  const search=page.getByRole('searchbox',{name:'搜索样本'});
  await search.fill('24520');
  await expect(page.locator('.recent-row')).toHaveCount(1);
  await page.locator('.recent-row button').first().click();
  await expect(original.locator('.evidence-meta')).toContainText('24520_Ch4');
  await expect(original.locator('.brightfield-overlay')).toHaveCount(0);
  await search.clear();
  await expect(page.locator('.recent-row')).toHaveCount(2);
});

test('fluorescence training detail uses the actual evaluation and is readable on mobile', async ({page}) => {
  await page.goto('/#/training?model=fluorescence-current');
  await expect(page.getByRole('button',{name:'荧光模型',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.training-deployment')).toContainText('fl-1.0.0');
  await expect(page.locator('.training-data').first()).toContainText('22,310');
  await expect(page.locator('.training-stage-data tbody tr')).toHaveCount(7);
  await expect(page.getByRole('row').filter({hasText:'Telophase'})).toContainText('须复核');
  const reportEvent=page.waitForEvent('download');
  await page.getByRole('button',{name:'下载完整荧光评价 JSON'}).click();
  const report=JSON.parse((await bytes(await reportEvent)).toString());
  expect(report.split_counts.test).toBe(4772);
  expect(report.test.macro_f1).toBeCloseTo(.7568,4);
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await expect(page.getByRole('link',{name:'前往荧光识别'})).toBeVisible();
});

test('catalog browsing does not train and model selection preserves deployed inference',async({page})=>{
 const requests:string[]=[];page.on('request',r=>{if(r.method()==='POST')requests.push(r.url());});
 await page.goto('/#/training');await expect(page.getByRole('heading',{name:'模型与微调',exact:true})).toBeVisible();await page.getByRole('button',{name:'本地适配微调'}).click();await expect(page.locator('.training-development')).toBeVisible();await page.getByRole('button',{name:'内置模型与诊断'}).click();await expect(page.locator('.training-model-status')).toContainText('当前识别使用');
 await page.screenshot({path:'frontend/test-results/visual-workflow/model-training/1366x768.png'});await page.setViewportSize({width:1920,height:1080});await page.screenshot({path:'frontend/test-results/visual-workflow/model-training/1920x1080.png'});await page.setViewportSize({width:390,height:844});await page.screenshot({path:'frontend/test-results/visual-workflow/model-training/390x844.png'});await page.setViewportSize({width:1366,height:768});
 const catalog=await(await page.request.get('/api/model-catalog')).json();const deployment=await page.locator('.training-deployment').innerText();await expect(page.locator('.training-data').first()).toContainText(catalog.models[0].dataset.training_count.toLocaleString());await expect(page.locator('.training-sections .training-metrics')).toContainText((catalog.models[0].metrics.accuracy*100).toFixed(2)+'%');
 const models=page.getByRole('group',{name:'查看模型'});
 await expect(models.getByRole('button')).toHaveText(['明场模型','荧光模型','双通道联合']);
 await expect(page.getByText('待开发',{exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'荧光模型',exact:true}).click();
 await expect(models.getByRole('button',{name:'荧光模型'})).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('.training-model-status')).toContainText('当前识别使用');
 await expect(page.locator('.training-stage-data tbody tr')).toHaveCount(7);
 await page.getByRole('button',{name:'明场模型',exact:true}).click();
 await page.getByRole('button',{name:'查看完整模型评价',exact:true}).click();
 await expect(page.locator('.evaluation-toolbar')).toBeVisible();
 await page.locator('.evaluation-toolbar select').selectOption({label:'Random Forest'});
 await expect(page.locator('.class-performance')).toContainText('Random Forest');
 await page.screenshot({path:'frontend/test-results/visual-workflow/model-training/forest.png'});
 expect(await page.locator('.training-deployment').innerText()).toBe(deployment);
 await expect(page.locator('.training-page input[type=file]')).toHaveCount(0);
 expect(requests).toEqual([]);
 await page.setViewportSize({width:390,height:844});
 await expect(models).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('training overview exposes a retry when model metadata cannot load',async({page})=>{
 await page.route('**/api/model-catalog',route=>route.abort());await page.goto('/#/training');await expect(page.getByRole('heading',{name:'模型资料暂时无法读取',exact:true})).toBeVisible();await expect(page.locator('.training-metrics')).toHaveCount(0);await page.unroute('**/api/model-catalog');await page.getByRole('button',{name:'重新读取资料',exact:true}).click();await expect(page.locator('.training-model-status')).toContainText('当前识别使用');
});
