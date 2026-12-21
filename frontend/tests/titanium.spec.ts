import {expect, test, type Page} from '@playwright/test';

async function checkLayout(page: Page) {
  const panels = page.locator([
    'html', 'body', '.topbar', '.app-shell', '.field-page', '.field-page > section',
    '.workspace', '.studio-view-row', '.studio-imaging', '.analysis-page', '.lab-report',
    '.training-page', '.chart-panel', '.class-performance', '.split-table',
    '.guide-lab', '.field-toolbar', '.field-idle', '.diagnostic-grid', '.joint-grid', '.research', '.cycle-grid',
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
    const example = page.getByRole('button', {name: '明场示例', exact: true});
    await expect(example).toHaveCSS('transition-duration', '0s');
    await example.click();
    const image = page.locator('.field-canvas img');
    await expect(image).toBeVisible({timeout:20000});
    await expect(image).toHaveCSS('filter', 'none');
    await expect(page.locator('.field-selection')).toHaveText('21 / 22 已选');
    await checkLayout(page);
    await page.getByRole('button', {name: '荧光示例', exact: true}).click();
    await expect(page.locator('.demo-note').first()).toContainText('教学示例');
    await expect(image).toBeVisible({timeout:20000});
    await checkLayout(page);

    await page.goto('/?starter=1#/studio');
    await expect(page.locator('.webgl-host canvas').first()).toBeVisible();
    await expect(page.locator('.source-illustrative')).toHaveText('Illustrative');
    await checkLayout(page);

    await page.goto('/?starter=1#/analysis?summary=1');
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

    await page.goto('/?starter=1#/training');
    await page.getByRole('button', {name: '查看完整模型评价'}).click();
    await expect(page.locator('.evaluation-grid .chart svg').first()).toBeVisible();
    await checkLayout(page);
    await page.locator('.model-diagnostics > summary').click();
    await expect(page.locator('.confusion-heatmap')).toBeVisible();
    await expect(page.locator('.model-diagnostics > summary')).toHaveCSS('color','rgb(241, 245, 249)');
    await page.mouse.move(0,0);
    await expect(page.locator('.model-diagnostics > summary')).toHaveCSS('color','rgb(203, 213, 225)');
    await page.locator('.joint-card > summary').click();
    await expect(page.locator('.joint-grid svg')).toBeVisible();
    await checkLayout(page);
    await page.getByRole('button',{name:'本地适配微调'}).click();
    await expect(page.getByText('示例仅供查看 · 本地项目可微调')).toBeVisible();
    await checkLayout(page);
    await page.goto('/#/guide');
    await expect(page.locator('.lesson-art')).toBeVisible();
    await checkLayout(page);
  });
}
