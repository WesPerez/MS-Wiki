"""Verify every navigation leaf, typed reference, local image and review scope."""
import argparse
import hashlib
import html
import json
import re
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
GROUPS = {"item": "items", "boss": "bosses", "monster": "monsters", "skill": "skills", "npc": "npcs", "job": "jobs", "system": "systems"}
REF = re.compile(r'data-ms-(item|boss|monster|skill|npc|job|system)="([^"]+)"')


def leaves(nav, prefix=()):
    for entry in nav:
        for name, value in entry.items():
            if isinstance(value, list):
                yield from leaves(value, prefix + (name,))
            else:
                yield value, " / ".join(prefix + (name,))


def audit():
    catalog = json.loads((DOCS / "assets/data/visuals.json").read_text(encoding="utf-8"))
    usage = json.loads((ROOT / "content/visual-usage.json").read_text(encoding="utf-8"))
    aliases = json.loads((DOCS / "assets/data/visual-aliases.json").read_text(encoding="utf-8"))["aliases"]
    for alias in aliases:
        if not catalog.get(GROUPS.get(alias["kind"], ""), {}).get(alias["key"], {}).get("image"):
            raise ValueError(f"Invalid alias target: {alias}")
        if any(page not in usage for page in alias["pages"] if page != "*"):
            raise ValueError(f"Alias names unreviewed page: {alias}")
    nav = list(leaves(yaml.safe_load((ROOT / "mkdocs.yml").read_text(encoding="utf-8"))["nav"]))
    if len(nav) != len({p for p, _ in nav}):
        raise ValueError("Duplicate primary navigation entry")
    rows, references = [], 0
    for path, label in nav:
        source = DOCS / path
        # The audit's generated table does not recursively audit/count itself.
        text = "" if path == "reference/visual-audit.md" else source.read_text(encoding="utf-8")
        if path not in usage:
            raise ValueError("Unreviewed navigation page: " + path)
        page = usage[path]
        refs = [(kind, html.unescape(key)) for kind, key in REF.findall(text)]
        galleries = re.findall(r'data-ms-items="([^"]+)"', text)
        refs += [("item", html.unescape(key.strip())) for gallery in galleries for key in gallery.split("|")]
        for kind, key in refs:
            record = catalog[GROUPS[kind]].get(key)
            if not record or not record.get("image"):
                raise ValueError(f"Unknown image reference {path}: {kind}/{key}")
        for relative in re.findall(r'!\[[^\]]*\]\(([^)]+)\)', text):
            if relative.startswith(("http:", "https:", "data:")):
                continue
            local = (source.parent / relative.split("#")[0]).resolve()
            if not local.is_relative_to(DOCS.resolve()) or not local.is_file():
                raise ValueError(f"Missing article image: {path}: {relative}")
        references += len(refs)
        rows.append({"page": path, "menu": label, "lines": len(text.splitlines()), "references": len(refs),
                     "uniqueEntities": len(set(refs)), "staticImages": len(re.findall(r'!\[', text)),
                     "remaining": page.get("remaining", []), "scope": page["scope"]})
    # Validate every data-backed identity, including references not yet in prose.
    for group in GROUPS.values():
        for key, record in catalog.get(group, {}).items():
            if not record.get("image"):
                continue
            image = DOCS / "assets" / record["image"]
            if hashlib.sha256(image.read_bytes()).hexdigest() != record["sha256"]:
                raise ValueError(f"Image digest differs: {group}/{key}")
            for field, evidence in record.get("fieldSources", {}).items():
                if not isinstance(evidence, dict) or not (evidence.get("url") or "").startswith("https://"):
                    raise ValueError(f"Invalid field source: {group}/{key}/{field}")
    excerpts = json.loads((DOCS / "assets/entities/sources.json").read_text(encoding="utf-8"))
    for source in excerpts["sources"]:
        file = DOCS / "assets/entities" / source["file"]
        if hashlib.sha256(file.read_bytes()).hexdigest() != source["sha256"]:
            raise ValueError("Excerpt hash mismatch: " + source["file"])
    result = {"checkedAt": max(page["reviewedAt"] for page in usage.values()), "scope": "全部导航叶子页面的配图与引用审查；不代表所有游戏规则、取得、数值和缺口均已实机认证。", "pages": rows,
              "entityCounts": {g: len(catalog.get(g, {})) for g in GROUPS.values()}, "references": references}
    output = ["# 全站配图审查\n", result["scope"] + "\n", f"已逐页登记 **{len(rows)} 页**、**{sum(r['lines'] for r in rows)} 行**，当前有 **{references} 处实体引用**。重复出现的同一事物复用同一份图片、说明与分字段来源；数量是覆盖清点，不是准确率。\n", "| 菜单与页面 | 文字行数 | 实体引用／不同实体 | 其他插图 |\n|---|---:|---:|---:|"]
    for r in rows:
        target = "../" + r["page"] if not r["page"].startswith("reference/") else r["page"].split("/")[-1]
        output.append(f'| [{r["menu"]}]({target}) | {r["lines"]} | {r["references"]}／{r["uniqueEntities"]} | {r["staticImages"]} |')
    output.extend(["\n## 仍缺准确身份或实机图的条目\n", "以下缺口保留在对应页审查记录，继续按官方、资料库、社区和实机截图补证；不以其他版本、同名不同物或内容物图片冒充。\n"])
    for r in rows:
        if r["remaining"]:
            output.append(f'### {r["menu"]}\n')
            output.extend("- " + gap for gap in r["remaining"])
            output.append("")
    output.extend(["## 管理方式\n", "实体源按类型和专题集中于源码 `content/visuals/`，编译为统一前端数据。图片、说明和现行规则分别记录来源；新增图片按类型与版本目录存放。每个页面的简称、排除项和剩余缺口都有记录，CI检查全部导航页、引用、文件、哈希与来源结构。\n", "[实体与图片数据](../assets/data/visuals.json) · [逐页审查数据](../assets/data/visual-coverage.json) · [检索与来源](research-guide.md)\n"])
    return result, "\n".join(output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    result, page = audit()
    targets = [(DOCS / "assets/data/visual-coverage.json", json.dumps(result, ensure_ascii=False, indent=2) + "\n"), (DOCS / "reference/visual-audit.md", page)]
    for target, text in targets:
        if args.check:
            if not target.exists() or target.read_text(encoding="utf-8") != text:
                raise ValueError("Visual audit output stale: " + str(target))
        else:
            target.write_text(text, encoding="utf-8")
    print(f"Verified all {len(result['pages'])} navigation pages and {result['references']} typed references.")


if __name__ == "__main__":
    main()
