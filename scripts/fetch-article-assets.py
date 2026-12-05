"""Refresh the selected cited excerpts from the user-supplied WeChat article.

Run from the repository root. This does not mirror the article or its paid PDF.
"""
import hashlib
import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import Request, urlopen

ARTICLE = "https://mp.weixin.qq.com/s/0ad71n90-BO4re3hFmgNOw"
HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", "Accept-Language": "zh-CN,zh;q=0.9"}


class ArticleImages(HTMLParser):
    def __init__(self):
        super().__init__()
        self.depth = 0
        self.images = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id") == "js_content":
            self.depth = 1
        elif self.depth and tag == "div":
            self.depth += 1
        if self.depth and tag == "img" and attrs.get("data-src"):
            self.images.append(attrs["data-src"])

    def handle_endtag(self, tag):
        if self.depth and tag == "div":
            self.depth -= 1


def get(url):
    with urlopen(Request(url, headers=HEADERS), timeout=30) as response:
        return response.read()


if __name__ == "__main__":
    parser = ArticleImages()
    parser.feed(get(ARTICLE).decode("utf-8"))
    if len(parser.images) != 30:
        raise RuntimeError("Article image list changed; review selection before updating")
    destination = Path("docs/assets/challenger-s4")
    destination.mkdir(parents=True, exist_ok=True)
    manifest = {"article": ARTICLE, "author": "暖基", "retrieved": "2026-12-05", "images": []}
    for index, name in [(2, 'equipment-route'), (3, 'accessories-transition'), (4, 'accessories-later'), (5, 'armor-route'), (7, 'enhancement-order'), (8, 'secondary-weapons'), (9, 'tradable-emblem'), (10, 'heart-upgrade'), (17, 'star20-restrictions'), (18, 'eternal18-box'), (21, 'lucky-ticket-shop'), (25, 'mystic-breath-entry'), (26, 'mystic-breath-lock')]:
        url = parser.images[index]
        data = get(url)
        if not data.startswith(b"\x89PNG"):
            raise RuntimeError(f"Unexpected image format: {name}")
        (destination / f"{name}.png").write_bytes(data)
        manifest["images"].append({"file": f"{name}.png", "source": url, "article_image_index": index, "sha256": hashlib.sha256(data).hexdigest()})
        print(name, len(data))
    (destination / "sources.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
