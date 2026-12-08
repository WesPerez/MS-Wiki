"""Re-run the lightweight pipeline and reject any tracked output drift."""
import hashlib
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STEPS = json.loads((ROOT / "scripts/content-pipeline.json").read_text())


def snapshot():
    files = [ROOT / "mkdocs.yml"] + [p for p in (ROOT / "docs").rglob("*")
            if p.is_file() and p.suffix in (".md", ".json", ".js", ".css") and "vendor" not in p.parts]
    return {p.relative_to(ROOT).as_posix(): hashlib.sha256(p.read_text(encoding="utf-8").encode()).hexdigest() for p in files}


before = snapshot()
for command in STEPS:
    subprocess.run(command, cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
after = snapshot()
changed = [p for p in set(before) | set(after) if before.get(p) != after.get(p)]
if changed:
    raise SystemExit("Generated content drift; regenerate and commit: " + ", ".join(sorted(changed)))
print("Generated catalogs, articles, inline references and audit are reproducible.")
