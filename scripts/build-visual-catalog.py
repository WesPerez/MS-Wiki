"""Compile typed visual sources into the existing browser data contract.

Edit content/visuals, never the generated docs/assets/data/visuals.json.
--check verifies sources, exact image hashes and generated-file consistency.
"""
import argparse
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "content/visuals"
TARGET = ROOT / "docs/assets/data/visuals.json"
ASSETS = ROOT / "docs/assets"
GROUPS = ("items", "bosses", "monsters", "skills", "npcs", "jobs", "systems")


def normalized_sources(record):
    """Preserve field evidence while making image provenance unambiguous."""
    sources = dict(record.get("fieldSources", {}))
    for field, value in list(sources.items()):
        if isinstance(value, str):
            sources[field] = {"url": value}
    for field in ("name", "description"):
        sources.setdefault(field, {"url": record["source"], "scope": record.get("descriptionKind", record.get("scope", "source-record"))})
    image_source = dict(sources.get("image", {}))
    image_source.setdefault("url", record.get("imageUrl", record["source"]))
    match = re.search(r"/api/([^/]+)/(\d+)/", image_source["url"])
    if match:
        image_source.update(region=match[1], version=int(match[2]))
    else:
        image_source.setdefault("region", record.get("region", "见来源"))
        image_source.setdefault("version", record.get("version", "见来源"))
    image_source.setdefault("scope", record.get("imageNote", record.get("scope", "exact-identity-image")))
    sources["image"] = image_source
    if record.get("ruleSource"):
        sources.setdefault("currentRule", {"url": record["ruleSource"], "scope": "current-rule-reference"})
    return sources


