import json,csv,math,networkx as nx
from pathlib import Path
from scipy.spatial import cKDTree
g=nx.Graph()
for way in json.load(open('build/rails.json')):
 for a,b in zip(way,way[1:]):
  p=tuple(a)
  count=math.ceil(math.dist(a,b)/4)
  for i in range(1,count+1):
   q=tuple(b) if i==count else tuple(round(m+(n-m)*i/count,1) for m,n in zip(a,b))
   g.add_edge(p,q,weight=math.dist(p,q))
   p=q
g=g.subgraph(max(nx.connected_components(g),key=len))
nodes=list(g.nodes())
search=cKDTree(nodes)
out={}
sample=json.load(open('build/tram-sample.json',encoding='utf8'))
for number in ('4','5','6','7','8','10','11'):
 path=[]
 stops=[]
 length=0
 trip=sample[number+'1']['Fahrtverlauf']
 assert [s['VAGKennung']for s in trip]==[s['VAGKennung']for s in sample[number+'2']['Fahrtverlauf'][::-1]]
 # Snap consecutive platforms jointly to avoid switching to a disconnected parallel track.
 states={}
 for stop in trip:
  pos=((stop['Longitude']-11.07)*72450,(49.45-stop['Latitude'])*111210)
  distances,indices=search.query(pos,k=12)
  options={nodes[i]:dist*4 for dist,i in zip(distances,indices)}
  if not states:
   states={p:(cost,[p]) for p,cost in options.items()}
   continue
  new={}
  for previous,(cost,history) in states.items():
   lengths=nx.single_source_dijkstra_path_length(g,previous,cutoff=2300,weight="weight")
   for p,penalty in options.items():
    if p not in lengths:continue
    value=cost+penalty+lengths[p]
    if p not in new or new[p][0]>value:new[p]=(value,history+[p])
  assert new,stop
  states=new
 best=min(states.values())[1]
 for stop,point in zip(trip,best):
  x,z=(stop['Longitude']-11.07)*72450,(49.45-stop['Latitude'])*111210
  delta,k=search.query((x,z))
  name=stop['Haltestellenname'].replace(' (Nürnberg)','').replace(' (Tram, Bus)','')
  if delta>45:print(number,name,round(delta),'m')
  assert math.dist((x,z),point)<50
  if not path:path=[point]
  else:
   seg=nx.shortest_path(g,path[-1],point,weight='weight')
   dist=sum(math.dist(a,b) for a,b in zip(seg,seg[1:]))
   if dist>math.dist(path[-1],point)*1.48 or dist<120:print(number,name,round(dist),'direct',round(math.dist(path[-1],point)))
   length+=dist
   path+=seg[1:]
  stops.append([name,stop['VAGKennung'],round(length,1),stop['VGNKennung']])
 assert all(s[2]>p[2] for p,s in zip(stops,stops[1:]))
 out[number]={'track':path,'stops':stops}
 print(number,len(stops),round(length))
with open('data/tram.json','w',encoding='utf8') as f:json.dump(out,f,ensure_ascii=False,separators=(',',':'))

