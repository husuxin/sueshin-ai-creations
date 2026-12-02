import math
from shapely.geometry import Polygon, Point, LineString
from shapely import constrained_delaunay_triangles
from 几何 import rect,frame

class Local:
    def __init__(self,m,x,z,a):self.m=m;self.x=x;self.z=z;self.a=a
    def pt(self,x,z):
        return self.x+x*math.cos(self.a)-z*math.sin(self.a),self.z+x*math.sin(self.a)+z*math.cos(self.a)
    def v(self,x,y,z):
        X,Z=self.pt(x,z);return X,y,Z
    def box(self,x,z,w,d,y,h,wall,roof=None,turn=0,**kw):
        self.m.solid(rect(*self.pt(x,z),w,d,self.a+turn),y,h,wall,roof,**kw)
    def slab(self,points,y,h,wall,roof=None,**kw):
        self.m.solid(Polygon([self.pt(*p) for p in points]),y,h,wall,roof,**kw)
    def end_profile(self,outline,x,width,material):
        # A solid cut perpendicular to the long axis, e.g. an inclined buttress.
        left=[self.v(x-width/2,y,z) for y,z in outline]
        right=[self.v(x+width/2,y,z) for y,z in outline]
        for j in range(1,len(outline)-1):
            self.m.tri(material,left[0],left[j+1],left[j])
            self.m.tri(material,right[0],right[j],right[j+1])
        for j in range(len(outline)):
            k=(j+1)%len(outline)
            self.m.quad(material,left[j],left[k],right[k],right[j])

    def sign(self,title,x,z,w,y,h):
        self.m.quad('字'+title,self.v(x-w/2,y+h,z),self.v(x-w/2,y,z),self.v(x+w/2,y,z),self.v(x+w/2,y+h,z),((0,0),(0,1),(1,1),(1,0)))

def curved(m,p,industrial=False):
    x,z,L,D,a=frame(p);s=Local(m,x,z,a);eave=10 if industrial else 9;rise=D*(.14 if industrial else .24)
    m.solid(p,0,eave,'slate' if industrial else 'glass','#a6aba8',step=3.3)
    def arch(v):return eave+rise*(1-(2*v/D)**2)
    for i in range(32):
        u=D*(i/32-.5);v=D*((i+1)/32-.5)
        m.quad('#abb6b6' if industrial else '#a9b4af',s.v(-L/2,arch(u),u),s.v(-L/2,arch(v),v),s.v(L/2,arch(v),v),s.v(L/2,arch(u),u))
        for side in (-1,1):
            m.quad('#c4c3b6',s.v(side*L/2,eave,u),s.v(side*L/2,arch(u),u),s.v(side*L/2,arch(v),v),s.v(side*L/2,eave,v))
        for j in range(11):
            cx=L*(j/10-.5);ww=.32
            m.quad('#d0d4c7',s.v(cx-ww,arch(u)+.07,u),s.v(cx-ww,arch(v)+.07,v),s.v(cx+ww,arch(v)+.07,v),s.v(cx+ww,arch(u)+.07,u))
    for side in (-1,1):
        s.box(0,side*(D/2+.8),L,2,0,3.8,'glass','#dddacb')
        for i in range(12):s.box(L*(i/11-.5),side*(D/2+.7),.42,1.7,0,eave,'#d3d2c4')
    if not industrial:
        # The continuous glass at ground level sits below red clerestory glazing.
        # Raking concrete buttresses are visible in the university's side elevation photo.
        bay=L/12
        for side in (-1,1):
            side_z=D*.5+.24
            for j in range(12):
                xx=bay*(j-5.5)
                s.box(xx,side*side_z,bay-.44,.28,5.83,2.7,'glass',step=1.4,floor=2.7)
                for y in (5.82,6.71,7.60,8.50):
                    s.box(xx,side*(side_z+.18),bay-.37,.13,y,.085,'#79564c')
                for n in range(1,5):
                    s.box(xx+bay*(n/5-.5),side*(side_z+.20),.085,.14,5.85,2.69,'#79564c')
                for y in (4.52,4.72,4.92,5.12,5.32):
                    s.box(xx,side*(side_z+.08),bay-.5,.32,y,.085,'#78796d')
                if j%2==0:
                    d0=side*(D*.5+.44);d1=side*(D*.5+4.6)
                    outline=[(.16,d1),(.84,d1),(6.58,d0),(5.52,d0)]
                    s.end_profile(outline,xx-bay*.46,.47,'faircrete')
        # Stepped forecourt, glazed vestibule and column capitals below the canopy.
        for j in range(5):
            s.box(L/2+3.8+j*.55,0,.7,D*.72,.12,.15+(4-j)*.14,'#bbb7a9')
        s.box(L/2+.3,0,1.2,D*.65,.84,4.25,'glass',step=1.7)
        for k in range(7):
            s.box(L/2+3.6,D*(k/6-.5)*.75,.86,.96,5.1,.4,'#e1ddce')
        s.box(L/2+2,0,5,D*.8,5.5,.65,'#d8d7c9')
        for k in range(7):s.box(L/2+3.6,D*(k/6-.5)*.75,.55,.65,0,5.5,'#cfcec1')

