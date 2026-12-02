"""Reusable street-level scale references. Their individual placements are illustrative."""
import math,random
from shapely.geometry import Point,LineString
from 几何 import Mesh,rect
from 地标 import Local

def rod(m,a,b,r,c,sides=6,r2=None):
    from math import sqrt,sin,cos,tau
    def cross(u,v):return (u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])
    def unit(v):return tuple(x/max(.0001,sqrt(sum(y*y for y in v))) for x in v)
    d=unit(tuple(y-x for x,y in zip(a,b)));u=unit(cross(d,(0,1,0) if abs(d[1])<.9 else (1,0,0)));v=cross(d,u)
    def pt(p,t,rad):return tuple(p[i]+rad*(cos(t)*u[i]+sin(t)*v[i]) for i in range(3))
    for j in range(sides):
        t=j*tau/sides;s=(j+1)*tau/sides
        m.quad(c,pt(a,t,r),pt(a,s,r),pt(b,s,r if r2 is None else r2),pt(b,t,r if r2 is None else r2))
def person(col,step):
    """A metre-scale student, facing +Z, with the support shoe on the road surface."""
    m=Mesh()
    styles={
        '#69788b':(0,'#344456','#4c3931','#bf9175'),
        '#dfdcd0':(1,'#7d7466','#38302b','#d2a78b'),
        '#9a696a':(2,'#5e6269','#513d34','#d8ae93'),
        '#387a79':(3,'#424b46','#3c342d','#b7876c'),
        '#67765c':(4,'#504e47','#332f29','#c79c7c'),
        '#cdc09a':(5,'#52606b','#4c3b34','#d1a08b'),
        '#525764':(6,'#5f574f','#38322e','#c49880'),
        '#9296a5':(7,'#484e5a','#433830','#d3ac91'),
    }
    variant,trousers,hair,skin=styles.get(col,styles['#69788b'])
    stride=(.025 if variant in (1,6) else max(.13,step))*(-1 if variant%3 else 1)
    width=[1.02,.93,.98,1.07,.96,1.0,1.06,.90][variant]
    scale=[1.02,.96,1.00,1.035,.988,1.013,1.045,.97][variant]
    # Road/forecourt nodes sit a little above their paving polygons.
    ground=-.115
    def point(x,y,z):return (x*width*scale,y*scale+ground,z*scale)
    def tube(a,b,r,c,end=None,sides=6):rod(m,point(*a),point(*b),r*scale,c,sides,(r if end is None else end)*scale)
    def hull(rows,material,sides=9):
        # Each row supplies height, cross-section centre, half-width and depth;
        # neighbouring ellipses share smooth vertex normals across a sleeve or cheek.
        rings=[]
        for y,x,z,rx,rz in rows:
            rings.append([point(x+rx*math.cos(i*math.tau/sides),y,z+rz*math.sin(i*math.tau/sides)) for i in range(sides)])
        skin_mesh(rings,material)
    def skin_mesh(rings,material):
        sides=len(rings[0]);nr=len(rings);normals=[]
        for j,ring in enumerate(rings):
            prev=rings[max(0,j-1)];nxt=rings[min(nr-1,j+1)]
            row=[]
            for i in range(sides):
                dy=tuple(nxt[i][a]-prev[i][a] for a in range(3))
                ds=tuple(ring[(i+1)%sides][a]-ring[(i-1)%sides][a] for a in range(3))
                n=(dy[1]*ds[2]-dy[2]*ds[1],dy[2]*ds[0]-dy[0]*ds[2],dy[0]*ds[1]-dy[1]*ds[0])
                length=math.sqrt(sum(c*c for c in n)) or 1
                row.append(tuple(c/length for c in n))
            normals.append(row)
        pos,nor,uv=m[material]
        for j in range(nr-1):
            for i in range(sides):
                v=(i+1)%sides
                for yy,ii in [(j,i),(j+1,i),(j+1,v),(j,i),(j+1,v),(j,v)]:
                    pos.append(rings[yy][ii]);nor.append(normals[yy][ii]);uv.append((0,0))
        for idx in (0,nr-1):
            rim=rings[idx]
            for i in range(1,sides-1):
                face=[rim[0],rim[i],rim[i+1]]
                if idx==nr-1:face.reverse()
                m.tri(material,*face)
    # Heel and toe roll over from a narrow leather/rubber sole to the ankle.
    for sign in (-1,1):
        x=sign*.097;z=sign*stride
        lifted=0 if z>=0 or abs(stride)<.04 else .035
        shoe='#ebe7dd' if variant in (0,2,4,7) else '#4b4943'
        hull([(lifted,x,z+.047,.054,.116),(.026+lifted,x,z+.050,.057,.12),
              (.044+lifted,x,z+.054,.055,.117)],'#aba99e',8)
        hull([(.039+lifted,x,z+.052,.056,.117),(.067+lifted,x,z+.041,.053,.108),
              (.112+lifted,x,z-.001,.044,.057)],shoe,8)
        for n in range(2):
            tube((x-.026,.085+lifted+n*.009,z+.066-n*.017),
                 (x+.026,.085+lifted+n*.009,z+.061-n*.017),.004,'#adaaa0',sides=4)
        knee=(x+sign*.005,.488,z*.61+.043)
        hull([(.098+lifted,x,z,.054,.054),(.18+lifted,x,z*.94,.059,.066),
              (.34,x,z*.79+.014,.072,.073),(knee[1],knee[0],knee[2],.068,.077),
              (.62,x*.97,z*.40,.079,.09),(.76,x*.85,z*.18,.089,.105),
              (.897,x*.77,0,.092,.111)],trousers)
    # Shoulder slope, chest, waist and curved hem define the clothing silhouette.
    hem=.81 if variant in (2,6) else .886
    hull([(hem,0,.005,.165,.107),(hem+.043,0,.004,.179,.118),
          (1.006,0,.008,.149,.108),(1.175,0,.013,.161,.114),
          (1.32,0,.014,.192,.128),(1.392,0,.005,.207,.102),
          (1.443,0,.009,.139,.085),(1.468,0,.014,.078,.067)],col,12)
    hull([(1.425,0,.016,.064,.055),(1.497,0,.014,.056,.055),
          (1.546,0,.019,.052,.054)],skin)
    collar='#b9b4a2' if variant%2 else '#494e4b'
    for sign in (-1,1):
        m.tri(collar,point(sign*.09,1.445,.080),point(sign*.051,1.461,.078),point(sign*.04,1.398,.116))
    # Head turns independently from the torso. Jaw/chin project forward, narrowing
    # to the neck; the lower edge of the hair rises at the brow and dips at the nape.
    yaw=(-.21,-.42,.25,.10,-.30,.19,-.11,.33)[variant]
    def head(x,y,z):return point(x*math.cos(yaw)+z*math.sin(yaw),y,z*math.cos(yaw)-x*math.sin(yaw)+.018)
    sides=12
    face=[(1.495,.034,.035,.034),(1.521,.061,.037,.063),(1.556,.084,.023,.080),
          (1.611,.088,.010,.094),(1.662,.088,.002,.099),(1.700,.078,-.009,.085),(1.722,.041,-.012,.047)]
    skin_mesh([[head(w*math.cos(i*math.tau/sides),y,cz+d*math.sin(i*math.tau/sides))
                for i in range(sides)] for y,w,cz,d in face],skin)
    apex=head(0,1.593,.120);l=head(-.014,1.588,.100);r=head(.014,1.588,.100);bridge=head(0,1.626,.100)
    m.tri(skin,l,apex,bridge);m.tri(skin,apex,r,bridge);m.tri(skin,r,apex,l)
    for sign in (-1,1):
        rod(m,head(sign*.026,1.624,.098),head(sign*.054,1.627,.084),.003,hair,4,.002)
    hair_rings=[[],[],[],[]]
    for i in range(sides):
        theta=math.tau*i/sides;front=math.sin(theta);side=math.cos(theta)
        hairline=1.599+.063*front+.010*side
        if variant in (1,2,7):hairline-=.074*(1-front)*.5
        for j,(yy,rx,rz) in enumerate([(hairline,.093,.101),(1.682,.094,.104),(1.717,.074,.083),(1.742,.025,.033)]):
            hair_rings[j].append(head(side*rx,yy,-.007+front*rz))
    skin_mesh(hair_rings,hair)
    if variant in (1,7):
        hull([(1.485,0,-.098,.024,.022),(1.529,0,-.114,.040,.038),
              (1.588,0,-.106,.043,.047),(1.616,0,-.089,.032,.029)],hair)
    # Counter-swinging arms; two standing poses carry a book or phone in one hand.
    for sign in (-1,1):
        swing=-sign*stride
        elbow=(sign*.234,1.153,swing*.37-.025)
        wrist=(sign*.222,.985,swing*.89+.022)
        if variant in (1,6) and sign==1:
            elbow=(.229,1.145,.036);wrist=(.167,1.215,.211)
        hull([(1.114,elbow[0],elbow[2],.045,.051),(1.171,elbow[0],elbow[2],.053,.057),
              (1.276,sign*.217,elbow[2]*.52,.060,.065),(1.376,sign*.187,.001,.069,.073),
              (1.405,sign*.168,.001,.045,.052)],col,8)
        cuff=tuple(elbow[q]+(wrist[q]-elbow[q])*.87 for q in range(3))
        tube(elbow,cuff,.046,col,.038)
        tube(cuff,wrist,.038,collar,.031)
        wx,wy,wz=wrist
        hull([(wy-.082,wx,wz+.013,.018,.022),(wy-.067,wx,wz+.015,.027,.030),
              (wy-.026,wx,wz+.008,.030,.027),(wy,wx,wz,.023,.020)],skin,7)
        if variant in (1,6) and sign==1:
            w,h=(.115,.153) if variant==1 else (.070,.128)
            m.solid(rect(wx,wz+.02,w,.023),wy+ground-.057,h,'#444b49')
    if variant%3!=2:
        canvas=['#425850','#997a62','#61636b'][variant%3]
        hull([(1.01,0,-.118,.106,.039),(1.04,0,-.152,.141,.067),
              (1.235,0,-.158,.144,.074),(1.335,0,-.135,.113,.065),
              (1.361,0,-.127,.089,.044)],canvas,8)
        for sign in (-1,1):
            strap=[(sign*.104,1.302,-.158),(sign*.119,1.422,-.065),
                   (sign*.136,1.407,.071),(sign*.135,1.255,.098),(sign*.152,1.081,.048)]
            for a,b in zip(strap,strap[1:]):tube(a,b,.017,canvas,sides=5)
    return m

