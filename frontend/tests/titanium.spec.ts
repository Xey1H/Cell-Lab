import {expect, test, type Page} from '@playwright/test';
import {importField,importedProject,reviewedIds,cell} from './images';

async function checkLayout(page: Page) {
  const panels = page.locator([
    'html', 'body', '.topbar', '.app-shell', '.field-page', '.field-page > section',
    '.workspace', '.studio-view-row', '.studio-imaging', '.analysis-page', '.lab-report',
    '.inspector:visible', '.inspector-content:visible', '.review-form:visible', '.candidate-group:visible', '.review-more:visible',
    '.training-page', '.chart-panel', '.class-performance', '.split-table',
    '.field-toolbar', '.field-idle', '.diagnostic-grid', '.joint-grid', '.research', '.cycle-grid',
  ].join(','));
  const overflow = await panels.evaluateAll(nodes => nodes
    .filter(node => node.scrollWidth > node.clientWidth + 1)
    .map(node => node.className || node.tagName));
  expect(overflow).toEqual([]);
}

for (const [width, height] of [[1366, 768], [1920, 1080], [390, 844]]) {
  test(`四个工作区在 ${width}×${height} 下显示完整，遵循减少动态效果设置`, async ({page}) => {
    await page.setViewportSize({width, height});
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.goto('/#/field');
    await expect(page.locator('.topbar')).toHaveCSS('height', width <= 760 ? '86px' : '50px');
    await expect(page.locator('.field-idle .primary')).toHaveCSS('background-color', 'rgb(56, 189, 248)');
    await expect(page.locator('.field-idle .primary')).toHaveCSS('box-shadow', 'none');
    await checkLayout(page);
    await expect(page.locator('.field-idle .primary')).toHaveCSS('transition-duration','0s');
    await importField(page,'brightfield');
    const image = page.locator('.field-canvas img');
    await expect(image).toBeVisible({timeout:20000});
    await expect(image).toHaveCSS('filter', 'none');
    await expect(page.locator('.field-selection')).toHaveText('21 / 22 已选');
    await checkLayout(page);
    const layers=page.getByRole('group',{name:'视野图层'});
    await expect(layers.getByRole('button')).toHaveText(['原始视野','检测轮廓','周期空间分布','适用性与质量']);
    for(const layer of ['原始视野','周期空间分布','适用性与质量','检测轮廓']){
      const button=layers.getByRole('button',{name:layer,exact:true});
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed','true');
      await checkLayout(page);
    }
    await importField(page,'fluorescence');
    await expect(image).toBeVisible({timeout:20000});
    await checkLayout(page);

    await page.goto('/#/studio?stage=G1');
    await expect(page.locator('.webgl-host canvas').first()).toBeVisible();
    await expect(page.locator('.source-illustrative')).toHaveText('Illustrative');
    await checkLayout(page);

    await page.locator('.workspace input[type=file]').setInputFiles(cell(34551));
    if(width<=760) await page.locator('.inspector-toggle').click();
    await expect(page.locator('.candidate-group')).toBeVisible();
    await expect(page.locator('.review-form .pending-decisions button')).toHaveCount(3);
    await checkLayout(page);
    await page.locator('.review-more summary').click();
    await checkLayout(page);
    await page.locator('.review-more summary').click();
    if(width<=760) await page.getByRole('button',{name:'关闭参数面板'}).click();

    const project=await importedProject(page,reviewedIds.slice(0,6));
    for(const row of project.samples){row.reviewed=row.checked=true;row.manualStage=row.result.prediction.stage;}
    await page.locator('.topbar input[type=file]').setInputFiles({name:'reviewed.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
    await expect(page.getByText('项目已恢复。')).toBeVisible();
    await page.getByRole('button',{name:'实验统计',exact:true}).click();
    await expect(page.locator('.lab-report .group-plot svg g rect').first())
      .toHaveCSS('fill', 'rgb(56, 189, 248)');
    await checkLayout(page);
    await page.getByRole('button',{name:'交互图表与轨迹',exact:true}).click();
    await page.getByRole('button', {name:'周期轨迹', exact:true}).click();
    await expect(page.locator('.cycle-grid svg').first()).toBeVisible();
    await page.getByRole('button',{name:'特征空间环向（无监督对照）'}).click();
    await expect(page.locator('.cycle-dot').first()).toBeVisible();
    await checkLayout(page);
    await page.getByRole('button',{name:'明细与 Methods'}).click();
    await expect(page.locator('.methods-text')).toBeVisible();
    await checkLayout(page);

    await page.goto('/#/training');
    await page.getByRole('button', {name: '查看完整模型评价'}).click();
    await expect(page.locator('.evaluation-grid .chart svg').first()).toBeVisible();
    await checkLayout(page);
    await expect(page.locator('.confusion-heatmap')).toBeVisible();
    await page.locator('.model-diagnostics > summary').hover();
    await expect(page.locator('.model-diagnostics > summary')).toHaveCSS('color','rgb(241, 245, 249)');
    await page.mouse.move(0,0);
    await expect(page.locator('.model-diagnostics > summary')).toHaveCSS('color','rgb(203, 213, 225)');
    await page.getByRole('button',{name:'双通道联合',exact:true}).click();
    await expect(page.locator('.joint-grid svg')).toBeVisible();
    await checkLayout(page);
    await page.getByRole('button',{name:'本地适配微调'}).click();
    await expect(page.locator('.local-tools')).toBeVisible();
    await checkLayout(page);
  });
}
