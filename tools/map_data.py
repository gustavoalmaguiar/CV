"""Refresh tools/page-data.json after a bake. usage: map_data.py <data dir>   (needs numpy, shapely, rasterio)"""
import json,sys,os,numpy as np
from shapely.geometry import LineString,shape
from rasterio import features
from rasterio.transform import from_bounds
D=sys.argv[1];H=os.path.dirname(os.path.abspath(__file__));sd=np.load(D+'/sdf.npy')
ps=[shape(g) for g,v in features.shapes((sd>0).astype('uint8'),transform=from_bounds(-18432,-13824,18432,13824,4096,3072)) if v==1];ps=sorted(ps,key=lambda p:-p.area)[:3]
pth=''.join('M'+'L'.join(f'{x/100:.1f} {-y/100:.1f}' for x,y in p.simplify(70).exterior.coords)+'Z' for p in ps)
t=json.load(open(H+'/../site/assets/tour.json'));P=np.array(t['p']).reshape(-1,2);L=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(P,axis=0).T))]);s=np.arange(0,L[-1],60)
r=LineString(np.stack([np.interp(s,L,P[:,0]),np.interp(s,L,P[:,1])],1)).simplify(25)
json.dump(dict(coast=pth,route='M'+'L'.join(f'{x/100:.1f} {y/100:.1f}' for x,y in r.coords),stops=[[round(float(np.interp(a,L,P[:,0]))/100,1),round(float(np.interp(a,L,P[:,1]))/100,1)] for a in t['s']],commute_km=round((t['s'][1]-t['s'][0])/1000),lap_km=round(L[-1]/1000),urls={x['uid'][:8]:x['url'] for x in json.load(open(D+'/api/picked.json'))}),open(H+'/page-data.json','w'),indent=0)
