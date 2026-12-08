"""One lightweight source-to-publication command; no MkDocs build or install."""
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
for command in json.loads((ROOT / "scripts/content-pipeline.json").read_text()):
    subprocess.run(command, cwd=ROOT, check=True)
