"""Build tehran.json from the public BBBike OpenStreetMap extract.

python -m pip install osmium shapely networkx
python prepare_map.py [path/to/Tehran.osm.pbf] [path/to/tehran.json]

Input © OpenStreetMap contributors, https://www.openstreetmap.org/copyright
The resulting adapted database is licensed under the ODbL 1.0.
"""
import hashlib
import json
import math
from pathlib import Path
import re
import sys
import urllib.request

import networkx as nx
import osmium as osm
from shapely.geometry import Point, Polygon, box

SOURCE = 'https://download.bbbike.org/osm/bbbike/Tehran/Tehran.osm.pbf'
ORIGIN = (51.41893, 35.71521)
BOUNDS = (-1100, -1160, 770, 1200)
XMIN, YMIN, XMAX, YMAX = BOUNDS
RECT = box(*BOUNDS)
# WGS84 tangent plane at the centre of the district, +X east, +Y south.
rad = math.pi / 180
phi = ORIGIN[1] * rad
f = 1 / 298.257223563
e2 = f * (2 - f)
q = 1 - e2 * math.sin(phi) ** 2
sx = 6378137 * rad * math.cos(phi) / math.sqrt(q)
sy = 6378137 * rad * (1 - e2) / q ** 1.5
ROAD_TYPES = {'trunk', 'primary', 'secondary', 'tertiary', 'unclassified',
              'living_street', 'residential', 'service'}
POI_TYPES = {'parking', 'fuel', 'cafe', 'bakery', 'books', 'supermarket', 'car',
             'car_repair', 'pharmacy', 'taxi', 'bus_stop', 'restaurant', 'hospital',
             'traffic_signals', 'arts_centre', 'theatre', 'cinema', 'university',
             'fast_food', 'library', 'greengrocer', 'convenience', 'subway_entrance'}


def project(lon, lat):
    return round((lon - ORIGIN[0]) * sx, 1), round((ORIGIN[1] - lat) * sy, 1)


def dedup(points):
    result = []
    for pt in points:
        if not result or result[-1] != pt:
            result.append(pt)
    return result


def clip_segments(points):
    """Clip endpoints without simplifying, noding or reordering OSM ways."""
    line = []
    for a,b in zip(points, points[1:]):
        t0,t1 = 0.,1.
        dx,dy = b[0]-a[0],b[1]-a[1]
        for d,dist in ((-dx,a[0]-XMIN),(dx,XMAX-a[0]),(-dy,a[1]-YMIN),(dy,YMAX-a[1])):
            if d==0:
                if dist<0:
                    t1 = -1.
            elif d < 0:
                t0 = max(t0, dist/d)
            else:
                t1 = min(t1, dist/d)
        if t0 >= t1:
            continue
        p0,p1 = [(round(a[0] + t*dx,1),round(a[1] + t*dy,1)) for t in (t0,t1)]
        if p0 == p1:
            continue
        if line and line[-1] != p0:
            yield line
            line=[]
        if not line:
            line.append(p0)
        line.append(p1)
    if line:
        yield line


def number(string):
    match = re.match(r'\s*(\d+(?:\.\d+)?)',string or '')
    return float(match[1]) if match else 0


def iter_features(src):
    fp = (osm.FileProcessor(str(src)).with_locations()
          .with_filter(osm.filter.EntityFilter(osm.osm.NODE | osm.osm.WAY))
          .with_filter(osm.filter.EmptyTagFilter()))
    for obj in fp:
        node = obj.is_node()
        if not node and (not obj.nodes or not obj.nodes[0].location.valid()):
            continue
        first = obj.location if node else obj.nodes[0].location
        # Include a generous margin to catch crossing roads and boundary buildings.
        if abs(first.lon-ORIGIN[0]) > .07 or abs(first.lat-ORIGIN[1]) > .07:
            continue
        if node:
            p=[project(first.lon,first.lat)]
        else:
            p=dedup(project(n.lon,n.lat) for n in obj.nodes if n.location.valid())
        if not p:
            continue
        xs,ys=zip(*p)
        if min(xs)>XMAX or max(xs)<XMIN or min(ys)>YMAX or max(ys)<YMIN:
            continue
        yield obj.id, dict(obj.tags), p


