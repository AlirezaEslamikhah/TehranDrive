"""Prepare supplementary street-facing structures and curb edges.

Run python streetscape.py [directory containing tehran.json]. The input map
is ODbL. Keep both derived datasets attributed with the original map.
No fictional geometry is written to the extracted map.
"""
import json
from math import ceil, floor, hypot
from pathlib import Path
from random import Random
import sys

import shapely as sh
from shapely import LineString, Point, Polygon, STRtree

# The centre deck and the east and west approach roads are rendered separately.
FLYOVER={161072044,161072045,1436641690,682430207,684081256,688365789}
ARTERIAL={'primary','secondary','tertiary'}


def halfwidth(r):
    if r['lanes']:
        return min(6.9, r['lanes']*1.62+.45)
    if r['type'] in ARTERIAL:
        return 3.55 if r['one'] else 5.
    if r['type']=='service':
        return 2.25
    return 2.85 if r['one'] else 3.5


def ring(coords):
    return [[round(x,1),round(y,1)] for x,y in list(coords)[:-1]]


def curbs(roads):
    """Join pavement before extracting perimeters, leaving junctions open."""
    paving=sh.union_all([LineString(r['p']).buffer(halfwidth(r),quad_segs=6)
                        for r in roads if r['id'] not in FLYOVER])
    smooth=sh.set_precision(paving.simplify(.135),.1)
    result=[]
    for geometry in sh.get_parts(sh.orient_polygons(smooth)):
        result.append(ring(geometry.exterior.coords))
        for interior in geometry.interiors:
            if Polygon(interior).area>7 and not Polygon(interior).buffer(-.4).is_empty:
                result.append(ring(interior.coords))
    return result


def streetside(line,dist,width,sign,setback,depth):
    """Fit the long facade to a chord of the road, front edge first."""
    a=line.interpolate(max(0,dist-width*.5))
    b=line.interpolate(min(line.length,dist+width*.5))
    center=line.interpolate(dist)
    dx,dy=b.x-a.x,b.y-a.y
    length=hypot(dx,dy)
    if length<width*.88:
        return
    ux,uy=dx/length,dy/length
    nx,ny=-sign*uy,sign*ux
    rect=[(round(center.x+i*ux+j*nx,1),round(center.y+i*uy+j*ny,1))
          for i,j in ((-width/2,setback),(width/2,setback),
                      (width/2,setback+depth),(-width/2,setback+depth))]
    return Polygon(rect)


def buckets(poly):
    x0,y0,x1,y1=poly.bounds
    for i in range(floor(x0/30),1+floor(x1/30)):
        for j in range(floor(y0/30),1+floor(y1/30)):
            yield i,j


def infill(m):
    rng=Random(1405)
    streets=[LineString(r['p']).buffer(halfwidth(r)+2.1,quad_segs=6) for r in m['roads']]
    existing=[Polygon(r['p']) for r in m['buildings']+m['parks']]
    forecourts=[Point(p['x'],p['y']).buffer(16) for p in m['pois'] if p['type'] in ('fuel','parking')]
    obstacles=STRtree(streets+existing+forecourts)
    index={}
    result=[]
    # Main roads get first pick of viable frontage, then the alley network.
    roads=sorted(m['roads'],key=lambda r:(r['type'] not in ARTERIAL,-halfwidth(r)))
    for r in roads:
        line=LineString(r['p'])
        if line.length<8 or r['id'] in FLYOVER or r['type'].endswith('_link'):
            continue
        major=r['type'] in ARTERIAL
        for sign in (1,-1):
            start=rng.uniform(0,3)
            while line.length-start>=7:
                width=min(rng.uniform(13,25) if major else rng.uniform(10,20),line.length-start)
                setback=halfwidth(r)+rng.uniform(2.9,4.6)
                depth=rng.uniform(12,22)
                built=False
                for w,d in ((width,depth),(width*.83,depth*.67),(max(width*.53,7),8.5)):
                    if w<6.75:
                        continue
                    footprint=streetside(line,start+w/2,w,sign,setback,d)
                    if footprint is None:
                        continue
                    margin=footprint.buffer(.32,quad_segs=1)
                    if len(obstacles.query(margin,predicate='intersects')):
                        continue
                    cells=list(buckets(margin))
                    if any(margin.intersects(other) for c in cells for other in index.get(c,[])):
                        continue
                    for c in cells:
                        index.setdefault(c,[]).append(footprint)
                    storeys=rng.choices([2,3,4,5,6,7,8,10],
                        weights=([3,10,15,23,20,12,7,3] if major else [8,18,23,22,15,5,2,1]))[0]
                    result.append(dict(p=ring(footprint.exterior.coords),h=round(storeys*3.15+rng.uniform(.3,1.4),1)))
                    start+=w+rng.uniform(.6,2.0)
                    built=True
                    break
                if not built:
                    start+=4.8
    return result


def main(folder):
    m=json.loads((folder/'tehran.json').read_text(encoding='utf8'))
    for name,data in [('curbs',curbs(m['roads'])),('infill',infill(m))]:
        print(name,len(data))
        (folder/f'{name}.json').write_text(json.dumps(data,separators=(',',':')),encoding='utf8')


if __name__=='__main__':
    main(Path(sys.argv[1] if len(sys.argv)>1 else '.'))
