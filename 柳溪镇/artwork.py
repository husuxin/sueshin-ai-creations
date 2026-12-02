"""Draw the tile map and the six resident sprites at their native pixel scale."""
from PIL import Image, ImageDraw
from random import Random
from pathlib import Path
import math
rng=Random(28)
out=Path(__file__).parent/'dist'
im=Image.new('RGB',(540,350),'#91b76a')
d=ImageDraw.Draw(im)
def rect(x,y,w,h,c): d.rectangle((x,y,x+w-1,y+h-1),fill=c)
def poly(points,c): d.polygon(points,fill=c)
def oval(x,y,w,h,c): d.ellipse((x,y,x+w-1,y+h-1),fill=c)
for _ in range(8600):
    x,y=rng.randrange(540),rng.randrange(350)
    rect(x,y,rng.choice([1,2,3,5]),1,rng.choice(['#a1c479','#85ac64','#779f5d','#b3cf83','#98bd72']))
for x in range(540):
    y=int(294+14*math.sin(x/68)+0.00043*(x-285)**2-0.23*max(0,x-305))
    rect(x,y,1,52,'#648b56');rect(x,y+2,1,47,'#d2cc94');rect(x,y+5,1,40,'#5a9d9b');rect(x,y+9,1,32,'#76b5ae')
    if rng.random()<.15:rect(x,y+rng.randint(10,37),rng.randint(2,8),1,'#a4d2bc')
def path(points,w):
    for width,c in [(w+4,'#78945b'),(w+2,'#dbc798'),(w,'#e7d7a8')]:
        d.line(points,fill=c,width=width,joint='curve')
path([(0,155),(147,155),(198,179),(314,179),(365,156),(540,156)],20)
path([(92,52),(92,212),(111,234),(111,350)],15)
path([(220,85),(220,203),(256,228),(256,350)],16)
path([(397,70),(397,170),(365,202),(365,260)],16)
path([(62,250),(299,250),(365,217),(482,217)],12)
for _ in range(16000):
    x,y=rng.randrange(540),rng.randrange(350)
    if im.getpixel((x,y))==(231,215,168): rect(x,y,rng.randint(1,3),1,rng.choice(['#cfbc91','#f2dfb3']))
def tree(x,y,s=1):
    def p(points,c):poly([(x+int(a*s),y+int(b*s)) for a,b in points],c)
    oval(x-int(12*s),y-int(5*s),int(27*s),int(7*s),'#719358')
    p([(-2,-12),(3,-12),(3,0),(-2,0)],'#745f42')
    for dx,dy,sz in [(1,-9,12),(0,-15,10),(0,-21,7)]:
        for shift,c in [(0,'#385f47'),(-2,'#497853'),(-4,'#618e57')]:
            n=sz if shift==0 else sz-2
            p([(dx-n,dy+shift),(dx-n,dy-2+shift),(dx-5,dy-8+shift),(dx-2,dy-15+shift),(dx+1,dy-16+shift),(dx+n,dy-2+shift),(dx+n,dy+shift),(dx+4,dy+2+shift)],c)
    rect(x-2,y-int(35*s),max(1,int(3*s)),2,'#89a762')
for y in [6,18,32]:
    for x in range(-8,560,16):
        tree(x+rng.randint(-5,5),y+rng.randint(-4,4),rng.uniform(.7,1.1))
def fence(x,y,n):
    rect(x,y-6,n*9,2,'#836d4c');rect(x,y-3,n*9,2,'#c9ae78')
    for i in range(n+1):
        rect(x+i*9,y-9,3,11,'#90744e');rect(x+i*9,y-9,2,8,'#e5c692')
