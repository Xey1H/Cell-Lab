import {expect, type Page} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const examples = fileURLToPath(new URL('../../examples/', import.meta.url));
export const cell = (id: number, ch = 3) => examples + 'paired_cells/' + id + '_Ch' + ch + '.ome.jpg';
export const field = (channel: 'brightfield' | 'fluorescence') => examples + 'fields/' +
  (channel === 'brightfield' ? 'brightfield_cho_cells.png' : 'fluorescence_human_mitosis.tif');
export const reviewedIds = [34551,24520,18783,9233,1816,44659,45400,35816,33990,45114,44601,41039];

export async function importField(page: Page, channel: 'brightfield' | 'fluorescence', useDefault = false) {
  const pane = page.locator('.field-page');
  await pane.getByRole('button', {name: channel === 'brightfield' ? '明场' : '荧光', exact:true}).click();
  await pane.locator('input[type=file]').setInputFiles(field(channel));
  await expect(pane.locator('.field-canvas img')).toBeVisible({timeout:30000});
  if (channel === 'brightfield' && useDefault) {
    const estimate = await pane.getByText(/自动估计直径 \d+ px/).textContent();
    const diameter = Number(estimate?.match(/\d+/)?.[0]);
    expect(diameter).toBeGreaterThanOrEqual(56);
    expect(diameter).toBeLessThanOrEqual(78);
    const count = await pane.locator('.field-canvas g rect').count();
    expect(count).toBeGreaterThanOrEqual(18);
    expect(count).toBeLessThanOrEqual(26);
  } else if (channel === 'brightfield') {
    if(!await pane.locator('.field-advanced').first().evaluate((el:HTMLDetailsElement)=>el.open)) await pane.getByText('高级检测参数', {exact:true}).click();
    await pane.getByRole('slider', {name:'预计直径'}).fill('68');
    await pane.getByRole('button', {name:/更新选框|重新检测/}).click();
    await expect(pane.locator('.field-selection')).toHaveText('21 / 22 已选', {timeout:30000});
  }
  await expect(pane.getByRole('button',{name:'补框',exact:true})).toBeEnabled({timeout:30000});
}

export async function importCells(page: Page, ids: number[], channel: 'brightfield' | 'fluorescence' | 'paired' = 'brightfield') {
  await page.goto('/#/analysis');
  const names = {brightfield:'明场', fluorescence:'荧光', paired:'双通道配对'};
  await page.getByRole('button',{name:names[channel],exact:true}).click();
  const paths = ids.flatMap(id=>channel==='paired'?[cell(id,3),cell(id,4)]:[cell(id,channel==='brightfield'?3:4)]);
  await page.locator('.analysis-page input[type=file]').setInputFiles(paths);
  await expect(page.locator('.batch-toolbar')).toContainText(paths.length+' / '+paths.length,{timeout:60000});
  await expect(page.locator('.batch-cell')).toHaveCount(paths.length);
}

export async function importedProject(page: Page, ids: number[], channel: 'brightfield' | 'fluorescence' = 'brightfield') {
  await importCells(page, ids, channel);
  await page.locator('.project-menu > summary').click();
  await page.locator('.legacy-export > summary').click();
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'仅导出项目 JSON'}).click();
  return JSON.parse(readFileSync(await (await download).path(),'utf8'));
}

export async function importSingle(page: Page, id: number, channel: 'brightfield' | 'fluorescence' = 'brightfield') {
  await page.goto('/#/studio'+(channel==='fluorescence'?'?channel=fluorescence':''));
  await page.getByLabel(channel==='fluorescence'?'荧光图像文件':'明场图像文件').setInputFiles(cell(id,channel==='fluorescence'?4:3));
  await expect(page.locator('.prob-value')).toBeVisible({timeout:30000});
}
