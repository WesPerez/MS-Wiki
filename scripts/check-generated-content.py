"""Re-run the lightweight pipeline and reject any tracked output drift."""
import hashlib
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STEPS = [
    ["python", "scripts/build-visual-catalog.py"],
    ["node", "scripts/render-reference-data.mjs"],
    ["node", "scripts/render-consumables.mjs"],
    ["node", "scripts/render-item-catalog.mjs"],
    ["python", "scripts/render-entity-catalog.py"],
    ["node", "scripts/render-audit-coverage.mjs"],
    ["python", "scripts/annotate-article-visuals.py"],
    ["python", "scripts/audit-visual-coverage.py"],
]


def snapshot():
    return {p.relative_to(ROOT).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in (ROOT / "docs").rglob("*") if p.is_file() and (p.suffix == ".md" or (p.suffix == ".json" and "data" in p.parts))}


before = snapshot()
for command in STEPS:
    subprocess.run(command, cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
after = snapshot()
changed = [p for p in set(before) | set(after) if before.get(p) != after.get(p)]
if changed:
    raise SystemExit("Generated content drift; regenerate and commit: " + ", ".join(sorted(changed)))
print("Generated catalogs, articles, inline references and audit are reproducible.")
