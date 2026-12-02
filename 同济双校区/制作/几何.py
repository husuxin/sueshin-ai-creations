"""Static glTF 2.0 mesh writer. Coordinates are metres, +X east, +Y up, -Z north."""
import io, json, math, struct
from collections import defaultdict
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from 近景材质 import FACADES,SURFACES,GRASSES,surface,facade_layers,grass_layers
from 材质 import TILES,tile,foliage
from shapely import constrained_delaunay_triangles
from shapely.geometry import Polygon, Point, LineString
from shapely.geometry.polygon import orient
from shapely.affinity import rotate,translate

def parts(g):
    if g.is_empty:return
    if g.geom_type=='Polygon':yield orient(g,sign=1)
    elif hasattr(g,'geoms'):
        for v in g.geoms:yield from parts(v)

def rect(x,z,w,d,a=0):
    p=Polygon([(-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)])
    return translate(rotate(p,a,origin=(0,0),use_radians=True),x,z)

def frame(p):
    b=list(p.minimum_rotated_rectangle.exterior.coords)
    segments=[(math.dist(u,v),u,v) for u,v in zip(b,b[1:])]
    w,u,v=max(segments,key=lambda s:s[0]);d=min(s[0] for s in segments);c=p.minimum_rotated_rectangle.centroid
    a=math.atan2(v[1]-u[1],v[0]-u[0])%math.pi
    return c.x,c.y,w,d,a

