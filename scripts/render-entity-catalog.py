"""Generate searchable text from the same skill/NPC/job/system detail records."""
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
data = json.loads((ROOT / "docs/assets/data/visuals.json").read_text(encoding="utf-8"))
out = ["# 技能与人物资料\n", "这些名称、图像、说明和来源与各专题详情窗共用一份记录。图像只证明对应外观，技能适用、当前取得和实测限制仍按专题说明。\n"]
for kind, group, label in (("skill", "skills", "技能"), ("npc", "npcs", "NPC"), ("job", "jobs", "职业标识"), ("system", "systems", "系统与界面")):
    if not data.get(group):
        continue
    out.append(f"## {label}\n")
    for name, r in data[group].items():
        out.extend([f"### {html.escape(name)}\n", f'<span data-ms-{kind}="{html.escape(name, quote=True)}"></span>\n'])
        for key in ("nativeName", "itemType", "description", "detailNote", "imageNote"):
            if r.get(key):
                out.append(str(r[key]) + "\n")
        for key in ("requirements", "restrictions"):
            out.extend(str(v) + "\n" for v in r.get(key, []))
        out.extend(f'{s["label"]} {s["value"]}\n' for s in r.get("stats", []))
        labels = {"name": "名称", "description": "说明", "image": "图片", "stats": "数值", "currentRule": "现行规则", "rules": "规则"}
        for field, source in r.get("fieldSources", {}).items():
            out.append(f'[{labels.get(field, field)}来源]({source["url"]})\n')
(ROOT / "docs/reference/entities.md").write_text("\n".join(line.rstrip() for line in "\n".join(out).splitlines()) + "\n", encoding="utf-8")
print("Rendered searchable skill, NPC, job and system records.")
