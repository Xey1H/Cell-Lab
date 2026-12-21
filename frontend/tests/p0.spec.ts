import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';

test('P0 real model diagnostics, paired correction and mobile layout',async({page})=>{
  await page.goto('/#/training');
  await expect(page.getByRole('button',{name:'内置模型与诊断'})).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.local-tools')).toBeHidden();
  await page.getByRole('button',{name:'本地适配微调'}).click();
  await expect(page.locator('.local-tools')).toBeVisible();
  await expect(page.locator('.training-model')).toBeHidden();
  await page.getByRole('button',{name:'内置模型与诊断'}).click();
  await page.getByText('模型诊断 · 混淆矩阵 / 特征贡献',{exact:true}).click();
  await expect(page.locator('.confusion-heatmap')).toBeVisible();
  await expect(page.locator('.confusion-heatmap title')).toHaveCount(49);
  await expect(page.locator('.feature-group')).toHaveCount(4);
  await expect(page.locator('.confusion-heatmap')).toContainText('1720');
  await page.getByLabel('查看模型').selectOption('fluorescence-current');
  await page.getByText('模型诊断 · 混淆矩阵 / 特征贡献',{exact:true}).click();
  await expect(page.locator('.confusion-heatmap')).toContainText('1879');
  await page.getByText('双通道联合 · 配对样本',{exact:true}).click();
  await expect(page.getByRole('img',{name:'融合权重扫描曲线'})).toBeVisible();
  await expect(page.locator('.joint-card')).toContainText('4698 对测试细胞');
  await expect(page.locator('.case-pair img')).toHaveCount(2);
  await expect(page.locator('.case-card')).toContainText('G2');
  await expect(page.locator('.case-card')).toContainText('实时联合 · Telophase');
  await page.setViewportSize({width:390,height:844});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
  await page.locator('.joint-card').screenshot({path:'data/p0-joint-mobile.png'});
});

