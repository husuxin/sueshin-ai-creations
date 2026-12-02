"""将戏箱、月港布景和项目已有的 Three.js 打包成可离线双击的单文件。"""
from pathlib import Path
from base64 import b64encode
import re

here = Path(__file__).resolve().parent
vendor = here.parents[1] / '走进交大' / 'vendor'
art = b64encode((here / '月港布景.jpg').read_bytes()).decode('ascii')
assets = {
    'STYLE': (here / '剧院.css').read_text(),
    'THREE': '/*\n' + (vendor / 'THREE-LICENSE.txt').read_text() + '\n*/\n' + (vendor / 'three.min.js').read_text(),
    'SCENERY': "const SCENIC_PLATE='data:image/jpeg;base64," + art + "';",
    'SCENE': (here / '布景.js').read_text(),
    'MECHANICS': (here / '机关.js').read_text(),
    'PLAY': (here / '演出.js').read_text(),
}
page = (here / '入口.html').read_text()
for key, value in assets.items():
    page = page.replace('/*' + key + '*/', re.sub(r'</script', lambda _: r'<\/script', value, flags=re.I))
output = here.parent / '末场之后.html'
output.write_text(page)
print(output.name, output.stat().st_size)
