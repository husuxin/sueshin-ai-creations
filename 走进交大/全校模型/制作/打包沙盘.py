import base64,gzip,io,json
from pathlib import Path
from PIL import Image
here=Path(__file__).resolve().parent
project=here.parent
viewer=here.parents[2]/'同济双校区'/'查看器'
if not viewer.is_dir():viewer=here/'查看器'
sites=json.loads((here/'机位.json').read_text())
def b64(data):return base64.b64encode(data).decode('ascii')
models={};maps={};thumbs={}
for k,site in sites.items():
    models[k]=b64(gzip.compress((project/'模型'/(site['name']+'.glb')).read_bytes(),mtime=0))
    maps[k]=json.loads((here/(k+'-map.json')).read_text())
    thumbs[k]=[]
    for i in range(len(site['shots'])):
        f=project/'预览'/f'{k}-{i}.jpg'
        if f.exists():
            im=Image.open(f);im.thumbnail((220,150));buf=io.BytesIO();im.save(buf,'JPEG',quality=86)
            thumbs[k].append('data:image/jpeg;base64,'+b64(buf.getvalue()))
        else:thumbs[k].append('')
assets=dict(CAMPUS_SITES=sites,CAMPUS_BYTES=models,CAMPUS_MAP=maps,CAMPUS_THUMBS=thumbs)
payload=';'.join('window.'+k+'='+json.dumps(v,ensure_ascii=False,separators=(',',':')) for k,v in assets.items())
template=(viewer/'页面.html').read_text()
for a,b in [('同济大学','上海交通大学'),('同济双校区','交大全校'),('>济<','>交<'),('TONGJI UNIVERSITY / SHANGHAI','SHANGHAI JIAO TONG UNIVERSITY'),('data-site="sp">四平路','data-site="xh">徐汇'),('data-site="jd">嘉定','data-site="mh">闵行')]:template=template.replace(a,b)
js=(viewer/'three-viewer.min.js').read_text().replace('</script','<\\/script')
out=template.replace('<!-- PAYLOAD -->','<script>'+(viewer/'天空.js').read_text()+'\n'+(viewer/'明暗.js').read_text()+'\n'+payload+'</script><script>'+js+'</script>')
(project/'全校沙盘.html').write_text(out)