def bike():
    m=Mesh();frame='#4994a2';metal='#bcc2bd'
    for x in (-.51,.52):
        for j in range(16):
            a=j*math.tau/16;b=(j+1)*math.tau/16
            t=(x+.32*math.cos(a),.34+.32*math.sin(a),0);u=(x+.32*math.cos(b),.34+.32*math.sin(b),0)
            rod(m,t,u,.024,'#434a49',4)
            if not j%2:rod(m,(x,.34,0),t,.008,metal,3)
    for a,b in [((-.51,.34,0),(-.18,.8,0)),((-.51,.34,0),(.02,.33,0)),((-.18,.8,0),(.02,.33,0)),((.02,.33,0),(.38,.79,0)),((-.18,.8,0),(.38,.79,0)),((.39,.9,0),(.52,.34,0))]:rod(m,a,b,.027,frame)
    m.solid(rect(-.19,0,.21,.14),.82,.05,'#564b41');rod(m,(.39,.86,0),(.47,.99,0),.025,metal);rod(m,(.47,.99,-.23),(.47,.99,.23),.022,metal)
    return m
def bench():
    m=Mesh()
    for j in range(4):m.solid(rect(0,j*.105,1.8,.09),.46,.065,'#9f8262')
    for j in range(2):m.solid(rect(0,-.09,1.80,.065),.64+j*.16,.12,'#9c8063')
    for x in [-.67,.67]:m.solid(rect(x,.12,.10,.45),.02,.45,'#677572');m.solid(rect(x,-.09,.07,.07),.47,.47,'#677572')
    return m

