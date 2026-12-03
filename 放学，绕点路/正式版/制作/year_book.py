"""Compile the school year, university dates and their persistent choices."""
import argparse
import json
import os
import tempfile
from pathlib import Path

from build import HEROES, ROOT
from winter_book import encode_line, episodes_in, fail, fields


STAGES = ("spring1", "spring2", "summer", "uni")
WARDROBE = {"spring1": "spring", "spring2": "spring", "summer": "off", "uni": "campus", "date": "campus"}
FESTIVAL = ("xmas", "nye")
ISLAND = ("island1", "island2", "beach", "island3")
LODGE = ("party", "night")
PHOTO_STAGES = {"date", "tide", "dawn", *LODGE, *FESTIVAL, *ISLAND}
WARDROBE.update({stage: {"gu": "winter", "default": "festive"} for stage in FESTIVAL})
WARDROBE.update({stage: "off" for stage in ISLAND})
WARDROBE.update({stage: "off" for stage in LODGE})
WARDROBE["beach"] = WARDROBE["tide"] = "swim"
WARDROBE["dawn"] = "off"
CONTINUES = {"spring1": "spring2", "summer": "uni", "xmas": "nye",
             "island1": "island2", "island2": "beach", "beach": "tide", "tide": "party",
             "party": "night", "night": "dawn", "dawn": "island3"}
# Readers already at the pier in the original three-scene release remember the boardwalk.
OLD_PIER_ECHO = {
    "A": "小票背面各画各的，七张长方框里有六种画法。古苏信和易黛没串供，同时画了拖把。两个人一路争谁画得更像椰子树。",
    "B": "徐焱放出昨天桌边那段录音。饼袋、海鸥和汤勺都在。起初他们还想猜哪一声是谁配的，听到中间七个人全在笑，谁也分不出来了。",
}


def read_unit(path, header_row, body, stage):
    echoes = {}
    if stage in CONTINUES.values():
        if (len(body) < 3 or not body[0][1].startswith("n ")
                or not body[1][1].startswith("^A n ") or not body[2][1].startswith("^B n ")):
            fail(path, header_row, "开场旁白后需要依次写 ^A n 和 ^B n，承接上次选择")
        for row, value in body[1:3]:
            echoes[value[1]] = encode_line(value[3:], path, row)
        if echoes["A"] == echoes["B"]:
            fail(path, header_row, "上次两个选择需要不同的后续")
        body = body[:1] + body[3:]

    blocks = {section: [] for section in ("opening", "outside", "A", "B", "after", "photo", "photoA", "photoB")}
    distinct_photos = set()
    section = "opening"
    labels = notes = None
    for row, value in body:
        if section == "opening" and value == ">" and stage == "night":
            section = "outside"
        elif section in ("opening", "outside") and value.startswith("! "):
            labels = fields(value[2:], 2, path, row)
            if labels[0] == labels[1]:
                fail(path, row, "两个选择的文字相同")
            section = "branches"
        elif section == "branches" and value.startswith(("A ", "B ")):
            blocks[value[0]].append(encode_line(value[2:], path, row))
        elif section == "branches" and value == "=":
            section = "after"
        elif section == "after" and value == "*" and stage in PHOTO_STAGES:
            section = "photo"
        elif section == ("photo" if stage in PHOTO_STAGES else "after") and value.startswith("% "):
            notes = fields(value[2:], 2, path, row)
            if notes[0] == notes[1]:
                fail(path, row, "两份纪念文字相同")
            section = "done"
        elif section == "photo" and stage == "beach":
            if value.startswith(("A ", "B ")):
                distinct_photos.add(value[0])
                blocks["photo" + value[0]].append(encode_line(value[2:], path, row))
            else:
                line = encode_line(value, path, row)
                for tag in "AB":
                    blocks["photo" + tag].append(line)
        elif section in ("opening", "outside", "after", "photo"):
            blocks[section].append(encode_line(value, path, row))
        else:
            fail(path, row, "选择、分支、回归或纪念文字的位置有误")
    if stage == "beach" and distinct_photos != {"A", "B"}:
        fail(path, header_row, "海滩两张原画各需要至少一行自己的 A 或 B 剧情")
    if stage in PHOTO_STAGES and not (blocks["photo"] or blocks["photoA"]):
        fail(path, header_row, "共通段需要一行 * 切换纪念原画，随后至少一行剧情")
    if section != "done" or not blocks["opening"] or not (blocks["after"] or blocks["photo"] or blocks["photoA"]):
        fail(path, header_row, "需要开场、一次双选、共通收束及行末两份纪念文字")
    if min(len(blocks["A"]), len(blocks["B"])) < 2:
        fail(path, header_row, "每个分支至少需要两行剧情")
    return blocks, echoes, labels, notes


