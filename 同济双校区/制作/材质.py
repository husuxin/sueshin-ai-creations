"""Tileable ground surfaces and alpha-masked foliage clusters, generated offline."""
import math,random
import numpy as np
from PIL import Image,ImageDraw
TILES={'lawn':('#8da76f',2.4),'meadow':('#90aa77',2.25),'garden':('#849e6a',2.0),'asphalt':('#7d8788',3),'paving':('#c6c4b9',4),'lake':('#5a9694',15),'roof':('#b5b9b5',6)}
def tile(name):
    color,size=TILES[name];base=np.array(tuple(bytes.fromhex(color[1:])),dtype=float)
    rng=np.random.default_rng(621);n=192
    noise=rng.normal(0,2,(n,n));coarse=rng.normal(125,32,(12,12)).clip(0,255).astype('uint8')
    coarse=np.asarray(Image.fromarray(coarse).resize((n,n),Image.Resampling.BICUBIC)).astype(float)-125
    noise+=coarse*(.2 if name in ['lawn','meadow','garden'] else .05)
    im=Image.fromarray(np.clip(base+noise[:,:,None],0,255).astype('uint8'));d=ImageDraw.Draw(im);r=random.Random(912)
    if name in ['lawn','meadow','garden']:
        for i in range(1900):
            x=r.randrange(n);y=r.randrange(n);c=tuple((base+r.randrange(-18,19)).astype(int));d.line((x,y,x+r.choice([-1,1]),y+2),fill=c)
    if name in ['paving','roof']:
        for y in range(0,n,32):
            d.line((0,y,n,y),fill=tuple((base-18).astype(int)))
            for x in range((y//32%2)*32,n,64):d.line((x,y,x,y+32),fill=tuple((base-16).astype(int)))
    if name=='lake':
        for i in range(1050):
            x=r.randrange(n);y=r.randrange(n);l=r.randint(1,8);c=tuple((base+r.randrange(-16,24)).astype(int));d.line((x,y,x+l,y-1),fill=c)
    return im

def foliage(name):
    # A transparent texture depicts one twig, with a clear stem and irregular gaps.
    kind,seed=name.split('-')[1:];r=random.Random(1021+int(seed)*17)
    n=384;im=Image.new('RGBA',(n,n));d=ImageDraw.Draw(im)
    bark=(107,87,69,255);flower=kind=='flower';pine=kind=='pine'
    foliage_colors=[(56,89,57),(71,105,64),(90,127,70),(115,139,72),(99,126,60)]
    if pine:foliage_colors=[(47,83,66),(50,93,68),(76,112,71),(83,120,75)]
    petals=[(218,168,178),(228,184,194),(238,204,205),(245,218,216),(210,169,185)]
    def foliage_leaf(x,y,angle,radius,col):
        vx,vy=math.cos(angle)*radius,math.sin(angle)*radius
        hx,hy=-vy*.28,vx*.28
        d.polygon([(x,y),(x+vx*.42+hx,y+vy*.42+hy),(x+vx,y+vy),(x+vx*.41-hx,y+vy*.41-hy)],fill=col)
    spine=[(n*.5+r.uniform(-11,11),n*(.97-i*.089)) for i in range(11)]
    d.line(spine,fill=bark,width=3)
    for j in range(1,10):
        for sign in (-1,1):
            ax,ay=spine[j];radius=(math.sin(math.pi*j/11)**.58)*r.uniform(113,157)
            bx=ax+sign*radius;by=ay-r.uniform(44,80)
            d.line((ax,ay,bx,by),fill=bark,width=2)
            for k in range(2,14):
                t=k/14;px=ax+(bx-ax)*t;py=ay+(by-ay)*t
                ex=px+sign*r.uniform(9,26);ey=py+(-1 if k%2 else 1)*r.uniform(10,22)
                d.line((px,py,ex,ey),fill=bark,width=1)
                for b in range(5 if flower else 13):
                    xx=ex+r.gauss(0,6.8);yy=ey+r.gauss(0,6.5)
                    if flower and r.random()<.91:
                        size=r.uniform(2.1,4.6);color=r.choice(petals);ang=r.random()*math.pi
                        for q in range(5):
                            a=ang+q*math.tau/5;cx=xx+math.cos(a)*size*.75;cy=yy+math.sin(a)*size*.75
                            d.ellipse((cx-size*.68,cy-size*.76,cx+size*.68,cy+size*.76),fill=color)
                        d.ellipse((xx-.75,yy-.75,xx+.75,yy+.75),fill=(188,141,118))
                    else:
                        angle=r.uniform(-math.pi,math.pi)
                        foliage_leaf(xx,yy,angle,r.uniform(6,13),r.choice(foliage_colors))
    return im
