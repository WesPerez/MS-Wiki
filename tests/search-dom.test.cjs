const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const root = path.resolve(__dirname, "..");
const load = name => fs.readFileSync(path.join(root, "docs/assets", name), "utf8");
const tick = () => new Promise(resolve => setTimeout(resolve, 10));

function page(article = "", url = "https://example.test/MS-Wiki/pets/luna-skills/") {
  const dom = new JSDOM(`<!doctype html><body>
    <input id="__search" type="checkbox"><input id="__drawer" type="checkbox">
    <nav class="md-nav--primary">
      <div data-ms-menu-search><input data-ms-menu-query><p data-ms-menu-status hidden></p></div>
      <ul>
        <li class="md-nav__item--nested"><input type="checkbox"><label class="md-nav__link">宠物系统</label><nav><ul>
          <li><a class="md-nav__link" href="/MS-Wiki/pets/luna-skills/">登记与共享</a><nav data-md-component="toc"><ul><li><a class="md-nav__link">技能章节</a></li></ul></nav></li>
          <li><a class="md-nav__link" href="/MS-Wiki/pets/generations/">P 宠图鉴</a></li>
        </ul></nav></li>
        <li><a class="md-nav__link" href="/MS-Wiki/cash-shop/mileage/">里程购物</a></li>
      </ul>
    </nav>
    <div data-ms-content-search data-ms-base="../.."><form>
      <input data-ms-content-query><button type="reset">清空</button>
    </form><p id="wiki-content-status"></p><ol id="wiki-content-results"></ol></div>
    <article>${article}</article>
  </body>`, { url, runScripts: "outside-only" });
  const w = dom.window;
  const callbacks = [];
  w.document$ = { subscribe: callback => { callbacks.push(callback); callback(); } };
  w.requestAnimationFrame = callback => { callback(); };
  w.HTMLElement.prototype.scrollIntoView = function () { this.dataset.scrolled = "true"; };
  w.fetch = async url => {
    w.lastFetch = String(url);
    return { ok: true, json: async () => ({ docs: [
      { location: "pets/luna-skills/", title: "P 宠登记", text: "" },
      { location: "pets/luna-skills/#tiers", title: "技能", text: "<p>月光力量提升 <b>+30</b>，230 次</p>" }
    ] }) };
  };
  w.eval(load("search-core.js"));
  w.eval(load("wiki-search.js"));
  return { dom, w, callbacks };
}

test("menu filtering counts pages, matches groups, restores state, and excludes local TOC", () => {
  const { dom, w } = page();
  const input = w.document.querySelector("[data-ms-menu-query]");
  const status = w.document.querySelector("[data-ms-menu-status]");
  const toggle = w.document.querySelector(".md-nav__item--nested > input");
  assert.equal(toggle.checked, true);
  toggle.checked = false;
  input.value = "宠物";
  input.dispatchEvent(new w.Event("input"));
  assert.equal(status.textContent, "找到 2 个菜单");
  assert.equal(toggle.checked, true);
  assert.ok(w.document.querySelector("nav[data-md-component='toc']").hasAttribute("data-ms-filtered"));
  input.value = "技能章节";
  input.dispatchEvent(new w.Event("input"));
  assert.equal(status.textContent, "没有匹配菜单");
  input.value = "";
  input.dispatchEvent(new w.Event("input"));
  assert.equal(toggle.checked, false);
  assert.equal(status.hidden, true);
  assert.equal(w.document.querySelectorAll("[data-ms-filtered]").length, 0);
  dom.window.close();
});

test("global search uses root index, creates section URL and supports keyboard/reset", async () => {
  const { dom, w } = page();
  const input = w.document.querySelector("[data-ms-content-query]");
  input.focus();
  assert.equal(w.document.getElementById("__search").checked, true);
  input.value = "+30";
  input.dispatchEvent(new w.Event("input"));
  await tick();
  assert.equal(w.lastFetch, "https://example.test/MS-Wiki/search/search_index.json");
  const link = w.document.querySelector("#wiki-content-results a");
  const target = new URL(link.href);
  assert.equal(target.hash, "#tiers");
  assert.equal(target.searchParams.get("msq"), "+30");
  assert.equal(link.querySelector("mark").textContent, "+30");
  input.dispatchEvent(new w.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
  assert.equal(w.document.activeElement, link);
  link.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(w.document.getElementById("__search").checked, false);
  input.form.reset();
  assert.equal(w.document.querySelectorAll("#wiki-content-results a").length, 0);
  assert.equal(input.value, "");
  dom.window.close();
});

test("section deep-link reveals matching tab and details, then re-runs on instant navigation", () => {
  const html = `<h1>地图</h1><h2 id="placement">摆位</h2><div class="tabbed-set">
    <input type="radio" name="tabs" checked><input type="radio" name="tabs">
    <div class="tabbed-content"><div class="tabbed-block">其他地图</div>
      <div class="tabbed-block"><details><summary>细节</summary><p>机器人仓库 2</p></details></div>
    </div></div>`;
  const { dom, w, callbacks } = page(html, "https://example.test/MS-Wiki/grinding/maps-285-plus/?msq=机器人#placement");
  const article = w.document.querySelector("article");
  const mark = article.querySelector("mark[data-ms-hit]");
  assert.equal(mark.textContent, "机器人");
  assert.equal(mark.dataset.scrolled, "true");
  assert.equal(article.querySelector("details").open, true);
  assert.equal(article.querySelectorAll("input[type='radio']")[1].checked, true);
  callbacks[0]();
  assert.equal(article.querySelectorAll("mark[data-ms-hit]").length, 1);
  w.history.pushState({}, "", "?msq=其他#placement");
  callbacks[0]();
  assert.equal(article.querySelector("mark[data-ms-hit]").textContent, "其他");
  assert.equal(article.querySelectorAll("input[type='radio']")[0].checked, true);
  dom.window.close();
});