def island_body(path, stage, body, bond):
    marked = [i for i, (_, text) in enumerate(body) if text.startswith("~")]
    if stage in ("island2", "beach"):
        if marked:
            fail(path, body[marked[0]][0], "第二场仅承接前一次 A/B 选择")
        return body
    if len(marked) != 7 or marked != list(range(marked[0], marked[0] + 7)):
        fail(path, body[0][0] if body else 1, "需要相邻的七种关系旁白")
    first = marked[0]
    if stage == "island1" and (first != 1 or not body[0][1].startswith("n ")):
        fail(path, body[first][0], "海岛首场在第一句旁白之后分关系")
    if stage == "island3" and not any(value == "*" for _, value in body[:first]):
        fail(path, body[first][0], "海岛末场在切入原画后分关系")
    variants = {}
    for pos in marked:
        row, value = body[pos]
        who, _, line = value[1:].partition(" ")
        if who in variants or who not in ["friend", *HEROES] or not line.startswith("n "):
            fail(path, row, "关系旁白需写 ~friend 或六位女主之一，后接 n 和正文")
        encode_line(line, path, row)
        variants[who] = (row, line)
    if len({value for _, value in variants.values()}) != 7:
        fail(path, body[first][0], "七种关系需要各自不同的旁白")
    return body[:first] + [variants[bond]] + body[first + 7:]


