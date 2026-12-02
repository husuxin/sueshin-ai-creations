"""Build the portable HTML from the locally bundled scene, sources and photographs."""
import base64
import json
import re
from pathlib import Path

folder = Path(__file__).resolve().parent

def jpeg(file):
    return "data:image/jpeg;base64," + base64.b64encode((folder / file).read_bytes()).decode("ascii")

def inline_script(match):
    js = (folder / match[1]).read_text(encoding="utf-8")
    return "<script>" + re.sub(r"</script", lambda _: r"<\/script", js, flags=re.I) + "</script>"

html = (folder / "index.html").read_text(encoding="utf-8")
css = (folder / "style.css").read_text(encoding="utf-8")
html = html.replace('<link rel="stylesheet" href="style.css">', "<style>" + css + "</style>")
html = re.sub(r'src="(assets/[^"]+\.jpg)"', lambda m: 'src="' + jpeg(m[1]) + '"', html)
maps = {name: jpeg("assets/" + name + "-map.jpg") for name in ("xuhui", "minhang")}
refs = {p.stem: jpeg(p.relative_to(folder)) for p in sorted((folder / "对照资料").glob("*.jpg"))}
assets = "window.campusMaps=" + json.dumps(maps) + ";window.campusRefs=" + json.dumps(refs) + ";"
for global_name, directory in (("campusShots", "实机截图"), ("campusThumbs", "assets/thumbs")):
    images = {file.stem: jpeg(file.relative_to(folder)) for file in sorted((folder / directory).glob("*.jpg")) if "-clay" not in file.stem}
    assets += "window." + global_name + "=" + json.dumps(images) + ";"
atlas = (folder / "全校模型/全校沙盘.html").read_text().replace("<head>", "<head><!-- PAYLOAD-START -->", 1)
if "<!-- PAYLOAD-START -->" not in atlas:
    atlas = atlas.replace("<meta", "<!-- PAYLOAD-START --><meta", 1)
assets += "window.campusAtlas=" + json.dumps(atlas, ensure_ascii=True).replace("<", r"\u003c") + ";"
html = html.replace('<script src="vendor/three.min.js">', "<script>" + assets + '</script><script src="vendor/three.min.js">')
html = re.sub(r'<script src="([^"]+)"></script>', inline_script, html)
license_text = (folder / "vendor/THREE-LICENSE.txt").read_text(encoding="utf-8")
html = html.replace("<!doctype html>", "<!doctype html>\n<!--\n" + license_text + "\n-->")
output_dir = folder / "离线成品"
output_dir.mkdir(exist_ok=True)
target = output_dir / "走进交大·双校区离线漫游.html"
target.write_text(html, encoding="utf-8")
print(target, target.stat().st_size)
