"""Build editable Y-up GLB models from the clipped map. Python, Pillow, NumPy, Shapely 2.1+."""
import json,math,random,re
from pathlib import Path
from shapely.geometry import shape,Point,LineString,Polygon
from shapely.ops import unary_union
from shapely.prepared import prep
from 几何 import GLB,Mesh,parts,rect,frame
from 校园生活 import furnish
from 地标 import special,Local
from 街区 import add_context
BASE=Path(__file__).resolve().parent

def width(t):
    try:return float(t['width'])
    except (KeyError,ValueError):return {'footway':2.7,'path':2.3,'steps':2.6,'pedestrian':5,'cycleway':3.3,'residential':7.8,'tertiary':9.2,'secondary':13,'primary':17,'service':5.2,'unclassified':6.8}.get(t.get('highway'),4.2)

def tree_mesh(seed,kind):
    rng=random.Random(seed);m=Mesh()
    cherry=kind=='flower';pine=kind=='pine'
    wood=['#756b5d','#675a50','#806e5d','#72665a'] if cherry else ['#655d4c','#726650','#635945','#7a6d56']
    tex='leaf-'+kind+'-'+str(seed%3)
    def segment(start,end,r0,r1,sides=6):
        # A tapered branch has a circular section perpendicular to its own axis.
        ax,ay,az=(end[k]-start[k] for k in range(3))
        h=math.hypot(ax,az);length=math.sqrt(h*h+ay*ay)
        u=(1,0,0) if h<.001 else (-az/h,0,ax/h)
        v=(ay*u[2]/length,(az*u[0]-ax*u[2])/length,-ay*u[0]/length)
        rings=[]
        for point,rad in [(start,r0),(end,r1)]:
            row=[]
            for i in range(sides):
                theta=i*math.tau/sides
                row.append(tuple(point[j]+rad*(math.cos(theta)*u[j]+math.sin(theta)*v[j]) for j in range(3)))
            rings.append(row)
        for i in range(sides):
            k=(i+1)%sides;m.quad(wood[i%len(wood)],rings[0][i],rings[1][i],rings[1][k],rings[0][k])
    def spray(start,angle,span,wide,rise):
        # A broad frond bends upwards along the midrib and sags across its width.
        # Each frond sits on a different twig; no horizontal/vertical intersection planes.
        fx,fz=math.cos(angle),math.sin(angle);grid=[]
        for j in range(3):
            t=j/2;row=[]
            for i in range(3):
                u=i-1;side=u*wide*(.78+.22*math.sin(math.pi*t))
                lift=math.sin(math.pi*t)*span*.22-.23*abs(u)*wide
                pos=(start[0]+fx*t*span-fz*side,start[1]+rise*t+lift,start[2]+fz*t*span+fx*side)
                row.append((pos,(i/2,1-t)))
            grid.append(row)
        for j in range(2):
            for i in range(2):
                points=[grid[j][i],grid[j+1][i],grid[j+1][i+1],grid[j][i+1]]
                m.quad(tex,*[p for p,_ in points],uv=[uv for _,uv in points])
    base=(0,0,0);bend=(.16,1.55,-.09);fork=(rng.uniform(-.3,.2),3.45,.19)
    peak=(fork[0]+.18,7.5 if pine else 6.95,fork[2]-.30)
    segment(base,bend,.27,.225,8);segment(bend,fork,.23,.16,8);segment(fork,peak,.16,.045,7)
    fans=12 if pine else 8
    for j in range(fans):
        frac=j/(fans-1);theta=j*2.399963+rng.uniform(-.26,.26)
        y=(2.65+frac*3.82) if pine else (1.98+frac*2.95)
        origin=(fork[0]*(min(1,y/3.45)),y,fork[2]*(min(1,y/3.45)))
        reach=(2.25-1.4*frac) if pine else rng.uniform(1.48,2.1)*(1-.22*frac)
        def step(point,heading,dist,rise):
            return (point[0]+dist*math.cos(heading),point[1]+rise,point[2]+dist*math.sin(heading))
        elbow=step(origin,theta,reach*.59,(.37 if pine else 1.12)+rng.uniform(-.15,.17))
        tip=step(elbow,theta+rng.uniform(-.3,.3),reach*.54,.24 if pine else 1.02)
        segment(origin,elbow,.065 if pine else .13,.055 if pine else .09)
        segment(elbow,tip,.054 if pine else .091,.035)
        twigcount=3 if cherry else 2
        for k in range(twigcount):
            side=k/(twigcount-1)*2-1;heading=theta+side*.92+rng.uniform(-.21,.21)
            branch=step(tip,heading,.60 if pine else .91,rng.uniform(.10,.55))
            segment(tip,branch,.042,.016,5)
            spray(tip,heading,1.26 if pine else 1.75,.71 if pine else .98,
                  rng.uniform(-.36,.64) if pine else rng.uniform(.23,1.18))
            spray(branch,heading+side*.52,1.04 if pine else 1.57,.65 if pine else .93,
                  rng.uniform(.24,1.12) if pine else rng.uniform(-.40,.83))
    for j in range(5):
        spray((peak[0],peak[1]-.53,peak[2]),j*math.tau/5,1.22,.73,rng.uniform(.24,1.27))
    return m

