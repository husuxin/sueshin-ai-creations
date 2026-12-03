"""Compile the authored visual-novel script to a file:// compatible JS bundle."""
from pathlib import Path
import hashlib,json,re
ROOT=Path(__file__).resolve().parents[1]
NAMES={'gu':'古苏信','zeng':'曾欣','yi':'易黛','peng':'彭慧珺','kang':'康慧晗','xin':'徐昕','yan':'徐焱'}
HEROES=list(NAMES)[1:]
GARMENTS={'gu':'靛蓝修琴围裙','zeng':'秋黄摄影马甲','yi':'钴蓝接力队服','peng':'缺胡子猫围裙','kang':'烟灰棋社夹克','xin':'蓝布工作围腰','yan':'银领针舞台马甲'}
RESUME=['zeng_whale','yi_ear','peng_game','kang_math','xin_ticket','yan_coin','sunday_market']
class Book:
    def __init__(self):
        self.nodes={};self.gallery={};self.chapters=[];self.ends={};self.texts=set()
    def read(self,route,path):
        raw={}
        blocks=re.split(r'(?m)^@ +',path.read_text().strip())
        assert not blocks[0].strip(),path
        for block in blocks[1:]:
            header,_,body=block.partition('\n')
            key,title,place,wardrobe=[s.strip() for s in header.split('|')]
            assert key not in raw and wardrobe in ('day','off','uniform','special'),header
            raw[key]=(title,place,wardrobe,[x.strip() for x in body.splitlines() if x.strip()])
        expected=([str(i) for i in range(1,17)] if route=='common' else ['1','2','3','4'] if route=='group' else ['1','2','3','4','5','6','love','friend'])
        assert list(raw)==expected,(path,list(raw))
        def key(k):return 'book_'+route+'_'+k
        for i,s in enumerate(expected):
            title,place,wardrobe,rows=raw[s];bg=route+'_'+s;first=key(s)
            self.gallery[bg]=title
            category=NAMES.get(route,'共通篇' if route=='common' else '群像篇')
            outfit={'default':'off',route:'special'} if wardrobe=='special' else wardrobe
            if route=='common' and s=='2':outfit={'default':'off','gu':'special'}
            base=dict(title=title,place=place,bg=bg,wardrobe=outfit,group=first,section=category)
            self.chapters.append(dict(key=first,title=title,section=category,route=route,place=place))
            def node(k):
                assert k not in self.nodes,k
                self.nodes[k]=dict(**base,lines=[])
                return self.nodes[k]
            def line(val):
                if val.startswith('n '):who,face,text='n','a',val[2:]
                else:
                    m=re.fullmatch(r'(gu|zeng|yi|peng|kang|xin|yan) ([a-f]) (.+)',val)
                    if not m:raise ValueError((path,s,val))
                    who,face,text=m.groups()
                self.texts.add(text);h=hashlib.sha256((who+'\t'+face+'\t'+text).encode()).hexdigest()[:18]
                motion={'b':'lean','c':'nod','d':'still','e':'still','f':'nod'}.get(face,'still')
                return [who,text,face,motion,h if who!='n' else None]
            main=node(first);j=0;fork=0
            while j<len(rows):
                val=rows[j];j+=1
                if val.startswith('! '):
                    labels=[v.strip() for v in val[2:].split('|')];assert len(labels)==2
                    fork+=1;part=first+'_pick'+str(fork);main['choices']=[]
                    branches={}
                    for code,label in zip('AB',labels):
                        target=part+code;branches[code]=node(target)
                        main['choices'].append({'label':label,'to':target})
                    while j<len(rows) and rows[j]!='=':
                        bit=rows[j];j+=1;prefix,_,v=bit.partition(' ');assert prefix in branches,bit
                        branches[prefix]['lines'].append(line(v))
                    assert j<len(rows) and all(x['lines'] for x in branches.values());j+=1
                    after=part+'_after';main=node(after)
                    for b in branches.values():b['next']=after
                elif val.startswith('? '):
                    dest,label=[v.strip() for v in val[2:].split('|',1)]
                    main.setdefault('choices',[]).append({'label':label,'to':key(dest)})
                else:main['lines'].append(line(val))
            if s in ('love','friend') or (route=='group' and s=='4'):
                label=title.replace('《','').replace('》','')
                main['ending']=first;self.ends[first]={'title':label,'who':route,'kind':{'friend':'余韵','love':'恋爱'}.get(s,'群像')}
            elif route=='common' and s=='16':
                main['prompt']='试印之后，这个学期想和谁继续？'
                acts=['和曾欣去找被裁掉的半张照片','跟易黛收回写错名字的那段录音','当彭慧珺手绘游戏的第一个玩家','和康慧晗商量一道没有标准答案的题','去找徐昕，把这次相约说清楚','去看徐焱在三面观众前变魔术','把校报末栏写上自己的名字']
                main['choices']=[{'label':label,'to':'book_'+r+'_1'} for r,label in zip(HEROES+['group'],acts)]
            elif not main.get('choices'):main['next']=key(expected[i+1])
    def build(self):
        for r in ['common',*HEROES,'group']:self.read(r,ROOT/'chapters'/(r+'.vn'))
        assert all(n['lines'] for n in self.nodes.values()),[k for k,n in self.nodes.items() if not n['lines']]
        assert len(self.ends)==13
        for n in self.nodes.values():
            for dst in ([n['next']] if 'next' in n else [o['to'] for o in n.get('choices',[])]): assert dst in self.nodes,dst
        data={'scenes':self.nodes,'gallery':self.gallery,'chapters':self.chapters,'endings':self.ends,'costumes':GARMENTS,'resume':RESUME}
        out=ROOT/'book.js'
        out.write_text('window.RELEASE='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\nObject.assign(window.STORY,window.RELEASE.scenes);\nfor(const id of window.RELEASE.resume)window.STORY[id].next="book_common_1";\nfor(const [id,label] of Object.entries(window.RELEASE.costumes))window.CAST_NOTES[id].costumes.special=label;\n')
        print('new authored Han:',sum(len(re.findall(r'[\u3400-\u9fff]',t)) for t in self.texts),'chapters',len(self.chapters),'endings',len(self.ends))
if __name__=='__main__':Book().build()
