import sys,json,math,gzip,time,random
sys.path.insert(0,'build/lib')
import osmium as osm
import shapely as sh
import numpy as np
rng=random.Random(414)
def xy(lon,lat):
 return (round((lon-11.07)*72450),round((lat-49.45)*-111210))
def pt(n):return xy(n.lon,n.lat)
routes={}
for key,suffix,rel in [('U1','',538906),('U2','2',905096),('U3','3',905097)]:
 d={e['id']:e for e in json.load(open('data/route'+suffix+'.json',encoding='utf8'))['elements']}
 members=d[rel]['members']
 nodes=[]
 for m in members:
  if m['role']: continue
  chunk=d[m['ref']]['nodes']
  if nodes:
   if nodes[-1]!=chunk[0]:chunk=chunk[::-1]
   assert nodes[-1]==chunk[0]
   chunk=chunk[1:]
  nodes.extend(chunk)
 path=[xy(d[i]['lon'],d[i]['lat']) for i in nodes]
 line=sh.LineString(path)
 stations=[]
 for m,v in zip([m for m in members if m['role']=='stop'],json.load(open('data/example'+suffix+'.json',encoding='utf8'))['Fahrtverlauf']):
  name=d[m['ref']]['tags']['name'].replace('Hauptbahnhof','Hbf').replace('Fürth-Stadthalle','Fürth Stadthalle')
  stations.append([name,v['VAGKennung'],int(round(line.project(sh.Point(path[nodes.index(m['ref'])])))),v['VGNKennung']])
 assert len(stations)==len([m for m in members if m['role']=='stop'])
 assert all(a[2]<b[2] for a,b in zip(stations,stations[1:]))
 print(key,stations,flush=True)
 routes[key]={'track':path,'stops':stations}
line=sh.MultiLineString([r['track'] for r in routes.values()])
clip=line.buffer(2650)
if '--tram' in sys.argv:
 tram=json.load(open('data/tram.json',encoding='utf8'))
 tramlines=sh.MultiLineString([r['track'] for r in tram.values()])
 clip=tramlines.buffer(1900).difference(clip)
sh.prepare(clip)
built=line.buffer(1560)
if '--tram' in sys.argv:built=tramlines.buffer(1150).difference(built)
sh.prepare(built)
near=line.buffer(800)
if '--tram' in sys.argv:near=tramlines.buffer(550)
sh.prepare(near)
out={'routes':routes,'houses':[],'roads':[],'areas':[],'trees':[]}
def addpolygon(poly,k,h=0):
 pts=list(poly.exterior.coords)[:-1]
 ar=[int(round(x)) for p in pts for x in p]
 if len(ar)<6:return
 if k=='house':out['houses'].append([h,*ar])
 else:out['areas'].append([k,*ar])
colors={'forest':2,'grass':1,'meadow':1,'wood':2,'park':1,'garden':1,'cemetery':2,'allotments':1,'recreation_ground':1,'water':3,'basin':3,'reservoir':3,'riverbank':3,'pitch':4,'farmland':5,'scrub':1,'village_green':1,'playground':1}
width={'motorway':13,'trunk':12,'primary':12,'secondary':10,'tertiary':8,'residential':5,'unclassified':6,'pedestrian':6,'living_street':4,'motorway_link':5,'primary_link':5,'trunk_link':5,'secondary_link':5,'cycleway':2}
kept=0
start=time.time()
proc=osm.FileProcessor('build/map.osm.pbf').with_locations().with_filter(osm.filter.EntityFilter(osm.osm.WAY)).with_filter(osm.filter.KeyFilter('highway','building','natural','landuse','waterway','leisure','railway'))
for w in proc:
 try:
  if len(w.nodes)<2:continue
  x,y=pt(w.nodes[0])
  if not (-12000<x<9400 and -8100<y<11600):continue
  t=w.tags
  b=t.get('building')
  if not sh.contains_xy(built if b else clip,x,y):continue
  kept+=1
  if kept%60000==0:print(kept,time.time()-start,flush=True)
  if b and w.is_closed():
   if b in ('roof','garage','garages','shed','hut','carport','greenhouse','allotment_house'):continue
   p=sh.Polygon([pt(n) for n in w.nodes])
   if p.area<65:continue
   if p.area<160 and not sh.contains_xy(near,x,y):continue
   try:h=float(t.get('height','0').split()[0])
   except:h=0
   try:h=h or float(t['building:levels'])*3.1+2
   except:pass
   if not h:h=rng.uniform(8,13) if p.area<140 or b in ('house','detached','industrial','commercial') else rng.uniform(12,21)
   if b in ['church','cathedral']:h=max(h,27)
   addpolygon(p.simplify(1.1),'house',round(min(115,h)) * (-1 if t.get('roof:shape')=='flat' or b in ['industrial','commercial','retail','warehouse','office','parking'] else 1))
   continue
  c=0
  for key in ('natural','leisure','landuse','waterway'):
   c=colors.get(t.get(key))
   if c:break
  if c and w.is_closed():
   p=sh.Polygon([pt(n) for n in w.nodes])
   if p.area<300:continue
   addpolygon(p.simplify(2.4),c)
  else:
   k=0
   ww=width.get(t.get('highway'))
   if t.get('waterway') in ('river','canal','stream'):
    ww=3 if t['waterway']=='stream' else (50 if t['waterway']=='canal' else 24)
    k=1
   elif t.get('railway')=='rail' and not t.get('tunnel'):
    ww=2;k=2
   if not ww:continue
   ls=sh.LineString([pt(n) for n in w.nodes]).simplify(1.8)
   out['roads'].append([k,ww,*[int(v) for p in ls.coords for v in p]])
 except (ValueError,RuntimeError,sh.GEOSException):continue
print({k:len(v) for k,v in out.items()},time.time()-start,flush=True)
if '--tram' in sys.argv:
 out.pop('routes')
with gzip.open('data/extension.gz' if '--tram' in sys.argv else 'build/base.gz','wb',compresslevel=7) as f:f.write(json.dumps(out,separators=(',',':'),ensure_ascii=False).encode())
# Avoid a shutdown hang in the Windows osmium wheel after the output file is closed.
if sys.platform=='win32':
 import os
 os._exit(0)

