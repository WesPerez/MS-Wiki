// Verify exact inline asset mappings and the shared item/skill/NPC detail UI.
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {createRequire}=require('node:module');
const {chromium}=(process.env.MS_WIKI_NODE_MODULES?createRequire(path.join(process.env.MS_WIKI_NODE_MODULES,'__visuals__.cjs')):require)('playwright');
const docs=path.resolve(__dirname,'../docs');
(async()=>{let server,browser;try{
 const markdown=await fs.readFile(path.join(docs,'character/professions.md'),'utf8'),visuals=JSON.parse(await fs.readFile(path.join(docs,'assets/data/visuals.json'),'utf8'));
 const refs=[...markdown.matchAll(/data-ms-(item|skill|npc)="([^"]+)"/g)].map(m=>({kind:m[1],name:m[2]}));
 const groups={item:'items',skill:'skills',npc:'npcs'};
 for(const {kind,name}of refs){const r=visuals[groups[kind]]?.[name];assert.ok(r?.image,`${kind}: ${name}`);const data=await fs.readFile(path.join(docs,'assets',r.image));assert.equal(crypto.createHash('sha256').update(data).digest('hex'),r.sha256,name);}
 const fixture='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/assets/calculators.css"><article>'
  +refs.map(({kind,name})=>`<p><span class="${kind==='npc'?'ms-npc-portrait':''}" data-ms-${kind}="${name}"></span>${name}</p>`).join('')
  +'</article><script src="/assets/calculator-core.js"></script><script src="/assets/calculators.js"></script>';
 server=http.createServer(async(req,res)=>{try{if(req.url==='/fixture'){res.setHeader('Content-Type','text/html;charset=utf-8');res.end(fixture);return;}const target=path.resolve(docs,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(!target.startsWith(docs+path.sep))throw Error('path');res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png'})[path.extname(target)]||'application/octet-stream');res.end(await fs.readFile(target));}catch{res.statusCode=404;res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch({channel:process.env.MS_WIKI_BROWSER_CHANNEL||'chromium',headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(`http://127.0.0.1:${server.address().port}/fixture`);console.log('Fixture loaded');
 await page.waitForFunction(count=>document.querySelectorAll('.ms-item-icon').length===count,refs.length);assert.equal(await page.locator('.ms-item-text').count(),0);console.log('Icons mounted');
 await page.locator('.ms-item-image').evaluateAll(imgs=>{for(const i of imgs)i.loading='eager';});await page.waitForFunction(()=>Array.from(document.querySelectorAll('.ms-item-image')).every(i=>i.complete&&i.naturalWidth),null,{timeout:15000});
 console.log('Images decoded');const tip=page.locator('#ms-item-details');
 for(const [name,expected]of [['高级武器锻炼',/40分钟.*5%/],['魔力结晶',/1000/],['魔法砺石',/2个/],['上级装饰品强化',/3000秒/],['哈姆梅尔',/100/]]){
  console.log('Checking',name);await page.getByRole('button',{name,exact:true}).first().click();await tip.waitFor();assert.equal(await tip.getAttribute('role'),'dialog');assert.match(await tip.innerText(),expected);await page.keyboard.press('Escape');assert.equal(await tip.isVisible(),false);
 }
 await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'高级武器锻炼',exact:true}).first().click();await tip.waitFor();const bounds=await tip.boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=391&&bounds.y>=0&&bounds.y+bounds.height<=845);await tip.getByRole('button',{name:'关闭详情'}).click();assert.equal(await tip.isVisible(),false);
 assert.deepEqual(errors,[]);console.log(`PASS ${refs.length} inline references, exact hashes, decoded images, item/skill/NPC click details, Escape, close and mobile bounds.`);
}finally{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
