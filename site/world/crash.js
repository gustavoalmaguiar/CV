// Cars that behave like cars when they are hit. Each is a box with mass and spin on four tyres; contacts are solved the way
// Box2D does it (Erin Catto, "Sequential Impulses", GDC 2006): find where two boxes touch, push there until nothing closes
// in any more, let friction and spin follow from that. The truck is one of the boxes, so what it hits hits back.
// A car sleeps, or follows its lane, until something touches it. From then on it is loose; traffic drives on when it can.
import {clamp,ss,groundAt} from './core.js';import {CARS} from './life.js';
const TRUCK={m:2000,hl:2.33,hw:.92,mid:.05},E=.16,MU=.32,SLOP=.015,ITER=10,GRIP=8.6,ROLLING=.42; // m/s2 sideways; share of it lengthways
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const box=(b,m,hl,hw)=>{b.hl=hl;b.hw=hw;b.im=1/m;b.iI=12/(m*((2*hl)**2+(2*hw)**2))*.8;return b;};
const wake=(v,len)=>{if(v.im===undefined){box(v,len>4.5?1500:len<3.5?800:1100,len/2,len<3.5?.76:.87);v.home={x:v.x,z:v.z,h:v.h};}return v;};

// ---- where two boxes touch: the face with the least overlap, and the corners of the other box that are behind it
const AX=[[0,0],[0,0]];
function touchBoxes(a,b,out){
  const ca=Math.cos(a.h),sa=Math.sin(a.h),cb=Math.cos(b.h),sb=Math.sin(b.h),dx=b.x-a.x,dz=b.z-a.z,C=Math.abs(ca*cb+sa*sb),S=Math.abs(sa*cb-ca*sb);
  // overlap along each of the four faces' directions; the first box is preferred, so the answer does not flicker
  const f0=Math.abs(dx*ca+dz*sa)-a.hl-b.hl*C-b.hw*S,f1=Math.abs(-dx*sa+dz*ca)-a.hw-b.hl*S-b.hw*C,g0=Math.abs(dx*cb+dz*sb)-b.hl-a.hl*C-a.hw*S,g1=Math.abs(-dx*sb+dz*cb)-b.hw-a.hl*S-a.hw*C;
  if(f0>0||f1>0||g0>0||g1>0)return;let best=f0,k=0;if(f1>best*.95+.02*a.hw){best=f1;k=1;}if(g0>best*.95+.02*a.hl){best=g0;k=2;}if(g1>best*.95+.02*a.hw){best=g1;k=3;}
  const flip=k>1,r=flip?b:a,q=flip?a:b,cr=flip?cb:ca,sr=flip?sb:sa,cq=flip?ca:cb,sq=flip?sa:sb,sx=flip?-dx:dx,sz=flip?-dz:dz;
  let nx=k%2?-sr:cr,nz=k%2?cr:sr;if(nx*sx+nz*sz<0){nx=-nx;nz=-nz;}const half=k%2?r.hw:r.hl,wide=k%2?r.hl:r.hw,tx=-nz,tz=nx;
  // the edge of the other box that faces this one most
  const u=-(nx*cq+nz*sq),w=-(-nx*sq+nz*cq);let e;if(Math.abs(u)>Math.abs(w)){const s=Math.sign(u);e=[[s*q.hl,q.hw],[s*q.hl,-q.hw]];}else{const s=Math.sign(w);e=[[q.hl,s*q.hw],[-q.hl,s*q.hw]];}
  for(let i=0;i<2;i++){AX[i][0]=q.x+cq*e[i][0]-sq*e[i][1]-r.x;AX[i][1]=q.z+sq*e[i][0]+cq*e[i][1]-r.z;}
  // cut it to the width of the face
  const t0=AX[0][0]*tx+AX[0][1]*tz,t1=AX[1][0]*tx+AX[1][1]*tz,lo=Math.max(-wide,Math.min(t0,t1)),hi=Math.min(wide,Math.max(t0,t1)),d=t1-t0;
  for(const t of hi-lo>.05?[lo,hi]:[(lo+hi)/2]){const f=Math.abs(d)<1e-6?0:clamp((t-t0)/d),x=AX[0][0]+(AX[1][0]-AX[0][0])*f,z=AX[0][1]+(AX[1][1]-AX[0][1])*f,p=half-(x*nx+z*nz);if(p<=0)continue;
    // the normal always points from a to b
    out.push({a,b,nx:flip?-nx:nx,nz:flip?-nz:nz,x:r.x+x,z:r.z+z,p,jn:0,jt:0});}}

