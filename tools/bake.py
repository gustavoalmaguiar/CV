"""Bake Terceira from open data into web assets. Usage: bake.py <data dir> <out dir>
Frame: metres, x east, z south, origin 38.72N 27.21W (azimuthal equidistant)."""
import json,sys,glob,math,heapq,os,gzip,numpy as np
from PIL import Image
from scipy import ndimage as nd
from shapely.geometry import Polygon,LineString,Point,box
from shapely.ops import linemerge,polygonize,unary_union
from shapely import STRtree
from rasterio.warp import transform as warp
D,O=sys.argv[1:3];CRS='+proj=aeqd +lat_0=38.72 +lon_0=-27.21 +datum=WGS84 +units=m'
EX,EZ=18432,13824
def xy(g):
    a=np.array(g);x,y=warp('EPSG:4326',CRS,a[:,0].tolist(),a[:,1].tolist());return np.stack([np.array(x),-np.array(y)],1)
osm=json.load(open(D+'/osm/terceira.json'))
allp=np.array([p for w in osm['w'] for p in w['g']]);q=xy(allp);k=0
for w in osm['w']: n=len(w['g']);w['p']=q[k:k+n];k+=n
np_=xy([n['p'] for n in osm['n']])
for n,p in zip(osm['n'],np_): n['q']=p
# --- coast
lines=[LineString(w['p']) for w in osm['w'] if w['t'].get('natural')=='coastline' and len(w['p'])>1]
polys=[p for p in polygonize(unary_union(lines)) if p.area>400]
polys.sort(key=lambda p:-p.area);print('coast polys',len(polys),round(polys[0].area/1e6,1),'km2')
from rasterio.features import rasterize
from rasterio.transform import from_bounds
def rast(sh,w,h): return rasterize([(s,v) for s,v in sh],out_shape=(h,w),transform=from_bounds(-EX,EZ,EX,-EZ,w,h),fill=0,dtype='uint8') # row 0 = north (z=-EZ)
W2,H2=8192,6144;land=rast([(p,1) for p in polys],W2,H2)>0
sd=(nd.distance_transform_edt(land)-nd.distance_transform_edt(~land))*(2*EX/W2)
sdf=nd.zoom(nd.uniform_filter(sd,2),.5,order=1);np.save(D+'/sdf.npy',sdf.astype('f4'))
e=np.sign(sdf)*np.sqrt(np.clip(np.abs(sdf),0,400)/400)*127+128;def lossless(a,f): Image.fromarray(a).save(f,'WEBP',lossless=True,quality=100,method=6,exact=True)
lossless(np.clip(e,0,255).astype('u1'),O+'/coast.webp')
# --- height, 2048x1536 at 18 m
fs=glob.glob(D+'/dem/13_*.png');X=sorted({int(f.split('_')[-2]) for f in fs});Y=sorted({int(f.split('_')[-1][:-4]) for f in fs})
M=np.zeros((len(Y)*256,len(X)*256),'f4')
for f in fs:
    x,y=int(f.split('_')[-2]),int(f.split('_')[-1][:-4]);a=np.asarray(Image.open(f).convert('RGB')).astype('f4');M[(y-Y[0])*256:(y-Y[0]+1)*256,(x-X[0])*256:(x-X[0]+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
W,H=2048,1536;gx,gz=np.meshgrid((np.arange(W)+.5)/W*2*EX-EX,(np.arange(H)+.5)/H*2*EZ-EZ)
lo,la=warp(CRS,'EPSG:4326',gx.ravel().tolist(),(-gz).ravel().tolist());lo=np.array(lo);la=np.radians(np.array(la));n=2**13
u=((lo+180)/360*n-X[0])*256-.5;v=((1-np.arcsinh(np.tan(la))/np.pi)/2*n-Y[0])*256-.5
h=nd.map_coordinates(nd.gaussian_filter(M,.6),[v,u],order=3,mode='nearest').reshape(H,W)
s2=nd.zoom(sdf,.5,order=1);inside=s2>14
idx=nd.distance_transform_edt(~inside,return_distances=False,return_indices=True);h=np.where(inside,h,h[tuple(idx)]);h=np.where(inside,h,nd.gaussian_filter(h,1.2));h=np.clip(h,1.6,1100)
print('height max',h.max());np.save(D+'/h.npy',h.astype('f4'))
# 2 cm steps, each kept as its difference from a plane through three neighbours (unpack.js undoes it)
c=np.clip(h*50,0,65535).astype('u2');P=np.pad(c,((1,0),(1,0)));r=(c-P[1:,:-1]-P[:-1,1:]+P[:-1,:-1]).astype('i2');z=((r<<1)^(r>>15)).astype('u2')
open(O+'/height.bin','wb').write(gzip.compress((z>>8).astype('u1').tobytes()+(z&255).astype('u1').tobytes(),9,mtime=0))
# --- satellite composite: clear Nov 2025 pass, clouds patched from Nov 2026
A=np.load(D+'/sat/S2B_26SMH_20251108_0_L2A.npy').transpose(1,2,0).astype('f4');Bq=np.load(D+'/sat/S2B_26SMH_20261113_0_L2A.npy').transpose(1,2,0).astype('f4')
wh=lambda a:nd.uniform_filter(a.min(2),9)
cl=(wh(A)>95)&(wh(A)>wh(Bq)+30)&(sdf>60);cl=nd.binary_dilation(cl,iterations=14)
m=nd.gaussian_filter(cl.astype('f4'),6)[...,None];g=A[(sdf>50)&~cl].mean(0)/Bq[(sdf>50)&~cl].mean(0);A=A*(1-m)+Bq*g*m;print('cloud px patched',int(cl.sum()))
li=sdf>18;ix=nd.distance_transform_edt(~li,return_distances=False,return_indices=True);F=A[tuple(ix)];F=np.where(li[...,None],A,F);far=sdf<-150;F[far]=(44,58,36)
F=255*np.clip((F/255-.012)*1.55,0,1)**.80
Image.fromarray(F.astype('u1')).save(O+'/ground.webp',quality=79,method=6,use_sharp_yuv=True)
# --- masks: trees, built. The third channel stays empty: nothing reads it
wc=np.load(D+'/sat/wc.npy');dn=lambda b,s:nd.zoom(nd.gaussian_filter(b.astype('f4'),s),.5,order=1)
t,b=dn(wc==10,1.1),dn(wc==50,1.4);lossless((np.stack([t,b,np.zeros_like(t)],-1).clip(0,1)*255).astype('u1'),O+'/cover.webp')
H_=lambda x,z:float(nd.map_coordinates(h,[[ (z+EZ)/(2*EZ)*H-.5],[(x+EX)/(2*EX)*W-.5]],order=1)[0])
# --- road graph and tour
WID=dict(motorway=8,trunk=8,primary=7,secondary=6.6,tertiary=6.2,unclassified=5.2,residential=5.2,service=4.2,track=3.2,living_street=5,trunk_link=6,primary_link=6,secondary_link=6,pedestrian=5,footway=1.8,path=1.3,steps=2)
SP=dict(trunk=1,primary=1.02,secondary=1.05,tertiary=1.1,unclassified=1.25,residential=1.4,service=2,trunk_link=1,primary_link=1,secondary_link=1,living_street=1.8)
G={};pos={}
for w in osm['w']:
    c=w['t'].get('highway')
    if c in SP and w['t'].get('access') not in('no',):
        ks=[tuple(np.round(p,1)) for p in w['p']]
        for a,b in zip(ks,ks[1:]):
            d=math.dist(a,b)
            if d==0: continue
            G.setdefault(a,{})[b]=d*SP[c];G.setdefault(b,{})[a]=d*SP[c]
seen={};best=[]
for s in G:
    if s in seen: continue
    st=[s];comp=[];seen[s]=1
    while st:
        x=st.pop();comp.append(x)
        for y in G[x]:
            if y not in seen: seen[y]=1;st.append(y)
    if len(comp)>len(best): best=comp
nodes=np.array(best);print('road nodes',len(nodes))
LL=dict(pmartins=(-27.05634,38.68590),angra=(-27.21325,38.65490),lajes=(-27.0925,38.7560),smateus=(-27.2700,38.6556),algar=(-27.2172,38.7290),cume=(-27.1080,38.7050),barbara=(-27.3183,38.7296),porto=(-27.0535,38.7140),brasil=(-27.2256,38.6474))
def near(p): i=int(np.argmin(((nodes-p)**2).sum(1)));return tuple(nodes[i])
st={k:near(xy([v])[0]) for k,v in LL.items()}
st['angra']=near(np.array([-680.,7171.]));st['lajes']=near(np.array([10395.1,-4047.2]))  # old town, near Praça Velha; runway road
def dj(a,b,ban=None):
    Q=[(0,a,None)];d={a:0};pr={}
    while Q:
        c,x,_=heapq.heappop(Q)
        if x==b: break
        if c>d[x]: continue
        for y,l in G[x].items():
            if ban and x==a and y==ban: continue
            if c+l<d.get(y,1e18): d[y]=c+l;pr[y]=x;heapq.heappush(Q,(c+l,y,None))
    if b not in d: return None
    p=[b]
    while p[-1]!=a:p.append(pr[p[-1]])
    return p[::-1]
names=list(LL);tour=[];marks=[]
# run-up before the first stop
# run-up to the first stop: a road that is not the one we leave by
def plen(p): return sum(math.dist(a,b) for a,b in zip(p,p[1:]))
out=dj(st['pmartins'],st['angra']);used=set();acc=0
for a,b in zip(out,out[1:]):
    used.add(a);acc+=math.dist(a,b)
    if acc>420: break
cand=[tuple(q) for q in nodes if 190<math.dist(q,st['pmartins'])<330];best=None
for q in cand:
    p=dj(q,st['pmartins'])
    if not p or len(used&set(p[:-1]))>0 or not 200<plen(p)<420: continue
    a=np.array(p[-1])-np.array(p[-2]);b=np.array(out[1])-np.array(out[0]);score=float(np.dot(a,b)/np.linalg.norm(a)/np.linalg.norm(b))-abs(plen(p)-260)/500
    if best is None or score>best[0]: best=(score,p)
print('run-up candidates',len(cand),'best',best and round(best[0],2));tour=list(best[1])
for a,b in zip(names,names[1:]):
    marks.append(len(tour)-1);p=dj(st[a],st[b],tour[-2]) or dj(st[a],st[b]);flip=p[1]==tour[-2];print(a,'->',b,round(sum(math.dist(x,y) for x,y in zip(p,p[1:]))/1000,1),'km','UTURN' if flip else '');tour+=p[1:]
marks.append(len(tour)-1)

acc=0
while acc<140:  # run on past the last stop so the truck always has road ahead
    c=[y for y in G[tour[-1]] if y not in tour[-6:]]
    if not c: break
    v=np.array(tour[-1])-np.array(tour[-2]);o=max(c,key=lambda y:float(np.dot(v,np.array(y)-np.array(tour[-1])))/(math.dist(y,tour[-1])+1e-6));acc+=math.dist(o,tour[-1]);tour.append(o)
print('run-on',round(acc))
T=np.array(tour);L=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(T,axis=0).T))]);print('tour km',L[-1]/1000,[round(L[m]) for m in marks])
json.dump(dict(p=np.round(T,1).ravel().tolist(),s=[round(float(L[m]),1) for m in marks],names=names),open(O+'/tour.json','w'),separators=(',',':'))
# --- buildings for the roof solver
ang,pra=xy([(-27.2185,38.6555)])[0],xy([(-27.062,38.7325)])[0];rng=np.random.default_rng(3);bl=[];LMK=[]
for w in osm['w']:
    t=w['t'];b=t.get('building')
    if not b or b in('storage_tank','transformer_tower') or len(w['p'])<4: continue
    P=Polygon(w['p'][:,:2])
    if not P.is_valid: P=P.buffer(0)
    if P.geom_type!='Polygon' or P.area<9: continue
    P=Polygon(P.exterior).simplify(.25);c=P.centroid;dA=math.hypot(c.x-ang[0],c.y-ang[1]);dP=math.hypot(c.x-pra[0],c.y-pra[1])
    lv=None
    try: lv=float(t.get('building:levels','').split(';')[0])
    except Exception: pass
    if lv is None:
        r=rng.random();core=dA<650 or dP<350
        lv=1 if P.area<45 else (3 if core and r<.4 else 2 if core or r<(.5 if dA<1800 else .3) else 1)
    kind=1 if b in('church','chapel') or t.get('amenity')=='place_of_worship' else 2 if 'mpério' in t.get('name','') else 3 if b in('industrial','warehouse','commercial','barn','hangar','greenhouse','service','farm_auxiliary','school') or P.area>900 else 0
    hh=lv*2.95+.5;hh={1:7.5,2:4.2,3:max(4.6,hh)}.get(kind,hh)
    try: hh=float(t['height'].split()[0])
    except Exception: pass
    bl.append(dict(p=np.round(np.array(P.exterior.coords)[:-1],2).tolist(),h=round(hh,1),k=kind,n=t.get('name','')))
    if kind in(1,2): LMK.append([kind,t.get('name',''),np.array(P.minimum_rotated_rectangle.exterior.coords)[:4],round(hh,1)])
