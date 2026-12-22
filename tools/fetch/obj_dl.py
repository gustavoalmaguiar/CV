import json,gzip,urllib.request,concurrent.futures as cf,sys,os
D=sys.argv[1];H={'User-Agent':'island-scene-builder/1.0'}
R={r['uid'][:8]:r for r in json.load(open(D+'/api/objhits.json'))}
base='https://huggingface.co/datasets/allenai/objaverse/resolve/main/'
P=json.loads(gzip.decompress(urllib.request.urlopen(urllib.request.Request(base+'object-paths.json.gz',headers=H),timeout=90).read()))
pick='30700a84 67beae18 6e33005f 7ef191da 2a3ca140 6bd1bfaa d2213888 140a2d76 f6e2e03d 772f4be3 1bd1da4f 4b3c733d b179114c d5aeb3ea 84cd8adb 73aed843 4f7cf105'.split()
def g(u):
    try:
        b=urllib.request.urlopen(urllib.request.Request(base+P[R[u]['uid']],headers=H),timeout=100).read();open(f'{D}/glb/{u}.glb','wb').write(b);return u,R[u]['name'],R[u]['user'],R[u]['lic'],len(b)//1024
    except Exception as e:return u,str(e)
with cf.ThreadPoolExecutor(8) as e:
    for r in e.map(g,pick):print(*r)
json.dump([R[u] for u in pick],open(D+'/api/picked.json','w'))
