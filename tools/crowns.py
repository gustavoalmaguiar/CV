"""Compose Azorean trees and hedges from photographs of scanned trees. crowns.py <conv dir> <assets dir>
Each tree is several views of the same scan laid back to front. Every layer shades the ones behind it, so crowns have depth and gaps."""
import sys,numpy as np
from PIL import Image
from scipy import ndimage as nd
D,A=sys.argv[1:];R=np.random.default_rng(7)
def load(n):
    d=np.asarray(Image.open(f'{D}/{n}_d.png').convert('RGBA')).astype('f4')/255;m=np.asarray(Image.open(f'{D}/{n}_n.png').convert('RGB')).astype('f4')/127.5-1;return np.concatenate([d,m],2)
def cut(a,y0,y1,x0=0,x1=1):h,w=a.shape[:2];return a[int(y0*h):int(y1*h),int(x0*w):int(x1*w)]
def fit(a,w,h):
    f=lambda c,s=1:np.asarray(Image.fromarray(c).resize((w,h),Image.LANCZOS if min(w,h)<max(c.shape) else Image.BICUBIC))
    al=a[...,3];o=np.stack([f(a[...,i]*al) if i<3 else f(al) if i==3 else f(a[...,i]*al) for i in range(7)],2);q=np.maximum(o[...,3:4],1e-3)
    o[...,:3]=np.clip(o[...,:3]/q,0,1);o[...,4:]=o[...,4:]/q;o[...,3]=np.clip(o[...,3],0,1);return o
flip=lambda a:np.concatenate([a[:,::-1,:4],-a[:,::-1,4:5],a[:,::-1,5:]],2)
class Card:
    def __init__(s,W,H):s.W,s.H=W,H;s.c=np.zeros((H,W,3),'f4');s.a=np.zeros((H,W),'f4');s.n=np.zeros((H,W,3),'f4');s.n[...,2]=1
    def lay(s,a,cx,y,w,h,k=1,tint=(1,1,1),bulge=.55,shade=.55):
        w,h=int(w),int(h);a=fit(a,w,h);x0=int(cx-w/2);y0=int(y);X0,Y0,X1,Y1=max(0,x0),max(0,y0),min(s.W,x0+w),min(s.H,y0+h);p=a[Y0-y0:Y1-y0,X0-x0:X1-x0]
        al=np.zeros((s.H,s.W),'f4');al[Y0:Y1,X0:X1]=p[...,3]
        # what is behind gets darker where this layer covers it from above
        sh=nd.gaussian_filter(np.roll(al,int(s.H*.012),0),s.H*.012);s.c*=(1-shade*np.clip(sh,0,1))[...,None]
        q=p[...,3:4];q=np.clip((q-.12)*1.5,0,1);yy,xx=np.mgrid[Y0:Y1,X0:X1];nx=(xx-cx)/(w/2);ny=-(yy-(y+h*.45))/(h/2);B=np.stack([nx,ny*.6+.25,np.sqrt(np.clip(1.15-nx*nx-ny*ny*.6,.08,1.2))],2);N=p[...,4:]*(1-bulge)+B*bulge;N/=np.linalg.norm(N,axis=2,keepdims=True)+1e-6
        # light reaches the outside and the top of a crown first
        lit=np.clip(.62+.30*np.hypot(nx,ny*.8)+.22*ny,.42,1.12)[...,None]*k
        s.c[Y0:Y1,X0:X1]=s.c[Y0:Y1,X0:X1]*(1-q)+p[...,:3]*np.array(tint)*lit*q;s.n[Y0:Y1,X0:X1]=s.n[Y0:Y1,X0:X1]*(1-q)+N*q;s.a=np.maximum(s.a,np.where(al>0,np.clip((al-.12)*1.5,0,1),0))