// ---- a car against walls, houses, trunks and posts: three discs along its length
function touchWalls(v,grid,out){const c=Math.cos(v.h),s=Math.sin(v.h),r=v.hw,far=v.hl-r;
  for(const f of[far,0,-far]){const px=v.x+c*f,pz=v.z+s*f,i=Math.floor(px/16),j=Math.floor(pz/16);let best=null;
    for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const q of grid[(i+a)+','+(j+b)]||[]){const ex=q[2]-q[0],ez=q[3]-q[1],t=clamp(((px-q[0])*ex+(pz-q[1])*ez)/(ex*ex+ez*ez||1)),dx=px-q[0]-ex*t,dz=pz-q[1]-ez*t,l=Math.hypot(dx,dz)||1e-4,p=r+q[5]-l;if(p>0&&(!best||p>best.p))best={p,nx:dx/l,nz:dz/l};}
    if(best)out.push({a:null,b:v,nx:best.nx,nz:best.nz,x:px-best.nx*r,z:pz-best.nz*r,p:best.p,jn:0,jt:0});}}

const T=box({},TRUCK.m,TRUCK.hl,TRUCK.hw),pairs=[],again=[],around=[],stat={cars:0,knocks:[]};
export const crashes=stat;
// the speed of b against a at a contact
const rel=(k,o)=>{const{a,b}=k;let x=0,z=0;if(b){const rx=k.x-b.x,rz=k.z-b.z;x+=b.vx-b.w*rz;z+=b.vz+b.w*rx;}if(a){const rx=k.x-a.x,rz=k.z-a.z;x-=a.vx-a.w*rz;z-=a.vz+a.w*rx;}o.x=x;o.z=z;return o;},R={x:0,z:0};
const push=(k,jx,jz)=>{const{a,b}=k;if(b){b.vx+=jx*b.im;b.vz+=jz*b.im;b.w+=((k.x-b.x)*jz-(k.z-b.z)*jx)*b.iI;}if(a){a.vx-=jx*a.im;a.vz-=jz*a.im;a.w-=((k.x-a.x)*jz-(k.z-a.z)*jx)*a.iI;}};
const mass=(k,nx,nz)=>{let m=0;for(const o of[k.a,k.b])if(o){const c=(k.x-o.x)*nz-(k.z-o.z)*nx;m+=o.im+c*c*o.iI;}return 1/m;};

