"""Index every rendered article, without a keyword or page whitelist.

Run against the single MkDocs output before that same artifact is deployed.
Inline formatting stays contiguous; block boundaries, tabs and details stay
searchable. The normal MkDocs index remains available to the theme.
"""
import argparse
import json
import re
from html.parser import HTMLParser
from pathlib import Path

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
BLOCK = {"p", "div", "section", "article", "li", "ul", "ol", "table", "tr", "td", "th", "blockquote", "pre", "details", "summary", "label", "dl", "dt", "dd", "br", "hr"}
HEADINGS = {"h1", "h2", "h3", "h4", "h5", "h6"}


def clean(text):
    return re.sub(r"\s+", " ", re.sub(r"[\u200b-\u200d\ufeff]", "", text)).strip()


class ArticleIndex(HTMLParser):
    def __init__(self, location):
        super().__init__(convert_charrefs=True)
        self.location = location
        self.stack = []
        self.active = False
        self.skip = 0
        self.heading = None
        self.current = {"location": location, "title": "", "parts": []}
        self.records = []
        self.source_parts = []

    def append(self, text):
        self.source_parts.append(text)
        if self.heading is not None:
            self.heading["parts"].append(text)
        else:
            self.current["parts"].append(text)

    def flush(self):
        text = clean("".join(self.current["parts"]))
        if self.current["title"] or text:
            self.records.append({"location": self.current["location"], "title": self.current["title"], "text": text})

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if not self.active:
            if tag != "article":
                return
            self.active = True
        hidden = tag in {"script", "style", "noscript"} or "headerlink" in attrs.get("class", "").split()
        if tag not in VOID:
            self.stack.append((tag, hidden))
            self.skip += hidden
        if self.skip:
            return
        if tag in HEADINGS:
            self.flush()
            self.heading = {"id": attrs.get("id", ""), "parts": [], "tag": tag}
            self.source_parts.append(" ")
        elif tag in BLOCK:
            self.append(" ")
        if tag == "img" and attrs.get("alt"):
            # Image labels are text; pixels are not silently OCRed or inferred.
            self.append(" " + attrs["alt"] + " ")

    def handle_endtag(self, tag):
        if not self.active or tag in VOID:
            return
        if not self.skip:
            if self.heading is not None and tag == self.heading["tag"]:
                title = clean("".join(self.heading["parts"]))
                fragment = self.heading["id"]
                location = self.location if tag == "h1" else self.location + ("#" + fragment if fragment else "")
                self.current = {"location": location, "title": title, "parts": []}
                self.heading = None
                self.source_parts.append(" ")
            elif tag in BLOCK:
                self.append(" ")
        if self.stack and self.stack[-1][0] == tag:
            self.skip -= self.stack.pop()[1]
        if tag == "article":
            self.flush()
            self.active = False

    def handle_data(self, data):
        if self.active and not self.skip:
            self.append(data)

    def result(self):
        page_title = next((r["title"] for r in self.records if r["location"] == self.location and r["title"]), self.location)
        for record in self.records:
            record["pageTitle"] = page_title
        # No visible article text may disappear during section splitting.
        expected = clean("".join(self.source_parts))
        actual = clean(" ".join(r["title"] + " " + r["text"] for r in self.records))
        if expected != actual:
            raise ValueError("Article text lost while indexing " + self.location)
        return self.records


def build(site):
    docs, pages = [], 0
    for path in sorted(site.rglob("*.html")):
        relative = path.relative_to(site).as_posix()
        location = relative[:-10] if relative.endswith("index.html") else relative
        parser = ArticleIndex(location)
        parser.feed(path.read_text(encoding="utf-8"))
        records = parser.result()
        if records:
            pages += 1
            docs.extend(records)
    if not docs:
        raise ValueError("No articles found")
    verify_detail_mirrors(site, docs)
    target = site / "search" / "fulltext-index.json"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps({"format": "article-text-v1", "pages": pages, "docs": docs}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Indexed all {pages} articles / {len(docs)} sections; complete article text coverage verified.")


def verify_detail_mirrors(site, docs):
    """The text shown in data-backed detail panels must have a searchable home."""
    item_path = site / "assets/data/visuals.json"
    boss_path = site / "assets/data/bosses.json"
    if not item_path.exists() or not boss_path.exists():
        raise ValueError("Missing encyclopedia data for full-text coverage checks")
    visuals = json.loads(item_path.read_text(encoding="utf-8"))
    items = visuals["items"]
    item_docs = {d["title"]: d["text"] for d in docs if d["location"].startswith("combat/items/")}
    for name, record in items.items():
        text = item_docs.get(name, "")
        values = [name, record.get("nativeName"), record.get("itemType"), record.get("description"),
                  record.get("detailNote"), record.get("imageNote")]
        values += record.get("requirements", []) + record.get("restrictions", []) + record.get("members", [])
        values += [f'{s["label"]} {s["value"]}' for s in record.get("stats", [])]
        for value in filter(None, values):
            if clean(str(value)) not in clean(name + " " + text):
                raise ValueError(f"Unindexed item detail: {name}: {value}")
    entity_text = clean(" ".join(d["title"] + " " + d["text"] for d in docs if d["location"].startswith("reference/entities/")))
    for group in ("skills", "npcs", "jobs", "systems"):
        for name, record in visuals.get(group, {}).items():
            values = [name, record.get("nativeName"), record.get("itemType"), record.get("description"), record.get("detailNote"), record.get("imageNote")]
            values += record.get("restrictions", []) + record.get("requirements", [])
            values += [f'{s["label"]} {s["value"]}' for s in record.get("stats", [])]
            for value in filter(None, values):
                if clean(str(value)) not in entity_text:
                    raise ValueError(f"Unindexed {group} detail: {name}: {value}")
    bosses = json.loads(boss_path.read_text(encoding="utf-8"))["rows"]
    boss_docs = {d["title"]: d["text"] for d in docs if d["location"].startswith("combat/bosses/")}
    for boss in bosses:
        title = boss["boss"] + " · " + boss["difficulty"]
        text = boss_docs.get(title, "")
        if not text:
            raise ValueError("Unindexed BOSS: " + title)
        for field in ("serverScope", "partySize"):
            if (boss.get("entryLevel") or boss.get("partySize")) and boss.get(field) and clean(boss[field]) not in text:
                raise ValueError(f"Unindexed BOSS detail: {title}: {field}")
        if boss.get("entryLevel") and f'入场等级 {boss["entryLevel"]}' not in text:
            raise ValueError("Unindexed BOSS entry level: " + title)
    print(f"Verified searchable detail mirrors: {len(items)} items and {len(bosses)} BOSS difficulties.")


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("site", type=Path, nargs="?", default=Path("site"))
    build(args.parse_args().site)
