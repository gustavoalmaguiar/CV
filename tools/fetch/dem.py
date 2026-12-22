import math,sys,os,concurrent.futures as cf,urllib.request
out=sys.argv[1];z=13
def t(lat,lon):
    n=2**z;return (lon+180)/360*n,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
x0,y0=map(int,t(38.84,-27.42));x1,y1=map(int,t(38.60,-27.00))
print('tiles',x0,x1,y0,y1)
def g(p):
    x,y=p;f=f'{out}/{z}_{x}_{y}.png'
    r=urllib.request.Request(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',headers={'User-Agent':'island-scene-builder/1.0'})
    open(f,'wb').write(urllib.request.urlopen(r,timeout=30).read());return os.path.getsize(f)
with cf.ThreadPoolExecutor(8) as e:s=list(e.map(g,[(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]))
print(len(s),'tiles',sum(s)//1024,'KB')
