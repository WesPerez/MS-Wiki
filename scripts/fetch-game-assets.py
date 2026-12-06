"""Download the reviewed image manifest and validate every local PNG.

Usage: python scripts/fetch-game-assets.py --mapping path/to/reviewed-mapping.json
Later refresh: python scripts/fetch-game-assets.py
Requires Pillow for full PNG decoding; does not install dependencies.
"""
import argparse
import concurrent.futures
import hashlib
import io
import json
from pathlib import Path
import time
import threading
import urllib.request
import zipfile

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "docs" / "assets"
MANIFEST = ASSETS / "data" / "visuals.json"
ARCHIVES = {}
ARCHIVE_LOCK = threading.Lock()
MAX_IMAGE_BYTES = 5 * 1024 * 1024


def download(url, limit):
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(request, timeout=25) as response:
        payload = response.read(limit + 1)
    if len(payload) > limit:
        raise ValueError(f"Download exceeds {limit} bytes")
    return payload


def image_payload(record):
    archive = record.get("imageArchive")
    if not archive:
        return download(record["imageUrl"], MAX_IMAGE_BYTES)
    # Workbook icons are embedded PNGs, not the linked full-size tooltip images.
    # Share one bounded download across concurrent missing icons.
    with ARCHIVE_LOCK:
        if archive["url"] not in ARCHIVES:
            ARCHIVES[archive["url"]] = download(archive["url"], 64 * 1024 * 1024)
        payload = ARCHIVES[archive["url"]]
    with zipfile.ZipFile(io.BytesIO(payload)) as workbook:
        member = workbook.getinfo(archive["member"])
        if member.file_size > MAX_IMAGE_BYTES:
            raise ValueError("Embedded image exceeds 5 MB")
        return workbook.read(member)


def reviewed_manifest(mapping):
    result = {"checkedAt": mapping["checkedAt"], "sourceNotes": mapping["sourceNotes"],
              "monsters": {}, "bosses": {}, "items": {}}
    for group, records in (("monsters", mapping["monsters"]),
                           ("bosses", mapping["bosses"]),
                           ("items", mapping["drops"] + mapping["equipment"])):
        for record in records:
            entry = {key: value for key, value in record.items()
                     if key not in ("category", "bytes", "nonemptyBounds")}
            if entry.get("status") == "verified-image":
                kind = "item" if group == "items" else "mob"
                entry["image"] = f"game/{kind}-{entry['region']}-{entry['version']}-{entry['id']}.png"
            key = str(entry["id"]) if group == "monsters" else entry["name"]
            result[group][key] = entry
    # Explicit search/display aliases only; these do not change an item's identity.
    for canonical, aliases in {
        "培罗德": ["培洛德", "裴洛德", "Gollux"],
        "真希拉": ["真‧希拉", "真·希拉"],
        "粉豆": ["皮卡啾", "Pink Bean"],
    }.items():
        if canonical in result["bosses"]:
            result["bosses"][canonical]["aliases"] = aliases
    return result


def validate(payload, record):
    with Image.open(io.BytesIO(payload)) as picture:
        picture.load()
        if picture.format != "PNG":
            raise ValueError("Expected PNG")
        rgba = picture.convert("RGBA")
        bounds = rgba.getbbox()
        minimum = 16 if "/mob/" in record["source"] else 8
        if min(picture.size) < minimum or not bounds:
            raise ValueError(f"Empty or placeholder image: {picture.size}")
        digest = hashlib.sha256(payload).hexdigest()
        if record.get("sha256") and record["sha256"] != digest:
            raise ValueError(f"Image differs from reviewed SHA256: {record['image']}")
        return {"width": picture.width, "height": picture.height,
                "sha256": digest}


def fetch(record):
    destination = ASSETS / record["image"]
    if destination.is_file():
        payload = destination.read_bytes()
        return record["image"], validate(payload, record)
    last_error = None
    for attempt in range(3):
        try:
            payload = image_payload(record)
            metadata = validate(payload, record)
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(payload)
            return record["image"], metadata
        except Exception as error:
            last_error = error
            time.sleep(attempt + 1)
    raise RuntimeError(f"{record['image']}: {last_error}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mapping", type=Path)
    args = parser.parse_args()
    manifest = reviewed_manifest(json.loads(args.mapping.read_text(encoding="utf-8-sig"))) if args.mapping else json.loads(MANIFEST.read_text(encoding="utf-8"))
    records = [entry for group in ("monsters", "bosses", "items")
               for entry in manifest[group].values() if entry.get("image")]
    unique = {entry["image"]: entry for entry in records}
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        metadata = dict(pool.map(fetch, unique.values()))
    for entry in records:
        entry.update(metadata[entry["image"]])
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Validated {len(unique)} local PNG files for {len(records)} reviewed mappings.")


if __name__ == "__main__":
    main()