def facade(style):
    wall,glass,light={'brick':('#aa7667','#4d6671','#d7b79a'),'stone':('#d7caba','#617781','#e8dcca'),'white':('#e2ddcc','#627a81','#e9e4d5'),'slate':('#a5aaa5','#526974','#d9d9c8'),'glass':('#58768b','#597e99','#b9cbd0'),'pink':('#d7aea1','#65757d','#ddc3b4'),'dorm':('#c6ac97','#657780','#e3d4b9'),'shop':('#a9aca4','#748b88','#cdd3c3')}[style]
    im=Image.new('RGB',(128,128),wall);d=ImageDraw.Draw(im)
    if style=='glass':
        for y in range(128):
            c=np.array(tuple(bytes.fromhex(glass[1:])))
            d.line((0,y,127,y),fill=tuple((c*(1.10-y*.0015)).astype(int)))
        for x in [0,63,126]:d.rectangle((x,0,x+2,127),fill=light)
        d.rectangle((0,91,127,94),fill='#435962');d.rectangle((0,113,127,127),fill='#596c76')
    else:
        if style=='brick':
            for y in range(0,128,5):
                d.line((0,y,127,y),fill='#a17365')
                for x in range((y//5%2)*8,128,16):d.line((x,y,x,y+5),fill='#9f7365')
        x0,x1=(24,104) if style in ('pink','brick') else (11,117)
        d.rectangle((x0-3,21,x1+3,92),fill=light);d.rectangle((x0,23,x1,89),fill='#4c5d61')
        d.rectangle((x0+3,26,x1-3,85),fill=glass);d.rectangle((x0+5,27,58,43),fill='#98aaa9')
        d.line((64,24,64,89),fill=light,width=3);d.line((x0,45,x1,45),fill=light,width=2)
        d.rectangle((x0-6,90,x1+5,94),fill=light)
        if style=='dorm':
            d.rectangle((3,81,125,101),fill='#b5aaa0');d.line((3,78,125,78),fill='#747a75',width=3)
            for x in range(5,123,9):d.line((x,78,x,87),fill='#86877c')
        d.rectangle((0,121,127,124),fill=light)
    return im

def tangent_frames(positions,normals,uv):
    """Flat triangle tangents with stable orthogonal fallback at collapsed UV edges."""
    p=np.asarray(positions,dtype=float).reshape(-1,3,3)
    tex=np.asarray(uv,dtype=float).reshape(-1,3,2)
    n=np.asarray(normals,dtype=float)[::3]
    a,b=p[:,1]-p[:,0],p[:,2]-p[:,0]
    dq,ds=tex[:,1]-tex[:,0],tex[:,2]-tex[:,0]
    det=dq[:,0]*ds[:,1]-dq[:,1]*ds[:,0]
    divisor=np.where(abs(det)>1e-9,det,1)[:,None]
    t=(a*ds[:,1,None]-b*dq[:,1,None])/divisor
    bit=(b*dq[:,0,None]-a*ds[:,0,None])/divisor
    t-=n*np.sum(t*n,axis=1)[:,None]
    bad=np.linalg.norm(t,axis=1)<1e-8
    axes=np.eye(3)[np.argmin(abs(n[bad]),axis=1)]
    t[bad]=np.cross(n[bad],axes)
    t/=np.linalg.norm(t,axis=1)[:,None]
    hand=np.where(np.sum(np.cross(n,t)*bit,axis=1)<0,-1,1)
    return np.column_stack((t,hand)).repeat(3,axis=0)

class GLB:
    def __init__(self,title):
        self.bin=bytearray();self.doc=dict(asset=dict(version='2.0',generator='同济双校区 / 校园建筑模型',copyright='Map data © OpenStreetMap contributors, ODbL 1.0'),scene=0,scenes=[dict(name=title,nodes=[])],nodes=[],meshes=[],materials=[],accessors=[],bufferViews=[],images=[],textures=[],samplers=[dict(magFilter=9729,minFilter=9987,wrapS=10497,wrapT=10497)])
        self.mats={}
    def view(self,data):
        self.bin.extend(bytes((-len(self.bin))%4));start=len(self.bin);self.bin.extend(data)
        arr=self.doc['bufferViews'];arr.append(dict(buffer=0,byteOffset=start,byteLength=len(data)));return len(arr)-1
    def accessor(self,data,kind):
        a=np.asarray(data,dtype='<f4'); entry=dict(bufferView=self.view(a.tobytes()),componentType=5126,count=len(a),type=kind)
        self.doc['bufferViews'][entry['bufferView']]['target']=34962
        if kind=='VEC3':entry.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
        arr=self.doc['accessors'];arr.append(entry);return len(arr)-1
    def texture(self,name,image,format='JPEG'):
        out=io.BytesIO()
        if format=='JPEG':image.save(out,format=format,quality=92,subsampling=0)
        else:image.save(out,format=format)
        idx=len(self.doc['images'])
        self.doc['images'].append(dict(name=name,mimeType='image/'+format.lower(),bufferView=self.view(out.getvalue())))
        self.doc['textures'].append(dict(sampler=0,source=idx))
        return dict(index=idx)
    def material(self,name):
        if name in self.mats:return self.mats[name]
        pbr=dict(metallicFactor=0,roughnessFactor=.84)
        normal=None
        if name=='clearpane':
            pbr.update(baseColorFactor=[.60,.77,.79,.29],metallicFactor=.08,roughnessFactor=.19)
        elif name=='tower-glass':
            pbr.update(baseColorFactor=[.25,.36,.40,.43],metallicFactor=.40,roughnessFactor=.19)
        elif name in GRASSES:
            color,nmap,orm=grass_layers(name)
            if not hasattr(self,'turf_maps'):
                self.turf_maps=(self.texture('实测草地 法线',nmap),self.texture('实测草地 ARM',orm))
            ntex,rtex=self.turf_maps
            normal=dict(ntex,scale=.62)
            pbr.update(baseColorTexture=self.texture(name,color),metallicFactor=1,roughnessFactor=1,metallicRoughnessTexture=rtex)
        elif name in SURFACES or name in FACADES:
            if name in SURFACES:color,nmap,orm=surface(name)
            else:
                buf=io.BytesIO();facade(name).save(buf,'PNG')
                color,nmap,orm=facade_layers(name,buf.getvalue())
            pbr.update(baseColorTexture=self.texture(name,color),metallicFactor=1,roughnessFactor=1,
                       metallicRoughnessTexture=self.texture(name+' roughness-metallic',orm))
            normal=self.texture(name+' normal',nmap)
        elif name[0]=='#':
            rgb=[int(name[i:i+2],16)/255 for i in (1,3,5)]
            pbr['baseColorFactor']=[((v+.055)/1.055)**2.4 if v>.04045 else v/12.92 for v in rgb]+[1]
        else:
            if name in TILES:im=tile(name)
            elif name.startswith('leaf-'):im=foliage(name)
            elif name.startswith('字'):
                title=name[1:];im=Image.new('RGB',(768,128),'#99978c');dr=ImageDraw.Draw(im);font=ImageFont.truetype('/System/Library/Fonts/STHeiti Medium.ttc',82);dr.text((384,61),'  '.join(title),font=font,anchor='mm',fill='#fff0ca')
            else:im=facade(name)
            pbr['baseColorTexture']=self.texture(name,im,'PNG')
        arr=self.doc['materials'];idx=len(arr);arr.append(dict(name=name,pbrMetallicRoughness=pbr,doubleSided=True));
        if normal:arr[idx]['normalTexture']=normal
        if name in ('clearpane','tower-glass'):arr[idx]['alphaMode']='BLEND'
        if name in GRASSES:arr[idx]['occlusionTexture']=dict(self.turf_maps[1],strength=.5)
        if name.startswith('leaf-'):arr[idx].update(alphaMode='MASK',alphaCutoff=.36)
        self.mats[name]=idx;return idx
    def node(self,name,parent=None,**kw):
        a=self.doc['nodes'];idx=len(a);a.append(dict(name=name,**kw))
        if parent is None:self.doc['scenes'][0]['nodes'].append(idx)
        else:a[parent].setdefault('children',[]).append(idx)
        return idx
    def mesh(self,name,shape):
        prims=[];flat_p=[];flat_n=[];flat_c=[]
        for mat,(positions,normals,uv) in shape.items():
            if mat.startswith('#'):
                rgb=[int(mat[i:i+2],16)/255 for i in (1,3,5)]
                linear=tuple(((v+.055)/1.055)**2.4 if v>.04045 else v/12.92 for v in rgb)
                flat_p.extend(positions);flat_n.extend(normals);flat_c.extend([linear]*len(positions));continue
            if not positions:continue
            attrs=dict(POSITION=self.accessor(positions,'VEC3'),NORMAL=self.accessor(normals,'VEC3'))
            if not mat.startswith('#'):attrs['TEXCOORD_0']=self.accessor(uv,'VEC2')
            if mat in SURFACES or mat in FACADES or mat in GRASSES:
                attrs['TANGENT']=self.accessor(tangent_frames(positions,normals,uv),'VEC4')
            prims.append(dict(attributes=attrs,material=self.material(mat)))
        if flat_p:
            attrs=dict(POSITION=self.accessor(flat_p,'VEC3'),NORMAL=self.accessor(flat_n,'VEC3'),COLOR_0=self.accessor(flat_c,'VEC3'))
            prims.append(dict(attributes=attrs,material=self.material('#ffffff')))
        if not prims:return None
        a=self.doc['meshes'];a.append(dict(name=name,primitives=prims));return len(a)-1
    def save(self,file):
        self.bin.extend(bytes((-len(self.bin))%4));self.doc['buffers']=[dict(byteLength=len(self.bin))]
        raw=json.dumps(self.doc,ensure_ascii=False,separators=(',',':')).encode();raw+=b' '*((-len(raw))%4)
        Path(file).write_bytes(struct.pack('<4sII',b'glTF',2,28+len(raw)+len(self.bin))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(self.bin),b'BIN\0')+self.bin)

class Mesh(defaultdict):
    def __init__(self):super().__init__(lambda:([],[],[]))
    def tri(self,mat,a,b,c,uv=((0,0),(1,0),(1,1))):
        ux,uy,uz=(b[i]-a[i] for i in range(3));vx,vy,vz=(c[i]-a[i] for i in range(3));n=(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx);l=math.sqrt(sum(t*t for t in n))
        if l<.00001:return
        if mat in SURFACES:
            sx,sy=SURFACES[mat][4]
            if abs(n[1])/l>.68:uv=[(v[0]/sx,v[2]/sy) for v in (a,b,c)]
            else:
                tangent=math.hypot(n[0],n[2])
                uv=[((v[0]*n[2]-v[2]*n[0])/tangent/sx,-v[1]/sy) for v in (a,b,c)]
        vs,ns,ts=self[mat];vs.extend((a,b,c));ns.extend([tuple(t/l for t in n)]*3);ts.extend(uv)
    def quad(self,mat,a,b,c,d,uv=((0,0),(1,0),(1,1),(0,1))):
        self.tri(mat,a,b,c,uv[:3]);self.tri(mat,a,c,d,(uv[0],uv[2],uv[3]))
    def top(self,p,y,mat):
        for poly in parts(p):
            for t in constrained_delaunay_triangles(poly).geoms:
                a,b,c=list(t.exterior.coords)[:3]
                if (b[0]-a[0])*(c[1]-a[1])>(b[1]-a[1])*(c[0]-a[0]):b,c=c,b
                uv=[(x/TILES[mat][1],z/TILES[mat][1]) for x,z in [a,b,c]] if mat in TILES else ((0,0),(1,0),(1,1))
                self.tri(mat,(a[0],y,a[1]),(b[0],y,b[1]),(c[0],y,c[1]),uv)
    def solid(self,p,y,h,wall,roof=None,step=4,floor=3.7,bottom=False):
        for poly in parts(p):
            self.top(poly,y+h,roof or wall)
            if bottom:
                for t in constrained_delaunay_triangles(poly).geoms:
                    a,b,c=list(orient(t,1).exterior.coords)[:3];self.tri(roof or wall,(a[0],y,a[1]),(b[0],y,b[1]),(c[0],y,c[1]))
            for ring in (poly.exterior,*poly.interiors):
                pts=list(ring.coords)
                for a,b in zip(pts,pts[1:]):
                    repeat=max(1,round(math.dist(a,b)/step));floors=max(1,round(h/floor))
                    self.quad(wall,(a[0],y,a[1]),(a[0],y+h,a[1]),(b[0],y+h,b[1]),(b[0],y,b[1]),((0,floors),(0,0),(repeat,0),(repeat,floors)))