def sport(m,g,t,uid):
    if g.geom_type!='Polygon':return
    typ=t.get('sport','');track=t.get('leisure')=='track' or uid in ['176687553','379036006']
    color='#b5745d' if track else '#799974' if typ=='soccer' else '#79958a' if typ=='tennis' else '#b98c72'
    y=.17 if track else .28;m.top(g,y,color)
    if track:
        for i in range(1,6):
            ring=g.buffer(-i*1.15)
            if not ring.is_empty:m.top(ring.boundary.buffer(.08),y+.015,'#e7d3b8')
        return
    x,z,w,d,a=frame(g);s=Local(m,x,z,a)
    line='#eee7ce';h=y+.04
    def field(cx,L,D,tennis=False,basket=False):
        for zz in (-D/2,D/2):s.box(cx,zz,L,.13,h,.035,line)
        for xx in (-L/2,0,L/2):s.box(cx+xx,0,.13,D,h,.035,line)
        if tennis:
            for zz in (-D*.36,D*.36):s.box(cx,zz,L,.13,h,.035,line)
            for xx in (-L*.27,L*.27):s.box(cx+xx,0,.13,D*.72,h,.035,line)
            s.box(cx,0,L*.54,.13,h,.035,line);s.box(cx,0,.09,D,0,1,'#d3d1be')
        else:
            m.top(Point(*s.pt(cx,0)).buffer(min(D*.17,9)).boundary.buffer(.11),h+.05,line)
            for side in (-1,1):
                for zz in (-D*.26,D*.26):s.box(cx+side*L*.41,zz,L*.18,.15,h,.035,line)
                s.box(cx+side*L*.32,0,.15,D*.52,h,.035,line)
                if not basket:
                    for zz in (-3.2,3.2):s.box(cx+side*L*.5,zz,.13,.13,h,2.2,line)
                    s.box(cx+side*L*.5,0,.15,6.53,h+2.2,.14,line)
    if typ=='soccer':
        for i in range(10):
            if i%2==0:m.top(rect(*s.pt((i-4.5)*w/10,0),w/10,d,a).intersection(g),y+.012,'#83a17a')
        field(0,w*.94,d*.94)
    elif typ in ['basketball','tennis']:
        n=max(1,round(w/(17 if typ=='basketball' else 15))) if w>d*1.8 and d>22 else 1
        for j in range(n):field((j+.5-n/2)*w/n,w/n*.90,d*.88,typ=='tennis',typ=='basketball')

