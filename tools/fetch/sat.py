import json,sys,numpy as np,rasterio,concurrent.futures as cf
from rasterio.vrt import WarpedVRT
from rasterio.transform import from_bounds
from rasterio.enums import Resampling
import os
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES',AWS_NO_SIGN_REQUEST='YES')
S=sys.argv[1]
# local metres, azimuthal equidistant about the island centre: matches the scene frame
CRS='+proj=aeqd +lat_0=38.72 +lon_0=-27.21 +datum=WGS84 +units=m'
W,Hh=4096,3072;B=(-20480,-15360,20480,15360) if False else (-18432,-13824,18432,13824)
T=from_bounds(*B,W,Hh)
f={x['id']:x for x in json.load(open(S+'/data/api/stac.json'))['features']}
ids=['S2B_26SMH_20261113_0_L2A','S2B_26SMH_20251108_0_L2A','S2A_26SMH_20251125_1_L2A','S2A_26SMH_20260802_1_L2A']
def g(i):
    try:
        with rasterio.open(f[i]['assets']['visual']['href']) as d, WarpedVRT(d,crs=CRS,transform=T,width=W,height=Hh,resampling=Resampling.cubic) as v:
            a=v.read();np.save(f'{S}/data/sat/{i}.npy',a);from PIL import Image;Image.fromarray(a.transpose(1,2,0)).resize((1024,768)).save(f'{S}/data/sat/{i}.jpg');return i,a.mean()
    except Exception as e:return i,str(e)[:200]
def wc(_):
    try:
        with rasterio.open('https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N36W030_Map.tif') as d, WarpedVRT(d,crs=CRS,transform=T,width=W,height=Hh,resampling=Resampling.nearest) as v:
            a=v.read(1);np.save(S+'/data/sat/wc.npy',a);return 'worldcover',dict(zip(*[x.tolist() for x in np.unique(a,return_counts=True)]))
    except Exception as e:return 'wc',str(e)[:200]
with cf.ThreadPoolExecutor(5) as e:
    for r in [e.submit(g,i) for i in ids]+[e.submit(wc,0)]:print(r.result())
