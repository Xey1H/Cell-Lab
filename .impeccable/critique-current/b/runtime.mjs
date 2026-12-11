import {chromium} from '../../../frontend/node_modules/playwright/index.mjs';
import {writeFileSync} from 'node:fs';
const report={};
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1366,height:768}});
const errors=[],warnings=[],requests=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')warnings.push({type:m.type(),text:m.text()});});page.on('requestfailed',r=>requests.push({url:r.url(),error:r.failure()?.errorText}));
await page.goto('http://127.0.0.1:5173');await page.locator('.sample').first().waitFor();
await page.locator('.sample').first().click();await page.locator('.prob-value').waitFor();
report.realSample={prediction:await page.locator('.prediction-title').innerText(),status:await page.locator('.service').innerText()};
await page.getByRole('button',{name:/Analysis Lab/}).click();
report.historyBeforeBack={hash:await page.evaluate(()=>location.hash),analysisVisible:await page.locator('.analysis-page').count()};
await page.goBack();await page.waitForTimeout(500);
report.historyAfterBack={hash:await page.evaluate(()=>location.hash),analysisVisible:await page.locator('.analysis-page').count(),workspaceVisible:await page.locator('.workspace').count()};
// Start with clean route for the batch retention check.
await page.goto('http://127.0.0.1:5173/#analysis');await page.locator('input[type=file]').setInputFiles('data/examples/34551_Ch3.ome.jpg');
await page.waitForFunction(()=>document.querySelector('.batch-toolbar')?.textContent?.includes('1 / 1'));
report.batchProcessed={cells:await page.locator('.batch-cell').count(),text:await page.locator('.batch-cell').innerText()};
await page.locator('.batch-cell').first().click();await page.getByRole('button',{name:/Analysis Lab/}).click();
report.batchAfterReturn={cells:await page.locator('.batch-cell').count(),empty:await page.locator('.batch-empty').innerText()};
// Export an original-image view: observe feedback, not an assertion.
await page.getByRole('button',{name:/Studio/}).click();await page.getByRole('button',{name:'原图与轮廓',exact:true}).click();await page.getByRole('button',{name:'导出',exact:true}).click();await page.getByRole('button',{name:'导出 PNG',exact:true}).click();
report.originalExport={notice:await page.locator('.notice').innerText()};
await page.setViewportSize({width:390,height:844});await page.goto('http://127.0.0.1:5173');await page.waitForTimeout(1200);
report.mobile=await page.evaluate(()=>{
 const visible=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight};
 const controls=[...document.querySelectorAll('button')].filter(visible).map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {name:e.getAttribute('aria-label')||e.textContent.trim()||e.title,width:r.width,height:r.height,fontSize:s.fontSize}});
 return {width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,controls};
});
report.errors=errors;report.warnings=warnings;report.failedRequests=requests;
writeFileSync('.impeccable/critique-current/b/runtime.json',JSON.stringify(report,null,2));await browser.close();