def compile_unit(path, route, relation, stage, header, body, bond=None, daytime=None):
    row, _, title, place = header
    party_memories = {}
    if stage == "dawn":
        if (len(body) < 5 or not body[3][1].startswith("~truth n ") or
                not body[4][1].startswith("~dare n ")):
            fail(path, row, "清晨在两条夜间回声之后，需要 ~truth n 与 ~dare n")
        for at, value in body[3:5]:
            mode, line = value[1:].split(" ", 1)
            party_memories[mode] = encode_line(line, path, at)
        if party_memories["truth"] == party_memories["dare"]:
            fail(path, row, "真心话与大冒险需要各自不同的清晨回声")
        body = body[:3] + body[5:]
    if bond and stage in ISLAND:
        body = island_body(path, stage, body, bond)
    if stage == "party":
        marked = [i for i, (_, text) in enumerate(body) if text.startswith("~")]
        if marked != list(range(1, 15)):
            fail(path, row, "客厅第一行旁白之后需要相邻的七组傍晚 A/B 回声")
        by_person = {}
        for pos in marked:
            at, value = body[pos]
            person, _, line = value[1:].partition(" ")
            if person not in ["friend", *HEROES] or not line.startswith(("^A n ", "^B n ")):
                fail(path, at, "客厅回声需要 ~关系 ^A n 或 ~关系 ^B n")
            if (person, line[1]) in by_person:
                fail(path, at, "重复的关系与傍晚选择")
            by_person[person, line[1]] = (at, line)
        if len({line[5:] for _, line in by_person.values()}) != 14:
            fail(path, row, "十四种关系与傍晚选择需要各自不同的后续")
        body = body[:1] + [by_person[bond, tag] for tag in "AB"] + body[15:]
    blocks, echoes, labels, notes = read_unit(path, row, body, stage)
    if stage == "night":
        steps = sum(value == ">" for _, value in body)
        if (bond == "friend" and steps) or (bond != "friend" and (steps != 1 or not blocks["outside"])):
            fail(path, row, "恋人离开客厅时用 > 转至室外并续写，朋友留在客厅")
    prefix = f"year_{route}_{relation}_"
    key = prefix + stage
    bg = "year_summer" if stage == "summer" else key
    unit = {
        "key": key, "who": "gu" if route == "group" else route,
        "relation": relation, "stage": stage, "title": title, "place": place,
        "notes": dict(zip("AB", notes)), "bg": bg,
        "requires": "" if route == "group" else f"book_{route}_{relation}",
    }
    if stage == "date":
        unit["requires"] = prefix + "uni"
    base = {"year": key, "title": title, "place": place,
            "bg": prefix + "uni" if stage == "date" else bg, "wardrobe": WARDROBE[stage]}
    suffix = "_" + bond if bond and bond != "friend" else ""
    if stage == "dawn":
        unit["placeBg"] = base["bg"] = key + "_place"
        unit["requires"] = prefix + "night"
        base.update(yearOwner="year_group_open_island1" + suffix, yearBond=bond, yearDay=daytime)
        key += "_day" + daytime
    elif stage in LODGE:
        unit["requires"] = "year_group_open_party" if stage == "night" else "year_group_open_tide"
        exterior = stage == "night" and bond != "friend"
        unit["placeBg"] = base["bg"] = "year_group_open_night_place" if exterior else "year_group_open_party_place"
        if exterior:
            unit["openingBg"] = "year_group_open_party_place"
        base.update(yearOwner="year_group_open_island1" + suffix, yearBond=bond, yearDay=daytime)
        key += (f"_{bond}" if stage == "party" else "") + "_day" + daytime
    elif stage == "tide":
        unit["placeBg"] = base["bg"] = key + "_place"
        unit["requires"] = "year_group_open_beach"
        base.update(yearOwner="year_group_open_island1" + suffix, yearBond=bond, yearDay=daytime)
        key += "_from" + daytime
    elif stage in FESTIVAL or stage in ISLAND:
        unit["placeBg"] = base["bg"] = key + "_place"
        prerequisite = {"xmas": "uni" if route == "group" else "date", "nye": "xmas",
                        "island1": "nye", "island2": "island1", "beach": "island2", "island3": "beach"}
        unit["requires"] = prefix + prerequisite[stage]
        base["yearOwner"] = prefix + ("island1" if bond else "xmas") + suffix
        if bond:
            base["yearBond"] = bond
        if stage == "beach":
            unit["photos"] = {"A": {"bg": bg, "title": "沙滩排球"}, "B": {"bg": bg + "_sand", "title": "沙城合照"}}
        key += suffix
    choices = [{"label": label, "to": f"{key}_{tag}"} for tag, label in zip("AB", labels)]
    opening = blocks["opening"]
    if stage == "tide":
        lines = opening[:1] + [echoes[daytime]] + opening[1:]
        scenes = {key: dict(base, choices=choices, lines=lines)}
    elif stage == "dawn":
        scenes = {}
        for previous, echo in echoes.items():
            for mode, party in (("truth", "A"), ("dare", "B"), ("neutral", None)):
                lines = [opening[0], echo]
                if party:
                    lines.append(party_memories[mode])
                entry = f"{key}_{mode}_from{previous}"
                scenes[entry] = dict(base, lines=lines + opening[1:], choices=choices,
                                     yearNight=previous, yearParty=party)
    elif echoes:
        scenes = {}
        for tag, echo in echoes.items():
            lines = opening[:1] + [echo] + opening[1:]
            if blocks["outside"]:
                scenes[f"{key}_from{tag}"] = dict(base, bg=unit["openingBg"], place="海盐岛第二天夜里·民宿一楼客厅",
                                                   next=key + "_outside", lines=lines)
            else:
                scenes[f"{key}_from{tag}"] = dict(base, choices=choices, lines=lines)
            if stage == "party":
                scenes[f"{key}_from{tag}"]["yearTide"] = tag
        if blocks["outside"]:
            scenes[key + "_outside"] = dict(base, choices=choices, lines=blocks["outside"])
    else:
        scenes = {key: dict(base, lines=opening, choices=choices)}
    for tag in "AB":
        after = f"{key}_after{tag}"
        photo = f"{key}_photo{tag}"
        scenes[f"{key}_{tag}"] = dict(base, lines=blocks[tag], yearBranch=tag,
                                      next=after if blocks["after"] else photo)
        if stage in PHOTO_STAGES:
            if blocks["after"]:
                scenes[after] = dict(base, lines=blocks["after"], next=photo)
            art = unit["photos"][tag]["bg"] if stage == "beach" else bg
            lines = blocks["photo" + tag] if stage == "beach" else blocks["photo"]
            scenes[photo] = dict(base, bg=art, lines=lines, yearPhoto=True, yearResult=tag)
        else:
            scenes[after] = dict(base, lines=blocks["after"], yearResult=tag)
        if stage in CONTINUES:
            result = photo if stage in PHOTO_STAGES else after
            if stage == "beach":
                evening = "year_group_open_tide" if bond == "friend" else f"year_{bond}_love_tide"
                scenes[result]["next"] = f"{evening}_from{tag}"
            elif stage == "tide":
                scenes[result]["next"] = f"year_group_open_party_{bond}_day{daytime}_from{tag}"
            elif stage == "party":
                night = "year_group_open_night" if bond == "friend" else f"year_{bond}_love_night"
                scenes[result]["next"] = f"{night}_day{daytime}_from{tag}"
            elif stage == "night":
                dawn = f"{prefix}dawn_day{daytime}"
                scenes[result]["next"] = f"{dawn}_neutral_from{tag}"
                scenes[result]["nextByParty"] = {letter: f"{dawn}_{mode}_from{tag}"
                                                 for letter, mode in (("A", "truth"), ("B", "dare"))}
            elif stage == "dawn":
                scenes[result]["next"] = f"year_group_open_island3{suffix}_from{daytime}"
            else:
                scenes[result]["next"] = f"{prefix}{CONTINUES[stage]}{suffix}_from{tag}"
    return unit, scenes


