"""从每件作品的 README.md 更新桌面入口和 GitHub 目录。使用 Python 3。"""
from pathlib import Path
from urllib.parse import quote, urljoin
from html import escape
import argparse
import re

root = Path(__file__).resolve().parent
order_file = root / '作品顺序.txt'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--local', action='store_true', help='额外生成包含本机全部作品的目录')
args = parser.parse_args()
names = list(dict.fromkeys(n.strip() for n in order_file.read_text(encoding='utf-8').splitlines() if n.strip()))
if args.local:
    names.extend(sorted({p.parent.name for p in root.glob('*/README.md')} - set(names)))

style = """
:root{color-scheme:light;--ink:#283e37;--line:#9fa99b;--paper:#f6f3e9}
*{box-sizing:border-box} body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.75 system-ui,sans-serif}
main,header,footer{max-width:1160px;margin:auto;padding:28px clamp(16px,5vw,64px)} header{padding-top:54px}
h1,h2{font-family:'Songti SC','STSong',serif;line-height:1.2} h1{font-size:clamp(34px,6vw,70px);margin:0 0 16px}
header p{margin:0}a,summary{color:#215846;text-underline-offset:4px}a:focus-visible,summary:focus-visible{outline:3px solid #bc6244}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));align-items:start;gap:36px 24px}
article{border-top:1px solid var(--line);padding-top:12px}article img{display:block;width:100%;aspect-ratio:2;object-fit:cover;background:#dddcd3}
h2{margin:5px 0;font-size:26px}article p{margin:9px 0}small{display:block;margin-top:10px;color:#54665a}
summary{cursor:pointer;font-weight:650}details{margin-top:10px;border-top:1px dotted var(--line);padding-top:8px}
h3{font-size:15px;margin:16px 0 4px}details p{font-size:14px}footer{border-top:1px solid var(--line)}
"""
link_pattern = re.compile(r'\[([^\]]+)\]\(([^)]+)\)')
cards, rows = [], []
for name in names:
    doc = root / name / 'README.md'
    head, *sections = doc.read_text(encoding='utf-8').strip().split('\n\n## ')
    title, tag, summary, links = head.split('\n\n', 3)
    base = quote(name) + '/'
    local_links = ' · '.join(f'<a href="{escape(urljoin(base, url))}">{escape(label)}</a>'
                             for label, url in link_pattern.findall(links))
    if not local_links:
        raise ValueError(f'{doc} 缺少体验入口')
    detail = []
    for section in sections:
        heading, body = section.split('\n', 1)
        detail.append('<h3>' + escape(heading) + '</h3>')
        detail.extend('<p>' + escape(p) + '</p>' for p in body.strip().split('\n\n'))
    cover = root / name / '封面.jpg'
    image = (f'<a href="{base}{link_pattern.findall(links)[0][1]}" aria-label="打开{escape(name)}">'
             f'<img src="{base}封面.jpg" alt=""></a>') if cover.is_file() else ''
    cards.append(f'<article>{image}<small>{escape(tag)}</small><h2>{escape(name)}</h2>'
                 f'<p>{escape(summary)}</p><div>{local_links}</div><details><summary>玩法、制作与提示词</summary>'
                 + ''.join(detail) + '</details></article>')
    rows.append(f'| [{name}]({base}README.md) | {tag} | {summary} |')
page = ('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        '<title>Sueshin 的 AI 创作集</title><style>' + style + '</style><header><h1>Sueshin 的 AI 创作集</h1>'
        '<p>打开一件作品，或展开它的制作记录，带走一条可以自己试的提示词。</p></header><main>'
        + ''.join(cards) + '</main><footer><a href="首辑档案/天亮以前.html">首辑「天亮以前」原放映厅与节目预告 ↗</a>'
        '　·　<a href="首辑档案/创作提示卡.txt">五张改编提示卡</a></footer></html>')
if args.local:
    (root / '本地完整目录.html').write_text(page, encoding='utf-8')
    raise SystemExit
(root / '从这里开始.html').write_text(page, encoding='utf-8')
readme = """# Sueshin 的 AI 创作集

这里收藏我和 AI 一起做的作品。可以在柳溪镇追踪一句话的去向，走进同济和交大的校园模型，也可以寄一封音乐信、解一道纸上谜题。每件作品都附有玩法和制作记录。

**本地体验**　下载并解压整个仓库，双击「从这里开始.html」。首页可以直接打开作品，也可以在封面下展开「玩法、制作与提示词」。在 GitHub 上，点击下表的作品名可阅读对应的说明。

| 作品与提示词 | 类型 | 内容 |
| --- | --- | --- |
""" + '\n'.join(rows) + """

## 首辑档案

「天亮以前」保留了[原放映厅](首辑档案/天亮以前.html)、[节目预告](首辑档案/节目预告.mp4)、[验收手册](首辑档案/验收手册.txt)和[五张改编提示卡](首辑档案/创作提示卡.txt)。九件首辑作品的复刻提示词依据成品整理；《赶在天亮前》同时收录了开工前的[完整制作委托](赶在天亮前/制作委托.md)。

## 加入下一件作品

1. 在根目录新建作品文件夹，放入成品和一份 README.md。沿用现有说明的前四段格式，依次写标题、类型、一句话简介和相对路径入口；下方用二级标题整理玩法、制作细节、提示词及验收情况。保留原始提示词时注明出处，事后写成的复刻稿也注明来源。
2. 可添加一张名为「封面.jpg」的预览。将准备公开的作品名写入「作品顺序.txt」，排列顺序就是首页顺序。
3. 在仓库根目录运行 `python3 更新目录.py`，打开「从这里开始.html」确认新入口可用，再提交和推送。需要浏览本机全部作品时，运行 `python3 更新目录.py --local`，打开「本地完整目录.html」。
"""
(root / 'README.md').write_text(readme, encoding='utf-8')