def special(m,f,p):
    uid=f['id'];x,z=p.centroid.coords[0];cx,cz,w,d,a=frame(p);s=Local(m,cx,cz,a)
    if uid=='19896868':
        s=Local(m,x,z,-1.14)
        m.solid(p,0,9.4,'brick','#c4bdac',step=3.5,floor=4.6)
        for k in (-1,1):
            theta=k*.58
            s.box(k*14,-2,26,12.5,8.9,10,'glass','#b2a49b',turn=theta)
            s.box(k*14,-2,33,17.4,18.9,30,'pink','#cbb8ac',turn=theta,step=3,floor=3.65,bottom=True)
            wing=Local(m,*s.pt(k*14,-2),s.a+theta)
            for fl in range(1,8):
                for side in (-1,1):wing.box(0,side*8.75,32.55,.37,18.95+fl*3.65,.20,'#c6a295')
            for end in (-1,1):wing.box(end*16,-.1,1.45,17.9,18.5,31.3,'#d5b0a3')
            for j in range(10):
                for side in (-1,1):wing.box(-14+j*3.1,side*8.78,.46,.52,19,29.8,'#d0afa1')
        s.box(0,-3.2,9,8.5,17,24,'glass','#b7aaa0')
        # The mapped front face runs from -44 m to +44 m, at local depth 34 m.
        s.box(0,42.7,87,20,.155,.07,'#c5c4b7','paving')
        s.box(0,33.7,30,3,0,9.4,'glass','#c3b4a2',step=2.7)
        for k in range(-14,15):
            if abs(k) in (1,2,3):continue
            s.box(k*3.02,34.3,.48,1.3,.3,9.15,'#cdb4a6')
        for k in (-11,-6.5,6.5,11):s.box(k,36.2,.65,.9,0,8.0,'#e6d8c6')
        s.box(0,36.3,26,4.3,7.9,.55,'#decdb9')
        s.sign('图书馆',0,35.35,6.8,6.15,1.6)
        for k in range(5):s.box(0,39-k*.65,24,1.6,.02,.13+k*.13,'#c5c1b8')
    elif uid=='1364682826':
        s=Local(m,x,z,-1.14)
        s.box(0,0,30,21,.16,.08,'#c0bcb1','paving')
        for k in (-12,-9,-6,6,9,12):s.box(k,8,.18,.18,.25,.65,'#717c7b')
        for k,width in [(-10.1,3.5),(-4.7,.96),(4.7,.96),(10.1,3.5)]:
            s.box(k,0,width,4.2,0,7.6,'cutstone',step=1.5,floor=1.3);s.box(k,0,width+.16,4.35,0,.48,'#756f63')
            for j in range(1,6):s.box(k,0,width+.04,4.24,j*1.1,.044,'#9c9a90')
        s.box(0,0,23.8,4.2,6.3,2.2,'#c7c3b7');s.box(0,0,25.7,4.9,7.9,.43,'#dcd5c3');s.box(0,0,23,3.95,8.34,.93,'#c4c1b4')
        # Quarried block joints, capstones, chamfered-looking edge and recessed wing panels.
        for face in (-1,1):
            for j in range(-9,10):
                s.box(j*1.22,face*2.112,.028,.046,7.90,.39,'#959287')
            for j in range(-4,5):
                s.box((j+.34)*2.45,face*1.985,.022,.045,8.36,.87,'#a59f91')
            for sign in (-1,1):
                lx=sign*6.75
                s.box(lx,face*2.136,2.59,.13,6.40,1.07,'#898578')
                s.box(lx,face*2.218,2.36,.056,6.53,.83,'cutstone')
                s.box(lx,face*2.21,2.67,.22,6.37,.12,'#adab9b')
            for j in range(-2,3):
                s.box(j*2.15,face*2.12,.08,.18,7.83,.08,'brushed')
        s.box(0,0,23.32,4.14,9.25,.115,'cutstone')
        s.sign('同济大学',0,2.16,8.5,6.36,1.44)
    elif uid=='125465023':curved(m,p)
    elif uid in ('183383472','183383474'):
        m.solid(p,0,1.1,'#b7b0a2');m.solid(p,1.1,14.5,'brick','#bfbbab',step=3.4,floor=3.7)
        m.solid(p.buffer(.55,join_style='mitre'),15.6,.5,'#e2d7c5')
        m.solid(p.boundary.buffer(.32,join_style='mitre'),16.1,.85,'#ad8170')
        for side in (-1,1):
            for i in range(-3,4):s.box(i*3.2,side*(d/2+.1),.76,1.2,0,15.6,'#c9b5a0')
            s.box(0,side*(d/2+.5),25,2.4,14.8,.85,'#dbcfb7')
    elif uid=='183383462':
        core=p.buffer(-1.25,join_style='mitre')
        m.solid(core,0,3.4,'glass','#caced0',step=2.4)
        m.solid(p,3.4,10.6,'white','roof',step=4.3,bottom=True)
        ring=p.exterior
        for i in range(0,int(ring.length),5):
            q=ring.interpolate(i);m.solid(Point(q.x,q.y).buffer(.32,quad_segs=4),0,3.4,'#dbd9cf')
        m.solid(p.buffer(.28,join_style='mitre'),14,.45,'#e4ddcc')
        s.box(w*.26,d*.18,w*.26,d*.42,14,3.2,'white','#d0caba')
    elif uid=='1465759871':
        m.solid(p,0,16.2,'brick','roof',step=3.25,floor=3.8)
        skirt=p.buffer(.72,join_style='mitre');m.solid(skirt,16.2,.34,'#a29c90')
        for d0,d1 in [(0,1.6),(1.6,3.1),(3.1,4.5),(4.5,6.3),(6.3,9.0)]:
            ring=skirt.buffer(-d0,join_style='mitre').difference(skirt.buffer(-d1,join_style='mitre'))
            for tri in constrained_delaunay_triangles(ring).geoms:
                points=list(tri.exterior.coords)[:3]
                vs=[(x,16.54+.46*min(7.3,skirt.boundary.distance(Point(x,z))),z) for x,z in points]
                m.tri('#777e7a',*vs)
    elif uid=='628240638':
        s=Local(m,x,z,-.565)
        # Four glazed faces wrap a recessed dark core; the camera can see the slabs,
        # broken rhythms of drawn blinds, and two layers of narrow facade members.
        s.box(0,0,46.5,45.4,0,64.68,'#495755','#a6aaa6')
        for level in range(15):
            y=level*4.56
            s.box(0,0,49.72,48.72,y,.30,'#9da7a2','#9aa7a4')
        shades=['#797e72','#92948b','#677572','#a5a298','#7e8781','#667472']
        for axis,length,depth in [(0,50,49),(math.pi/2,49,50)]:
            face=Local(m,x,z,s.a+axis)
            for side in (-1,1):
                front=side*(depth*.5+.23)
                for bay in range(4):
                    xx=(bay-1.5)*length/4;span=length*.245
                    for fl in range(14):
                        y=.33+fl*4.56
                        for part in range(4):
                            ix=bay*4+part
                            phase=(ix*97+fl*59+(1 if side<0 else 0)*157+int(axis*90))%29
                            if phase%4==0:continue
                            h=(.23+(phase%13)*.185)
                            face.box(xx+(part-1.5)*span/4,front-side*.57,span*.234,.08,
                                     y+4.24-h,h,shades[phase%len(shades)])
                        face.box(xx,front-side*.36,span,.14,y+3.55,.58,'#566a70')
                    # Flat glass pane across each structural bay. Front/back differ
                    # on a moving camera through real transparency and reflected sky.
                    face.m.quad('tower-glass',face.v(xx-span/2,.30,front),
                                face.v(xx-span/2,64.85,front),face.v(xx+span/2,64.85,front),
                                face.v(xx+span/2,.30,front))
                    for j in range(9):
                        mx=xx+(j/8-.5)*span
                        face.box(mx,front+side*.07,.105,.22,.24,64.78,'brushed')
                for j in range(5):
                    xx=(j/4-.5)*length
                    face.box(xx,front+side*.12,.35,.65,.08,65.08,'brushed')
                for level in range(1,15):
                    face.box(0,front+side*.07,length,.15,level*4.56,.115,'brushed')
        s.box(0,0,49.8,48.7,65.0,.20,'brushed')
        s.box(0,0,17.2,14.6,65.20,1.25,'#a6a9a6','#b8b9b3')
        s.box(0,26.8,25,5,6.3,.4,'faircrete')
        for k in range(-3,4):
            s.box(k*2.8,25.72,.14,.35,.78,5.28,'brushed')
            if k<3:s.box((k+.5)*2.8,25.7,2.65,.18,3.60,.10,'brushed')
        for j in range(5):s.box(0,29-j*.5,25,2,.02,.15+j*.17,'#d1c9b8')
    elif uid=='7099861':
        m.solid(p,11.4,6.3,'glass','#bfc6bd',step=1.35,floor=6,bottom=True)
        m.solid(p,11.25,.35,'#888f89',bottom=True);m.solid(p,17.7,.48,'#d3d9ca')
        for ring in p.interiors:
            edge=LineString(ring.coords)
            # Reveal layered soffit and narrow dark joint around the oculus.
            rim=Polygon(ring).buffer(1.25).difference(Polygon(ring)).intersection(p)
            m.solid(rim,11.06,.20,'#b0a795',bottom=True)
            m.solid(rim,17.96,.38,'#dadbd0')
            # Real underside has broad beams, finer ceiling corrugations and a deep
            # ring. Clip every strip against the actual map aperture.
            aperture=Polygon(ring)
            for j in range(-round(d),round(d)+1):
                strip=rect(*s.pt(0,j*.63),w*1.01,.09,a).intersection(p)
                m.solid(strip,11.125,.13,'#787e7b',bottom=True)
            for j in range(-int(w/8),int(w/8)+1):
                joist=rect(*s.pt(j*4,0),.31,d*1.03,a).intersection(p)
                m.solid(joist,10.89,.34,'patina',bottom=True)
            lower_lip=aperture.buffer(.48).difference(aperture.buffer(-.20))
            m.solid(lower_lip,10.83,.42,'brushed',bottom=True)
            for y in (11.48,15.76,17.58):
                rail=aperture.buffer(.06).difference(aperture.buffer(-.125))
                m.solid(rail,y,.13,'brushed')
            centre=aperture.centroid
            for j in range(40):
                q=edge.interpolate(j/40,normalized=True)
                length=math.hypot(q.x-centre.x,q.y-centre.y)
                tip=(q.x+4*(q.x-centre.x)/length,q.y+4*(q.y-centre.y)/length)
                strip=LineString([q.coords[0],tip]).buffer(.085).intersection(p)
                m.solid(strip,11.0,.10,'#847f73',bottom=True)
            for j in range(65):
                u=edge.interpolate(j/65,normalized=True);m.solid(rect(u.x,u.y,.23,.25),11.3,6.9,'#e0dfd3')
        for xx,zz in [(-.4,-.39),(.4,-.39),(-.4,.39),(.4,.39)]:s.box(xx*w,zz*d,1.25,1.25,0,11.35,'#c7c7bb')
    elif uid=='263927461':
        m.solid(p.buffer(-1.6,join_style='mitre'),0,4.4,'glass','#979e90')
        s.box(0,0,w*.99,d*.96,4.4,5.3,'glass','#c9ccbd',step=1.8)
        for sign in (-1,1):
            for j in range(10):
                xx=(j/9-.5)*w*.92
                s.box(xx,sign*d*.465,.38,.48,.1,4.35,'faircrete')
            for j in range(max(2,round(w/2.4))):
                xx=(j+.5)*w/round(w/2.4)-w/2
                s.box(xx,sign*d*.482,.11,.22,4.46,5.25,'brushed')
        s.box(0,0,w*1.012,d*.99,4.28,.36,'faircrete')
        s.box(0,0,w*1.04,d,9.7,.62,'faircrete')
        s.box(-w*.07,0,w*.44,d*.53,10.32,11.5,'#8a9c94','#b9c6ba')
        for sign in (-1,1):
            n=max(2,round(w*.44/1.65))
            for j in range(n):
                s.box(-w*.07+(j+.5-n/2)*w*.44/n,sign*d*.265,.075,.17,10.32,11.5,'brushed')
    elif uid in ('263926504','263926505'):
        m.solid(p,14.4,4,'white','#c9c8b8',bottom=True)
        for side in (-1,1):s.box(side*(w/2-1.1),0,2.3,d,0,14.4,'#c7c6b8')
    elif uid=='266345018':
        m.solid(p,0,12.2,'stone','#aead9c',step=3.6)
        for j in (-1,0,1):
            s.box(j*w*.28,0,w*.24,d*.62,12.2,4,'stone','#b8ad99')
            s.box(j*w*.28,0,w*.26,d*.65,16.2,.78,'#8f8676','#b5a793')
    elif uid=='263913988':
        m.solid(p,0,14.2,'glass','#c6c4b5',step=2.5)
        m.solid(p.buffer(.85,join_style='mitre'),14.2,.85,'#d0cdbf');s.box(0,0,w*.40,d*.26,15.1,3.9,'white','#c6c3b5')
    elif uid in ('135405204','135405205','263925946'):
        m.solid(p,0,3.8,'glass','#aaaca1');m.solid(p,3.8,14.8,'stone','#b8b9ab',step=3.1)
        m.solid(p.buffer(.75,join_style='mitre'),18.6,.63,'#d6d2c3')
    elif uid=='1456432428':curved(m,p,True)
    else:return False
    return True
