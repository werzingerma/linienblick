"""Convert Bavarian LoD2 CityGML to local quarter-metre meshes."""
import sys, gzip, re, json
from pathlib import Path
sys.path.insert(0,'build/lib')
from pyproj import Transformer
import shapely as sh
from tiles import tiles
data=json.load(gzip.open('build/base.gz'))
area=sh.MultiLineString([r['track'] for r in data['routes'].values()]).buffer(1560)
sh.prepare(area)
geo=Transformer.from_crs(25832,4326,always_xy=True)
def project(e,n):
 lon,lat=geo.transform(e,n)
 return (lon-11.07)*72450,(49.45-lat)*111210
surface=re.compile(rb'<bldg:(Roof|Wall|Ground)Surface .*?</bldg:\1Surface>', re.S)
polygon=re.compile(rb'<gml:Polygon .*?</gml:Polygon>',re.S)
positions=re.compile(rb'<gml:posList>([^<]+)<')
out=[]
tilesUsed=[]
def convert(raw):
 ground=positions.search(raw)
 if not ground:return
 x,y,z=map(float,ground[1].split()[:3])
 px,pz=project(x,y)
 if not sh.contains_xy(area,px,pz):return
 faces=[]
 vertices={}
 for s in surface.finditer(raw):
  if s[1]==b'Ground':continue
  for p in polygon.finditer(s[0]):
   rings=[]
   for pos in positions.findall(p[0]):
    coords=list(map(float,pos.split()))
    ring=[]
    for i in range(0,len(coords)-3,3):
     pt=tuple(coords[i:i+3])
     ring.append(vertices.setdefault(pt,len(vertices)))
    if len(ring)>=3:rings.append(ring)
   if rings:faces.append([int(s[1]==b'Roof'),*rings])
 if not faces:return
 base=min(v[2] for v in vertices)
 if max(v[2] for v in vertices)-base<3.6:return
 x0,z0=round(px),round(pz)
 pts=[]
 for e,n,h in vertices:
  x,z=project(e,n)
  pts.extend((round((x-x0)*4),round((z-z0)*4),round((h-base)*4)))
 out.append([x0,z0,pts,faces])
for tile in tiles:
 file=Path('build/'+tile+'.gml')
 assert file.exists() and file.stat().st_size>50000,tile
 e,n=[int(s)*1000 for s in tile.split('_')]
 tilesUsed.append(sh.Polygon([project(e+i,n+j) for i,j in [(0,0),(2000,0),(2000,2000),(0,2000)]]))
 for b in file.read_bytes().split(b'<bldg:Building ')[1:]:convert(b)
 print(tile,len(out),flush=True)
coverage=sh.union_all(tilesUsed)
sh.prepare(coverage)
def outside(a):
 return not sh.contains_xy(coverage,sum(a[1::2])/len(a[1::2]),sum(a[2::2])/len(a[2::2]))
data['houses']=[a for a in data['houses'] if outside(a)]
print('OSM',len(data['houses']),'LoD2',len(out))
data['models']=out
with gzip.open('data/city.gz','wb',compresslevel=7) as f:f.write(json.dumps(data,separators=(',',':'),ensure_ascii=False).encode())