F=[load(n) for n in('t_fa0','t_fa1','t_fb0','t_fa2')];S=[load(n) for n in('t_s0','t_s1','t_s2')];I=[load(n) for n in('t_i0','t_i1','t_i2')];Hh=[load(n) for n in('t_h0','t_h1')]
def crop(a):
    ys,xs=np.where(a[...,3]>.3);return a[ys.min():ys.max()+1,xs.min():xs.max()+1]
crown=[crop(cut(f,0,.68)) for f in F];whole=[crop(f) for f in S+I]
W,H=512,1024;at=np.zeros((1536,2048,4),'f4');an=np.zeros((1536,2048,3),'f4');an[...,2]=1
def put(c,x,y):
    a=c.a[...,None];col=c.c.copy();b=nd.gaussian_filter(c.c*a,(6,6,0))/(nd.gaussian_filter(a,(6,6,0))+1e-3);col=col*a+b*(1-a);at[y:y+c.H,x:x+c.W,:3]=col;at[y:y+c.H,x:x+c.W,3]=c.a;an[y:y+c.H,x:x+c.W]=c.n
P=lambda L,i:(flip if R.random()<.5 else (lambda a:a))(L[i%len(L)])
# cryptomeria: dense, dark, foliage nearly to the ground, planted all over the island
G=(.50,.66,.47)
for i,(w,g) in enumerate(((.98,G),(.80,(.56,.68,.44)))):
    c=Card(W,H);tr=cut(F[0],.5,.985,.4,.6);c.lay(tr,W/2,H*.72,W*.24,H*.28,.7,(.8,.7,.6),.2)
    for j in range(8):
        t=j/7;hh=H*(.60+.36*(j%4)/3 if j<4 else .94-.10*(j-4));y=H*(.012+.055*(7-j) if j>=4 else .34-.24*(j%4)/3)
        c.lay(P(crown,j+i),W/2+R.uniform(-.05,.05)*W*(1-t*.6),y+R.uniform(0,.02)*H,W*w*(1.0 if j<4 else .92-.06*(j-4)),hh,.52+.48*t,g)
    put(c,i*W,0)
# laurel and other broadleaves, then the pohutukawa of the island's squares
for i,(L,g) in enumerate(((whole[:3],(.74,.84,.62)),(whole[3:],(.62,.78,.62)))):
    c=Card(W,W)
    for j in range(5):
        t=j/4;w=W*(1.02 if i else .94)*(1-.05*j);h=W*(.80 if i else .97)*(1-.02*j);c.lay(P(L,j) if j<4 else L[i],W/2+(R.uniform(-.09,.09)*W if j<4 else 0),W-h,w,h,.50+.5*t,g)
    # fill the heart of the crown
    put(c,(2+i)*W,H-W)
tops=[crop(cut(a,0,.62)) for a in I]+[crop(cut(a,0,.55)) for a in S]
for i,(rows,g,hf) in enumerate(((5,(.55,.72,.52),.86),(4,(.66,.82,.52),.66),(4,(.86,.86,.55),.50))):
    c=Card(W,W)
    for r in range(rows):
        t=r/(rows-1)
        for q in range(4+r%2):
            w=W*R.uniform(.42,.60);h=w*R.uniform(.55,.8);x=W*(.5+(q-1.5-.5*(r%2))*.19*(1-.0*r)+R.uniform(-.03,.03));e=1-abs(x/W-.5)*1.5;y=W-W*hf*max(.35,e)*(1-t*.62)
            c.lay(P(tops if i<2 else tops[3:]+Hh,q+r*3),np.clip(x,w*.5,W-w*.5),min(y,W-h*.75),w,h,.46+.54*t,g)
    put(c,i*W,H)
Image.fromarray((np.clip(at,0,1)*255).astype('u1')).save(A+'/veg_d.webp',quality=88,exact=True);Image.fromarray(((an/(np.linalg.norm(an,axis=2,keepdims=True)+1e-6)*.5+.5)*255).astype('u1')).save(A+'/veg_n.webp',quality=82)