def main(src,out):
    if not src.exists():
        urllib.request.urlretrieve(SOURCE,src)
    roads,buildings,parks,pois=[],[],[],[]
    graph=nx.DiGraph()
    for oid,t,p in iter_features(src):
        name=t.get('name:fa') or t.get('name','')
        en=t.get('name:en','')
        hwy=t.get('highway','')
        if (hwy.removesuffix('_link') in ROAD_TYPES and len(p)>1
            and t.get('area')!='yes' and t.get('service') not in ('bus','parking_aisle','driveway')
            and t.get('motorcar',t.get('motor_vehicle',t.get('vehicle',t.get('access'))))
            not in ('private','no','permit','delivery','customers')):
            oneway=t.get('oneway','yes' if t.get('junction')=='roundabout' else 'no')
            if oneway in ('-1','reverse'):
                p.reverse()
            one=int(oneway in ('yes','1','true','-1','reverse'))
            for part in clip_segments(p):
                r=dict(p=part,name=name,en=en,type=hwy,one=one,lanes=int(number(t.get('lanes'))),
                       bridge=int(t.get('bridge','no')!='no'),id=oid)
                roads.append(r)
                graph.add_edges_from(zip(part,part[1:]))
                if not one:
                    graph.add_edges_from(zip(part[1:],part))
        polygon=None
        if len(p)>=4 and p[0]==p[-1]:
            polygon=Polygon(p)
            if not polygon.is_valid:
                polygon=polygon.buffer(0)
            if polygon.geom_type!='Polygon' or polygon.area<4 or not RECT.intersects(polygon):
                continue
            ring=list(polygon.exterior.coords)[:-1]
            if t.get('building') not in (None,'no','roof','canopy','carport','bridge','underground') and t.get('location')!='underground':
                height=number(t.get('height')) or number(t.get('building:levels'))*3.2
                b=dict(p=ring,h=round(height,1))
                if name:
                    b['name']=name
                buildings.append(b)
            if t.get('leisure') in ('park','garden') or t.get('landuse') in ('recreation_ground','village_green'):
                parks.append(dict(p=ring,name=name))
        kind = next((t.get(k) for k in ['amenity','shop','highway','railway'] if t.get(k) in POI_TYPES),None)
        if kind and (len(p)==1 or polygon is not None or kind=='bus_stop'):
            center=polygon.centroid if polygon is not None else Point(*p[0])
            if RECT.covers(center):
                poi=dict(x=round(center.x,1),y=round(center.y,1),name=name,type=kind)
                if en:
                    poi['en']=en
                pois.append(poi)
    # Keep the drivable connected component, including cul-de-sacs.
    component=max(nx.weakly_connected_components(graph),key=len)
    roads=[r for r in roads if r['p'][0] in component]
    main_cycle=max(nx.strongly_connected_components(graph),key=len)
    street_names={r['name'] for r in roads if main_cycle.intersection(r['p'])}
    for stem in ('ایرانشهر','سنایی','نجات','مطهری','طالقانی','کریم خان'):
        assert any(stem in n for n in street_names),stem
    assert any('هنرمندان' in p['name'] for p in parks)
    assert any('هنرمندان' in p['name'] and p['type']=='arts_centre' for p in pois)
    assert all(a!=b for r in roads for a,b in zip(r['p'],r['p'][1:]))
    data=dict(origin=ORIGIN,bounds=BOUNDS,roads=roads,buildings=buildings,parks=parks,pois=pois,
              attribution='© OpenStreetMap contributors | https://www.openstreetmap.org/copyright',
              license='https://opendatacommons.org/licenses/odbl/1-0/',source=SOURCE,
              sourceSHA256=hashlib.sha256(src.read_bytes()).hexdigest())
    out.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    print('ways',len(roads),'one way',sum(r['one'] for r in roads),'buildings',len(buildings),
          'parks',len(parks),'POIs',len(pois),'connected nodes',len(component),'roundtrip nodes',len(main_cycle))


if __name__=='__main__':
    main(Path(sys.argv[1] if len(sys.argv)>1 else 'Tehran.osm.pbf'),
         Path(sys.argv[2] if len(sys.argv)>2 else 'tehran.json'))
