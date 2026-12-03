"""Make a relocatable runtime archive. Unpack the entire folder before opening the entry point."""
from pathlib import Path
import os
import zipfile
base=Path(__file__).resolve().parents[2]
official=base/'正式版'
dest=base/'放学，绕点路－从高二到大学离线包.zip'
temp=dest.with_suffix('.writing')
top='放学，绕点路'
files=[base/f for f in ['开始游戏.html','寒假邮局.html','春日邀约.html','大学初秋.html','大学圣诞与跨年.html','大一暑假海盐岛.html','index.html','ui.css','game.js','story.js','extras-part.js','club.js','pocket-data.js','pocket-toys.css','pocket-toys.js','pocket.css','pocket.js']]
files += [p for folder in [base/'assets',base/'audio',official/'assets',official/'audio'] for p in folder.rglob('*') if p.is_file() and not p.name.startswith('.')]
files += [official/f for f in ['index.html','game.js','book.js','activities.js','activities.css','edition.css','winter-book.js','winter-desk.js','winter-print.js','winter.css','winter-print.css','year.css','year-clues.css','year-clues.js','year-desk.js','year-book.js','party-table.js','party-table.css']]
assert all(p.exists() for p in files)
with zipfile.ZipFile(temp,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=3) as z:
 for p in sorted(files):
  method=zipfile.ZIP_STORED if p.suffix in {'.m4a','.mp3','.webp'} else zipfile.ZIP_DEFLATED
  z.write(p,top+'/'+p.relative_to(base).as_posix(),compress_type=method)
 z.writestr(top+'/打开说明.txt',
  '完整解压文件夹，双击「开始游戏.html」进入从高二到大学全篇。春日邀约、大学初秋均有同名直达入口。\n'
  '大学约会从「大学初秋.html」进入。选择想见的人，读完她的十月恋人故事，点「继续约会」进入十一月。以前已经读过这条大学恋爱线的玩家，可以在她的恋人卡片直接续读。读到关键场面后，可以在人物纪念册放大查看专属原画。\n'
  '「大学圣诞与跨年.html」可以从六条恋人线或七人朋友线进入，相应旧结局也可直接续读。圣诞选择会带入跨年。「大一暑假海盐岛.html」直达七个人的三天两夜，也可以在跨年读完时带着当前关系续读。海岛第二天傍晚，恋人会与古苏信单独赴约，七位朋友则在棚下玩手影。晚饭后七个人回民宿玩真心话大冒险。恋人可趁游戏中场出去看海，朋友会一直玩到收场。第三天先赴恋人的清晨之约，或和七位朋友煎海星蛋、拍早餐合照，之后再到渡口。旧档可在海岛手册或相应纪念册补读傍晚、民宿夜场或清晨。\n'
  '七位角色的普通话对白均可离线播放。古苏信采用 C 号少年音，六位女生各自使用独立音色和语速。「重听」会重放当前对白。游戏、插画、语音与配乐可以离线使用。浏览器在本地保存进度，移动文件夹或更换浏览器可能需要重新开始。\n'
 )
with zipfile.ZipFile(temp) as z:
 assert z.testzip() is None
 assert len(z.namelist())==len(files)+1
os.replace(temp,dest)
print(dest.name, len(files)+1,'files',round(dest.stat().st_size/1024**2,1),'MiB')
