"""Place reviewed, exact entity icons beside their searchable article text.

Does not infer identities from similar names. Run after content generators;
existing icons, source links, code, image labels and heading anchors are kept.
"""
import argparse
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
VISUALS = DOCS / "assets/data/visuals.json"
ALIASES = DOCS / "assets/data/visual-aliases.json"
USAGE = ROOT / "content/visual-usage.json"


def annotate(path, visuals, aliases, usage):
    original = path.read_text(encoding="utf-8")
    relative = path.relative_to(DOCS).as_posix()
    names = {r.get("text", r["key"]): (r["kind"], r["key"]) for r in usage.get(relative, {}).get("entities", [])}
    for alias in aliases.get("aliases", []):
        if relative in alias["pages"] or "*" in alias["pages"]:
            names[alias["text"]] = (alias["kind"], alias["key"])
    if not names:
        return 0
    blocked = usage.get(relative, {}).get("exclude", [])
    pattern = re.compile("|".join(re.escape(n) for n in sorted(set(names) | set(blocked), key=len, reverse=True)))
    # Existing icon+formatting+name, Markdown links/images, code and HTML tags.
    protected = re.compile(r'<span\b[^>]*data-ms-(?:item|skill|npc|boss|monster|job|system)="[^"]+"[^>]*></span>\s*(?:\*\*)?[^\s<>|；，、。]*|!?\[[^\]]*\]\([^)]*\)(?:\{[^}]*\})?|`[^`]*`|<[^>]+>|https?://[^\s<>]+')
    result, fenced, inserted = [], False, 0
    for line in original.splitlines(keepends=True):
        # Pet set names sometimes equal a member; keep the image with that pet.
        if relative == "pets/generations.md" and re.match(r'^\|\s*(?:\*\*)?[1-7](?:\*\*)?\s*\|', line):
            cells = line.split("|")
            if len(cells) >= 5:
                members = re.sub(r'<span data-ms-item="[^"]+"></span>', '', cells[3])
                cells[2] = re.sub(r'<span data-ms-item="[^"]+"></span>', '', cells[2])
                for entity in usage.get(relative, {}).get("entities", []):
                    key = entity["key"]
                    if entity["kind"] == "item" and key in members:
                        members = members.replace(key, f'<span data-ms-item="{html.escape(key, quote=True)}"></span>{key}', 1)
                for alias in aliases.get("aliases", []):
                    if relative in alias["pages"] and alias["text"] == "凯伊":
                        members = members.replace('凯伊、', '<span data-ms-item="凯伊（P宠）"></span>凯伊、')
                cells[3] = members
                result.append("|".join(cells))
                continue
        if line.lstrip().startswith("```"):
            fenced = not fenced
            result.append(line)
            continue
        if fenced or line.lstrip().startswith(("#", "???", "!!!", "<!--")):
            result.append(line)
            continue
        # Add section icons once under generated headings, without changing ids.
        # Normal prose uses at most one copy per name on each line.
        seen = set()
        seen_records = set()
        pieces, cursor = [], 0
        for match in protected.finditer(line):
            pieces.append((False, line[cursor:match.start()]))
            pieces.append((True, match.group()))
            for name in names:
                if name in match.group() and "data-ms-" in match.group():
                    seen.add(name)
            present = re.search(r'data-ms-(item|skill|npc|boss|monster|job|system)="([^"]+)"', match.group())
            if present:
                seen_records.add((present[1], html.unescape(present[2])))
            cursor = match.end()
        pieces.append((False, line[cursor:]))
        def replace(match):
            nonlocal inserted
            name = match.group()
            if name in seen or name in blocked:
                return name
            kind, key = names[name]
            if (kind, key) in seen_records:
                return name
            # A full variant such as '+20%' must not become a shorter base item.
            end = match.end()
            if end < len(match.string) and match.string[end] in "0123456789%":
                return name
            seen.add(name)
            seen_records.add((kind, key))
            inserted += 1
            return f'<span data-ms-{kind}="{html.escape(key, quote=True)}"></span>{name}'
        result.append("".join(piece if keep else pattern.sub(replace, piece) for keep, piece in pieces))
    updated = "".join(result)
    # Generated encyclopedias keep each record's own image with its text mirror.
    if relative == "combat/items.md":
        for name, record in visuals["items"].items():
            heading = f"### {name}\n\n"
            if heading in updated and record.get("image"):
                icon = f'<span data-ms-item="{html.escape(name, quote=True)}"></span>\n\n'
                if not updated[updated.index(heading) + len(heading):].startswith(icon):
                    updated = updated.replace(heading, heading + icon, 1)
                    inserted += 1
    if updated != original:
        path.write_text(updated, encoding="utf-8")
    return inserted


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("paths", nargs="*")
    args = parser.parse_args()
    visuals = json.loads(VISUALS.read_text(encoding="utf-8"))
    aliases = json.loads(ALIASES.read_text(encoding="utf-8")) if ALIASES.exists() else {}
    usage = json.loads(USAGE.read_text(encoding="utf-8"))
    paths = [DOCS / p for p in args.paths] if args.paths else [p for p in DOCS.rglob("*.md") if "vendor" not in p.parts]
    total = 0
    for path in paths:
        count = annotate(path, visuals, aliases, usage)
        total += count
        print(f"{path.relative_to(DOCS)}: +{count}")
    print(f"Placed {total} exact-identity icons across {len(paths)} articles.")


if __name__ == "__main__":
    main()
