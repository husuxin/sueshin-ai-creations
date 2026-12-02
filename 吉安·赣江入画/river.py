"""Riverscape and perspective camera for 吉安·赣江入画."""
import argparse
import io
import math
import os
import random
import shutil
import subprocess
from pathlib import Path
import cairocffi as c
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from architecture import draw_academy
from nature_art import draw_willow, draw_camphor, draw_egret

ROOT = Path(__file__).resolve().parent
W, H = 1280, 720
FPS, SECONDS = 30, 12
TAU = math.tau
sin, cos, exp = math.sin, math.cos, math.exp

def rgb(h):
    return tuple(int(h[i:i+2],16)/255 for i in (0,2,4))

def color(g,h,a=1):
    g.set_source_rgba(*rgb(h), a)

def poly(g,points,h,alpha=1):
    g.new_path()
    for i,p in enumerate(points):
        (g.move_to if i==0 else g.line_to)(*p)
    g.close_path()
    color(g,h,alpha)
    g.fill()

def line(g,points,h,width=1,alpha=1):
    g.new_path()
    for i,p in enumerate(points):
        (g.move_to if i==0 else g.line_to)(*p)
    color(g,h,alpha)
    g.set_line_width(width)
    g.stroke()

def oval(g,x,y,rx,ry,h,alpha=1):
    g.save()
    g.translate(x,y)
    g.scale(rx,ry)
    g.arc(0,0,1,0,TAU)
    color(g,h,alpha)
    g.fill()
    g.restore()

def band(g, y0,y1,c0,c1):
    grad=c.LinearGradient(0,y0,0,y1)
    grad.add_color_stop_rgb(0,*rgb(c0))
    grad.add_color_stop_rgb(1,*rgb(c1))
    g.set_source(grad)
    g.rectangle(0,y0,W,y1-y0)
    g.fill()

class Sprite:
    def __init__(self,draw,bounds,res=1.7):
        self.x,self.y,w,h=bounds
        self.res=res
        self.surface=c.ImageSurface(c.FORMAT_ARGB32,math.ceil(w*res),math.ceil(h*res))
        ctx=c.Context(self.surface)
        ctx.scale(res,res)
        ctx.translate(-self.x,-self.y)
        draw(ctx)

    def paint(self,ctx,x,y,sx=1,sy=None,angle=0,opacity=1):
        ctx.save()
        ctx.translate(x,y)
        ctx.rotate(angle)
        ctx.scale(sx,sx if sy is None else sy)
        ctx.translate(self.x,self.y)
        ctx.scale(1/self.res,1/self.res)
        ctx.set_source_surface(self.surface,0,0)
        ctx.get_source().set_filter(c.FILTER_BILINEAR)
        ctx.paint_with_alpha(opacity)
        ctx.restore()

def hill(g,seed,height,base,shade,face,ink):
    rng=random.Random(seed)
    xlist=list(range(-1200,2501,4))
    def crest(x):
        return base-height*(.49+.22*cos(x/176+seed)+.17*sin(x/82+seed*.8)+.077*sin(x/36+seed)+.031*sin(x/15+seed)+.011*cos(x/5.7))
    pts=[(x,crest(x)) for x in xlist]
    poly(g,pts+[(2500,base+16),(-1200,base+16)],shade)
    g.save()
    for i,p in enumerate(pts):
        (g.move_to if i==0 else g.line_to)(*p)
    g.line_to(2500,base+16)
    g.line_to(-1200,base+16)
    g.close_path()
    g.clip()
    for x in range(-1180,2500,26):
        yy=crest(x)
        d=rng.uniform(14,58)
        poly(g,[(x-10,yy-4),(x+4,yy+1),(x+23,yy+d*.3),(x+33,yy+d*.55),(x+72,yy+d),(x+29,yy+d*.62)],face,.55)
    for _ in range(4200):
        x=rng.uniform(-1180,2490)
        y=rng.uniform(crest(x),base+2)
        l=rng.uniform(2,12)
        line(g,[(x,y),(x+l*.65,y+l*.36),(x+l,y+l*.45)],ink,.55,rng.uniform(.08,.20))
    g.restore()

