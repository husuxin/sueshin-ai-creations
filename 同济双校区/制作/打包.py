"""Bundle the models, map, locally rendered thumbnails and Three.js runtime in one HTML."""
import base64,gzip,json,io
from pathlib import Path
from PIL import Image
p=Path(__file__).resolve().parents[1]
models={};maps={};thumbs={}
for k,n,count in [('sp','四平路',7),('jd','嘉定',8)]:
    models[k]=base64.b64encode(gzip.compress((p/'模型'/(n+'校区.glb')).read_bytes(),compresslevel=9,mtime=0)).decode()
    maps[k]=json.loads((p/'制作'/(k+'-map.json')).read_text());thumbs[k]=[]
    for i in range(count):
        f=p/'预览'/f'{k}-{i}.jpg'
        if f.exists():
            im=Image.open(f);im.thumbnail((220,150));out=io.BytesIO();im.save(out,'JPEG',quality=85)
            thumbs[k].append('data:image/jpeg;base64,'+base64.b64encode(out.getvalue()).decode())
        else:thumbs[k].append('')
js=(p/'查看器'/'three-viewer.min.js').read_text().replace('</script','<\\/script')
assets=';'.join('window.'+key+'='+json.dumps(val,ensure_ascii=False,separators=(',',':')) for key,val in [('CAMPUS_BYTES',models),('CAMPUS_MAP',maps),('CAMPUS_THUMBS',thumbs)])
sky=(p/'查看器'/'天空.js').read_text()+'\n'+(p/'查看器'/'明暗.js').read_text()
out=(p/'查看器'/'页面.html').read_text().replace('<!-- PAYLOAD -->','<script>'+sky+'\n'+assets+'</script>\n<script>'+js+'</script>');(p/'同济双校区·离线查看.html').write_text(out)