def house(x,y,w,h,roof,light,dark,kind):
    # y is the base of the facade
    oval(x-4,y-6,w+15,12,'#79965b')
    rect(x,y-h,w,h,'#6c6350');rect(x+2,y-h,w-4,h-3,'#e8d8ab')
    for yy in range(y-h+3,y-2,5):rect(x+2,yy,w-4,1,'#cbb88f')
    rh=int(w*.27); top=y-h-rh
    poly([(x-5,y-h),(x+7,top),(x+w-8,top),(x+w+5,y-h)],dark)
    poly([(x-3,y-h-3),(x+8,top+1),(x+w-9,top+1),(x+w+2,y-h-3)],roof)
    for j in range(3,rh-2,4):
        left=x+8-int(j*12/rh);right=x+w-9+int(j*12/rh)
        rect(left,top+j,right-left,1,light)
        for xx in range(left+3+(j%3),right-2,7):rect(xx,top+j+1,1,2,dark)
    rect(x-5,y-h-1,w+11,3,dark);rect(x+w-14,top-5,6,10,'#94725c');rect(x+w-15,top-6,8,2,'#5b5b50')
    door=x+w//2-4;rect(door,y-14,9,13,'#675c49');rect(door+2,y-12,5,11,'#987b52');rect(door+5,y-7,1,1,'#f6d885')
    for wx in [x+5,x+w-15]:
        rect(wx,y-16,10,10,'#586253');rect(wx+1,y-15,8,7,'#7ea99c');rect(wx+2,y-15,3,4,'#b6d8c0');rect(wx+4,y-15,1,7,'#e5d4ab');rect(wx-1,y-7,12,2,'#987951')
    if kind=='cafe':
        for i in range(0,w-4,5):
            poly([(x+2+i,y-22),(x+7+i,y-22),(x+5+i,y-17),(x+i,y-17)],'#e3cd97' if i%2 else '#b5684c')
    rect(door-3,y-1,16,3,'#b5a68a');rect(door-2,y-2,14,1,'#f1dfb8')
house(59,117,64,28,'#ac6453','#cf8970','#875549','cafe')
house(192,102,61,27,'#647d88','#8ca5a3','#506672','books')
house(368,112,64,27,'#bd9152','#dab479','#927240','studio')
house(36,235,48,22,'#9d7457','#c3986b','#795d4b','home')
house(263,240,52,22,'#a97264','#c88e75','#81574c','home')
house(440,202,49,23,'#6b846a','#98aa77','#506c54','home')
for x,y,n in [(44,130,4),(103,131,5),(183,115,3),(230,115,5),(347,126,4),(409,126,5),(20,248,6),(268,253,5)]:fence(x,y,n)
# Flower beds, benches and garden plots
for x,y in [(35,123),(128,120),(260,102),(335,121),(459,114),(132,270),(190,229)]:
    rect(x,y,13,6,'#7a9b59')
    for i in range(10):
        xx=x+rng.randrange(12); yy=y+rng.randrange(5)
        rect(xx,yy,1,3,'#548152');rect(xx-1,yy,3,1,rng.choice(['#e8bb67','#e9e1ad','#d68878']))
for x,y in [(166,143),(284,162),(335,231)]:
    rect(x,y,15,2,'#795e45');rect(x,y+3,15,2,'#b39060');rect(x+2,y+5,2,2,'#64614c');rect(x+11,y+5,2,2,'#64614c')
for x,y in [(110,309),(256,294)]:
    for yy in range(y-10,y+45,4):rect(x-11,yy,23,4,'#886b4e');rect(x-10,yy,22,2,'#c4a36d')
    for xx in [x-13,x+12]:rect(xx,y-12,2,58,'#736249')
for x,y in [(9,73),(28,89),(24,119),(146,73),(162,104),(296,69),(317,94),(482,82),(500,106),(522,97),(516,132),(9,204),(142,213),(159,224),(182,209),(329,205),(495,221),(512,224),(11,273),(26,284),(55,297),(148,287),(174,285),(202,282),(312,275),(479,325),(505,319),(528,327)]:
    tree(x,y,rng.uniform(.78,1.28))
im.save(out/'town.png')
people=[('#553d34','#b36446','#eca981'),('#393f43','#577c9b','#ecc19e'),('#68483b','#889856','#d6a37c'),('#a7a096','#76659a','#e5b996'),('#583f37','#bb8a49','#cb916d'),('#80553e','#659c89','#ebc19a')]
for i,(hair,shirt,skin) in enumerate(people):
    im=Image.new('RGBA',(18,24));d=ImageDraw.Draw(im)
    rect(4,20,4,4,'#414946');rect(10,20,4,4,'#414946');rect(3,13,12,8,shirt);rect(2,15,2,5,skin);rect(14,15,2,5,skin)
    rect(4,3,10,10,hair);rect(3,5,12,6,hair);rect(5,6,9,7,skin);rect(6,12,6,2,skin);rect(6,2,7,3,hair);rect(4,5,5,3,hair)
    rect(7,8,1,2,'#423b36');rect(12,8,1,2,'#423b36');rect(9,11,2,1,'#b37b62')
    if i in [0,5]:rect(3,8,2,6,hair)
    if i==3:rect(6,8,8,1,'#59564f')
    if i==2:rect(3,3,13,2,'#bfa665');rect(5,1,9,3,'#d9bf7d')
    rect(5,15,2,5,shirt if i%2 else '#e2c9a0');im.save(out/f'p{i}.png')
