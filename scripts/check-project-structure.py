"""Verify navigation, source ownership, shared fragments and published outputs."""
import argparse
import hashlib
import json
import re
from pathlib import Path
import yaml

ROOT = Path(__file__).resolve().parents[1]


def leaves(entries):
    for entry in entries:
        for value in entry.values():
            if isinstance(value, list):
                yield from leaves(value)
            else:
                yield value


def check(site=None):
    config = yaml.safe_load((ROOT / "mkdocs.yml").read_text(encoding="utf-8"))
    pages = list(leaves(config["nav"]))
    if len(pages) != len(set(pages)):
        raise ValueError("Duplicate primary menu entry")
    articles = {p.relative_to(ROOT / "docs").as_posix() for p in (ROOT / "docs").rglob("*.md") if "assets" not in p.parts}
    if set(pages) != articles:
        raise ValueError(f"Menu/article mismatch: {set(pages) ^ articles}")
    reviews = json.loads((ROOT / "content/page-reviews.json").read_text(encoding="utf-8"))
    # The generated review page must not review its own generated content.
    if set(reviews) != set(pages) - {"reference/current-audit.md"}:
        raise ValueError("Review inventory must cover every other menu page")
    for link in config["extra"]["quick_links"]:
        if link["page"] not in pages:
            raise ValueError(f"Quick link is not a menu page: {link}")
    fragment_root = (ROOT / "templates/fragments").resolve()
    for path in (ROOT / "docs").rglob("*.md"):
        for name in re.findall(r'--8<-- "([^"]+)"', path.read_text(encoding="utf-8")):
            fragment = (fragment_root / name).resolve()
            if not fragment.is_relative_to(fragment_root) or not fragment.is_file():
                raise ValueError(f"Unknown shared fragment: {path}: {name}")
    if site:
        site = Path(site)
        for page in pages:
            target = site / ("index.html" if page == "index.md" else page[:-3] + "/index.html")
            text = target.read_text(encoding="utf-8")
            if '--8&lt;--' in text or '--8<--' in text:
                raise ValueError(f"Unexpanded shared template: {target}")
            if 'class="ms-quick-links"' not in text:
                raise ValueError(f"Missing inherited page shell: {target}")
        manifest = json.loads((ROOT / "docs/assets/frontend-manifest.json").read_text())
        for name, digest in manifest["files"].items():
            if hashlib.sha256((site / "assets" / name).read_bytes()).hexdigest() != digest:
                raise ValueError(f"Published frontend differs: {name}")
    print(f"Project structure verified: {len(pages)} menu pages, shared templates and source ownership")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--site")
    check(parser.parse_args().site)
