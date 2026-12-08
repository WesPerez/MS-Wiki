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
const mime={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.png':'image/png'};
const server=http.createServer(async(req,res)=>{
  try{
    if(req.url==='/fixture'){
      res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/assets/calculators.css"><div data-ms-tool="damage"></div><div data-ms-tool="farm"></div><div data-ms-tool="bosses"></div><script src="/assets/calculator-core.js"></script><script src="/assets/screenshot-ocr.js"></script><script src="/assets/screenshot-library.js"></script><script src="/assets/calculators.js"></script>');return;
    }
    const file=path.resolve(root,'.'+decodeURI(req.url.split('?')[0]));if(!file.startsWith(root+path.sep))throw new Error('path');
    res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await fs.readFile(file));
  }catch(e){res.statusCode=404;res.end('missing');}
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const port=server.address().port;
  const browser=await chromium.launch({channel:process.env.MS_WIKI_BROWSER_CHANNEL||'msedge',headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.goto(`http://127.0.0.1:${port}/fixture`);
    const bosses=page.locator('[data-ms-tool="bosses"]');
    await bosses.locator('.ms-card').first().waitFor();
    assert.equal(await bosses.locator('.ms-card').count(),82);
    assert.equal(await bosses.locator('.ms-card').filter({hasText:'培罗德'}).count(),0);
    await bosses.locator('[data-field="group"]').selectOption('4');assert.equal(await bosses.locator('.ms-card').count(),5);
    assert.match(await bosses.textContent(),/历史／旧赛季资料/);
    await bosses.locator('[data-field="group"]').selectOption('all');assert.equal(await bosses.locator('.ms-card').count(),90);
    const icon=bosses.locator('.ms-item-icon').first();await icon.click();assert.equal(await icon.getAttribute('aria-expanded'),'true');assert.ok(await page.locator('#ms-item-details').isVisible());assert.ok((await page.locator('#ms-item-details .ms-item-description').textContent()).length>10);await page.keyboard.press('Escape');assert.equal(await page.locator('#ms-item-details').isVisible(),false);
    const damage=page.locator('[data-ms-tool="damage"]'),farm=page.locator('[data-ms-tool="farm"]');
    await damage.getByRole('tab',{name:'装备比较'}).click();
    const next=damage.locator('.ms-equipment .ms-card').nth(1);
    await next.locator('[data-field="boss"]').fill('10');
    assert.equal(await damage.locator('.ms-gain').textContent(),'+2.000%');
    await next.getByRole('button',{name:'粘贴截图 ›'}).click();
    const gear=page.getByRole('dialog',{name:'准备替换的装备识图'});
    await gear.locator('textarea').fill('BOSS傷害 : +30%');await gear.getByRole('button',{name:'从文字提取并填入'}).click();
    assert.equal(await gear.locator('input[type=checkbox]').count(),0);assert.equal(await gear.locator('[data-field="attack"]').inputValue(),'0');await gear.getByRole('button',{name:'确认替换这件装备'}).click();assert.equal(await next.locator('[data-field="boss"]').inputValue(),'30');
    await next.getByRole('button',{name:'粘贴截图 ›'}).click();await gear.locator('textarea').fill('DEX : +100');await gear.getByRole('button',{name:'从文字提取并填入'}).click();
    assert.equal(await gear.locator('[data-field="boss"]').inputValue(),'0');
    await gear.locator('textarea').fill('攻擊力 +41\nSET\n2套裝效果\n攻擊力 +20');await gear.getByRole('button',{name:'从文字提取并填入'}).click();
    assert.match(await gear.locator('.ms-paste > .ms-hint[role="status"]').textContent(),/套装面板/);assert.equal(await gear.locator('[data-field="main"]').inputValue(),'');
    await gear.getByRole('button',{name:'确认替换这件装备'}).click();assert.ok(await gear.isVisible());assert.equal(await next.locator('[data-field="boss"]').inputValue(),'30');await gear.getByRole('button',{name:'关闭 ×'}).click();
    await farm.getByRole('button',{name:'选择怪物 ›'}).click();const picker=page.getByRole('dialog',{name:'选择练级怪物'});
    await picker.locator('[data-field="query"]').fill('8645123');assert.equal(await picker.locator('.ms-monster-row').count(),1);
    await picker.getByRole('button',{name:'选用',exact:true}).click();assert.equal(await farm.locator('.ms-editor [data-field="baseExp"]').inputValue(),'1725461');assert.equal(await farm.locator('.ms-editor [data-field="baseMeso"]').inputValue(),'1950');
    assert.equal(await picker.isVisible(),false);
    await page.getByLabel('筛选 BOSS 表').fill('混沌');assert.ok(await page.locator('[data-ms-tool="bosses"] .ms-card').count()>0);
    await page.locator('[data-ms-tool="bosses"] .ms-boss-details').first().click();assert.ok(await page.getByRole('dialog',{name:'BOSS 详细资料'}).isVisible());await page.keyboard.press('Escape');
    await damage.getByRole('tab',{name:'角色与明细'}).click();await damage.getByRole('button',{name:'填写自己的角色'}).click();
    await damage.locator('.ms-profile [data-field="main"]').fill('41423');
    await damage.locator('.ms-split-row[data-kind="main"] button').click();
    const detail=page.getByRole('dialog',{name:'主属性悬浮明细'});
    await detail.locator('textarea').fill('[套用中的數值]\n基本數值 : 4731\n% 數值 : 185%\n% 未套用數值 : 27940\n[基本數值]\n技能 : 477');
    await detail.getByRole('button',{name:'从文字提取并填入'}).click();assert.equal(await detail.locator('[data-field="total"]').inputValue(),'41423');
    await detail.getByRole('button',{name:'核对并填回明细'}).click();assert.equal(await damage.locator('.ms-split [data-field="mainBase"]').inputValue(),'4731');
    assert.equal(await damage.locator('.ms-profile [data-field="attack"]').inputValue(),'');
    // Editing a panel total invalidates its old import draft, including the
    // prefilled total; the next extraction must read the updated profile.
    await damage.locator('.ms-profile [data-field="main"]').fill('44148');
    await damage.locator('.ms-split-row[data-kind="main"] button').click();
    assert.equal(await detail.locator('[data-field="total"]').inputValue(),'');
    await detail.locator('textarea').fill('[套用中的數值]\n基本值:5687\n值:185%\n%未套用數值:27940');
    await detail.getByRole('button',{name:'从文字提取并填入'}).click();
    assert.equal(await detail.locator('[data-field="total"]').inputValue(),'44148');
    assert.equal(await detail.locator('[data-field="pct"]').inputValue(),'185');
    await detail.getByRole('button',{name:'核对并填回明细'}).click();
    assert.equal(await detail.isVisible(),false);
    assert.equal(await damage.locator('.ms-split [data-field="mainBase"]').inputValue(),'5687');
    await damage.locator('.ms-profile [data-field="main"]').fill('41423');
    await damage.locator('.ms-profile [data-field="attack"]').fill('4099');
    await damage.locator('.ms-split-row[data-kind="attack"] button').click();
    const attackDetail=page.getByRole('dialog',{name:'攻击／魔攻悬浮明细'});
    assert.equal(await attackDetail.locator('[data-field="fixed"]').inputValue(),'0');
    await attackDetail.locator('textarea').fill('[套用中的數值]\n基本數值:2060\n%數值:99%');
    await attackDetail.getByRole('button',{name:'从文字提取并填入'}).click();
    assert.equal(await attackDetail.locator('[data-field="fixed"]').inputValue(),'0');
    await attackDetail.getByRole('button',{name:'核对并填回明细'}).click();
    assert.equal(await attackDetail.isVisible(),false);
    assert.equal(await damage.locator('.ms-split [data-field="attackBase"]').inputValue(),'2060');
    assert.equal(await damage.locator('.ms-split [data-field="fixedAttack"]').inputValue(),'0');
    // Default zero does not bypass required data or total consistency checks.
    await damage.locator('.ms-split-row[data-kind="attack"] button').click();
    await attackDetail.locator('textarea').fill('[套用中的數值]\n基本數值:2060');
    await attackDetail.getByRole('button',{name:'从文字提取并填入'}).click();
    assert.equal(await attackDetail.locator('[data-field="pct"]').inputValue(),'');
    await attackDetail.getByRole('button',{name:'核对并填回明细'}).click();assert.ok(await attackDetail.isVisible());
    await attackDetail.getByRole('button',{name:'关闭 ×'}).click();
    await damage.locator('.ms-split-row[data-kind="main"] button').click();
    await detail.locator('textarea').fill('[套用中的數值]\n基本值:4731\n%值:185%');
    await detail.getByRole('button',{name:'从文字提取并填入'}).click();
    assert.equal(await detail.locator('[data-field="fixed"]').inputValue(),'0');
    await detail.getByRole('button',{name:'核对并填回明细'}).click();
    assert.ok(await detail.isVisible());assert.match(await detail.locator('.ms-panel-footer').textContent(),/无法还原/);
    assert.equal(await damage.locator('.ms-split [data-field="fixedMain"]').inputValue(),'27940');
    await detail.getByRole('button',{name:'关闭 ×'}).click();
    // Real clipboard event and WASM OCR. Optional user photo stays outside the repo.
    await damage.locator('.ms-split-row[data-kind="main"] button').click();
    let photo=process.env.MS_WIKI_TEST_PHOTO?await fs.readFile(process.env.MS_WIKI_TEST_PHOTO):null;
    await page.evaluate(async({data})=>{
      let blob;
      if(data)blob=await(await fetch('data:image/jpeg;base64,'+data)).blob();
      else{const canvas=document.createElement('canvas');canvas.width=900;canvas.height=330;const c=canvas.getContext('2d');c.fillStyle='#15263b';c.fillRect(0,0,900,330);c.fillStyle='#fff';c.font='bold 34px Microsoft JhengHei';['[套用中的數值]','基本數值 : 4731','% 數值 : 185%','% 未套用數值 : 27940'].forEach((t,i)=>c.fillText(t,25,55+i*70));blob=await new Promise(r=>canvas.toBlob(r));}
      const dt=new DataTransfer();dt.items.add(new File([blob],'stat.png',{type:blob.type}));document.querySelector('[aria-label="主属性悬浮明细"] .ms-paste').dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));
    },{data:photo?.toString('base64')});
    await page.waitForFunction(()=>/已提取|识别失败|未找到/.test(document.querySelector('[aria-label="主属性悬浮明细"] .ms-paste > .ms-hint[role="status"]').textContent),null,{timeout:120000});
    if(photo){
      const img=detail.locator('.ms-paste img');await img.scrollIntoViewIfNeeded();const rect=await img.boundingBox();
      // Actual drag selection, original photo 1280x1700; only the applied block.
      await page.mouse.move(rect.x+rect.width*316/1280,rect.y+rect.height*715/1700);await page.mouse.down();
      await page.mouse.move(rect.x+rect.width*966/1280,rect.y+rect.height*917/1700,{steps:10});await page.mouse.up();
      await detail.getByRole('button',{name:'识别框选区域'}).click();
      await page.waitForFunction(()=>/已提取|识别失败|未找到/.test(document.querySelector('[aria-label="主属性悬浮明细"] .ms-paste > .ms-hint[role="status"]').textContent),null,{timeout:120000});
    }
    console.log('OCR:',await detail.locator('.ms-paste > .ms-hint[role="status"]').textContent());console.log('OCR raw:',await detail.locator('textarea').inputValue());
    await detail.getByRole('button',{name:'从文字提取并填入'}).click();
    assert.equal(await detail.locator('[data-field="base"]').inputValue(),'4731');assert.equal(await detail.locator('[data-field="pct"]').inputValue(),'185');assert.equal(await detail.locator('[data-field="fixed"]').inputValue(),'27940');
    await detail.getByRole('button',{name:'核对并填回明细'}).click();
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:process.env.MS_WIKI_SCREENSHOT||path.join(require('node:os').tmpdir(),'ms-wiki-tools-desktop-v2.png'),fullPage:false});
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'mobile layout overflows');
    await damage.getByRole('button',{name:'粘贴角色面板 ›'}).click();
    assert.ok(await page.getByRole('dialog',{name:'角色面板识图'}).isVisible());
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'mobile drawer overflows');
    await page.screenshot({path:path.join(require('node:os').tmpdir(),'ms-wiki-tools-mobile-v2.png'),fullPage:false});
    console.log('Passed desktop/mobile UI, boss filtering, formula update and real clipboard OCR.');assert.deepEqual(errors,[]);
  }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
