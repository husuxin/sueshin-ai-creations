"""Build the two georeferenced SJTU campus scenes using the campus GLB writer."""
import math
import sys
from pathlib import Path
from shapely.geometry import Point
HERE=Path(__file__).resolve().parent
shared=HERE.parents[2]/'同济双校区'/'制作'
sys.path.insert(0,str(shared if shared.exists() else HERE/'公共引擎'))
from 生成模型 import build
from 地标 import Local
from 几何 import frame,rect

def landmarks(m,f,p):
    uid=f['id'];x,z,w,d,a=frame(p);s=Local(m,x,z,a)
    if uid in ('173581808','173581802','5291331','173581797','173581810'):
        # Historic teaching quadrangles use brick strings, stone sills and hipped roofs.
        h={'173581808':9,'173581802':12,'5291331':14,'173581797':10,'173581810':13}[uid]
        court=uid=='173581808'
        if court:p=p.difference(rect(x,z,w*.31,d*.33,a))
        m.solid(p,.15,h,'slate' if court or uid=='173581810' else 'brick','#937c6e',step=3.2,floor=h/(2 if h<11 else 3))
        for y in (.48,h*.49,h-.49):
            m.solid(p.buffer(.13,join_style='mitre').difference(p.buffer(-.18)),y,.24,'#ad7660')
        roof=p.buffer(.62,join_style='mitre');inner=roof
        for i in range(9):
            nxt=roof.buffer(-.48*(i+1),join_style='mitre')
            m.solid(inner.difference(nxt),h+.15+i*.22,.22,'#76665b' if i%2 else '#877467')
            inner=nxt
        m.solid(inner,h+2.13,.15,'#837064')
        if court:
            # Two-storey verandas on all four sides, shallow segmental heads and railings.
            for axis,length,depth in [(0,w,d),(math.pi*.5,d,w)]:
                v=Local(m,x,z,a+axis)
                bays=max(4,round(length/4.1));spacing=length/bays
                for side in (-1,1):
                    zz=side*(depth*.5+.58)
                    v.box(0,zz,length+1.6,1.95,4.49,.26,'cutstone')
                    for j in range(bays+1):
                        xx=(j-bays/2)*spacing
                        v.box(xx,zz,.38,.40,0,8.9,'cutstone')
                        for y in (.26,4.36,8.44):v.box(xx,zz,.58,.51,y,.19,'facebrick')
                    for j in range(bays):
                        xx=(j+.5-bays/2)*spacing
                        for y in (3.69,7.9):
                            for n in range(8):
                                t0=n/8;t1=(n+1)/8
                                def arch(t):return y+.48*(1-(2*t-1)**2)
                                x0=xx+(t0-.5)*spacing;x1=xx+(t1-.5)*spacing
                                m.quad('facebrick',v.v(x0,arch(t0),zz+side*.21),
                                       v.v(x1,arch(t1),zz+side*.21),v.v(x1,y+.72,zz+side*.21),
                                       v.v(x0,y+.72,zz+side*.21))
                        for n in range(1,8):
                            v.box(xx+(n/8-.5)*spacing,zz,.075,.085,4.76,.83,'#8a7765')
                        v.box(xx,zz,spacing,.13,5.54,.12,'#795c4b')
            # Sloped glazed atrium shown in the museum's account. Keep the aperture readable.
            aw=w*.34;ad=d*.36;ridge=h+2.98;eave=h+1.5
            for side in (-1,1):
                m.quad('clearpane',s.v(-aw*.5,ridge,0),s.v(aw*.5,ridge,0),
                       s.v(aw*.5,eave,side*ad*.5),s.v(-aw*.5,eave,side*ad*.5))
                for j in range(7):
                    xx=(j/6-.5)*aw
                    m.quad('brushed',s.v(xx-.055,ridge+.02,0),s.v(xx+.055,ridge+.02,0),
                           s.v(xx+.055,eave+.02,side*ad*.5),s.v(xx-.055,eave+.02,side*ad*.5))
            s.box(0,0,aw,.12,ridge,.085,'brushed')
        if uid=='173581810':
            for j in (-1,0,1):
                xx=j*w*.32;gw=w*(.22 if j else .29)
                s.box(xx,d*.32,gw,d*.29,h,1.25,'slate','#967463')
                for i in range(8):
                    s.box(xx,d*.32,gw*(1-i*.112),d*.30,h+1.25+i*.45,.45,'#96715e')
            s.box(0,d*.53,w*.76,2.7,4.6,.42,'#d4c4a8')
            for k in range(9):s.box((k/8-.5)*w*.72,d*.55,.48,.52,.2,4.4,'#d3c5b0')
    elif uid=='228965929':
        # Two outward-flaring masses split by a recessed glazed cleft.
        # Rough GRC panels follow the shallow horizontal courses of the elevations.
        m.solid(p,.05,.7,'#bc9c89','#b89c8c')
        s.box(0,0,w*.83,d*.82,.75,18.6,'glass','#7f8580',step=2.8,floor=4.1)

        def corner(side,u,v,t):
            seam=(-.14+.22*v+.12*t)*w
            outer=side*w*(.43+.06*t)
            inner=seam+side*w*(.037+.024*t)
            return (inner+(outer-inner)*u,1.2+21.8*t+(1.45*u-.9*v)*t, v*d*(.43+.055*t))
        for side in (-1,1):
            for row in range(22):
                lo,hi=row/22,(row+1)/22
                for v in (-1,1):
                    for col in range(11):
                        u0,u1=col/11,(col+1)/11
                        quad=[corner(side,u,v,t) for u,t in [(u0,lo),(u1,lo),(u1,hi-.003),(u0,hi-.003)]]
                        # Offset the scan origin per GRC panel; use the real panel width
                        # so the stone striation carries across the broad wall at one scale.
                        shift=((col*73+row*41+13*side)%47)/47
                        ox=(col*1.18+shift); oy=row*.34+shift*.28
                        uv=[(ox,oy),(ox+1.18,oy),(ox+1.18,oy+.34),(ox,oy+.34)]
                        m.quad('terracotta',*[s.v(*point) for point in quad],uv=uv)
                    # recessed dark mortar line
                    corners=[corner(side,u,v,t) for u,t in [(0,hi-.003),(1,hi-.003),(1,hi),(0,hi)]]
                    m.quad('#804c42',*[s.v(*point) for point in corners])
                for u in (0,1):
                    vertices=[corner(side,u,vv,t) for vv,t in [(-1,lo),(1,lo),(1,hi),(-1,hi)]]
                    m.quad('terracotta',
                           *[s.v(*point) for point in vertices],uv=((0,row/3),(w/4,row/3),(w/4,(row+1)/3),(0,(row+1)/3)))
            m.quad('#9e7667',*[s.v(*corner(side,u,v,1)) for u,v in [(0,-1),(1,-1),(1,1),(0,1)]])
        for n in range(6):
            s.box(-w*.04,d*(.51+n*.018),w*.32,d*.022,.05,(6-n)*.13,'#c5ac94')
    elif uid in ('279302450','279301643','1467754477','295065784','279301639','17362243'):
        h={'279302450':19,'279301643':42,'1467754477':15,'295065784':16,'279301639':12,'17362243':17}[uid]
        stone=uid in ('279301643','1467754477','295065784')
        m.solid(p,0,3.9,'glass','#aeb5ac',step=2.2)
        m.solid(p,3.9,h-3.9,'stone' if stone else 'brick','roof',step=3.2)
        for y in range(4,h+1,4):
            edge=p.buffer(.32,join_style='mitre').difference(p.buffer(-.26))
            m.solid(edge,y,.28,'#d8c9b0' if stone else '#c9a48a')
        inner=p.buffer(-min(d*.13,5),join_style='mitre')
        m.solid(inner,h,2.5,'glass','#c7c3b2')
        if uid=='279302450':
            m.solid(inner.buffer(-2),h+2.5,1.5,'facebrick','#bca58b')
            outline=p.buffer(.12,join_style='mitre')
            skin=outline.difference(p.buffer(-.16))
            for y in (5.15,9.15,13.15,17.15):
                m.solid(skin,y,1.35,'glass',step=1.5,floor=1.35)
                m.solid(skin,y-.12,.12,'cutstone')
            parapet=inner.buffer(-.32)
            m.solid(inner.difference(parapet),h+2.45,.38,'brushed')

        if uid=='279301643':
            for sign in (-1,1):
                for j in range(13):
                    xx=(j/12-.5)*w*.85
                    q=p.boundary.interpolate(p.boundary.project(Point(*s.pt(xx,sign*d*.55))))
                    m.solid(rect(q.x,q.y,.55,1,a),3.65,h-3.4,'#d8d2c4')
    elif uid=='173582274':
        for xx in (-.42,-.19,.19,.42):
            s.box(xx*w,0,w*.073,d*.62,0,5,'brick','#c8b594')
            s.box(xx*w,0,w*.091,d*.72,4.9,.35,'#d7c4a5')
        s.box(0,0,w*.51,d*.65,4.8,1.6,'brick')
        s.box(0,0,w*.57,d*.78,6.4,.35,'#9c7c65')
    else:return False
    return True

if __name__=='__main__':
    for key,title in [('xh','徐汇校区'),('mh','闵行校区')]:build(key,title,HERE,landmarks)