json.dump(bl,open(D+'/bld.json','w'));print('buildings',len(bl),'imperios',sum(b['k']==2 for b in bl))
# --- stages: everything mapped within reach of each stop
PTS=[]
for o in osm['n']+osm['w']:
    t=o['t'];n='q' in o;q=o['q'] if n else None
    k='pole' if n and t.get('power')=='pole' or t.get('man_made')=='utility_pole' else {'street_lamp':'lamp','bus_stop':'bus','crossing':'zebra','stop':'stop'}.get(t.get('highway')) if n else None
    if n and not k: k={'recycling':'recycle','bench':'bench','waste_basket':'bin','waste_disposal':'bin'}.get(t.get('amenity')) or ('hydrant' if t.get('emergency')=='fire_hydrant' else 'tree' if t.get('natural')=='tree' else 'cross' if t.get('historic')=='wayside_cross' else None)
    nm=t.get('name','')
    if not k and nm and any(a in t for a in('shop','amenity','craft','office')) or not k and nm and t.get('tourism') in('hotel','museum','hostel','guest_house'):
        c=t.get('shop') or t.get('amenity') or t.get('tourism') or t.get('craft') or 'office'
        if c not in('parking','school','grave_yard','place_of_worship','shelter','bbq','toilets','fuel','taxi','residential','charging_station','car_wash','ferry_terminal','townhall_'):
            k='poi:'+c;q=o['q'] if n else o['p'].mean(0)
    if k and q is not None: PTS.append((k,nm if k.startswith('poi') else '',float(q[0]),float(q[1])))
