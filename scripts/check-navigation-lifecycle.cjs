// Real DOM replacement with a deferred data response: catch stale mounts and leaks.
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createRequire} = require('node:module');
const {chromium} = (process.env.MS_WIKI_NODE_MODULES
  ? createRequire(path.join(process.env.MS_WIKI_NODE_MODULES, '__navigation__.cjs')) : require)('playwright');
const root = path.resolve(__dirname, '../docs');
const fixture = `<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="/assets/calculators.css">
<main><div data-ms-tool="farm"></div><div data-ms-tool="bosses"></div><div data-ms-tool="items"></div></main>
<script>window.document$={subscribe(fn){window.remount=fn;fn();}};</script>
<script src="/assets/calculator-core.js"></script>
<script src="/assets/screenshot-ocr.js"></script>
<script src="/assets/screenshot-library.js"></script>
<script src="/assets/calculators.js"></script>`;
const server = http.createServer(async (req, res) => {
  try {
    if (req.url === '/fixture') { res.setHeader('Content-Type', 'text/html;charset=utf-8'); res.end(fixture); return; }
    const file = path.resolve(root, '.' + decodeURI(req.url.split('?')[0]));
    if (!file.startsWith(root + path.sep)) throw Error('path');
    res.setHeader('Content-Type', ({'.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png'})[path.extname(file)] || 'application/octet-stream');
    res.end(await fs.readFile(file));
  } catch { res.statusCode = 404; res.end(); }
});
(async () => {
  let browser;
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    browser = await chromium.launch({channel:process.env.MS_WIKI_BROWSER_CHANNEL || 'msedge', headless:true});
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    await page.route('**/data/*.json*', async route => { await gate; await route.continue(); });
    await page.goto(`http://127.0.0.1:${server.address().port}/fixture`);
    await page.waitForFunction(() => window.remount && document.querySelector('.ms-results-rail'));
    await page.evaluate(() => {
      window.oldRoots = [...document.querySelectorAll('[data-ms-tool]')];
      window.before = oldRoots.map(root => root.innerHTML);
      document.querySelector('main').replaceChildren();
      remount();
    });
    release();
    await page.waitForLoadState('networkidle');
    assert.ok(await page.evaluate(() => oldRoots.every((root, index) => root.innerHTML === before[index])), 'detached async tools were mutated');
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => {
        document.querySelector('main').innerHTML = '<div data-ms-tool="damage"></div><div data-ms-item="魔力药水"></div>';
        remount(); remount();
      });
      await page.getByRole('button', {name:'魔力药水', exact:true}).waitFor();
      assert.equal(await page.locator('.ms-profile').count(), 1);
      assert.equal(await page.locator('.ms-library').count(), 1);
      await page.getByRole('button', {name:'我的截图', exact:true}).click();
      await page.getByRole('dialog', {name:'我的截图', exact:true}).waitFor();
      await page.evaluate(() => {
        window.detached = document.querySelector('[data-ms-tool="damage"]');
        document.querySelector('main').replaceChildren(); remount();
      });
      assert.equal(await page.evaluate(() => detached.querySelectorAll('.ms-library').length), 0);
      assert.equal(await page.locator('dialog[open]').count(), 0);
    }
    assert.deepEqual(errors, []);
    const failure = await browser.newPage();
    failure.on('pageerror', error => errors.push(error.message));
    let fail;
    const failureGate = new Promise(resolve => { fail = resolve; });
    await failure.route('**/data/*.json*', async route => {
      await failureGate;
      await route.fulfill({status:503, body:'temporarily unavailable'});
    });
    await failure.goto(`http://127.0.0.1:${server.address().port}/fixture`);
    await failure.waitForFunction(() => window.remount && document.querySelector('.ms-results-rail'));
    await failure.evaluate(() => {
      const icon = document.createElement('span'); icon.dataset.msItem = '魔力药水';
      document.querySelector('main').append(icon); remount();
      window.oldRoots = [...document.querySelector('main').children];
      window.before = oldRoots.map(root => root.innerHTML);
      document.querySelector('main').replaceChildren(); remount();
    });
    fail();
    await failure.waitForLoadState('networkidle');
    assert.ok(await failure.evaluate(() => oldRoots.every((root, index) => root.innerHTML === before[index])), 'detached failure handlers were mutated');
    assert.deepEqual(errors, []);
    await failure.close();
    console.log('PASS delayed response after navigation, idempotent remount, modal disposal and repeated entry');
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