def read_party_cards():
    path = ROOT / "海岛民宿剧本" / "桌边加赛.json"
    cards = json.loads(path.read_text(encoding="utf-8"))
    if (not isinstance(cards, list) or len(cards) != 7 or
            {card.get("who") for card in cards} != {"gu", *HEROES}):
        fail(path, 1, "桌边加赛需有七名不同的具名角色")
    voices = set()
    for row, card in enumerate(cards, 1):
        for mode in ("truth", "dare"):
            entry = card.get(mode)
            if not isinstance(entry, dict) or any(not isinstance(entry.get(k), str) or not entry[k].strip()
                                                  for k in ("prompt", "action", "face", "line")):
                fail(path, row, "每张真心话和大冒险卡都需要问题、动作、表情、台词")
            encoded = encode_line(f"{card['who']} {entry['face']} {entry['line']}", path, row)
            entry["voice"] = encoded[4]
            voices.add(encoded[4])
    if len(voices) != 14:
        fail(path, 1, "桌边加赛需有十四条不同的角色语音")
    return cards


def build():
    units = {}
    scenes = {}
    for route in [*HEROES, "group"]:
        path = ROOT / "新学年剧本" / f"{route}.vn"
        relations = ["open"] if route == "group" else ["love", "friend"]
        expected = [(relation, stage) for relation in relations for stage in STAGES]
        episodes = list(episodes_in(path))
        if len(episodes) != len(expected):
            fail(path, 1, f"预期 {len(expected)} 场，实际 {len(episodes)} 场")
        for (relation, stage), (header, body) in zip(expected, episodes):
            if header[1] != f"{relation}_{stage}":
                fail(path, header[0], f"此处应为 {relation}_{stage}，实际为 {header[1]}")
            unit, nodes = compile_unit(path, route, relation, stage, header, body)
            units[unit["key"]] = unit
            scenes.update(nodes)
        if route != "group":
            date_path = ROOT / "大学恋爱剧本" / f"{route}.vn"
            episodes = list(episodes_in(date_path))
            if len(episodes) != 1 or episodes[0][0][1] != "love_date":
                fail(date_path, 1, "每位角色需要一场 @ love_date")
            header, body = episodes[0]
            unit, nodes = compile_unit(date_path, route, "love", "date", header, body)
            units[unit["key"]] = unit
            scenes.update(nodes)
    for route in [*HEROES, "group", "island"]:
        path = ROOT / "大学节日剧本" / f"{route}.vn"
        island = route == "island"
        relation = "open" if route in ("group", "island") else "love"
        stages = ISLAND if island else FESTIVAL
        episodes = list(episodes_in(path))
        if [header[1] for header, _ in episodes] != [f"{relation}_{stage}" for stage in stages]:
            fail(path, 1, "需依次写 " + "、".join(f"{relation}_{s}" for s in stages))
        for (header, body), stage in zip(episodes, stages):
            for bond in (["friend", *HEROES] if island else [None]):
                unit, nodes = compile_unit(path, "group" if island else route, relation, stage, header, body, bond)
                units[unit["key"]] = unit
                scenes.update(nodes)
    def add_personal_island_stage(stage, directory):
        for route in [*HEROES, "group"]:
            path = ROOT / directory / f"{route}.vn"
            relation = "open" if route == "group" else "love"
            bond = "friend" if route == "group" else route
            episodes = list(episodes_in(path))
            if len(episodes) != 1 or episodes[0][0][1] != relation + "_" + stage:
                fail(path, 1, f"需要一场 @ {relation}_{stage}")
            header, body = episodes[0]
            for daytime in "AB":
                unit, nodes = compile_unit(path, route, relation, stage, header, body, bond, daytime)
                units[unit["key"]] = unit
                scenes.update(nodes)
    add_personal_island_stage("tide", "海岛傍晚剧本")
    for script in ["party", *HEROES, "group"]:
        path = ROOT / "海岛民宿剧本" / f"{script}.vn"
        route = "group" if script == "party" else script
        relation = "open" if route == "group" else "love"
        stage = "party" if script == "party" else "night"
        episodes = list(episodes_in(path))
        if len(episodes) != 1 or episodes[0][0][1] != f"{relation}_{stage}":
            fail(path, 1, f"需要一场 @ {relation}_{stage}")
        header, body = episodes[0]
        bonds = ["friend", *HEROES] if stage == "party" else ["friend" if script == "group" else route]
        for bond in bonds:
            for daytime in "AB":
                unit, nodes = compile_unit(path, route, relation, stage, header, body, bond, daytime)
                units[unit["key"]] = unit
                scenes.update(nodes)
    add_personal_island_stage("dawn", "海岛清晨剧本")
    return {"units": units, "scenes": scenes, "oldPierEcho": OLD_PIER_ECHO, "partyCards": read_party_cards()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="核对已生成的剧本及分支")
    args = parser.parse_args()
    book = build()
    data = json.dumps(book, ensure_ascii=False, separators=(",", ":"))
    bundle = f"window.YEAR_BOOK={data};\nObject.assign(window.STORY,window.YEAR_BOOK.scenes);\n"
    output = ROOT / "year-book.js"
    if args.check:
        if not output.exists() or output.read_text(encoding="utf-8") != bundle:
            raise SystemExit("year-book.js 与当前新学年剧本不一致")
    else:
        temp = tempfile.NamedTemporaryFile("w", dir=ROOT, encoding="utf-8", delete=False)
        temp_path = Path(temp.name)
        try:
            with temp:
                temp.write(bundle)
            temp_path.chmod(0o644)
            os.replace(temp_path, output)
        finally:
            temp_path.unlink(missing_ok=True)
    print(f"{len(book['units'])} 场，{len(book['scenes'])} 个剧情节点")


if __name__ == "__main__":
    main()
