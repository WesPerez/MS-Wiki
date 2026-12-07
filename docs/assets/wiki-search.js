(function () {
  "use strict";
  if (window.__msWikiSearchInitialized) return;
  window.__msWikiSearchInitialized = true;
  const core = window.MSWikiSearch;

  function setToggle(name, checked) {
    const toggle = document.getElementById(name);
    if (!toggle || toggle.checked === checked) return;
    toggle.checked = checked;
    toggle.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function highlightText(container, text, query) {
    let offset = 0;
    for (const [start, end] of core.ranges(text, query)) {
      container.append(document.createTextNode(text.slice(offset, start)));
      const mark = document.createElement("mark");
      mark.textContent = text.slice(start, end);
      container.append(mark);
      offset = end;
    }
    container.append(document.createTextNode(text.slice(offset)));
  }

  function mountMenuSearch() {
    const wrapper = document.querySelector("[data-ms-menu-search]");
    if (!wrapper || wrapper.dataset.bound) return;
    wrapper.dataset.bound = "true";
    const nav = wrapper.closest("nav");
    const input = wrapper.querySelector("[data-ms-menu-query]");
    const status = wrapper.querySelector("[data-ms-menu-status]");
    const list = nav.querySelector(":scope > ul");
    // Only category toggles belong here; leave the current page's TOC alone.
    const toggles = [...nav.querySelectorAll(".md-nav__item--nested > input")];
    for (const toggle of toggles) {
      toggle.classList.remove("md-toggle--indeterminate");
      toggle.indeterminate = false;
      toggle.checked = true;
      const section = toggle.parentElement.querySelector(":scope > nav");
      if (section) section.setAttribute("aria-expanded", "true");
    }
    let savedState = null;

    function filterList(menu, query, parentMatched = false) {
      let count = 0;
      for (const entry of menu.children) {
        const label = entry.querySelector(":scope > .md-nav__link");
        const title = label ? label.textContent.trim() : "";
        const matched = parentMatched || core.matches(title, query);
        const nested = entry.classList.contains("md-nav__item--nested")
          ? entry.querySelector(":scope > nav > ul") : null;
        const children = nested ? filterList(nested, query, matched) : 0;
        const visible = matched || children > 0;
        entry.toggleAttribute("data-ms-filtered", !visible);
        // Filtering page titles should not display that page's local TOC.
        const toc = entry.querySelector(":scope > nav[data-md-component='toc']");
        if (toc) toc.toggleAttribute("data-ms-filtered", Boolean(query));
        if (nested) {
          count += children;
          if (query && visible) {
            const toggle = entry.querySelector(":scope > input");
            if (toggle) {
              toggle.indeterminate = false;
              toggle.checked = true;
            }
          }
        } else if (visible) count += 1;
      }
      return count;
    }

    function filterMenu() {
      const query = core.clean(input.value);
      if (query && !savedState) savedState = toggles.map(toggle => toggle.checked);
      const count = filterList(list, query);
      if (!query && savedState) {
        toggles.forEach((toggle, index) => { toggle.checked = savedState[index]; });
        savedState = null;
      }
      status.hidden = !query;
      status.textContent = count ? `找到 ${count} 个菜单` : "没有匹配菜单";
    }
    input.addEventListener("input", filterMenu);
    input.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        event.stopPropagation();
        input.value = "";
        filterMenu();
      } else if (event.key === "Enter" && !event.isComposing) {
        const first = [...list.querySelectorAll("a.md-nav__link")]
          .find(link => !link.closest("[data-ms-filtered]"));
        if (first) {
          event.preventDefault();
          first.click();
        }
      }
    });
  }

  function mountContentSearch() {
    const root = document.querySelector("[data-ms-content-search]");
    if (!root || root.dataset.bound) return;
    root.dataset.bound = "true";
    const input = root.querySelector("[data-ms-content-query]");
    const form = input.form;
    const status = document.getElementById("wiki-content-status");
    const results = document.getElementById("wiki-content-results");
    const rawBase = root.dataset.msBase;
    const base = new URL(rawBase.replace(/\/?$/, "/"), window.location.href);
    let indexPromise;
    let revision = 0;

    function loadIndex() {
      if (!indexPromise) {
        indexPromise = fetch(new URL("search/fulltext-index.json", base))
          .then(response => {
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return response.json();
          })
          .then(index => {
            const pageTitles = new Map(index.docs.filter(doc => !doc.location.includes("#"))
              .map(doc => [doc.location, doc.title]));
            const parser = new DOMParser();
            return index.docs.map(doc => ({
              ...doc,
              pageTitle: doc.pageTitle || pageTitles.get(doc.location.split("#")[0]) || doc.title,
              title: core.clean(doc.title),
              text: core.clean(index.format === "article-text-v1" ? doc.text
                : parser.parseFromString(doc.text, "text/html").body.textContent)
            }));
          })
          .catch(error => { indexPromise = undefined; throw error; });
      }
      return indexPromise;
    }

    async function search() {
      const current = ++revision;
      const query = core.clean(input.value);
      results.replaceChildren();
      if (!query) {
        status.textContent = "搜索所有正文，点击结果跳到对应段落";
        return;
      }
      status.textContent = "正在搜索…";
      try {
        const docs = await loadIndex();
        if (current !== revision) return;
        const matches = core.search(docs, query);
        status.textContent = matches.length
          ? `找到 ${matches.length} 个匹配段落，点击跳转`
          : "没有匹配内容，可以试试更短的字词或数字";
        for (const doc of matches) {
          const entry = document.createElement("li");
          const link = document.createElement("a");
          const target = new URL(doc.location, base);
          target.searchParams.set("msq", query);
          link.href = target.href;
          const title = document.createElement("strong");
          highlightText(title, doc.pageTitle === doc.title ? doc.title
            : `${doc.pageTitle} · ${doc.title}`, query);
          const snippet = document.createElement("p");
          highlightText(snippet, core.snippet(doc.text, query), query);
          link.append(title, snippet);
          entry.append(link);
          results.append(entry);
        }
      } catch (_) {
        if (current === revision) status.textContent = "搜索索引加载失败，请重新输入或刷新重试";
      }
    }

    function openSearch() { setToggle("__search", true); }
    input.addEventListener("focus", openSearch);
    input.addEventListener("input", event => { if (!event.isComposing) search(); });
    input.addEventListener("compositionend", search);
    input.addEventListener("keydown", event => {
      if (event.key === "ArrowDown") {
        const first = results.querySelector("a");
        if (first) { event.preventDefault(); first.focus(); }
      }
    });
    form.addEventListener("submit", event => {
      event.preventDefault();
      const first = results.querySelector("a");
      if (first && !input.matches(":disabled")) first.click();
    });
    form.addEventListener("reset", () => {
      ++revision;
      input.value = "";
      results.replaceChildren();
      status.textContent = "搜索所有正文，点击结果跳到对应段落";
      input.focus();
    });
    root.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        event.preventDefault();
        setToggle("__search", false);
        input.blur();
      }
      if (!["ArrowDown", "ArrowUp"].includes(event.key) || event.target === input) return;
      const links = [...results.querySelectorAll("a")];
      const index = links.indexOf(document.activeElement);
      if (index < 0) return;
      event.preventDefault();
      const next = index + (event.key === "ArrowDown" ? 1 : -1);
      if (next < 0) input.focus();
      else if (links[next]) links[next].focus();
    });
    document.querySelectorAll("label[for='__search']").forEach(label => {
      if (!label.classList.contains("md-header__button")) return;
      label.addEventListener("click", () => requestAnimationFrame(() => {
        if (document.getElementById("__search").checked) input.focus();
      }));
    });
    results.addEventListener("click", event => {
      if (!event.target.closest("a") || event.ctrlKey || event.metaKey || event.shiftKey) return;
      setToggle("__search", false);
      setToggle("__drawer", false);
      input.blur();
    });
    document.addEventListener("keydown", event => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey
          || event.target.closest("input, textarea, select, [contenteditable='true']")) return;
      event.preventDefault();
      openSearch();
      input.focus();
    });
  }

  function revealMatch(element) {
    for (let node = element.parentElement; node; node = node.parentElement) {
      if (node.tagName === "DETAILS") node.open = true;
      if (node.classList.contains("tabbed-block")) {
        const blocks = [...node.parentElement.children];
        const tabs = [...node.parentElement.parentElement.children]
          .filter(child => child.matches("input[type='radio']"));
        const tab = tabs[blocks.indexOf(node)];
        if (tab && !tab.checked) {
          tab.checked = true;
          tab.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }
    }
  }

  function highlightPage() {
    const article = document.querySelector("article");
    if (!article) return;
    const query = new URL(window.location.href).searchParams.get("msq") || "";
    const key = query + window.location.hash;
    if (article.dataset.msHighlight === key) return;
    article.dataset.msHighlight = key;
    for (const mark of article.querySelectorAll("mark[data-ms-hit]")) {
      const parent = mark.parentNode;
      mark.replaceWith(document.createTextNode(mark.textContent));
      parent.normalize();
    }
    if (!core.terms(query).length) return;
    const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT, {
      acceptNode: node => node.parentElement.closest("script, style, .headerlink, mark")
        ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    // Match the text of each block as a whole, so bold/link/span boundaries do
    // not break a phrase. Map the result back onto the original text nodes.
    const groups = [];
    const blocks = "p,li,td,th,h1,h2,h3,h4,h5,h6,summary,label,pre,dt,dd,div,section,article";
    while (walker.nextNode()) {
      const node = walker.currentNode, owner = node.parentElement.closest(blocks);
      let group = groups[groups.length - 1];
      if (!group || group.owner !== owner) {
        group = { owner, text: "", nodes: [] };
        groups.push(group);
      }
      group.nodes.push({ node, start: group.text.length });
      group.text += node.textContent;
    }
    for (const group of groups) {
      const hits = core.ranges(group.text, query);
      for (const { node, start: nodeStart } of group.nodes) {
        const ranges = hits.map(([start, end]) => [Math.max(0, start - nodeStart), Math.min(node.length, end - nodeStart)])
          .filter(([start, end]) => end > start);
        if (!ranges.length) continue;
        const fragment = document.createDocumentFragment();
        let offset = 0;
        for (const [start, end] of ranges) {
          fragment.append(document.createTextNode(node.textContent.slice(offset, start)));
          const mark = document.createElement("mark");
          mark.dataset.msHit = "";
          mark.textContent = node.textContent.slice(start, end);
          fragment.append(mark);
          offset = end;
        }
        fragment.append(document.createTextNode(node.textContent.slice(offset)));
        node.replaceWith(fragment);
      }
    }
    // Search entries point to sections. Prefer a hit in that section over
    // an earlier occurrence of the same word elsewhere on the page.
    let heading;
    try { heading = document.getElementById(decodeURIComponent(window.location.hash.slice(1))); }
    catch (_) { /* Invalid user-supplied fragment: fall back to the first hit. */ }
    const marks = [...article.querySelectorAll("mark[data-ms-hit]")];
    let candidates = marks;
    if (heading) {
      const nextHeading = [...article.querySelectorAll("h1, h2, h3, h4, h5, h6")]
        .find(node => node !== heading && node.tagName <= heading.tagName
          && (heading.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING));
      candidates = marks.filter(mark => (heading.contains(mark)
        || (heading.compareDocumentPosition(mark) & Node.DOCUMENT_POSITION_FOLLOWING))
        && (!nextHeading || (mark.compareDocumentPosition(nextHeading) & Node.DOCUMENT_POSITION_FOLLOWING)));
    }
    // Prefer a block matching the whole query. Otherwise a tab labelled
    // "295 · AUT 740" would steal a "295 · AUT 770" hit via its first word.
    const hit = candidates.find(mark => core.matches(mark.closest(blocks).textContent, query)) || candidates[0];
    const target = hit || heading;
    if (target) {
      revealMatch(target);
      // A hit in a tab label should reveal that tab's content too.
      const label = target.closest(".tabbed-labels label[for]");
      const tab = label && document.getElementById(label.htmlFor);
      if (tab && !tab.checked) {
        tab.checked = true;
        tab.dispatchEvent(new Event("change", { bubbles: true }));
      }
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (target.isConnected) target.scrollIntoView({ block: "center" });
      }));
    }
  }

  function mount() {
    mountMenuSearch();
    mountContentSearch();
    highlightPage();
  }
  if (window.document$) window.document$.subscribe(mount);
  else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
  window.addEventListener("hashchange", highlightPage);
  window.addEventListener("popstate", () => requestAnimationFrame(highlightPage));
})();
