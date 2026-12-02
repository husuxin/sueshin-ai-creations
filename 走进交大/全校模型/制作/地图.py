"""Convert two OpenStreetMap API snapshots (xh.osm / mh.osm) to clipped metric geometry."""
import json, math, sys
from pathlib import Path
import xml.etree.ElementTree as ET
from shapely.geometry import Polygon, LineString, Point, mapping
from shapely.ops import polygonize, unary_union
from shapely import make_valid

def tags(e):
    return {a.get('k'):a.get('v') for a in e.findall('tag')}

def extract(key, origin, area_id):
    root=ET.parse(Path(sys.argv[1])/(key+'.osm'))
    sx=111319.49*math.cos(math.radians(origin[1]))
    nodes={n.get('id'):(round((float(n.get('lon'))-origin[0])*sx,2), round((origin[1]-float(n.get('lat')))*110900,2)) for n in root.findall('node')}
    ways={w.get('id'):w for w in root.findall('way')}
    rels={r.get('id'):r for r in root.findall('relation')}
    def coords(w): return [nodes[n.get('ref')] for n in w.findall('nd')]
    def relation(r):
        def rings(role):
            lines=[LineString(coords(ways[m.get('ref')])) for m in r.findall('member') if m.get('role')==role and m.get('ref') in ways]
            return unary_union(list(polygonize(lines)))
        return rings('outer').difference(rings('inner'))
    boundary=relation(rels[area_id]) if area_id in rels else Polygon(coords(ways[area_id]))
    if key=='mh':boundary=boundary.union(Polygon(coords(ways['1052063823'])))
    features=[]
    def save(kind, identifier, name, geo, **fields):
        if geo.is_empty: return
        for part in getattr(geo,'geoms',[geo]):
            if part.geom_type not in ('Polygon','LineString'):continue
            features.append(dict(k=kind,id=identifier,n=name,g=mapping(part),**fields))
    for part in sorted(getattr(boundary,'geoms',[boundary]),key=lambda g:-g.area):save('base',area_id,'校区范围',part)
    owned=set()
    def classify(t,i,closed):
        if t.get('building') not in (None,'no'):return 'building'
        if t.get('natural')=='water' or t.get('waterway')=='riverbank':return 'water'
        if t.get('waterway') in ('canal','river','stream','ditch'):return 'stream'
        if t.get('leisure') in ('pitch','track','swimming_pool'):return 'sport'
        if t.get('place')=='square' or t.get('area:highway') or t.get('highway')=='pedestrian' and closed:return 'plaza'
        if t.get('highway') and t.get('tunnel')!='yes' and t.get('highway') not in ('proposed','construction','elevator'):return 'road'
        if t.get('leisure') in ('park','garden') or t.get('landuse') in ('grass','forest','meadow','flowerbed','recreation_ground') or t.get('natural') in ('grassland','wood','scrub'):return 'green'
    for i,e in list(rels.items())+list(ways.items()):
        if i in owned or i==area_id:continue
        t=tags(e);rel=e.tag=='relation'
        c=[] if rel else coords(e)
        closed=rel or len(c)>2 and c[0]==c[-1]
        k=classify(t,i,closed)
        if not k:continue
        if rel:
            if t.get('type')!='multipolygon':continue
            g=relation(e)
            owned.update(m.get('ref') for m in e.findall('member') if m.get('role') in ('outer','inner'))
        elif closed and k not in ('road','stream'):
            g=make_valid(Polygon(c))
        else:
            if k not in ('road','stream','sport'):continue
            g=LineString(c)
        if not boundary.intersects(g):continue
        if k=='building' and not boundary.buffer(1).covers(g.representative_point()):continue
        g=g.intersection(boundary)
        keep=('building','building:levels','height','highway','width','bridge','leisure','sport','waterway','landuse','natural','surface','layer')
        save(k,i,t.get('name',''),g,t={a:t[a] for a in keep if a in t})
    for n in root.findall('node'):
        t=tags(n)
        if t.get('natural')=='tree' or '毛泽东' in t.get('name','') or '主席像' in t.get('name',''):
            p=nodes[n.get('id')]
            if boundary.covers(Point(p)):features.append(dict(k='tree' if t.get('natural')=='tree' else 'statue',id=n.get('id'),n=t.get('name',''),p=p))
    out=Path(__file__).parent/(key+'-map.json')
    out.write_text(json.dumps({'origin':origin,'features':features},ensure_ascii=False,separators=(',',':')))
    from collections import Counter
    print(key,Counter(f['k'] for f in features))
extract('xh',(121.428,31.201),'144183801')
extract('mh',(121.432,31.027),'288249651')
