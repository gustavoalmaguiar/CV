import json,gzip,re,io,sys,urllib.request,concurrent.futures as cf
out=sys.argv[1];fs=[x['path'] for x in json.load(open(sys.argv[2])) if x['path'].endswith('.gz')]
pat=re.compile(r'pick.?up|hilux|land ?cruiser|flatbed|farm truck|hydrangea|hortensia|holstein|dairy cow|friesian|fishing boat|rowboat|dash.?8|q400|a320|atr.?72|wind turbine|cryptomeria|japanese cedar|container ship|gantry crane|harbou?r crane|port crane|shipping container|milk can|milk churn|seagull|shearwater|radio tower|antenna tower|telecom|cell tower|azores|terceira|portugu|suitcase|tractor|grape ?vine|vineyard|excavator|agapanthus|sheepdog',re.I)
def g(p):
    for k in range(3):
        try:
            d=json.loads(gzip.decompress(urllib.request.urlopen(urllib.request.Request('https://huggingface.co/datasets/allenai/objaverse/resolve/main/'+p,headers={'User-Agent':'island-scene-builder/1.0'}),timeout=60).read()));break
        except Exception as e: d={}
    r=[]
    for u,m in d.items():
        if pat.search(m.get('name','')): r.append(dict(uid=u,name=m['name'],lic=m.get('license'),user=(m.get('user') or {}).get('displayName'),faces=m.get('faceCount'),likes=m.get('likeCount'),views=m.get('viewCount'),url=m.get('viewerUrl'),part=p.split('/')[-1][:7],anim=m.get('animationCount'),thumb=sorted([(i['width'],i['url']) for i in (m.get('thumbnails') or {}).get('images',[])])[-1:] ))
    return len(d),r
tot=0;R=[]
with cf.ThreadPoolExecutor(12) as e:
    for n,r in e.map(g,fs): tot+=n;R+=r
json.dump(R,open(out,'w'));print('objaverse scanned',tot,'matches',len(R))
