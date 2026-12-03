"""把本地图片、音频、脚本和 Three.js 许可打包为独立游戏。"""
import base64
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


PROJECT = Path(__file__).resolve().parent


def embed_image(match):
    image_path = PROJECT / match.group(1)
    encoded = base64.b64encode(image_path.read_bytes()).decode("ascii")
    return f'url("data:image/jpeg;base64,{encoded}")'


def embed_script(match):
    source = PROJECT / match.group(1)
    code = source.read_text(encoding="utf-8")
    if source.name == "three.min.js":
        license_text = (source.parent / "THREE-LICENSE.txt").read_text(encoding="utf-8")
        code = f"/*\n{license_text}\n*/\n{code}"
    # An HTML parser ends an inline script even if the tag is inside a JS string.
    code = re.sub(r"</script", lambda _: r"<\/script", code, flags=re.IGNORECASE)
    return f"<script>\n{code}\n</script>"


def main():
    html = (PROJECT / "index.html").read_text(encoding="utf-8")
    style = (PROJECT / "style.css").read_text(encoding="utf-8")
    style = re.sub(r'url\("([^"]+\.jpg)"\)', embed_image, style)
    html = html.replace('<link rel="stylesheet" href="style.css">', f"<style>\n{style}\n</style>")
    html = re.sub(r'<script src="([^"]+)"></script>', embed_script, html)
    output = PROJECT / "晚安，美乐蒂.html"
    output.write_text(html, encoding="utf-8")
    with ZipFile(PROJECT / "goodnight-melody.zip", "w") as archive:
        archive.writestr(ZipInfo(output.name), output.read_bytes(), compress_type=ZIP_DEFLATED)
    print(f"{output.name}  {output.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
