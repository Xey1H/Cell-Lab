import {test,expect,type Page} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {unzipSync,strFromU8} from 'fflate';
const btn=(p:Page,name:string)=>p.getByRole('button',{name,exact:true});
const sample=(id:number,ch=3)=>'data/'+(ch===3?'examples':'fluorescence-examples')+'/'+id+'_Ch'+ch+'.ome.jpg';
async function save(page:Page,name:string){
  const event=page.waitForEvent('download');
  await btn(page,name).click();
  return readFileSync(await (await event).path());
}

test('channel registration, joint, TreeSHAP and contour optics',async({page})=>{
  await page.goto('/#/analysis');
  await btn(page,'双通道配对').click();
  await page.locator('.analysis-page input[type=file]').setInputFiles([sample(32898,4),sample(32898)]);
  await expect(page.locator('.batch-toolbar')).toContainText('2 / 2');
  await page.locator('.batch-cell').first().click();
  await btn(page,'明场对照').click();await btn(page,'叠加').click();
  await btn(page,'自动对齐').click();
  await expect(page.locator('.brightfield-overlay')).not.toHaveAttribute('transform','translate(0 0)');
  await btn(page,'双通道联合').click();
  await expect(page.locator('.inspector')).toContainText('联合候选');
  await page.locator('.channel-link button').click();
  await page.locator('.tree-shap summary').click();
  await expect(page.locator('.tree-shap i').first()).toBeVisible();
  await btn(page,'3D 细胞示意').click();
  await expect(page.locator('[data-loft="true"]')).toBeVisible();
  await btn(page,'图层').click();
  await page.getByLabel('显微原图底座').check();
  await page.getByRole('slider',{name:/光学剖面/}).press('Home');
  await expect(page.locator('[data-base="true"][data-section="-100"]')).toBeVisible();
});

test('bounded concurrency, pause and reload, priority deduplication',async({page})=>{
  let calls=0;
  await page.route('**/api/predict',async r=>{
    calls++;await new Promise(resolve=>setTimeout(resolve,600));await r.continue().catch(()=>{});
  });
  await page.goto('/#/analysis');
  const ids=[34551,32898,36482,45114];
  await page.locator('.analysis-page input[type=file]').setInputFiles(Array.from({length:12},(_,i)=>sample(ids[i%4])));
  await expect.poll(()=>calls).toBeGreaterThan(0);
  await btn(page,'暂停').click();await expect(btn(page,'继续')).toBeVisible();
  await page.waitForTimeout(800);expect(calls).toBeLessThanOrEqual(4);
  await page.reload();
  await btn(page,'继续未完成批次').click();
  await expect(page.locator('.batch-toolbar')).toContainText('12 / 12',{timeout:20000});
  await btn(page,'审核队列').click();await btn(page,'高价值优先审核 · Top 12').click();
  await expect(page.locator('.batch-cell')).toHaveCount(4);
});

