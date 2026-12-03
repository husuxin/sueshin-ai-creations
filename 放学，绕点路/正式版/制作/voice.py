"""Render missing release recordings using the selected cast, or audit the chapter MP3s."""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
def lines():
    rows = {}
    def add_line(who, face, text):
        key = hashlib.sha256(f"{who}\t{face}\t{text}".encode()).hexdigest()[:18]
        rows[key] = (key, who, face, text)

    script_folders = (
        "chapters", "寒假剧本", "新学年剧本", "大学恋爱剧本", "大学节日剧本",
        "海岛傍晚剧本", "海岛民宿剧本", "海岛清晨剧本",
    )
    scripts = (path for folder in script_folders for path in (ROOT / folder).glob("*.vn"))
    for path in sorted(scripts):
        for s in path.read_text().splitlines():
            m = re.match(r'^(?:[AB] )?(gu|zeng|yi|peng|kang|xin|yan) ([a-f]) (.+)$', s.strip())
            if not m: continue
            add_line(*m.groups())
    table_game = ROOT / "海岛民宿剧本" / "桌边加赛.json"
    if table_game.is_file():
        for guest in json.loads(table_game.read_text(encoding="utf-8")):
            for topic in ("truth", "dare"):
                answer = guest[topic]
                add_line(guest["who"], answer["face"], answer["line"])
    return rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--watch", action="store_true")
    parser.add_argument("--workers", type=int, default=3, help="控制每批并行合成的对白数")
    parser.add_argument("--audit", action="store_true")
    parser.add_argument("--model", default=os.environ.get("DETOUR_VOICE_MODEL"))
    args = parser.parse_args()
    if args.audit:
        from cast_audio import inspect
        jobs = lines()
        seconds = sum(len(inspect(ROOT / "audio" / (key + ".mp3"))) / 24000 for key in jobs)
        print("verified", len(jobs), "seconds", round(seconds, 2))
        sys.exit(0)
    while True:
        jobs = lines()
        missing = {"正式版/audio/" + key + ".mp3": {"role": who, "text": text, "face": face}
                   for key, who, face, text in jobs.values() if not (ROOT / "audio" / (key + ".mp3")).exists()}
        if missing:
            if not args.model:
                parser.error("补配缺失文件需要 --model 指向 Qwen3-TTS-12Hz-1.7B-Base-4bit。")
            with tempfile.TemporaryDirectory() as tmp:
                manifest = Path(tmp) / "lines.json"
                manifest.write_text(json.dumps(missing, ensure_ascii=False), encoding="utf-8")
                raw = Path(tmp) / "raw"
                subprocess.run([sys.executable, str(ROOT / "制作" / "全篇配音.py"), args.model,
                                str(raw), *missing, "--manifest", str(manifest),
                                "--batch", str(max(1, args.workers) * 4)], check=True)
                subprocess.run([sys.executable, str(ROOT / "制作" / "对白表演.py"), str(raw),
                                str(ROOT.parent), *missing, "--manifest", str(manifest)], check=True)
        if not args.watch or (ROOT / "制作" / "锁稿.json").is_file() and all(
                (ROOT / "audio" / (key + ".mp3")).exists() for key in lines()):
            break
        time.sleep(4)
