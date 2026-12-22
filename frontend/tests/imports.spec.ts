import {test, expect} from '@playwright/test';
import {cell, importCells, importField} from './images';
import {readFileSync} from 'node:fs';

test('external files use the persistent project and joint analysis', async ({page})=>{
  const calls:string[]=[];
  page.on('request',r=>calls.push(r.url()));
  await page.goto('/');
  await expect(page.locator('.field-idle')).toBeVisible();
  await importField(page,'brightfield',true);
  await importField(page,'fluorescence');
  await importCells(page,[32898,44601,47789],'paired');
  await expect(page.locator('.batch-cell').filter({hasText:'32898_Ch4'})).toContainText('预测分歧');
  await page.locator('.batch-cell').filter({hasText:'32898_Ch4'}).click();
  await page.getByRole('button',{name:'双通道联合',exact:true}).click();
  await expect(page.locator('.inspector')).toContainText('Telophase');
  await expect(page.locator('.project-menu-title .save-state')).toContainText('已保存到此浏览器');
  await page.reload();
  await expect(page.locator('.evidence-meta').first()).toContainText('32898_Ch4');
  expect(calls.some(url=>/\/api\/(?:fluorescence\/)?samples(?:\/|$)/.test(url))).toBe(false);
});

test('drag a real crop into a new workspace',async({page})=>{
  await page.goto('/#/studio');
  await expect(page.locator('.empty-library')).toContainText('暂无项目样本');
  const dataTransfer=await page.evaluateHandle(bytes=>{
    const transfer=new DataTransfer();
    transfer.items.add(new File([new Uint8Array(bytes)],'24520_Ch3.ome.jpg',{type:'image/jpeg'}));
    return transfer;
  },[...readFileSync(cell(24520))]);
  await page.locator('.studio-viewport').dispatchEvent('drop',{dataTransfer});
  await expect(page.locator('.prob-value')).toBeVisible();
  await expect(page.locator('.recent-row')).toHaveCount(1);
});