def compile_catalog():
    result = json.loads((SOURCE / "metadata.json").read_text(encoding="utf-8"))
    consumables = json.loads((ROOT / "content/datasets/consumables.json").read_text(encoding="utf-8"))
    rows = {r["id"]: r for r in consumables["rows"]}
    puzzles = json.loads((ROOT / "content/datasets/puzzles.json").read_text(encoding="utf-8"))
    if len(rows) != len(consumables["rows"]):
        raise ValueError("Duplicate consumable ID")
    for group in GROUPS:
        result[group] = {}
        for file in sorted((SOURCE / group).glob("*.json")):
            records = json.loads(file.read_text(encoding="utf-8"))
            for key, record in records.items():
                if record.get("sourceRef", {}).get("family") == "friendCombat":
                    reference = record["sourceRef"]
                    family = puzzles["friend"]["combatSets"].get(reference.get("set"), {})
                    member = family.get("members", {}).get(key)
                    if reference.get("dataset") != "puzzles" or group != "items" or not member or member["id"] != record["id"]:
                        raise ValueError(f"Friend puzzle identity mismatch: {key}")
                    if {"stats", "description"} & record.keys():
                        raise ValueError(f"Duplicated derived Friend puzzle fields: {key}")
                    quality = "全普通" if member["quality"] == "normal" else "全觉醒"
                    record = {**record, "description": (
                        f"{family['name']}的第1号拼图，属于Friend’s{family['stat']}套。"
                        f"历史资料中，{quality}完整12片合计{family[member['quality']]}{family['stat']}，已含两档套装；这是整套值，不是这一片的属性。"
                        "经Friend’s碎片兑换随机拼图收集编号；当前兑换数和12月整套现价未核实。"
                    ), "stats": [
                        {"label": f"{quality}完整12片合计（历史；非单片）", "value": f"{family[member['quality']]}{family['stat']}，已含套装"},
                        {"label": "9件套额外", "value": f"+{family['set9']}{family['stat']}"},
                        {"label": "12件套继续增加", "value": f"+{family['set12']}{family['stat']}"},
                    ]}
                    record["fieldSources"] = {**record["fieldSources"], "stats": {
                        "url": family["source"], "scope": "2019-TMS-whole-set-totals; not-single-piece-or-current-official-validation",
                    }}
                elif record.get("sourceRef", {}).get("dataset") == "puzzles":
                    reference = record["sourceRef"]
                    series, slot = reference["series"], reference["slot"]
                    starts = {"normalAttack": 1680651, "awakeAttack": 1680663,
                              "trueAttack": 1680699, "trueAwakeAttack": 1680711}
                    if group != "items" or series not in starts or not 1 <= slot <= 12 or record["id"] != starts[series] + slot - 1:
                        raise ValueError(f"Puzzle identity mismatch: {key}")
                    if "stats" in record:
                        raise ValueError(f"Duplicated derived puzzle stats: {key}")
                    true_series = series in ("trueAttack", "trueAwakeAttack")
                    total = sum(puzzles["orca"]["trueSet"].values()) if true_series else puzzles["orca"]["setTotal"]
                    record = {**record, "stats": [
                        {"label": "单片攻击力（台服社区逐片表）", "value": puzzles["orca"][series][slot - 1]},
                        {"label": "同系12编号套装额外攻击力", "value": total},
                    ]}
                    record["fieldSources"] = {**record["fieldSources"], "stats": {
                        "url": puzzles["sources"]["slotComparison"],
                        "scope": "2025-TMS-community-comparison; not-full-V284-live-validation",
                    }}
                elif record.get("sourceRef"):
                    reference = record["sourceRef"]
                    if reference.get("dataset") != "consumables" or reference.get("id") not in rows:
                        raise ValueError(f"Unknown source reference: {group}/{key}")
                    row = rows[reference["id"]]
                    if group != "items" or key != row["name"] or record["id"] != row["id"]:
                        raise ValueError(f"Consumable identity mismatch: {key}")
                    derived = {
                        "nativeName": row["nativeName"], "source": row["source"],
                        "itemType": "消耗品／增益 · " + row["availability"],
                        "description": f"{row['effect']}。持续：{row['duration']}。取得：{row['acquisition']}。",
                        "stats": [{"label": "效果", "value": row["effect"]}, {"label": "持续时间", "value": row["duration"]}],
                        "restrictions": [row["restriction"]], "descriptionKind": "reviewed-consumable-summary",
                        "detailStatus": row["evidence"], "detailNote": row.get("sourceNote"),
                    }
                    if row.get("ruleSource"):
                        derived["ruleSource"] = row["ruleSource"]
                    derived = {field: value for field, value in derived.items() if value is not None}
                    if set(derived) & record.keys():
                        raise ValueError(f"Duplicated derived consumable fields: {key}")
                    record = {**record, **derived}
                    sources = dict(record["fieldSources"])
                    for field in ("description", "stats"):
                        sources[field] = {"url": row["source"], "scope": row["evidence"]}
                    sources.setdefault("name", {"url": row["source"], "scope": row["evidence"]})
                    if row.get("ruleSource"):
                        sources["rules"] = {"url": row["ruleSource"], "scope": "rule-specific-see-description"}
                        sources["currentRule"] = {"url": row["ruleSource"], "scope": "current-rule-reference"}
                    record["fieldSources"] = sources
                if key in result[group]:
                    raise ValueError(f"Duplicate {group} identity: {key} ({file})")
                if not record.get("name") or not record.get("source"):
                    raise ValueError(f"Missing name/source: {group}/{key}")
                if record.get("fieldSources") != normalized_sources(record):
                    raise ValueError(f"Unnormalized field sources: {group}/{key}")
                if record.get("image"):
                    image = (ASSETS / record["image"]).resolve()
                    if not image.is_relative_to(ASSETS.resolve()):
                        raise ValueError(f"Image escapes assets: {group}/{key}")
                    digest = hashlib.sha256(image.read_bytes()).hexdigest()
                    if digest != record.get("sha256"):
                        raise ValueError(f"Image hash differs: {group}/{key}")
                result[group][key] = record
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    catalog = compile_catalog()
    # Versioned topic data has one editable home; public URLs remain stable.
    datasets = list((ROOT / "content/datasets").glob("*.json"))
    for source in datasets:
        output = ASSETS / "data" / source.name
        data = source.read_text(encoding="utf-8")
        json.loads(data)
        if args.check:
            if not output.exists() or data != output.read_text(encoding="utf-8"):
                raise ValueError(f"Generated {source.name} is stale")
        else:
            output.write_text(data, encoding="utf-8")
    if args.check:
        if catalog != json.loads(TARGET.read_text(encoding="utf-8")):
            raise ValueError("Generated visuals.json is stale; run scripts/build-visual-catalog.py")
    else:
        TARGET.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("Visual catalog verified: " + ", ".join(f"{g}={len(catalog[g])}" for g in GROUPS))


if __name__ == "__main__":
    main()
