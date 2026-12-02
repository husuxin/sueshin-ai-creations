"""Exterior building footprints and roads for the ground-level campus views.

Extraction: 街区.py path/to/map.json out.json snapshot1.osm [snapshot2.osm ...]
Coordinates use the same local metric frame as the campus GLB. Query extents are
recorded in the reduced ODbL data file. No inferred height is labelled as surveyed.
"""
import json,math,re,sys
from pathlib import Path
from xml.etree import ElementTree
from shapely import make_valid
from shapely.geometry import LineString,Polygon,shape
from shapely.ops import unary_union,polygonize

def extract(campus,out,snapshots):
    data=json.loads(Path(campus).read_text());lon,lat=data['origin']
    campus_polygon=unary_union([shape(f['g']) for f in data['features'] if f['k']=='base'])
    mask=campus_polygon.buffer(1250,quad_segs=3).difference(campus_polygon.buffer(.50))
    elements={};boxes=[]
    for p in snapshots:
        tree=ElementTree.parse(p).getroot()
        boxes.append(tree.find('bounds').attrib)
        for e in tree:
            if 'id' in e.attrib:elements[(e.tag,e.get('id'))]=e
    nodes={i:((float(e.get('lon'))-lon)*111319.49*math.cos(math.radians(lat)),(lat-float(e.get('lat')))*110900)
           for (tag,i),e in elements.items() if tag=='node'}
    def line(w):return [nodes[d.get('ref')] for d in w.findall('nd') if d.get('ref') in nodes]
    result=[];owned=set()
    def serialize(poly):
        coords=poly.geoms if hasattr(poly,'geoms') else [poly]
        for obj in coords:
            if obj.geom_type=='Polygon' and obj.area>8:
                yield [[[round(x,1),round(y,1)] for x,y in r.coords] for r in [obj.exterior,*obj.interiors]]
            if obj.geom_type=='LineString' and obj.length>3:
                yield [[round(x,1),round(y,1)] for x,y in obj.coords]
    for (tag,key),e in sorted(elements.items(),key=lambda item:item[0][0]!='relation'):
        if tag=='node' or (tag=='way' and key in owned):continue
        attrs={t.get('k'):t.get('v') for t in e.findall('tag')}
        if attrs.get('building') and attrs['building'] not in ('no','construction'):kind='building'
        elif attrs.get('natural')=='water' or attrs.get('waterway')=='riverbank':kind='water'
        elif attrs.get('waterway') in ('river','canal','stream'):kind='channel'
        elif attrs.get('landuse') in ('grass','meadow','forest','orchard','recreation_ground') or attrs.get('leisure') in ('garden','park'):kind='green'
        elif attrs.get('highway') in ('primary','secondary','tertiary','residential','unclassified','service','pedestrian','footway','cycleway','motorway','trunk','living_street') and attrs.get('tunnel') not in ('yes','building_passage'):kind='road'
        else:continue
        if tag=='relation':
            if attrs.get('type')!='multipolygon':continue
            members=e.findall('member')
            def rings(role):
                lines=[line(elements[('way',m.get('ref'))]) for m in members if m.get('role')==role and ('way',m.get('ref')) in elements]
                return unary_union(list(polygonize([l for l in lines if len(l)>1])))
            g=rings('outer').difference(rings('inner'))
            if not g.is_empty:owned.update(m.get('ref') for m in members)
        else:
            pts=line(e)
            if len(pts)<2:continue
            if kind in ('road','channel'):g=LineString(pts)
            elif len(pts)>3 and pts[0]==pts[-1]:g=make_valid(Polygon(pts))
            else:continue
        if g.is_empty or not g.intersects(mask):continue
        if kind=='building' and not mask.covers(g.representative_point()):continue
        g=g.intersection(mask).simplify(.50,preserve_topology=True)
        attrs={k:attrs[k] for k in ('building','building:levels','height','highway','lanes','width') if k in attrs}
        for coords in serialize(g):
            result.append([kind,key,attrs,coords])
    Path(out).write_text(json.dumps(dict(source='© OpenStreetMap contributors, ODbL 1.0',bounds=boxes,features=result),ensure_ascii=False,separators=(',',':')))
    from collections import Counter
    print(out,Counter(row[0] for row in result))

def number(v):
    m=re.match(r'^\d+(?:\.\d+)?',v or '')
    return float(m.group()) if m else 0

def add_context(gl,root,src,site):
    from 几何 import Mesh
    p=src/(site+'-context.json')
    if not p.exists():return
    group=gl.node('周边街区',root,extras={'source':'© OpenStreetMap contributors','scope':'校外街景衬景','height':'有标注时使用原高度，其余为估算'})
    walls,ground,lanes=Mesh(),Mesh(),Mesh()
    width={'trunk':21,'motorway':23,'primary':17,'secondary':13,'tertiary':10,'residential':7,'footway':2.5,'cycleway':3,'service':4.4}
    for k,key,t,c in json.loads(p.read_text())['features']:
        if k in ('road','channel'):
            if not c or not isinstance(c[0][0],(int,float)):continue
            line=LineString(c)
            w=number(t.get('width')) or (width.get(t.get('highway'),6) if k=='road' else 9)
            w=min(50,max(1,w));surf=line.buffer(w*.5,quad_segs=2,cap_style='flat')
            if k=='channel':ground.top(surf,-.07,'lake');continue
            ground.top(surf,-.03,'paving' if w<=3.6 else 'asphalt')
            if w>=10:
                for dist in range(4,int(line.length)-4,16):
                    dash=LineString([line.interpolate(dist).coords[0],line.interpolate(dist+4).coords[0]])
                    lanes.top(dash.buffer(.11,cap_style='flat'),.005,'#c6c2ac')
            continue
        if not c or not isinstance(c[0][0],list):continue
        poly=Polygon(c[0],c[1:])
        if not poly.is_valid:poly=make_valid(poly)
        if k!='building':
            ground.top(poly,-.10,'meadow' if k=='green' else 'lake');continue
        use=t.get('building','');v=int(key)%17
        storeys=number(t.get('building:levels'))
        if not storeys:
            if use in ('shed','garage','roof','garages','hut') or poly.area<90:storeys=1
            elif use in ('warehouse','industrial','hangar'):storeys=2
            elif use in ('residential','apartments','hotel'):storeys=5+(v%5)
            elif use in ('house','detached','terrace'):storeys=2+(v%2)
            else:storeys=3+(v%4) if poly.area>550 else 2+(v%3)
        h=number(t.get('height')) or (3.18 if use in ('residential','apartments') else 3.48)*storeys
        mat=('stone','slate','brick','white','white')[v%5]
        walls.solid(poly,-.16,h,mat,('#b6b5ab','#afa69c','#aaa99e')[v%3],step=3.55,floor=3.45)
    for name,mesh in [('街区建筑',walls),('校外道路、河道与绿地',ground),('车道线',lanes)]:
        idx=gl.mesh(name,mesh)
        if idx is not None:gl.node(name,group,mesh=idx)

if __name__=='__main__':extract(sys.argv[1],sys.argv[2],sys.argv[3:])