test('field polygons, mask, archive round trip, gating, montage and paper panels',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/#/field');
  await btn(page,'荧光').click();
  const png=await page.evaluate(async()=>{
    const c=document.createElement('canvas');c.width=330;c.height=132;
    const g=c.getContext('2d')!;
    g.fillStyle='black';g.fillRect(0,0,c.width,c.height);
    for(const [i,id] of [34551,32898,36482,45114,41039,24520,9233,1816,19328,35816].entries()){
      const im=new Image();im.src='/api/fluorescence/samples/'+id+'_Ch4.ome.jpg';await im.decode();
      g.drawImage(im,i%5*66,Math.floor(i/5)*66);
    }
    return c.toDataURL().split(',')[1];
  });
  await page.locator('.field-page input[type=file]').setInputFiles({name:'field.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await expect(page.locator('.field-canvas polygon').first()).toBeVisible();
  await expect(page.locator('.field-toolbar').getByRole('button',{name:'坐标 CSV'})).toHaveCount(0);
  await page.getByText('导出视野',{exact:true}).click();
  expect((await save(page,'坐标 CSV')).toString()).toContain('ID,X,Y,Width,Height');
  const geo=JSON.parse((await save(page,'QuPath GeoJSON')).toString());
  expect(geo.features[0].geometry.type).toBe('Polygon');
  expect((await save(page,'Fiji 实例 TIFF')).readUInt16LE(2)).toBe(42);
  await btn(page,'全选').click();
  await page.getByRole('button',{name:/批量分析 .*目标/}).click();
  await expect(page.locator('.batch-cell').first()).toBeVisible({timeout:20000});
  await page.locator('.project-menu summary').click();
  const file=await save(page,'完整归档 .celllab');
  const bundle=unzipSync(file);
  for(const dir of ['originals','masks','crops','reports'])expect(Object.keys(bundle).some(k=>k.startsWith(dir+'/'))).toBeTruthy();
  expect(JSON.parse(strFromU8(bundle['project.json'])).fields.length).toBe(1);
  await page.locator('.topbar input[type=file]').setInputFiles({name:'saved.celllab',mimeType:'application/zip',buffer:file});
  await expect(page.getByText('项目已恢复。')).toBeVisible();
  await btn(page,'实验统计').click();
  let release!:()=>void;
  const delay=new Promise<void>(resolve=>{release=resolve});
  await page.route('**/api/experiments/projection',async route=>{await delay;await route.continue()});
  await page.getByRole('button',{name:'交互图表与轨迹',exact:true}).click();
  const chart=page.locator('.gate-chart');await chart.scrollIntoViewIfNeeded();
  const rect=(await chart.boundingBox())!;
  await page.mouse.move(rect.x+20,rect.y+5);await page.mouse.down();
  await page.mouse.move(rect.x+rect.width-12,rect.y+rect.height-4);await page.mouse.up();
  await expect(page.locator('.gate-cards img').first()).toBeVisible();
  await btn(page,'生成论文组合图').click();
  await expect(btn(page,'拼版 SVG')).toBeVisible();
  release();
  await expect(page.locator('.research')).not.toContainText('正在计算');
  await page.locator('.research > svg').last().screenshot({path:'data/v05-panels.png'});
  const svg=(await save(page,'拼版 SVG')).toString();
  expect(svg).toContain('>A</text>');expect(svg).toContain('polygon');expect(svg).toContain('circle');
  expect((await save(page,'300 DPI PNG')).toString('ascii',37,41)).toBe('pHYs');
  await btn(page,'定位视野').click();
  await expect(page.getByLabel('视野图层')).toHaveValue('周期空间分布');
  await page.locator('.field-page header button').filter({hasText:/%/}).first().click();
  await expect(page.locator('.field-page header button[aria-pressed=true]')).toHaveCount(1);
  await page.getByRole('link',{name:'去审核队列 →'}).click();
  await expect(page).toHaveURL(/review=1/);
  expect(errors).toEqual([]);
});


test('reviewed biological replicates, grouped statistics and PCA',async({page})=>{
  const project=JSON.parse(readFileSync('frontend/src/assets/BBBC048.cellcycle.json','utf8'));
  // Local synthetic assignments are only used to exercise grouping and validation guards.
  delete project.settings.starter;
  project.samples=project.samples.filter((s:any)=>s.modality==='brightfield').slice(0,12);
  for(const [i,s] of project.samples.entries()){
    delete s.exampleId;delete s.referenceAdopted;delete s.pairId;
    s.group=i<6?'A':'B';s.replicate='R'+Math.floor((i%6)/2);
    s.reviewed=s.checked=true;s.manualStage=i<5?'G1':'S';
  }
  await page.goto('/#/analysis');
  await page.locator('.topbar input[type=file]').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
  await btn(page,'实验统计').click();await page.getByRole('button',{name:'交互图表与轨迹',exact:true}).click();
  await btn(page,'重复对比').click();
  await page.getByLabel(/各组重复独立/).check();
  await expect(page.locator('.research')).toContainText('Kruskal');
  await expect(page.locator('.gate-chart')).toContainText('A · n=3');
  await expect(page.locator('.gate-chart')).toContainText('B · n=3');
  await btn(page,'分组均值 ± SD').click();await expect(btn(page,'100% 堆叠')).toBeVisible();
  await btn(page,'PCA 形态投影').click();
  await expect(page.locator('.gate-chart circle.measurement-dot')).toHaveCount(12);
  await btn(page,'箱线图').click();
  await expect(page.locator('.gate-chart rect')).toHaveCount(3);
});

test('mitotic fallback is separate from exact stages and out-of-domain records',async({page})=>{
  const project=JSON.parse(readFileSync('frontend/src/assets/BBBC048.cellcycle.json','utf8'));
  delete project.settings.starter;
  project.samples=project.samples.filter((s:any)=>['41039_Ch3.ome.jpg','35816_Ch3.ome.jpg'].includes(s.name));
  for(const row of project.samples){
    delete row.exampleId;
    delete row.referenceAdopted;
    delete row.pairId;
  }
  project.samples[0].result.applicability.status='out_of_domain';
  project.batchIds=project.samples.map((s:any)=>s.id);
  await page.goto('/#/analysis');
  await page.locator('.topbar input[type=file]').setInputFiles({name:'gate.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
  await expect(page.locator('.batch-cell')).toHaveCount(2);
  await page.getByLabel('筛选批量结果').selectOption('M');
  await expect(page.locator('.batch-cell')).toHaveCount(1);
  await btn(page,'实验统计').click();
  await btn(page,'明细与 Methods').click();
  const totals=page.locator('.model-totals tbody tr').first();
  await expect(totals.locator('td').first()).toHaveText('1 / 2');
  await expect(totals.locator('[data-column="M"]')).toContainText('100.0%');
  await expect(totals.locator('[data-column="Anaphase"]')).toHaveText(/^0 /);
});
