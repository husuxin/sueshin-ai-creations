"""把游戏和三幅海岛布景装进可以离线运行的 HTML。"""
import base64
import json
from pathlib import Path

src = Path(__file__).resolve().parent
images = {}
for file in sorted((src / "画面").iterdir()):
    mime = {".png": "image/png", ".jpg": "image/jpeg"}.get(file.suffix)
    if mime:
        images[file.stem] = f"data:{mime};base64," + base64.b64encode(file.read_bytes()).decode("ascii")
assert set(images) == {"harbor", "reef", "wreck", "kitchen", "fish", "diver", "jelly"}
page = (src / "入口.html").read_text()
parts = {
    "STYLE": (src / "潮汀.css").read_text(),
    "ART": "const PLATES=" + json.dumps(images) + ";",
    "STATE": (src / "渔社.js").read_text(),
    "DRAW": (src / "海面.js").read_text(),
    "CROSSOVER": (src / "比奇堡.js").read_text(),
    "GAME": (src / "小馆.js").read_text(),
}
for name, value in parts.items():
    page = page.replace("/*" + name + "*/", value.replace("</script", r"<\/script"))
out = src.parent / "潮汀小馆.html"
out.write_text(page)
print(out.name, out.stat().st_size)
