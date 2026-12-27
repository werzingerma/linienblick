import sys,json
sys.path.insert(0,'build/lib')
import osmium as osm
rails=[]
for w in osm.FileProcessor('build/map.osm.pbf').with_locations().with_filter(osm.filter.EntityFilter(osm.osm.WAY)).with_filter(osm.filter.KeyFilter('railway')):
 if w.tags.get('railway')!='tram' or len(w.nodes)<2:continue
 if not (11.00<w.nodes[0].lon<11.18 and 49.38<w.nodes[0].lat<49.53):continue
 rails.append([[round((n.lon-11.07)*72450,1),round((49.45-n.lat)*111210,1)] for n in w.nodes])
with open('build/rails.json','w') as f:json.dump(rails,f)
print(len(rails),flush=True)
if sys.platform=='win32':
 import ctypes
 ctypes.windll.kernel32.ExitProcess(0)