def cloud(g,x,y,s):
    rng=random.Random(int(x))
    for i in range(10):
        off=rng.uniform(-85,75)*s
        oval(g,x+off,y+rng.uniform(-7,6)*s,rng.uniform(26,74)*s,rng.uniform(2,5)*s,"fff3d6",.45)

def village(g):
    rng=random.Random(38)
    for x in range(-900,2250,15):
        h=rng.uniform(5,17)
        oval(g,x,0,21,h,"769489")
    for x in list(range(-340,310,24))+list(range(895,1390,20))+list(range(1670,2010,32)):
        y=rng.uniform(-5,2)
        w=rng.uniform(20,34)
        h=rng.uniform(6,13)
        poly(g,[(x,y),(x+w,y),(x+w,y-h),(x,y-h)],rng.choice(["ddd5b4","e1d5b7","c4c7a9"]))
        poly(g,[(x-3,y-h),(x+w+3,y-h),(x+w-2,y-h-5),(x+4,y-h-6)],"60827a")
        for j in range(2):
            line(g,[(x+5+j*6,y-h+2),(x+5+j*6,y-1)],"819182",2)
    line(g,[(-1100,2),(2400,2)],"b1b6a0",3)

def shore(g):
    rng=random.Random(128)
    def upper(x):
        return -15-8*cos((x-580)/255)+1.5*sin(x/37)
    def bottom(x):
        u=abs((x-610)/567)
        return -9+24*max(0,1-u*u)+2.3*sin(x/165)+1.1*cos(x/34)
    xs=list(range(43,1180,5))
    shape=[(x,upper(x)) for x in xs]+[(x,bottom(x)) for x in reversed(xs)]
    poly(g,shape,"8f9079")
    top=[(x,upper(x)) for x in xs]+[(x,bottom(x)-4) for x in reversed(xs)]
    poly(g,top,"cdbd96")
    for i in range(640):
        x=rng.uniform(53,1163)
        y=rng.uniform(upper(x),bottom(x)-3)
        line(g,[(x,y),(x+rng.uniform(1,8),y-.4)],"736c5a",.7,.44)
    poly(g,[(x,upper(x)-1.5*sin(x/8)) for x in xs]+[(x,.6*upper(x)+.4*bottom(x)) for x in reversed(xs)],"8e9c71")
    line(g,[(x,bottom(x)+1) for x in xs],"f2d8ac",1.4)
    for x in range(369,877,12):
        y=upper(x)+8
        line(g,[(x,y),(x,y-6),(x+12,y-6)],"c1b79d",1.4)
    for i in range(18):
        x=rng.uniform(65,1150)
        y=bottom(x)-2
        poly(g,[(x-4,y+1),(x-2,y-2),(x+2,y-3),(x+5,y)],"7d8271")

