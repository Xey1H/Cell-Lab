import {expect, test, type Page} from '@playwright/test';

async function checkLayout(page: Page) {
  const panels = page.locator([
    'html', 'body', '.topbar', '.app-shell', '.field-page', '.field-page > section',
    '.workspace', '.studio-view-row', '.studio-imaging', '.analysis-page', '.lab-report',
    '.training-page', '.chart-panel', '.class-performance', '.split-table',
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
    const example = page.getByRole('button', {name: '荧光示例', exact: true});
    await expect(example).toHaveCSS('transition-duration', '0s');
    await example.click();
    const image = page.locator('.field-canvas img');
    await expect(image).toBeVisible();
    await expect(image).toHaveCSS('filter', 'none');
    await checkLayout(page);

    await page.goto('/?starter=1#/studio');
    await expect(page.locator('.webgl-host canvas').first()).toBeVisible();
    await expect(page.locator('.source-illustrative')).toHaveText('Illustrative');
    await checkLayout(page);

    await page.goto('/?starter=1#/analysis?summary=1');
    await expect(page.locator('.lab-report .group-plot svg g rect').first())
      .toHaveCSS('fill', 'rgb(56, 189, 248)');
    await checkLayout(page);

    await page.goto('/?starter=1#/training');
    await page.getByRole('button', {name: '查看完整模型评价'}).click();
    await expect(page.locator('.evaluation-grid .chart svg').first()).toBeVisible();
    await checkLayout(page);
  });
}
