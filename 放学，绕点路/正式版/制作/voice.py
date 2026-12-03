"""Render the release's dialogue on-device, or audit every supplied MP3. Uses the same Kokoro casting as the prologue."""
import argparse
import concurrent.futures
import hashlib
import json
import os
import re
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
from cast_audio import CAST, acting, spoken, synthesizer, trim_and_level, encode, inspect

def lines():
    rows = {}
    def add_line(who, face, text):
        key = hashlib.sha256(f"{who}\t{face}\t{text}".encode()).hexdigest()[:18]
        rows[key] = (key, who, face, text)

    script_folders = (
        "chapters", "寒假剧本", "新学年剧本", "大学恋爱剧本", "大学节日剧本",
        "海岛傍晚剧本", "海岛民宿剧本", "海岛清晨剧本",
    )
    scripts = (path for folder in script_folders for path in (ROOT / folder).glob("*.vn"))
    for path in sorted(scripts):
        for s in path.read_text().splitlines():
            m = re.match(r'^(?:[AB] )?(gu|zeng|yi|peng|kang|xin|yan) ([a-f]) (.+)$', s.strip())
            if not m: continue
            add_line(*m.groups())
    table_game = ROOT / "海岛民宿剧本" / "桌边加赛.json"
    if table_game.is_file():
        for guest in json.loads(table_game.read_text(encoding="utf-8")):
            for topic in ("truth", "dare"):
                answer = guest[topic]
                add_line(guest["who"], answer["face"], answer["line"])
    return rows

def init():
    global voice
    voice=synthesizer()

def process(job):
    key,who,face,text=job
    target=ROOT/'audio'/(key+'.mp3')
    if not target.exists():
        content=spoken(text)
        # Give Gu a short beat before the laundry joke lands on 耐洗.
        content=content.replace("你的体面还挺耐洗。", "你的体面。还挺耐洗。")
        # Chunk longer quotes on natural punctuation to preserve final syllables.
        phrases=re.findall(r'[^。！？；]+[。！？；]*|[。！？；]+',content) or [content]
        import numpy as np
        segments=[]
        for phrase in phrases:
            if not re.search(r'[\w\u3400-\u9fff]',phrase): continue
            result=voice.generate(phrase,CAST[who][0],acting(who,text,face,''))
            segments.append(trim_and_level(result.samples,result.sample_rate))
        if not segments: raise ValueError(text)
        encode(target,np.concatenate(segments),voice.sample_rate)
    return len(inspect(target))/24000

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--watch',action='store_true')
    parser.add_argument('--workers',type=int,default=3)
    parser.add_argument('--audit',action='store_true')
    args=parser.parse_args()
    (ROOT/'audio').mkdir(exist_ok=True)
    if args.audit:
        jobs=lines(); total=0
        for key in jobs: total+=len(inspect(ROOT/'audio'/(key+'.mp3')))/24000
        print('verified',len(jobs),'seconds',round(total,2));sys.exit(0)
    os.environ.setdefault('VOICE_WORKER_THREADS','1')
    with concurrent.futures.ProcessPoolExecutor(max_workers=args.workers,initializer=init) as pool:
        while True:
            jobs=lines()
            missing=[j for k,j in jobs.items() if not (ROOT/'audio'/(k+'.mp3')).exists()]
            if missing:
                print('pending',len(missing),'of',len(jobs),flush=True)
                for i,(job,sec) in enumerate(zip(missing,pool.map(process,missing)),1):
                    if i%25==0 or i==len(missing): print('rendered',i,'/',len(missing),round(sec,1),flush=True)
            if not args.watch or (ROOT/'制作'/'锁稿.json').exists() and all((ROOT/'audio'/(k+'.mp3')).exists() for k in lines()):break
            time.sleep(4)