def junk(g,red=True):
    # A timber river boat, with individually battened canvas and a sculling oar.
    sail="bc6544" if red else "dbba80"
    lit="da8257" if red else "ead4a6"
    dark="784c3c" if red else "9d8966"
    line(g,[(-23,-5),(-11,-104),(37,-10)],"675744",1)
    line(g,[(-14,-6),(-10,-108)],"534735",2.5)
    # Fan of bamboo battens; leech and luff are gently curved.
    for j in range(7):
        u,v=j/7,(j+1)/7
        def edges(t):
            return (-11-10*t,-99+77*t, -4+46*sin(t*1.55)+3*t,-91+66*t)
        a,b,d,e=edges(u)
        f,h,i,k=edges(v)
        poly(g,[(a,b),(d,e),(i,k),(f,h)],lit if j in (0,2,5) else sail)
        poly(g,[(a,b),(a+5,b+1),(f+6,h),(f,h)],sail)
        line(g,[(a,b),((a+d)/2,(b+e)/2+1),(d,e)],dark,1.2)
    line(g,[(-22,-22),(40,-26)],dark,1.3)
    line(g,[(-10,-107),(3,-104),(-1,-101),(-10,-102)],"b24736",1.3)
    poly(g,[(-66,-13),(-51,-9),(-29,-7),(32,-7),(57,-12),(69,-18),(59,-5),(41,1),(-42,2),(-57,-3)],"423e35")
    poly(g,[(-62,-10),(-39,-6),(38,-6),(61,-12),(51,-6),(34,-3),(-38,-3)],"a06c45")
    line(g,[(-63,-12),(-44,-8),(34,-8),(61,-14)],"e7c997",1.5)
    poly(g,[(-45,-9),(-40,-16),(-30,-20),(-17,-18),(-10,-9)],"cba676")
    for k in range(4):
        line(g,[(-39+k*7,-10),(-36+k*6,-16)],"8e7757",.9)
    oval(g,40,-22,2.4,2.8,"403f34")
    poly(g,[(38,-19),(42,-19),(45,-9),(37,-9)],"305257")
    poly(g,[(35,-23),(40,-27),(45,-23)],"cbaa77")
    line(g,[(39,-16),(49,-13),(58,-18)],"61543f",1.6)
    line(g,[(55,-19),(75,2)],"64523d",1.5)

def ferry(g):
    # A low awning, two passengers, a boatman, and a long sweep oar.
    hull=[(-94,-14),(-82,-13),(-61,-8),(28,-7),(72,-11),(94,-23),(89,-12),(72,-1),(48,3),(-54,3),(-74,-2)]
    poly(g,hull,"353e36")
    poly(g,[(-88,-12),(-56,-8),(37,-8),(79,-14),(68,-6),(30,-4),(-57,-4)],"9b7049")
    line(g,[(-89,-14),(-60,-9),(27,-8),(71,-12),(94,-23)],"d8ba80",1.8)
    for i in range(6):
        line(g,[(-59+i*18,-6),(-54+i*18,-4)],"443f35",.9)
    # Fine offset stripes curve around the woven bamboo shelter.
    poly(g,[(-63,-11),(-62,-24),(-55,-34),(-43,-37),(-15,-37),(-4,-29),(1,-12)],"ab8758")
    for i in range(8):
        x=-62+i*5.7
        line(g,[(x,-13),(x-1,-23),(x+3,-31),(x+9,-36)],"dbbc82",.95)
    for i in (0,2,4):
        line(g,[(-61,-19-i*3.4),(-47,-20-i*3.4),(-13,-20-i*3.4),(-4,-18-i*3.4)],"846d4a",.8)
    poly(g,[(-11,-11),(-12,-23),(-9,-28),(-5,-27),(0,-18),(1,-11)],"404a3d")
    for i in range(2):
        x=8+12*i
        poly(g,[(x-4,-11),(x-3,-21),(x+2,-24),(x+6,-20),(x+7,-11)],"92644d" if i else "647d73")
        oval(g,x+1,-26,2.8,3.6,"574e3e")
    # Boatman in a reed hat, leaning forward into the pole.
    poly(g,[(47,-10),(48,-19),(44,-29),(46,-36),(51,-36),(55,-24),(54,-12),(51,-11),(51,-22),(51,-23),(50,-11)],"3d514a")
    poly(g,[(44,-34),(43,-29),(48,-24),(54,-25),(51,-33),(48,-36)],"8a7561")
    oval(g,47,-39,2.8,3.4,"574639")
    poly(g,[(40,-39),(46,-45),(49,-45),(54,-40),(47,-38)],"c9ab72")
    line(g,[(49,-32),(55,-28),(62,-32)],"785d43",2)
    line(g,[(47,-29),(55,-24),(65,-27)],"947154",1.7)
    line(g,[(57,-39),(81,0),(88,9)],"6a5841",1.5)
    line(g,[(82,1),(89,11)],"826849",3)

