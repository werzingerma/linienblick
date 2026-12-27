from pathlib import Path
import requests, concurrent.futures
tiles=['650_5478','648_5478','650_5480','648_5480','644_5482','644_5480']
def download(tile):
 dest=Path('build/'+tile+'.gml')
 if dest.exists() and dest.stat().st_size>50000:return
 for server in (1,2):
  try:
   with requests.get(f'https://download{server}.bayernwolke.de/a/lod2/citygml/{tile}.gml',stream=True,timeout=90) as r:
    r.raise_for_status()
    tmp=dest.with_suffix('.part')
    with tmp.open('wb') as f:
     for block in r.iter_content(262144):f.write(block)
    tmp.replace(dest)
    print(tile,dest.stat().st_size,flush=True)
    return
  except requests.RequestException as e:print(e,flush=True)
 raise RuntimeError(tile)
if __name__=='__main__':
 with concurrent.futures.ThreadPoolExecutor(2) as pool:list(pool.map(download,tiles))
