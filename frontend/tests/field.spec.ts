import {test,expect} from '@playwright/test';
import {unzipSync,strFromU8} from 'fflate';
import {readFileSync} from 'node:fs';

test('field, reviewed intensity plot, project snapshots and label export',async({page})=>{
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  const button=(name:string|RegExp)=>page.getByRole('button',{name,exact:typeof name==='string'});
  await page.goto('/#/field');
  await button('荧光').click();
  const png=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=600;canvas.height=340;
    const ctx=canvas.getContext('2d')!;
    ctx.fillStyle='black';ctx.fillRect(0,0,600,340);
    for(let x=55;x<590;x+=81)for(let y=50;y<330;y+=75){
      ctx.beginPath();ctx.fillStyle='rgb('+[x%100+130,x%100+130,x%100+130]+')';
      ctx.arc(x,y,14,0,2*Math.PI);ctx.fill();
    }
    return canvas.toDataURL().split(',')[1];
  });
  await page.locator('.field-page input[type=file]').setInputFiles({name:'field.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await expect(page.locator('.field-canvas rect')).toHaveCount(28);
  await button('清空选择').click();
  await page.locator('.field-canvas img').evaluate(el=>{
    const box=el.getBoundingClientRect();
    el.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:box.x+box.width*55/600,clientY:box.y+box.height*50/340}));
  });
  await page.screenshot({path:'data/field-check.png'});
  await button(/批量分析 1 个目标/).click();
  await expect(page.locator('.batch-cell')).toContainText('视野裁剪');
  await page.locator('.batch-cell').click();
  await page.locator('.prediction-info').hover();
  await expect(page.getByRole('tooltip')).toContainText('视野 #');
  await page.getByLabel(/人工阶段标签/).selectOption('G1');
  await page.locator('.review-form input[type=checkbox]').check();
  await button(/采用 G1|确认预测/).click();
  await page.getByRole('link',{name:'查看实验统计 →'}).click();
  // The synthetic optical target is outside the biological model domain.
  await expect(page.locator('.qc-funnel b')).toHaveText(['1','0','0','0']);
  await button('批量列表').click();
  await button('荧光').click();
  await page.locator('.analysis-page input[type=file]').setInputFiles('data/fluorescence-examples/34551_Ch4.ome.jpg');
  await expect(page.locator('.batch-toolbar')).toContainText('2 / 2');
  await page.locator('.batch-cell').filter({hasText:'34551_Ch4'}).click();
  await page.getByLabel(/人工阶段标签/).selectOption('G1');
  await page.locator('.review-form input[type=checkbox]').check();
  await button(/采用 G1|确认预测/).click();
  await page.getByRole('link',{name:'查看实验统计 →'}).click();
  await expect(page.locator('.qc-funnel b')).toHaveText(['2','1','1','1']);
  await button('积分灰度直方图').click();
  await expect(page.locator('.group-plot svg')).toContainText('n = 1');
  await page.locator('.group-plot').scrollIntoViewIfNeeded();
  await page.screenshot({path:'data/plot-check.png'});
  const download=page.waitForEvent('download');
  await button('导出 SVG').click();
  expect(readFileSync((await (await download).path())!,'utf8')).toContain('积分灰度');
  await page.getByRole('link',{name:/模型与微调/}).click();
  await page.getByRole('button',{name:'本地适配微调'}).click();
  await page.getByLabel('本地训练通道').selectOption('fluorescence');
  const archive=page.waitForEvent('download');
  await button(/导出标注 ZIP/).click();
  const files=unzipSync(readFileSync((await (await archive).path())!));
  expect(strFromU8(files['labels.csv'])).toContain('fluorescence/G1/1.png');
  await expect(button('训练本地适配层')).toBeDisabled();
  await expect(page.locator('section.local-tools')).toContainText('还缺 10 张');
  await page.locator('.project-menu summary').click();
  await button(/本机项目管理/).click();
  const response=page.waitForResponse(r=>r.url().endsWith('/api/projects')&&r.request().method()==='POST');
  await button(/保存当前快照/).click();
  const {id}=await (await response).json();
  try{
    await page.locator('.project-row').first().getByRole('button',{name:'打开'}).click();
    await page.locator('.app-dialog').getByRole('button',{name:'打开'}).click();
    await expect(page.locator('.project-library')).not.toBeVisible();
    await expect(page.getByRole('button',{name:/导出标注 ZIP/})).toContainText('2 张');
  }finally{
    await page.request.delete('/api/projects/'+id,{headers:{'X-Cell-Lab':'local'}});
  }
  expect(errors).toEqual([]);
});