def reeds(g):
    rng=random.Random(742)
    poly(g,[(-200,15),(-90,-26),(-30,-36),(35,-29),(95,-21),(140,-17),(198,-5),(242,2),(300,18)],"3c6057")
    for _ in range(150):
        x=rng.uniform(-120,230); y=-17+max(0,x)*.085+rng.uniform(-6,6)
        h=rng.uniform(10,55)*(1-max(0,x)*.002)
        dx=rng.uniform(-16,15)
        poly(g,[(x-1.6,y+1),(x+dx*.33,y-h*.65),(x+dx,y-h),(x+dx*.42+1,y-h*.48),(x+2,y)],rng.choice(["587560","536a51","748360","344f49"]))
        if rng.random()<.16:
            line(g,[(x,y),(x+dx,y-h-6)],"655f43",.8)
            oval(g,x+dx,y-h-6,1.2,4.6,"796447")

def title_surface():
    # Chinese and Latin face sizes are specified in final poster space.
    s=2
    im=Image.new("RGBA",(650,520))
    d=ImageDraw.Draw(im)
    cn="/System/Library/Fonts/Supplemental/Songti.ttc"
    en="/System/Library/Fonts/Supplemental/Baskerville.ttc"
    def put(x,y,t,font,sz,fill,idx=0):
        f=ImageFont.truetype(font,int(sz*s),index=idx)
        d.text((x*s,y*s),t,font=f,fill=fill,anchor="lt")
    for j,ch in enumerate("吉安"):
        put(250,15+53*j,ch,cn,52,"#254848")
    for j,ch in enumerate("赣江白鹭洲"):
        put(209,21+20*j,ch,cn,16,"#475f56")
    d.rectangle((232*s,20*s,233*s,116*s),fill="#b49468")
    d.rounded_rectangle((257*s,137*s,286*s,166*s),radius=3*s,fill="#ac4c39")
    for j,ch in enumerate("庐陵"):
        put(259.5+13*j,144,ch,cn,13,"#ffebc9")
    buf=io.BytesIO()
    im.save(buf,format="PNG")
    buf.seek(0)
    return c.ImageSurface.create_from_png(buf)

