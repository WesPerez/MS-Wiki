// Isolated browser smoke test; uses the host's bundled Playwright, installs nothing.
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const bundle=process.env.MS_WIKI_NODE_MODULES;
const requireBundle=bundle?createRequire(path.join(bundle,'__mswiki__.cjs')):require;
const {chromium}=requireBundle('playwright');
const root=path.resolve(__dirname,'../docs');
const mime={'.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.png':'image/png'};
const server=http.createServer(async(req,res)=>{
  try{
    if(req.url==='/fixture'){
      res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/assets/calculators.css"><div data-ms-tool="damage"></div><div data-ms-tool="farm"></div><div data-ms-tool="bosses"></div><script src="/assets/calculator-core.js"></script><script src="/assets/screenshot-ocr.js"></script><script src="/assets/calculators.js"></script>');return;
    }
    const file=path.resolve(root,'.'+decodeURI(req.url.split('?')[0]));if(!file.startsWith(root+path.sep))throw new Error('path');
    res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await fs.readFile(file));
  }catch(e){res.statusCode=404;res.end('missing');}
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const port=server.address().port;
  const browser=await chromium.launch({channel:'msedge',headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.goto(`http://127.0.0.1:${port}/fixture`);
    await page.locator('[data-ms-tool="bosses"] .ms-card').nth(89).waitFor();
    assert.equal(await page.locator('[data-ms-tool="bosses"] .ms-card').count(),90);
    assert.equal(await page.locator('[data-ms-tool="farm"] table').count(),2);
    const next=page.locator('[data-ms-tool="damage"] .ms-card').nth(1);
    await next.locator('[data-field="boss"]').fill('10');await page.getByRole('button',{name:'计算换装与各属性收益',exact:true}).click();
    assert.equal(await page.locator('.ms-gain').textContent(),'+2.000%');
    const equipmentText=next.locator('textarea');await equipmentText.fill('BOSS傷害 : +30%');await next.getByRole('button',{name:'从文字提取并填入'}).click();assert.equal(await next.locator('[data-field="boss"]').inputValue(),'30');
    await equipmentText.fill('DEX : +100');await next.getByRole('button',{name:'从文字提取并填入'}).click();assert.equal(await next.locator('[data-field="boss"]').inputValue(),'0');
    await page.getByLabel('筛选 BOSS 表').fill('混沌');assert.ok(await page.locator('[data-ms-tool="bosses"] .ms-card').count()>0);
    // Exercise actual pasted-image event and real WASM recognition with a game-colour fixture.
    const result=await page.evaluate(async()=>{
      const canvas=document.createElement('canvas');canvas.width=1000;canvas.height=500;const c=canvas.getContext('2d');
      c.fillStyle='#15263b';c.fillRect(0,0,1000,500);c.fillStyle='#fff';c.font='bold 38px Microsoft JhengHei';
      ['DEX : 50000','STR : 5000','攻擊力 : 4000','爆擊率 : 100%','BOSS 傷害 : 300%','爆擊傷害 : 80%'].forEach((t,i)=>c.fillText(t,30,65+i*65));
      const blob=await new Promise(r=>canvas.toBlob(r));const dt=new DataTransfer();dt.items.add(new File([blob],'stat.png',{type:'image/png'}));
      document.querySelector('.ms-paste').dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));
      return canvas.toDataURL();
    });
    await page.waitForFunction(()=>document.querySelector('.ms-paste').textContent.includes('置信度')||document.querySelector('.ms-paste').textContent.includes('识别失败'),{timeout:120000});
    const status=await page.locator('.ms-paste [role="status"]').first().textContent();console.log('OCR:',status);
    assert.ok(!status.includes('识别失败'),status);assert.match(await page.locator('.ms-paste textarea').first().inputValue(),/50000/);
    assert.equal(await page.locator('[data-ms-tool="damage"] > .ms-grid [data-field="main"]').inputValue(),'50000');
    console.log('OCR raw:',await page.locator('.ms-paste textarea').first().inputValue());
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:process.env.MS_WIKI_SCREENSHOT||path.join(process.env.TEMP,'ms-wiki-tools-desktop.png'),fullPage:false});
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'mobile layout overflows');
    console.log('Passed desktop/mobile UI, boss filtering, formula update and real clipboard OCR.');assert.deepEqual(errors,[]);
  }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
