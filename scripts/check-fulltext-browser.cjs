// Exercise the built/deployed artifact, including content never listed as a keyword.
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const {chromium}=(process.env.MS_WIKI_NODE_MODULES?createRequire(path.join(process.env.MS_WIKI_NODE_MODULES,'__search__.cjs')):require)('playwright');
const site=path.resolve(__dirname,'../site');
(async()=>{
 let server,browser;
 try{
  let base=process.env.MS_WIKI_BASE_URL;
  if(!base){server=http.createServer(async(req,res)=>{try{let filename=decodeURIComponent(new URL(req.url,'http://local').pathname);if(filename.endsWith('/'))filename+='index.html';const target=path.resolve(site,'.'+filename);if(!target.startsWith(site+path.sep))throw Error('path');res.setHeader('Content-Type',({'.html':'text/html;charset=utf-8','.xml':'application/xml','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml'})[path.extname(target)]||'application/octet-stream');let body=await fs.readFile(target);
  // The published sitemap contains the production subpath and no local port.
  // Rebase only the fixture response so Material recognizes its internal URLs.
  if(filename==='/sitemap.xml')body=Buffer.from(body.toString().replaceAll('https://wesperez.github.io/MS-Wiki/',`http://${req.headers.host}/`));
  res.end(body);}catch{res.statusCode=404;res.end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));base=`http://127.0.0.1:${server.address().port}/`;}
  browser=await chromium.launch({channel:process.env.MS_WIKI_BROWSER_CHANNEL||'chromium',headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const response=await page.request.get(base+'search/fulltext-index.json');assert.equal(response.status(),200);const index=await response.json();assert.equal(index.format,'article-text-v1');
  await page.goto(base,{waitUntil:'networkidle'});
  // Every page contributes actual prose, not hand-picked search tags.
  const samples=[...new Map(index.docs.filter(d=>d.text.length>=16).map(d=>[d.location.split('#')[0],d])).values()];
  for(const doc of samples){const phrase=doc.text.slice(0,16);assert.ok(await page.evaluate(({doc,phrase})=>MSWikiSearch.search([doc],phrase).length===1,{doc,phrase}),doc.location);}
  const cases=[
   ['工会','character/guild-castle/'],
   ['Ferocious Beast Entanglement Ring','combat/items/'],
   ['中級培羅德戒指','combat/items/'],
   ['台服玩家掉落表对应图标。','combat/items/'],
   ['仅单人','combat/bosses/'],
   ['实例拆解：58 物攻 + 33 DEX + 2% BOSS 伤 + 1% 伤害','gear/flames-tables/'],
   ['神秘的气息是重设装备主潜能','gear/mystic-breath/']
  ];
  for(const [query,location] of cases){await page.locator('[data-ms-content-query]').fill(query);const result=page.locator(`#wiki-content-results a[href*="${location}"]`).first();await result.waitFor();assert.ok((await result.locator('mark').count())>0,query);}
  const result=page.locator('#wiki-content-results a[href*="gear/mystic-breath/"]').first();await result.click();await page.waitForURL(u=>u.pathname.endsWith('/gear/mystic-breath/'));
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('article p mark[data-ms-hit]')).map(m=>m.textContent).join('').includes('神秘的气息是重设装备主潜能'));
  assert.ok(await page.locator('article strong mark[data-ms-hit]').count(),'Inline strong text is part of the match');
  await page.goto(base+'gear/flames-tables/?msq='+encodeURIComponent(cases[5][0]),{waitUntil:'networkidle'});
  await page.waitForFunction(()=>!!document.querySelector('article h3 mark[data-ms-hit]'));
  assert.equal(await page.locator('article h3').filter({hasText:'实例拆解：58'}).evaluate(h=>h.closest('details').open),true);
  await page.goto(base+'grinding/maps-285-plus/?msq='+encodeURIComponent('295 · AUT 770'),{waitUntil:'networkidle'});
  await page.waitForFunction(()=>!!document.querySelector('.tabbed-labels mark[data-ms-hit]'));
  const label=page.locator('.tabbed-labels label').filter({hasText:'295 · AUT 770'});const tab=await label.getAttribute('for');assert.equal(await page.locator(`[id="${tab}"]`).isChecked(),true);
  // Use real Material internal links: preserve the JS document across navigation.
  await page.evaluate(()=>window.__navigationIdentity='same-document');
  for(let i=0;i<2;i++){
    await page.locator('.ms-quick-links a').filter({hasText:'伤害换装'}).click();
    await page.waitForURL(u=>u.pathname.endsWith('/gear/damage-calculator/'));
    await page.getByRole('button',{name:'我的截图',exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>window.__navigationIdentity),'same-document');
    assert.equal(await page.locator('.ms-profile').count(),1);
    const tabStyles=await page.locator('.ms-tabs button').evaluateAll(buttons=>buttons.map(button=>({selected:button.getAttribute('aria-selected')==='true',background:getComputedStyle(button).backgroundColor})));
    assert.notEqual(tabStyles.find(tab=>tab.selected).background,tabStyles.find(tab=>!tab.selected).background,'selected tab must remain visible under Material CSS');
    await page.locator('.ms-quick-links a').filter({hasText:'经验枫币'}).click();
    await page.waitForURL(u=>u.pathname.endsWith('/grinding/exp-meso/'));
    await page.getByRole('button',{name:'选择怪物 ›',exact:true}).waitFor();
    assert.equal(await page.locator('.ms-library').count(),0);
  }
  await page.setViewportSize({width:390,height:844});await page.locator('.md-header__button[for="__search"]').click();await page.locator('[data-ms-content-query]').fill('Ferocious Beast Entanglement Ring');await page.locator('#wiki-content-results a[href*="combat/items/"]').first().waitFor();await page.waitForTimeout(400);
  assert.ok(await page.locator('.md-search__inner').evaluate(el=>el.getBoundingClientRect().right<=innerWidth+1));
  if(process.env.MS_WIKI_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.MS_WIKI_SCREENSHOT_DIR,'mswiki-fulltext-mobile.png')});
  assert.deepEqual(errors,[]);console.log(`PASS ${index.pages} indexed pages / ${index.docs.length} sections, ${samples.length} automatic page samples, detail fields, tab labels, cross-node phrases and mobile search.`);
 }finally{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