def furnish(gl,parent,key,paths,ground,water,buildings):
    rng=random.Random(125+len(paths));prepared=[p.buffer(.15) for p in buildings]
    from shapely.ops import unary_union
    from shapely.prepared import prep
    avoid=prep(unary_union(prepared+[water]));allowed=prep(ground)
    def put(mesh,name,x,z,angle,y=.30,sz=1):
        gl.node(name,parent,mesh=mesh,translation=[x,y,z],scale=[sz,sz,sz],rotation=[0,math.sin(-angle/2),0,math.cos(angle/2)])
    people=[gl.mesh('学生 '+str(i),person(c,rng.uniform(.06,.24))) for i,c in enumerate(['#69788b','#dfdcd0','#9a696a','#387a79','#67765c','#cdc09a','#525764','#9296a5'])]
    bicycle=gl.mesh('自行车',bike());seat=gl.mesh('木条长椅',bench())
    for g,w,bridge in paths:
        if g.length<10:continue
        step=16 if w<6 else 28
        for station in range(rng.randint(3,14),int(g.length)-1,step):
            mid=g.interpolate(station);ahead=g.interpolate(station+.8);a=math.atan2(ahead.y-mid.y,ahead.x-mid.x)
            nx,nz=-math.sin(a),math.cos(a);x=mid.x+nx*w*.29;z=mid.y+nz*w*.29
            if not avoid.contains(Point(x,z)) or bridge:
                put(rng.choice(people),'行人',x,z,a-math.pi/2,1.01 if bridge else .29,rng.uniform(.89,1.07))
                if rng.random()<.24:put(rng.choice(people),'同行学生',x+nx*.74,z+nz*.74,a-math.pi/2,1.01 if bridge else .29,.96)
            side=(-1 if station%2 else 1)*(w/2+1.15);bx=mid.x+nx*side;bz=mid.y+nz*side
            if bridge or not allowed.contains(Point(bx,bz)) or avoid.contains(Point(bx,bz)):continue
            if rng.random()<.16:put(seat,'路边长椅',bx,bz,a,.13)
            if rng.random()<.028 and w>3:
                for j in range(rng.randrange(3,8)):
                    px=bx+math.cos(a)*j*.78;pz=bz+math.sin(a)*j*.78
                    if not avoid.contains(Point(px,pz)):put(bicycle,'停放自行车',px,pz,a+1.22+rng.uniform(-.1,.1),.15)
    # Gateway and floral street are prominent pedestrian locations, with a few closer scale figures.
    if key=='sp':
        axis=Local(None,458,106,-1.14)
        for j in range(12):
            ax,az=axis.pt(rng.uniform(-3,3),rng.uniform(-16,9));put(rng.choice(people),'进校行人',ax,az,rng.random()*6)
    landscape=Mesh()
    if key=='sp':
        s=Local(landscape,327.41,47.95,-1.14)
        for sign in (-1,1):
            for j in range(4):
                s.box(sign*9,-2-j*10.5,2.8,8,.16,.20,'#b8b6a7')
                s.box(sign*9,-2-j*10.5,2.48,7.65,.36,.43,'#688453')
            for j in range(8):
                s.box(sign*8.5,10+j*10,.48,.48,.12,.64,'#a7aaa2')
    # Low reeds follow the shore rather than being scattered across the water.
    for poly in getattr(water,'geoms',[water]):
        if poly.geom_type!='Polygon' or poly.area<500:continue
        ring=poly.exterior
        for n in range(8,int(ring.length),rng.randint(12,20)):
            pt=ring.interpolate(n)
            for j in range(4):
                x=pt.x+rng.uniform(-.6,.6);z=pt.y+rng.uniform(-.6,.6);h=rng.uniform(.55,1.35)
                landscape.tri('#728653',(x-.1,.12,z),(x+.12,.12,z+.04),(x+.32,h,z+.18))
    idx=gl.mesh('沿岸植物与轴线花坛',landscape)
    if idx is not None:gl.node('沿岸植物与轴线花坛',parent,mesh=idx)