try:
    # only places that welcome the public; many other listings are people working from home
    PUBLIC={'restaurant','hotel','bar','cafe','coffee_shop','bakery','casual_eatery','fast_food_restaurant','fashion_and_apparel_store','food_and_beverage_store','hardware_home_and_garden_store','supermarket','grocery_store','pharmacy','bank_or_credit_union','bank','museum','gas_station','book_music_and_video_store','electronics_store','ice_cream_shop','specialty_store','department_store','convenience_store'}
    have={p[1].lower() for p in PTS}
    for n_,c,lo,la,conf in json.load(open(D+'/places.json')):
        if n_ and c in PUBLIC and conf and conf>.6 and n_.lower() not in have and len(n_)<30: x,z=xy([(lo,la)])[0];PTS.append(('poi:'+(c or 'shop'),n_,float(x),float(z)))
except FileNotFoundError: pass
import collections as _c;print('street facts',len(PTS),_c.Counter(p[0].split(':')[0] for p in PTS).most_common())
FL={'meadow','farmland','grass','orchard','vineyard','farmyard'}
for k in names:
    c=np.array(st[k]);bx=box(c[0]-760,c[1]-760,c[0]+760,c[1]+760);R=[];Wl=[];pg=[];it=[]
    for w in osm['w']:
        t=w['t'];p=w['p']
        if p[:,0].max()<c[0]-760 or p[:,0].min()>c[0]+760 or p[:,1].max()<c[1]-760 or p[:,1].min()>c[1]+760 or len(p)<2: continue
        hw=t.get('highway');r=np.round(p-c,1).ravel().tolist()
        if hw in WID and t.get('area')!='yes': R.append([hw,WID[hw],r])
        elif hw=='pedestrian' or t.get('area')=='yes' and hw: pg.append(['plaza',r])
        if t.get('barrier') in('wall','hedge','retaining_wall','fence','city_wall'): Wl.append([t['barrier'],r])
        if t.get('landuse') in FL: pg.append([t['landuse'],r])
        if t.get('natural') in('sand','beach','bare_rock','shingle','water','wood','cliff'): pg.append([t['natural'],r])
        for a in('aeroway','man_made','power','historic','leisure'):
            if a in t and 'building' not in t: it.append([a+'='+(t.get('sport') or t[a] if a=='leisure' else t[a]),t.get('name',''),r])
        if t.get('amenity')=='parking': pg.append(['parking',r])
    for n in osm['n']:
        q=n['q']-c
        if abs(q[0])<760 and abs(q[1])<760:
            for a in('man_made','power','historic','tourism','natural'):
                if a in n['t']: it.append([a+'='+n['t'][a],n['t'].get('name',''),np.round(q,1).tolist()])
    lm=[[a,b,np.round(q-c,1).ravel().tolist(),h_] for a,b,q,h_ in LMK if abs(q.mean(0)-c).max()<760]
    pt=[[a,b_,round(x-c[0],1),round(z-c[1],1)] for a,b_,x,z in PTS if abs(x-c[0])<560 and abs(z-c[1])<560]
    wires=[np.round(w['p']-c,1).ravel().tolist() for w in osm['w'] if w['t'].get('power') in('minor_line','line') and abs(w['p']-c).max(1).min()<560]
    print('   ',k,'street facts',len(pt),'wires',len(wires))
    json.dump(dict(c=c.tolist(),lm=lm,pt=pt,wires=wires,roads=R,walls=Wl,areas=pg,items=it),open(f'{O}/stage_{k}.json','w'),separators=(',',':'),ensure_ascii=False)
    print(k,c.round(),'h',round(H_(*c),1),'roads',len(R),'walls',len(Wl),'areas',len(pg),'items',[i[:2] for i in it if i[0] not in('power=tower','natural=tree','power=pole')][:14])
json.dump([[w['t'].get('generator:source',''),np.round(w['p'].mean(0),1).tolist()] for w in osm['w'] if w['t'].get('power')=='generator']+[[n['t'].get('generator:source',''),np.round(n['q'],1).tolist()] for n in osm['n'] if n['t'].get('power')=='generator'],open(D+'/gen.json','w'))

W_=[np.round(w['p'].mean(0),1).tolist() for w in osm['w'] if w['t'].get('power')=='generator' and w['t'].get('generator:source')=='wind']+[np.round(n['q'],1).tolist() for n in osm['n'] if n['t'].get('generator:source')=='wind']
mm=[np.round(n['q'],1).tolist()+[n['t'].get('man_made')] for n in osm['n'] if n['t'].get('man_made') in('mast','antenna','communications_tower')]
json.dump(dict(wind=W_,mast=mm),open(O+'/far.json','w'));print('turbines',len(W_),W_[:3],'masts',len(mm))
a=np.array(st['pmartins']);b=np.array(st['porto']);print('home to port, straight line km',round(float(np.hypot(*(a-b)))/1000,1),'by road',round(sum(math.dist(x,y) for x,y in zip(*(lambda p:(p,p[1:]))(dj(st['pmartins'],st['porto']))))/1000,1))