test('P0 cycle trajectory, QC, effect sizes, reproducible Methods and report',async({page,context})=>{
  await context.grantPermissions(['clipboard-read','clipboard-write']);
  const fixture=JSON.parse(readFileSync('frontend/src/assets/BBBC048.cellcycle.json','utf8'));
  delete fixture.settings.starter;
  fixture.samples=fixture.samples.filter((s:any)=>s.modality==='brightfield').slice(0,12);
  // Only test grouping assignments; real image, predictions and measured features remain intact.
  for(const [i,s] of fixture.samples.entries()){
    delete s.exampleId;delete s.referenceAdopted;delete s.pairId;
    s.group=i<6?'control':'treated';s.replicate='R'+Math.floor((i%6)/2);
    s.reviewed=s.checked=true;s.manualStage=i<5?'G1':i<9?'G2':'Telophase';
  }
  fixture.samples[11].result.applicability.status='out_of_domain';
  await page.goto('/#/analysis');
  await page.locator('.topbar input[type=file]').setInputFiles({name:'p0-fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
  await page.getByRole('button',{name:'实验统计',exact:true}).click();
  await expect(page.locator('.qc-funnel b')).toHaveText(['12','11','11','11']);
  await expect(page.locator('.cycle-effects')).toContainText('G2/G1');
  await expect(page.locator('.cycle-effects')).toContainText('40.00%');
  await page.getByLabel('基准对照组').selectOption('treated');
  await expect(page.locator('.cycle-effects')).toContainText('对照 treated');
  await page.getByRole('button',{name:'交互图表与轨迹',exact:true}).click();
  await page.getByRole('button',{name:'周期轨迹',exact:true}).click();
  await expect(page.locator('.cycle-dot')).toHaveCount(11);
  await expect(page.getByLabel('拟时序信号',{exact:true})).toHaveValue('area_px2');
  const svg=page.waitForEvent('download');
  await page.getByRole('button',{name:'环图 SVG',exact:true}).click();
  expect((await svg).suggestedFilename()).toBe('cycle-ring.svg');
  await page.getByRole('button',{name:'特征空间环向（无监督对照）'}).click();
  await expect(page.locator('.cycle-dot')).toHaveCount(11);
  await expect(page.getByLabel('环向一致性')).toContainText('配对 n = 11');
  await expect(page.locator('.cycle-caption').first()).toContainText('原始极角');
  await expect(page.getByRole('img',{name:'拟时序信号趋势图'}).locator('rect[opacity=".07"]')).toHaveCount(0);
  await page.locator('.cycle-grid').screenshot({path:'data/p0-cycle-desktop.png'});
  await page.getByRole('button',{name:'概率相位排序（有监督）'}).click();
  const chartReport=page.waitForEvent('download');
  await page.getByRole('button',{name:'下载 HTML 报告'}).click();
  const chartHtml=readFileSync((await (await chartReport).path())!,'utf8');
  expect(chartHtml).toContain('周期生物学效应');
  expect(chartHtml).toContain('各阶段占比');
  expect(chartHtml).toContain('<h2>逐图记录');
  expect(chartHtml).toContain('English: QC');
  expect(chartHtml).not.toContain('display: none');
  await page.getByRole('button',{name:'重复对比',exact:true}).click();
  await page.getByLabel(/各组重复独立/).check();
  await expect(page.locator('.research')).toContainText('Welch t');
  await expect(page.locator('.research')).toContainText('Mann–Whitney U');
  await page.getByRole('button',{name:'明细与 Methods',exact:true}).click();
  await expect(page.locator('.methods-text')).toContainText('f18c2acf89682fea271ddb430e4eea56156d419db17db67d6a7de01b748f416e');
  await page.getByRole('button',{name:'复制 Methods',exact:true}).click();
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toContain('Mann–Whitney U');
  const report=page.waitForEvent('download');
  await page.getByRole('button',{name:'下载 HTML 报告',exact:true}).click();
  const html=readFileSync((await (await report).path())!,'utf8');
  expect(html).toContain('qc-funnel');expect(html).toContain('周期生物学效应');expect(html).toContain('Mann–Whitney U');expect(html).toContain('English: QC');
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'交互图表与轨迹',exact:true}).click();
  await page.getByRole('button',{name:'周期轨迹',exact:true}).click();
  await expect(page.locator('.cycle-dot')).toHaveCount(11);
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
  await page.locator('.cycle-grid').screenshot({path:'data/p0-cycle-mobile.png'});
  await page.locator('.cycle-dot').first().click();
  await expect(page).toHaveURL(/studio/);
});

test('P0 fluorescence trajectory and sparse independent group comparison',async({page})=>{
  const fixture=JSON.parse(readFileSync('frontend/src/assets/BBBC048.cellcycle.json','utf8'));
  delete fixture.settings.starter;
  fixture.samples=fixture.samples.filter((s:any)=>s.modality==='fluorescence').slice(0,6);
  for(const [i,s] of fixture.samples.entries()){
    delete s.exampleId;delete s.referenceAdopted;delete s.pairId;delete s.replicate;
    s.group=i<3?'A':'B';s.reviewed=s.checked=true;s.manualStage=i<2?'G1':'G2';
  }
  await page.goto('/#/analysis');
  await page.locator('.topbar input[type=file]').setInputFiles({name:'p0-sparse.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
  await page.getByRole('button',{name:'实验统计',exact:true}).click();
  await page.getByLabel('已确认各组观测相互独立').check();
  await page.getByRole('button',{name:'组间检验',exact:true}).click();
  await expect(page.locator('.group-plot')).toContainText('Fisher exact');
  await page.getByRole('button',{name:'交互图表与轨迹',exact:true}).click();
  await page.getByRole('button',{name:'周期轨迹',exact:true}).click();
  await expect(page.locator('.cycle-dot')).toHaveCount(6);
  await expect(page.getByLabel('拟时序信号',{exact:true})).toHaveValue('integrated_gray');
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'环图 PNG',exact:true}).click();
  expect((await download).suggestedFilename()).toBe('cycle-ring.png');
});
