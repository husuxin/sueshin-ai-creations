"""Bundle both Fallline editions with their assets, for local play without a server."""
import argparse
import base64
import mimetypes
from pathlib import Path
import re
from urllib.parse import urlsplit
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parent
VALLEY = "Sueshin-开放山谷.html"
PARK = "经典十二项公园.html"


def local(parent, ref):
    url = urlsplit(ref)
    source = (parent / url.path).resolve()
    if url.scheme or url.netloc or ROOT not in source.parents:
        raise ValueError(f"Expected a local game asset, got {ref!r}")
    return source


def data_url(path):
    mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def bundle(index):
    def script(match):
        code = local(index.parent, match[1]).read_text(encoding="utf-8")
        if "</script" in code.lower():
            raise ValueError(f"Cannot safely inline {match[1]}")
        return "<script>\n" + code + "\n</script>\n"

    def style(match):
        source = local(index.parent, match[1])
        css = re.sub(r"""url\(['"]?([^'")]+)['"]?\)""",
                     lambda m: 'url("' + data_url(local(source.parent, m[1])) + '")',
                     source.read_text(encoding="utf-8"))
        return "<style>\n" + css + "\n</style>"

    html = index.read_text(encoding="utf-8")
    html = re.sub(r'<script src="([^"]+)"></script>', script, html)
    html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', style, html)
    html = re.sub(r'(<img [^>]*?src=")([^"]+)',
                  lambda m: m[1] + data_url(local(index.parent, m[2])), html)
    html = html.replace('href="../index.html"', f'href="{PARK}"')
    html = html.replace('href="valley/index.html"', f'href="{VALLEY}"')
    license_text = (ROOT / "vendor/THREE-LICENSE.txt").read_text(encoding="utf-8")
    return html.replace("<head>", "<head>\n<!--\n" + license_text + "\n-->")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New ZIP file to create")
    target = parser.parse_args().output
    games = {VALLEY: bundle(ROOT / "valley/index.html"), PARK: bundle(ROOT / "index.html")}
    with ZipFile(target, "x", compression=ZIP_DEFLATED, compresslevel=8) as archive:
        for name, content in games.items():
            archive.writestr(name, content)
        archive.writestr("从这里开始.txt", f"""Sueshin · 落差俱乐部

先把整个压缩包解压到同一个文件夹。建议用电脑版 Chrome 或 Edge 打开游戏，启用硬件加速。
打开「{VALLEY}」进入开放山谷，或打开「{PARK}」体验经典十二项。无需联网。
想发给朋友玩，直接发送原始 ZIP 即可。存档留在各自的浏览器里。

开放山谷
第一次玩，点「新手训练」选双板。按住 W 出发，松开 W，长按空格蓄力，松开空格跳起。
人在空中再按 X 抓板，落地前松开。Q 回看，P 拍照，R 重试，Esc 暂停或回山顶。
数字 1–5 切换装备。6、7、8 直接前往牧场、冰湖和岩壁，M 打开山图，H 看操作。
6 骑马　W 策马，A / D 转向，X 冲刺。按住空格，看距栏提示松开跃障。
7 冲浪　按住 W 划水迎浪并自动起身，A / D 选线，X 配合方向回切，空格蓄力松开腾跃。
8 攀岩　W 上攀，松手或按 Shift 休息，A / D 换线，空格飞跃。登顶后 R 再试。
选「全山巡回赛」可与阿岚对决、穿环、送胶片、拍街头短片或完成雪镇接力。
成绩与解锁仅保存在当前浏览器中，部分浏览器在本地文件模式下会限制存档。

经典公园
打开「公园地图」选项目，点「进入线路」。P 或 Esc 暂停。
""")
        archive.write(ROOT / "参考与借鉴.md", "参考与借鉴.md")
        for credits in sorted((ROOT / "valley/assets").glob("*/CREDITS.md")):
            archive.write(credits, credits.relative_to(ROOT))
    print(target, target.stat().st_size, "bytes")
