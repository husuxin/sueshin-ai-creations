"""Compile the winter postcard episodes for the offline visual novel."""
import argparse
import hashlib
import json
import os
import re
import tempfile
from pathlib import Path

from build import HEROES, NAMES, ROOT


def fail(path, row, message):
    raise ValueError(f"{path.name}:{row}: {message}")


def fields(value, count, path, row):
    parts = [part.strip() for part in value.split("|")]
    if len(parts) != count or not all(parts):
        fail(path, row, f"需要 {count} 个非空字段，分隔符为 |")
    return parts


def encode_line(value, path, row):
    if value.startswith("n "):
        text = value[2:].strip()
        if not text:
            fail(path, row, "空白旁白")
        return ["n", text, "a", "still", None]

    match = re.fullmatch(r"(\w+) ([a-f]) (\S.*)", value)
    if not match or match[1] not in NAMES:
        fail(path, row, "需要 n 旁白，或角色、表情和对白")
    actor, face, text = match.groups()
    token = hashlib.sha256(f"{actor}\t{face}\t{text}".encode("utf-8")).hexdigest()[:18]
    motion = {"b": "lean", "c": "nod", "f": "nod"}.get(face, "still")
    return [actor, text, face, motion, token]


def episodes_in(path):
    header = None
    body = []
    for row, text in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        text = text.strip()
        if not text:
            continue
        if text.startswith("@ "):
            if header is not None:
                yield header, body
            header = (row, *fields(text[2:], 3, path, row))
            body = []
        elif header is None:
            fail(path, row, "篇首缺少 @ 标题行")
        else:
            body.append((row, text))
    if header is not None:
        yield header, body


def compile_episode(route, path, header, body):
    start, kind, title, place = header
    key = f"winter_{route}_{kind}"
    target = {part: f"{key}_{part}" for part in ("A", "B", "after")}
    background = f"winter_{route}" if kind in ("love", "open") else key
    base = {"winter": key, "title": title, "place": place,
            "bg": background, "wardrobe": "winter"}
    blocks = {part: [] for part in ("start", "A", "B", "after")}
    stage = "start"
    labels = notes = None
    for row, text in body:
        if text.startswith("! ") and stage == "start":
            labels = fields(text[2:], 2, path, row)
            if labels[0] == labels[1]:
                fail(path, row, "两个选项需要不同的文字")
            stage = "branches"
        elif text == "=" and stage == "branches":
            stage = "after"
        elif text.startswith("% ") and stage == "after":
            notes = fields(text[2:], 2, path, row)
            if notes[0] == notes[1]:
                fail(path, row, "两张照片的短笺相同")
            stage = "end"
        elif stage == "branches" and text.startswith(("A ", "B ")):
            blocks[text[0]].append(encode_line(text[2:], path, row))
        elif stage in ("start", "after"):
            blocks[stage].append(encode_line(text, path, row))
        else:
            fail(path, row, "分支、回归或照片短笺的位置有误")

    if stage != "end" or not blocks["start"] or not blocks["after"]:
        fail(path, start, "每集需要开场、一次双选、共享收束和末行照片短笺")
    if min(len(blocks["A"]), len(blocks["B"])) < 2:
        fail(path, start, "每个选择至少需要两行剧情")

    required = "" if kind == "open" else ("book_group_4" if route == "group" else f"book_{route}_{kind}")
    episode = {"key": key, "who": "gu" if route == "group" else route,
               "kind": kind, "title": title, "place": place, "requires": required,
               "notes": dict(zip("AB", notes)), "bg": base["bg"]}
    scenes = {key: dict(base, lines=blocks["start"], choices=[
        {"label": label, "to": target[branch]} for branch, label in zip("AB", labels)
    ])}
    for branch in "AB":
        scenes[target[branch]] = dict(base, winterBranch=branch, lines=blocks[branch], next=target["after"])
    scenes[target["after"]] = dict(base, lines=blocks["after"])
    return episode, scenes


def build():
    episodes = {}
    scenes = {}
    for route in [*HEROES, "group"]:
        path = ROOT / "寒假剧本" / f"{route}.vn"
        kinds = {"open", "reunion"} if route == "group" else {"love", "friend"}
        seen = set()
        for header, body in episodes_in(path):
            row, kind, *_ = header
            if kind not in kinds or kind in seen:
                fail(path, row, f"未知或重复的篇章类型 {kind}")
            seen.add(kind)
            episode, nodes = compile_episode(route, path, header, body)
            episodes[episode["key"]] = episode
            scenes.update(nodes)
        if seen != kinds:
            fail(path, 1, "缺少 " + "、".join(sorted(kinds - seen)))
    return {"episodes": episodes, "scenes": scenes}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="核对现有产物是否与剧本一致")
    args = parser.parse_args()
    book = build()
    payload = json.dumps(book, ensure_ascii=False, separators=(",", ":"))
    bundle = f"window.WINTER_BOOK={payload};\nObject.assign(window.STORY,window.WINTER_BOOK.scenes);\n"
    output = ROOT / "winter-book.js"
    if args.check:
        if not output.is_file() or output.read_text(encoding="utf-8") != bundle:
            raise SystemExit("winter-book.js 与已保存的寒假剧本不一致")
    else:
        temp = tempfile.NamedTemporaryFile("w", dir=ROOT, encoding="utf-8", delete=False)
        temp_path = Path(temp.name)
        try:
            with temp:
                temp.write(bundle)
            os.chmod(temp_path, 0o644)
            os.replace(temp_path, output)
        finally:
            temp_path.unlink(missing_ok=True)
    print(f"{len(book['episodes'])} 集，{len(book['scenes'])} 个剧情节点")


if __name__ == "__main__":
    main()
