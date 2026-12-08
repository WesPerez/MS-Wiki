// One fixture checks every typed image and failed-fetch recovery; optional
// published/built mode visits every menu leaf without duplicating test files.
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const {chromium}=(process.env.MS_WIKI_NODE_MODULES?createRequire(path.join(process.env.MS_WIKI_NODE_MODULES,'__visuals__.cjs')):require)('playwright');
const docs=path.resolve(__dirname,'../docs');
const serveRoot=process.env.MS_WIKI_SITE?path.resolve(process.env.MS_WIKI_SITE):docs;
const groups={item:'items',skill:'skills',npc:'npcs',boss:'bosses',monster:'monsters',job:'jobs',system:'systems'};
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;');
(async()=>{let server,browser;try{
 const visuals=JSON.parse(await fs.readFile(path.join(docs,'assets/data/visuals.json'),'utf8'));
 const records=Object.entries(groups).flatMap(([kind,group])=>Object.entries(visuals[group]||{}).filter(([,r])=>r.image).map(([key])=>({kind,key})));
 const fixture='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/assets/calculators.css"><article>'+records.map(({kind,key})=>`<span data-ms-${kind}="${escape(key)}"></span>`).join('')+'</article><script src="/assets/calculator-core.js"></script><script src="/assets/calculators.js"></script>';
 server=http.createServer(async(req,res)=>{try{if(req.url==='/fixture'){res.setHeader('Content-Type','text/html;charset=utf-8');res.end(fixture);return;}let pathname=decodeURIComponent(new URL(req.url,'http://local').pathname);if(pathname.endsWith('/'))pathname+='index.html';const target=path.resolve(serveRoot,'.'+pathname);if(!target.startsWith(serveRoot+path.sep))throw Error('path');res.setHeader('Content-Type',({'.html':'text/html;charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'})[path.extname(target)]||'application/octet-stream');res.end(await fs.readFile(target));}catch{res.statusCode=404;res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch({channel:process.env.MS_WIKI_BROWSER_CHANNEL||'chromium',headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${server.address().port}/fixture`);await page.waitForFunction(count=>document.querySelectorAll('.ms-item-icon').length===count,records.length);
 const broken=await page.locator('.ms-item-image').evaluateAll(async imgs=>{for(const img of imgs)img.loading='eager';return(await Promise.all(imgs.map(async img=>{try{await Promise.race([img.decode(),new Promise((_,reject)=>setTimeout(()=>reject(Error('decode timeout')),30000))]);return null;}catch{return img.src;}}))).filter(Boolean);});assert.deepEqual(broken,[]);
 const tip=page.locator('#ms-item-details');
 for(const name of ['凯伊（P宠）','凯伊','灿烂英雄的证据','月光扩展','英雄','蕾媞','亚乌尔','永恒米特拉的愤怒选择箱']){
  await page.getByRole('button',{name,exact:true}).first().click();await tip.waitFor();assert.equal(await tip.getAttribute('role'),'dialog');assert.ok((await tip.innerText()).includes(name));assert.ok(await tip.getByRole('link',{name:/图片来源/}).count());await page.keyboard.press('Escape');assert.equal(await tip.isVisible(),false);
 }
 await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'月光扩展',exact:true}).click();const box=await tip.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=391&&box.y>=0&&box.y+box.height<=845);await tip.getByRole('button',{name:'关闭详情'}).click();
 // A transient network failure remains visible and can recover on the same page.
 const retry=await browser.newPage();await retry.route('**/data/visuals.json*',r=>r.fulfill({status:503,body:'unavailable'}));await retry.goto(`http://127.0.0.1:${server.address().port}/fixture`);await retry.getByRole('button',{name:'图片未载入，重试',exact:true}).first().waitFor();assert.equal(await retry.locator('.ms-item-icon').count(),0);await retry.unroute('**/data/visuals.json*');await retry.getByRole('button',{name:'图片未载入，重试',exact:true}).first().click();await retry.locator('.ms-item-icon').waitFor();assert.equal(await retry.locator('.ms-item-icon').count(),1);await retry.close();
 assert.deepEqual(errors,[]);console.log(`PASS ${records.length} typed entities decoded; separate pet/boss/job/skill/NPC identities, sources, mobile and failed-fetch retry.`);
 if(process.env.MS_WIKI_BASE_URL||process.env.MS_WIKI_SITE){
  const requested=process.env.MS_WIKI_BASE_URL||`http://127.0.0.1:${server.address().port}/`;const base=requested.endsWith('/')?requested:requested+'/';
  const coverage=JSON.parse(await fs.readFile(path.join(docs,'assets/data/visual-coverage.json'),'utf8'));
  for(const row of coverage.pages){const url=base+row.page.replace(/index\.md$/,'').replace(/\.md$/,'/');const response=await page.goto(url,{waitUntil:'networkidle'});assert.equal(response.status(),200,row.page);await page.waitForFunction(()=>![...document.querySelectorAll('article [data-mounted]')].some(e=>e.dataset.mounted==='loading'));assert.equal(await page.locator('article .ms-image-retry').count(),0,row.page);const failed=await page.locator('article img').evaluateAll(async imgs=>{for(const img of imgs)img.loading='eager';return(await Promise.all(imgs.map(async img=>{try{await Promise.race([img.decode(),new Promise((_,reject)=>setTimeout(()=>reject(Error('decode timeout')),30000))]);return null;}catch{return img.src;}}))).filter(Boolean);});assert.deepEqual(failed,[],row.page);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),row.page+' overflow');console.log('PAGE',row.page,await page.locator('article .ms-item-icon').count());}
  console.log('PASS all navigation leaf pages loaded and article images decoded.');
 }
}finally{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