// one step for every car near the truck and every car still moving. Returns how hard the truck was hit, in m/s
export function step(st,c,dt){
  if(!st?.parked)return 0;const loose=st.loose??=new Set(),air=c.air&&c.y-groundAt(c.x,c.z)>1.1;
  T.h=c.h;T.x=c.x+Math.cos(c.h)*TRUCK.mid;T.z=c.z+Math.sin(c.h)*TRUCK.mid;{const d=c.h+c.slip;T.vx=Math.cos(d)*c.v;T.vz=Math.sin(d)*c.v;T.w=c.spin||0;}
  // who is near enough to matter
  around.length=0;for(const L of[st.parked,st.traffic])for(const v of L){if(v.x===undefined)continue;let by=loose.has(v)||!air&&Math.abs(v.x-T.x)<5.2&&Math.abs(v.z-T.z)<5.2;if(!by)for(const o of loose)if(Math.abs(v.x-o.x)<5&&Math.abs(v.z-o.z)<5){by=true;break;}if(!by)continue;if(v.im===undefined)wake(v,CARS[v.m].len);
    if(!loose.has(v)){v.vx=Math.cos(v.h)*(v.v||0);v.vz=Math.sin(v.h)*(v.v||0);v.w=0;}around.push(v);}
  stat.cars=loose.size;if(!around.length)return 0;
  // tyres: each axle resists sideways with all it has and lengthways with the brakes on
  for(const v of loose){const ch=Math.cos(v.h),sh=Math.sin(v.h),base=v.hl*.62;for(const f of[base,-base]){const rx=ch*f,rz=sh*f,x=v.vx-v.w*rz,z=v.vz+v.w*rx,al=x*ch+z*sh,si=-x*sh+z*ch,most=GRIP*dt/2,m=.5/v.im;
      const k=Math.min(1,most/(Math.hypot(al*ROLLING,si)||1e-9)),ja=-al*ROLLING*k*m,js=-si*k*m,jx=ch*ja-sh*js,jz=sh*ja+ch*js;v.vx+=jx*v.im;v.vz+=jz*v.im;v.w+=(rx*jz-rz*jx)*v.iI;}
    v.w*=Math.exp(-dt*.6);}
  pairs.length=0;
  if(!air)for(const v of around)touchBoxes(T,v,pairs);
  for(let i=0;i<around.length;i++)for(let j=i+1;j<around.length;j++)if(loose.has(around[i])||loose.has(around[j]))touchBoxes(around[i],around[j],pairs);
  // whoever is touched is loose now
  for(const k of pairs)for(const v of[k.a,k.b])if(v!==T&&!loose.has(v)){loose.add(v);v.loose=true;v.rest=0;v.off=null;}
  if(!loose.size)return 0;
  for(const v of loose)touchWalls(v,st.solid,pairs);
  let hit=0,hx=0,hz=0;
  for(const k of pairs){k.mn=mass(k,k.nx,k.nz);k.mt=mass(k,-k.nz,k.nx);rel(k,R);const vn=R.x*k.nx+R.z*k.nz;k.e=vn<-1.5?-vn*E:0;
    if(k.a===T){if(-vn>hit){hit=-vn;hx=k.nx;hz=k.nz;}}else if(vn<-2.5)stat.knocks.push([k.x,k.z,-vn]);
    // a blow rocks the body on its springs
    for(const v of[k.a,k.b])if(v&&v!==T&&vn<-1){const s=v===k.b?1:-1,side=(-k.nx*Math.sin(v.h)+k.nz*Math.cos(v.h))*s,al=(k.nx*Math.cos(v.h)+k.nz*Math.sin(v.h))*s;v.rv=(v.rv||0)-clamp(-vn*.16,0,1.7)*side;v.pv=(v.pv||0)+clamp(-vn*.07,0,.7)*al;}}
  for(let i=0;i<ITER;i++)for(const k of pairs){
    rel(k,R);const jt=clamp(k.jt-(R.x*-k.nz+R.z*k.nx)*k.mt,-MU*k.jn,MU*k.jn),dt_=jt-k.jt;k.jt=jt;push(k,-k.nz*dt_,k.nx*dt_);
    rel(k,R);const jn=Math.max(0,k.jn-(R.x*k.nx+R.z*k.nz-k.e)*k.mn),dn=jn-k.jn;k.jn=jn;push(k,k.nx*dn,k.nz*dn);}
  // move, then ease apart whatever still overlaps
  for(const v of loose){v.x+=v.vx*dt;v.z+=v.vz*dt;v.h+=v.w*dt;}
  for(const k of pairs){const ia=k.a?.im||0,ib=k.b.im,p=clamp((k.p-SLOP)*(k.a?.35:.8),0,.3)/(ia+ib);if(k.a){k.a.x-=k.nx*p*ia;k.a.z-=k.nz*p*ia;}k.b.x+=k.nx*p*ib;k.b.z+=k.nz*p*ib;}
  // in a jam one pass is not enough: look again at the truck and whoever it still leans into, and share out the rest
  if(!air&&around.length>1)for(let n=0;n<3;n++){again.length=0;for(const v of around)touchBoxes(T,v,again);let any=false;for(const k of again){if(k.p<.06)continue;any=true;const p=(k.p-.04)*.5,s=loose.has(k.b)?.5:0;T.x-=k.nx*p*(1-s);T.z-=k.nz*p*(1-s);k.b.x+=k.nx*p*s;k.b.z+=k.nz*p*s;}if(!any)break;}
  for(const v of loose){
    // the last word belongs to the house: no car ends up in one
    if(st.map.inside(v.x,v.z)){if(v.ok){v.x=v.ok[0];v.z=v.ok[1];}v.vx*=-.2;v.vz*=-.2;}else(v.ok??=[0,0]).splice(0,2,v.x,v.z);
    const still=Math.hypot(v.vx,v.vz)<.12&&Math.abs(v.w)<.08;v.rest=still?v.rest+dt:0;if(v.rest>.7){v.vx=v.vz=v.w=0;if(v.rest>1.4){loose.delete(v);v.loose=v.d!==undefined;}}}
  // and back to the truck
  if(pairs.some(k=>k.a===T)){const ch=Math.cos(c.h),sh=Math.sin(c.h),f=T.vx*ch+T.vz*sh,s=-T.vx*sh+T.vz*ch,sg=f<0?-1:1,sp=Math.hypot(f,s);c.x=T.x-ch*TRUCK.mid;c.z=T.z-sh*TRUCK.mid;
    if(Math.abs(f)<sp*.35){c.v=f;c.slip=0;c.x+=(-sh*s)*dt;c.z+=(ch*s)*dt;}else{c.v=sg*sp;c.slip=clamp(wrap(Math.atan2(sg*s,sg*f)),-1.2,1.2);}
    c.spin=clamp(T.w,-4,4);if(hit>1.5)c.skid=Math.max(c.skid||0,Math.min(.7,hit*.05));else if(Math.abs(c.slip)>.45)c.skid=Math.max(c.skid||0,.12);}
  stat.dir=[hx,hz];return hit;}