def build(key,title,source=BASE,landmark=special):
    data=json.loads((source/(key+'-map.json')).read_text());fs=data['features'];r=random.Random(882 if key=='sp' else 205)
    gl=GLB(title);root=gl.node(title,extras={'mapOriginWGS84':data['origin'],'units':'metres','north':'-Z'})
    layers={s:gl.node(s,root) for s in ['地形与铺装','建筑','水系','运动场地','树木','校园设施']}
    def emit(name,m,layer,extra=None):
        idx=gl.mesh(name,m)
        if idx is not None:return gl.node(name,layers[layer],mesh=idx,extras=extra or {})
    def geom(f):return shape(f['g'])
    ground=unary_union([geom(f) for f in fs if f["k"]=="base"]);terrain=Mesh();terrain.solid(ground,-9,8.85,'#b8ad93','lawn',bottom=True)
    terrain.solid(ground,-2.1,1.8,'#97a17e','lawn')
    emit('校界与地形剖面',terrain,'地形与铺装');surfaces=Mesh();waters=Mesh();fields=Mesh();roads=Mesh();hards=[];blist=[];trees=[];cherries=[];edgepoints=[];lake=[];paths=[]
    for f in fs:
        k=f['k']
        if k in ['base','tree','statue']:continue
        g=geom(f);t=f.get('t',{});i=f['id']
        if k=='building':
            if g.geom_type!='Polygon' or g.area<1:continue
            blist.append((f,g));hards.append(g.buffer(2))
        if k=='green':surfaces.top(g,-.04,'garden' if i[-1] in '01234' else 'meadow')
        if k=='plaza':surfaces.top(g,.06,'paving');hards.append(g)
        if k=='sport':
            sport(fields,g,t,i);hards.append(g.buffer(1.4))
        if k in ['water','stream']:
            gp=g if g.geom_type=='Polygon' else g.buffer(3.2 if key=='sp' else 4.3,quad_segs=3)
            lake.append(gp)
        if k=='road':
            if g.geom_type!='LineString':continue
            w=width(t);path=w<4.5;bridge=t.get('bridge') in ['yes','viaduct'];y=(.96 if bridge else .16 if path else .13)
            paths.append((g,w,bridge))
            pad=g.buffer(w/2+.6,quad_segs=2);hards.append(pad.buffer(.65))
            roads.top(pad,y-.025,'#d5ceba');roads.top(g.buffer(w/2,quad_segs=2),y,'paving' if path else 'asphalt')
            if bridge:
                for side in (-1,1):
                    rail=g.offset_curve(side*w*.5)
                    roads.solid(rail.buffer(.13),y,.8,'#c5c5b5')
            if not path and g.length>15:
                for dist in range(7,int(g.length)-4,18):
                    if w>=7:
                        seg=LineString([g.interpolate(dist).coords[0],g.interpolate(dist+3).coords[0]])
                        roads.top(seg.buffer(.09,cap_style='flat'),y+.032,'#e0d9bd')
                for side in (-1,1):
                    line=g.offset_curve(side*(w/2+2.6))
                    if line.geom_type=='LineString':
                        for n in range(5,int(line.length),14 if key=='sp' else 16):
                            pt=line.interpolate(n)
                            if '樱花' in f['n']:cherries.append(pt)
                            elif r.random()<.76:edgepoints.append(pt)
            if '樱花' in f['n'] and path:
                for side in (-1,1):
                    line=g.offset_curve(side*(w/2+2.4))
                    for n in range(3,int(line.length),8):cherries.append(line.interpolate(n))
    water=unary_union(lake).intersection(ground) if lake else Polygon()
    waters.top(water.buffer(1.8).intersection(ground),.018,'#bfba99');waters.top(water,.055,'lake')
    waters.top(water.boundary.buffer(.22).intersection(water),.059,'#94a99c')
    hards.append(water.buffer(2));emit('河岸、湖面与风纹',waters,'水系');emit('草坪与广场',surfaces,'地形与铺装');emit('道路、步道与桥面',roads,'地形与铺装');emit('场地与球场标线',fields,'运动场地')
    shadows=Mesh()
    for f,g in blist:
        mesh=Mesh();t=f.get('t',{});i=f['id'];name=f['n'] or '建筑 '+i
        refined=landmark(mesh,f,g)
        if not refined:
            small=g.area<110;dorm=any(v in name for v in ['宿舍','公寓','友园','朋园','西南','西北']) or t.get('building') in ['residential','apartments','dormitory']
            level=int(float(t.get('building:levels','0').split(';')[0] or 0))
            if not level:level=1 if small else 6 if dorm else 2 if g.area<400 else 4 if key=='sp' else 5
            raw=re.match(r'[\d.]+',t.get('height',''));h=float(raw.group()) if raw else level*(3.25 if dorm else 3.65)
            fac='dorm' if dorm else (['stone','brick','white','stone'] if key=='sp' else ['white','slate','stone','white'])[int(i)%4]
            mesh.solid(g,.15,h,fac,'roof',step=3.1 if dorm else 3.85,floor=h/level)
            roof=g.buffer(-.65,join_style='mitre')
            if not roof.is_empty:
                mesh.solid(g.difference(roof),h+.15,.45,'#cecaba')
                cx,cz,w,d,a=frame(g);hut=rect(cx,cz,min(w*.37,13),min(d*.36,7),a).intersection(roof)
                if h>6 and not hut.is_empty:mesh.solid(hut,h+.15,1.45,'#b4b4a8','#c9c7b8')
        shadows.top(g.buffer(1.3,quad_segs=2),.103,'#a4a68b')
        emit(name,mesh,'建筑',{'osmId':i,'detail':'地标单独造型' if refined else '地图轮廓体块','sourceTags':t})
    emit('墙基与散水',shadows,'地形与铺装')
    if key=='sp':
        p=next(f['p'] for f in fs if f['k']=='statue');m=Mesh();s=Local(m,*p,-1.14)
        s.box(0,0,9.4,8.2,.2,.65,'#a8a393');s.box(0,0,5.2,4.5,.85,3.2,'#a28b7c');s.box(0,0,4.3,3.9,4.05,.4,'#d0c9bb')
        # The sculptural figure is an approximate silhouette with a raised right arm.
        s.slab([(-1.13,.65),(1,.7),(.97,-.66),(-1.1,-.68)],4.45,2.5,'#ddd8c6')
        s.box(0,0,1.72,1.2,6.95,2.4,'#dfdaca');s.box(-.26,0,.8,.79,9.35,.95,'#e1dccd')
        for j in range(5):s.box(-.96-j*.30,0,.48,.52,8.55+j*.24,.53,'#dfdac9')
        emit('毛泽东像 · 轮廓示意',m,'校园设施')
    if key=='sp':
        gate=Mesh();axis=LineString([(327,48),(458,106)])
        gate.top(axis.buffer(4.05,cap_style='flat'),.153,'paving')
        treeLane=LineString([(340,54),(449,102)])
        for sign in (-1,1):
            curb=treeLane.offset_curve(sign*6.7);gate.top(curb.buffer(1.25),.148,'garden')
        emit('老校门步道与树池',gate,'地形与铺装')
    blocked=prep(unary_union(hards));within=prep(ground.buffer(-2));occupied=set()
    def plant(pt,kind,force=False):
        if not within.contains(pt) or blocked.contains(pt):return
        if key=='sp' and pt.distance(Point(461,107))<17:return
        if key=='jd' and pt.distance(Point(104,-162))<27:return
        k=(round(pt.x/4),round(pt.y/4))
        if k in occupied:return
        occupied.add(k);trees.append((pt.x,pt.y,kind))
    for p in cherries:plant(p,'flower')
    if key=='sp':
        axis=LineString([(332,49),(449,103)])
        for side in [-1,1]:
            line=axis.offset_curve(side*9)
            for along in range(0,int(line.length),9):plant(line.interpolate(along),'green')
    for p in edgepoints:plant(p,'pine' if r.random()<.12 else 'green')
    x0,z0,x1,z1=ground.bounds
    for _ in range(min(8500,round(ground.area/270))):
        x,z=r.uniform(x0,x1),r.uniform(z0,z1)
        # Leave the entrance axis, open quads and important facades readable.
        if key=='sp' and 218<x<470 and abs(z-(x-230)*.45)<34:continue
        plant(Point(x,z),'pine' if r.random()<.17 else 'green')
    templates={}
    for j,(x,z,kind) in enumerate(trees):
        variant=j%3;tag=(kind,variant)
        if tag not in templates:templates[tag]=gl.mesh(kind+str(variant),tree_mesh(variant+34,kind))
        scale=r.uniform(.83,1.38);angle=r.random()*math.tau
        gl.node({'green':'乔木','pine':'常绿树','flower':'樱花'}[kind],layers['树木'],translation=[x,.2,z],rotation=[0,math.sin(angle/2),0,math.cos(angle/2)],scale=[scale,scale*r.uniform(.92,1.12),scale],mesh=templates[tag])
    # Roadside lamps are shared mesh instances in the editable file.
    lamp=Mesh();lamp.solid(rect(0,0,.22,.22),0,4.3,'#727970');lamp.solid(rect(.33,0,.82,.14),4.22,.14,'#727970');lamp.solid(rect(.67,0,.58,.32),4.26,.13,'#e3dbbd');idx=gl.mesh('路灯',lamp)
    for j,p in enumerate(edgepoints[::7]):
        pp=Point(p.x+1.4,p.y+1.4)
        if within.contains(pp) and not blocked.contains(pp):gl.node('步道路灯',layers['校园设施'],mesh=idx,translation=[pp.x,.14,pp.y])
    furnish(gl,layers['校园设施'],key,paths,ground,water,[g for _,g in blist])
    add_context(gl,root,source,key)
    dest=source.parent/'模型'/(title+'.glb');gl.save(dest)
    print(title,len(blist),'建筑 /',len(trees),'树木 /',len(cherries),'candidate cherries /',sum(k=='flower' for x,z,k in trees),'cherry trees /',round(dest.stat().st_size/1048576,2),'MiB')

if __name__=='__main__':
    for k,title in [('sp','四平路校区'),('jd','嘉定校区')]:build(k,title)
