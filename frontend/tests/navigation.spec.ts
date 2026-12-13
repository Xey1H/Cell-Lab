import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';

test('field examples retain the preview during edits and support drag boxes',async({page})=>{
  await page.goto('/');
  const button=(name:string)=>page.getByRole('button',{name,exact:true});
  await expect(page.locator('.topbar nav a')).toHaveText(['视野分析','单细胞工作台','批量与统计','模型与微调']);
  await expect(page.locator('.field-idle')).toBeVisible();
  await page.screenshot({path:'data/ux-home.png'});
  await button('明场示例').click();
  const image=page.locator('.field-canvas img');
  await expect(image).toBeVisible();
  const boxes=page.locator('.field-canvas g rect');
  const count=await boxes.count();
  expect(count).toBeGreaterThan(10);
  await page.getByRole('slider',{name:'预计直径'}).press('ArrowRight');
  await expect(page.locator('.diameter-guide')).toHaveAttribute('r','16.5');
  await expect(image).toBeVisible();
  await expect(boxes).toHaveCount(count);
  await expect(page.getByRole('button',{name:/批量分析/})).toBeDisabled();
  await button('更新选框').click();
  await expect(button('补框')).toBeEnabled();
  await button('荧光示例').click();
  await expect(page.locator('aside .demo-note')).toContainText('David Root');
  await expect(image).toBeVisible();
  await page.screenshot({path:'data/ux-field.png'});
  await button('清空选择').click();
  await button('补框').click();
  const bounds=(await image.boundingBox())!;
  await page.mouse.move(bounds.x+100,bounds.y+80);
  await page.mouse.down();
  await page.mouse.move(bounds.x+182,bounds.y+140);
  await page.mouse.up();
  const added=boxes.last();
  expect(Number(await added.getAttribute('width'))).toBeCloseTo(82*512/bounds.width,0);
  await button('批量分析 1 个目标').click();
  await expect(page.locator('.batch-cell')).toContainText('示例');
  await button('实验统计').click();
  await expect(page.locator('.batch-empty')).toContainText('示例默认排除');
  await page.getByLabel(/纳入内置示例/).check();
  await expect(page.locator('.totals')).toContainText('总样本 1');
});

test('single-cell upload hands a large TIFF to the correct field channel',async({page})=>{
  await page.goto('/#/studio');
  await page.locator('.workspace-channel').getByText('荧光').click();
  const input=page.getByLabel('荧光图像文件');
  await input.setInputFiles('frontend/src/assets/root-mitosis.tif');
  await expect(page.getByRole('dialog')).toContainText('512 × 512');
  await page.getByRole('button',{name:'取消',exact:true}).click();
  await expect(page.locator('.recent-row')).toHaveCount(0);
  await input.setInputFiles('frontend/src/assets/root-mitosis.tif');
  await page.getByRole('button',{name:'前往视野分析'}).click();
  await expect(page.locator('.field-canvas img')).toBeVisible();
  await expect(page.locator('.field-page aside .segmented .active')).toHaveText('荧光');
  await expect(page.locator('.field-page aside')).toContainText('root-mitosis.tif');
});

test('unreviewed preview is separate, policy decisions are reversible and excluded from training',async({page})=>{
  await page.goto('/#/analysis');
  const button=(name:string|RegExp)=>page.getByRole('button',{name,exact:typeof name==='string'});
  await page.locator('.analysis-page input[type=file]').setInputFiles([34551,41039].map(id=>'data/examples/'+id+'_Ch3.ome.jpg'));
  await expect(button(/采用通过策略的预测（1）/)).toBeEnabled();
  await button('实验统计').click();
  await page.getByLabel('预览未复核的模型分布').check();
  await expect(page.locator('.preliminary svg')).toContainText('n = 2');
  await expect(page.locator('.lab-report svg')).toHaveCount(0);
  await page.getByRole('link',{name:/还有 2 张/}).click();
  await button(/采用通过策略的预测（1）/).click();
  await page.getByRole('dialog').getByRole('button',{name:'采用预测'}).click();
  await expect(page.locator('.batch-cell')).toHaveCount(1);
  await expect(page.locator('.batch-cell')).toContainText('Anaphase');
  await button('实验统计').click();
  const plot=page.locator('.lab-report .group-plot svg');
  await expect(plot).toContainText('n = 1');
  await expect(plot.locator(':scope > rect')).toHaveCSS('fill','rgb(16, 26, 38)');
  const download=page.waitForEvent('download');
  await button('导出 SVG').click();
  const svg=readFileSync(await (await download).path(),'utf8');
  expect(svg).toContain('fill="#fff"');
  await page.getByRole('link',{name:'模型与微调'}).click();
  await expect(button(/导出标注 ZIP/)).toBeDisabled();
  await expect(page.locator('.label-counts')).toContainText('还缺 12 张');
  await page.getByLabel('微调阶段').selectOption('7');
  await expect(page.locator('.label-counts')).toContainText('还缺 21 张');
  await page.getByRole('link',{name:'批量与统计'}).click();
  await button('撤销上次批量采用').click();
  await button('审核队列').click();
  await expect(page.locator('.batch-cell')).toHaveCount(2);
});

test('narrow field and guide fit the screen and quiz hides the answer',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await expect(page.locator('.field-page')).toBeVisible();
  await page.screenshot({path:'data/ux-narrow.png'});
  expect(await page.locator('.field-page').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await page.locator('.guide-link').click();
  await page.getByText('开始测验').click();
  await expect(page.locator('.lesson-art svg')).toHaveCount(0);
  await page.getByRole('button',{name:'后期',exact:true}).click();
  await expect(page.locator('.lesson-art svg')).toBeVisible();
  expect(await page.locator('.guide-lab').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});

test('four-stage fit accepts three unique labels per class and persists the head',async({page})=>{
  // Synthetic annotations exercise the interface, not model performance.
  await page.goto('/#/analysis');
  const ids=[34551,24520,18783,9233,1816,19328,36482,45400,35816,15406,33990,45114];
  await page.locator('.analysis-page input[type=file]').setInputFiles(ids.map(id=>'data/examples/'+id+'_Ch3.ome.jpg'));
  await expect(page.locator('.batch-toolbar')).toContainText('12 / 12',{timeout:20000});
  await page.locator('.project-menu summary').click();
  const downloaded=page.waitForEvent('download');
  await page.getByRole('button',{name:'保存项目文件'}).click();
  const project=JSON.parse(readFileSync(await (await downloaded).path(),'utf8'));
  for(const [index,s] of project.samples.entries()){
    s.manualStage=['G1','S','G2','Prophase'][Math.floor(index/3)];
    s.checked=s.reviewed=true;
  }
  await page.locator('.topbar input[type=file]').setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
  await page.getByRole('link',{name:'模型与微调'}).click();
  const train=page.getByRole('button',{name:'训练本地适配层'});
  await expect(train).toBeEnabled();
  await page.getByLabel('微调阶段').selectOption('7');
  await expect(train).toBeDisabled();
  await page.getByLabel('微调阶段').selectOption('4');
  await train.click();
  await expect(page.locator('.local-tools')).toContainText('已保存 · 4 阶段');
  await expect(page.locator('.save-state')).toContainText('已保存到此浏览器');
  await page.reload();
  await expect(page.locator('.local-tools')).toContainText('已保存 · 4 阶段');
  await page.getByRole('link',{name:'单细胞工作台'}).click();
  await page.getByLabel('明场图像文件').setInputFiles('data/examples/41039_Ch3.ome.jpg');
  await expect(page.locator('.candidate-group')).toContainText(/本地适配候选 · (G1|S|G2|M)/);
});