class Scene:
    def __init__(self):
        self.academy=Sprite(draw_academy,(-195,-160,390,168),2.5)
        self.trees=[Sprite(lambda g,s=i:draw_camphor(g,s),(-74,-130,150,136),1.8) for i in range(7)]
        self.willow=Sprite(draw_willow,(-20,-20,390,380),1.8)
        self.reeds=Sprite(reeds,(-220,-110,525,140),2)
        self.junks=[Sprite(lambda g,r=r:junk(g,r),(-72,-115,153,125),2.6) for r in [True,False]]
        self.hills=[Sprite(lambda g,a=a:hill(g,*a),(-1200,-100,3700,560),1) for a in [
            (17,129,324,"c2c9ac","d5d2ae","808e7f"),(36,111,352,"a2b6a3","b9c3a6","6d8b80"),(4,67,363,"88a89a","9db09b","5e8377")]]
        self.village=Sprite(village,(-1050,-40,3450,48),1.4)
        self.shore=Sprite(shore,(38,-40,1150,72),1.8)
        self.ferry=Sprite(ferry,(-102,-88,224,105),2.4)
        self.title=title_surface()
        rng=random.Random(9773)
        self.waves=[(rng.uniform(-600,1900),rng.uniform(370,780),rng.uniform(4,40),rng.random()*TAU,rng.random()) for i in range(870)]
        self.gleam=[(rng.gauss(0,1),rng.uniform(0,1),rng.random(),rng.random()*TAU) for _ in range(190)]
        self.grove=[]
        for start,stop in [(92,365),(826,1141)]:
            for x in range(start,stop,16):
                taper=min(1,(x-start+8)/54,(stop-x+12)/49)
                self.grove.append((x, rng.uniform(-5,2), rng.uniform(.34,.72)*taper,rng.randrange(7)))
        self.grain=np.random.default_rng(141).integers(0,256,(384,384),dtype=np.uint8)
        rgba=np.empty((384,384,4),dtype=np.uint8)
        rgba[:,:,:3]=np.where(self.grain[:,:,None]>128,255,12)
        rgba[:,:,3]=np.abs(self.grain.astype(np.int16)-128)//6
        buf=io.BytesIO()
        Image.fromarray(rgba).save(buf,format="PNG")
        buf.seek(0)
        tile=c.ImageSurface.create_from_png(buf)
        self.paper=c.SurfacePattern(tile)
        self.paper.set_extend(c.EXTEND_REPEAT)

    def frame(self,t,scale=1.5):
        p=TAU*t
        opening=(1-cos(p))*.5
        # A dolly zoom around the academy focal plane. A restrained orbit exposes the near banks.
        invdist=.000045+.00116*opening
        yaw=.29*sin(p-.22)*opening+.17*opening
        def project(x,y,z):
            rel=x-640
            zcam=z*cos(yaw)-rel*sin(yaw)
            s=1/max(.48,1-zcam*invdist)
            return 640+(rel*cos(yaw)+z*sin(yaw))*s,365+(y-365)*s+opening*z*.08,s
        def stamp(sprite,x,y,z,size=1,ang=0,alpha=1):
            u,v,s=project(x,y,z)
            sprite.paint(g,u,v,s*size,angle=ang,opacity=alpha)
        out=c.ImageSurface(c.FORMAT_ARGB32,round(W*scale),round(H*scale))
        g=c.Context(out)
        g.scale(scale,scale)
        g.set_line_cap(c.LINE_CAP_ROUND)
        band(g,0,400,"c3d5c2","f8dfb5")
        sunx=355-25*opening-18*sin(p)*opening; suny=160+7*opening
        oval(g,sunx,suny,31,31,"d98257")
        for x,y,s in [(280,95,.8),(847,133,1.1),(385,193,.68),(679,185,.38),(1189,153,.4),(-70,143,1.1)]:
            cloud(g,x+4*sin(p)*s,y,s)
        for spr,z in zip(self.hills,[-520,-380,-235]):
            # Distant ridges rotate as broad individual silhouettes.
            dx,_,size=project(640,365,z)
            spr.paint(g,dx-640*size,365*(1-size)+opening*z*.08,size)
        _,bank,_=project(640,369,-190)
        band(g,bank-2,720,"c8d2b3","71a396")
        xx,yy,ss=project(640,369,-190)
        self.village.paint(g,xx-640*ss,yy,ss)
        # Layered ink lines on the water, plus broken amber sunlight.
        for x,y,w,a,k in self.waves:
            z=-170+(y-369)*1.35
            u,v,s=project(x+3*sin(p+a),y,z)
            if -90<u<1350 and bank<v<723:
                width=w*(.52+(y-369)/300)*s
                line(g,[(u,v),(u+width*.55,v+.62*sin(a+p)),(u+width,v)],"f5e4be" if k>.46 else "4f897f",(.4+.65*k)*s,.16+.30*k)
        for off,k,l,a in self.gleam:
            y=bank+k*(682-bank)
            x=sunx+off*(9+k*61)+3*sin(a+p)
            w=2+l*(4+22*k)
            oval(g,x,y,w,.5+.33*k,"ffe3af",(.25+.36*l)*(.7+.3*cos(a+p)))
        # Soft broken reflections, aligned with each object at the water line.
        def reflection(sprite,x,y,z,size,stretch,alpha):
            u,v,s=project(x,y,z)
            g.save()
            for i in range(33):
                h=1.3+.030*i
                left=u-400*s*size+2.2*sin(i*.9+p)
                g.rectangle(left,v+2+i*2.65*s,800*s*size,h*s)
            g.clip()
            sprite.paint(g,u,v,s*size,-s*size*stretch,opacity=alpha)
            g.restore()
        reflection(self.academy,608,439,0,1.49,.34,.27)
        for x,offset,sz,idx in self.grove:
            reflection(self.trees[idx],x,439+offset,0,sz,.55,.21)
        for x,off,sz,idx in self.grove:
            stamp(self.trees[idx],x,418+off,-9,sz*.87)
        u,v,ss=project(610,432,0)
        self.shore.paint(g,u-610*ss,v,ss)
        for x,off,sz,idx in self.grove:
            stamp(self.trees[idx],x,423+off,3,sz)
        stamp(self.academy,608,423,0,1.49)
        for x,off,sz,idx in [(312,0,.48,3),(371,1,.36,5),(851,0,.47,2),(892,0,.49,1)]:
            stamp(self.trees[idx],x,428+off,10,sz)
        # One river skiff and two junk sails occupy different depth planes.
        for x,y,z,sz,si in [(228,466,25,.32,1),(991,480,45,.46,1),(927,543,170,.92,0)]:
            x+=sin(p)*13*sz
            y+=.8*sin(2*p+si)
            reflection(self.junks[si],x,y+2,z,sz,.50,.34)
            u,v,s=project(x,y,z)
            for j in range(4):
                line(g,[(u+47*sz*s,v+(j+1)*1.8),(u+(75+j*4)*sz*s,v+(j+1)*2.2)],"e7d9ae",.85,.78-j*.12)
            stamp(self.junks[si],x,y,z,sz,.013*sin(p*2+si))
        fx,fy=188+19*sin(p+.8),593+1.2*cos(2*p)
        reflection(self.ferry,fx,fy+3,320,1.07,.50,.33)
        stamp(self.ferry,fx,fy,320,1.07,.012*sin(2*p+.8))
        for i,(x,y,z,q) in enumerate([(392,232,24,.57),(428,219,-25,.42),(454,235,-44,.32)]):
            u,v,s=project(x+73*sin(p-.5),y+12*sin(p+i*.3),z)
            g.save()
            g.translate(u,v)
            g.scale(s*q,s*q)
            draw_egret(g,3*p+i*1.6)
            g.restore()
        # An egret crosses from the remote bank toward the viewer. It clears
        # both picture edges well before its trajectory resets at the seam.
        bx=-125+1600*t-58*sin(p)
        by=319-66*sin(math.pi*t)+41*sin(p+.4)
        bs=.53+1.55*t
        g.save()
        g.translate(bx,by+2*sin(5*p))
        g.rotate(-.025*cos(p))
        g.scale(bs,bs)
        draw_egret(g,5*p+.7)
        g.restore()
        u,v,s=project(0,0,188)
        self.willow.paint(g,u-4,v-14,s*1.04,angle=.018*sin(p))
        u,v,s=project(0,706,190)
        self.reeds.paint(g,u,v,s*1.19)
        g.save()
        g.translate(946,33)
        g.scale(.5,.5)
        g.set_source_surface(self.title)
        g.paint()
        g.restore()
        g.set_source(self.paper)
        g.paint_with_alpha(.52)
        out.flush()
        return out

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--stills",action="store_true")
    ap.add_argument("--output",type=Path,default=ROOT/"吉安·赣江入画.mp4")
    args=ap.parse_args()
    scene=Scene()
    if args.stills:
        for i in [0,90,180,255,359,360]:
            scene.frame(i/360,1).write_to_png(f"/private/tmp/jian-still-{i}.png")
        return
    exe=os.environ.get("FFMPEG") or shutil.which("ffmpeg")
    cmd=[exe,"-loglevel","error","-y","-f","rawvideo","-pixel_format","bgra","-video_size","1920x1080","-framerate",str(FPS),"-i","-"]
    cmd+=["-i",str(ROOT/"江上.wav"),"-c:v","libx264","-preset","fast","-crf","17","-pix_fmt","yuv420p","-c:a","aac","-b:a","192k","-movflags","+faststart",str(args.output)]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as enc:
        for i in range(FPS*SECONDS):
            frame=scene.frame(i/(FPS*SECONDS))
            enc.stdin.write(frame.get_data())
        enc.stdin.close()
        if enc.wait():
            raise RuntimeError("Video encoding failed")

if __name__=="__main__":
    main()