// ---- traffic that was knocked about: once it stands still it finds its lane again, or waits there until nobody looks
export function rejoin(st,v,truck){
  if(st.loose?.has(v))return false;const far=!truck||Math.hypot(v.x-truck.x,v.z-truck.z)>85;let b=1e9,u=v.u;for(let q=v.u-14;q<=v.u+14;q+=.5){const[x,z]=st.P(q,v.l??st.map.lat(q)),e=(x-v.x)**2+(z-v.z)**2;if(e<b){b=e;u=q;}}
  v.u=u;const[x,z,h0]=st.P(u,v.l??st.map.lat(u)),h=h0+(v.d<0?Math.PI:0),dh=wrap(v.h-h);v.v=0;
  if(!far&&(b>30||Math.abs(dh)>1.25))return false;v.loose=false;v.off=far?null:{x:v.x-x,z:v.z-z,h:dh,s:0};return true;}
// what is left of the detour after s metres of driving on
export const detour=(v,ds)=>{const o=v.off;if(!o)return 0;o.s+=ds;if(o.s>15)v.off=null;return 1-ss(0,15,o.s);};
export const tidy=st=>{st.loose?.clear();for(const v of st.parked)if(v.home){Object.assign(v,v.home);v.vx=v.vz=v.w=v.rk=v.rv=v.pk=v.pv=0;v.moved=true;}for(const v of st.traffic){v.loose=false;v.off=null;}};
