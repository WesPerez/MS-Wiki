/* Shared literal matching with explicit phrase aliases for menu and full-text search. */
(function (root) {
  "use strict";

  function clean(value) {
    return String(value || "").normalize("NFKC")
      .replace(/[\u200b-\u200d\ufeff]/g, "")
      .replace(/\s+/g, " ").trim();
  }

  function foldAliases(value) {
    // Equal-length phrase aliases preserve highlight offsets. Do not replace
    // individual 工/公 characters: that would also change unrelated words.
    return value.replace(/[公工][会會]/g, "公会");
  }

  function terms(query) {
    return [...new Set(foldAliases(clean(query).toLowerCase()).split(" ").filter(Boolean))];
  }

  function matches(text, query) {
    const haystack = foldAliases(clean(text).toLowerCase());
    return terms(query).every(term => haystack.includes(term));
  }

  function ranges(text, query) {
    // Keep offsets in the original DOM text even when a full-width character
    // expands under NFKC, or a zero-width indexing separator is ignored.
    let haystack = "";
    const offsets = [];
    let offset = 0;
    for (const character of text) {
      const normalized = character.normalize("NFKC").toLowerCase();
      for (let index = 0; index < normalized.length; index += 1) {
        const value = normalized[index];
        if (/[\u200b-\u200d\ufeff]/.test(value)) continue;
        const mapped = /\s/.test(value) ? " " : value;
        if (mapped === " " && haystack.endsWith(" ")) {
          offsets[offsets.length - 1][1] = offset + character.length;
          continue;
        }
        haystack += mapped;
        offsets.push([offset, offset + character.length]);
      }
      offset += character.length;
    }
    haystack = foldAliases(haystack);
    const found = [];
    for (const term of terms(query)) {
      let start = haystack.indexOf(term);
      while (start !== -1) {
        found.push([offsets[start][0], offsets[start + term.length - 1][1]]);
        start = haystack.indexOf(term, start + term.length);
      }
    }
    found.sort((a, b) => a[0] - b[0]);
    return found.reduce((merged, range) => {
      const last = merged[merged.length - 1];
      if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
      else merged.push(range.slice());
      return merged;
    }, []);
  }

  function search(docs, query) {
    if (!terms(query).length) return [];
    return docs.map(doc => {
      const text = `${doc.pageTitle} ${doc.title} ${doc.text}`;
      if (!matches(text, query)) return null;
      const score = (matches(doc.title, query) ? 4 : 0)
        + (matches(doc.pageTitle, query) ? 2 : 0);
      return { ...doc, score };
    }).filter(Boolean).sort((a, b) => b.score - a.score);
  }

  function snippet(text, query, length = 140) {
    const value = clean(text);
    const first = ranges(value, query)[0];
    const start = Math.max(0, (first ? first[0] : 0) - 35);
    return (start ? "…" : "") + value.slice(start, start + length)
      + (start + length < value.length ? "…" : "");
  }

  const api = { clean, terms, matches, ranges, search, snippet };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MSWikiSearch = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
