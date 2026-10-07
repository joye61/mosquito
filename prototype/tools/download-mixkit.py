"""下载 manifest.json 中的 Mixkit 官方 WAV；不下载试听流。"""

import argparse
import html
import json
from pathlib import Path
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor

AUDIO = Path(__file__).resolve().parent / "audio"
CATEGORIES = (
    "game", "electricity", "laser", "spray", "water", "bubble", "whoosh",
    "fire", "explosion", "impact", "glass", "footsteps", "wind", "thunder",
    "alarm", "interface", "click", "magic",
)


def fetch(url):
    result = subprocess.run(
        ["curl.exe", "--fail", "--location", "--silent", "--show-error",
         "--retry", "2", "--max-time", "90", url],
        capture_output=True,
    )
    if result.returncode:
        raise RuntimeError(f"{url}: {result.stderr.decode('utf-8', errors='replace')}")
    return result.stdout


def catalog(category):
    url = f"https://mixkit.co/free-sound-effects/{category}/"
    page = fetch(url).decode("utf-8")
    items = []
    for block in page.split('class="item-grid-card item-grid-card--show-meta"')[1:]:
        identifier = re.search(r'item-id-value="(\d+)"', block)
        title = re.search(r'<h2[^>]*>(.*?)</h2>', block, re.S)
        if identifier and title:
            items.append({
                "id": int(identifier[1]),
                "title": html.unescape(title[1]).strip(),
                "url": url,
            })
    if not items:
        raise ValueError(f"No sound effects found: {url}")
    return items


def download(clip):
    identifier = clip["mixkitId"]
    target = AUDIO / "sources" / clip["source"]
    if target.exists():
        data = target.read_bytes()
        if data[:4] != b"RIFF" or data[8:12] != b"WAVE":
            raise ValueError(f"Invalid existing WAV: {target}")
        return f"{target.name}: verified local WAV ({len(data)} bytes)"
    # 官方下载按钮使用的公开 WAV 地址；不重复请求弹窗，减少站点请求数。
    url = f"https://assets.mixkit.co/active_storage/sfx/{identifier}/{identifier}.wav"
    data = fetch(url)
    if data[:4] != b"RIFF" or data[8:12] != b"WAVE":
        raise ValueError(f"Invalid WAV download: {url}")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)
    return f"{target.name}: {len(data)} bytes"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, help="保存 Mixkit 分类目录 JSON")
    args = parser.parse_args()
    with ThreadPoolExecutor(max_workers=2) as pool:
        if args.catalog:
            items = list(pool.map(catalog, CATEGORIES))
            args.catalog.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")
            for category, entries in zip(CATEGORIES, items):
                print(f"{category}: {len(entries)}")
        else:
            manifest = json.loads((AUDIO / "manifest.json").read_text(encoding="utf-8"))
            clips = {clip["mixkitId"]: clip for clip in manifest["clips"] if "mixkitId" in clip}.values()
            for result in pool.map(download, clips):
                print(result)
