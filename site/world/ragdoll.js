// A person hit by the truck: sixteen points held together by sticks (Jakobsen's Verlet method), thrown by the bumper
// and falling on the truck, the road and the walls as they are. When they come to rest the limbs are drawn into the
// first frame of getting up, and life.js carries on from there.
// Each person has a few skinned copies, made and uploaded with the crowd, that are posed from the points. Nothing is
// compiled or allocated at the moment of a hit.
import * as THREE from 'three';import {fx,groundAt,clamp,mix,shed,freeze,LEAN} from './core.js';

export const JOINTS=['Pelvis','Spine2','Neck','Head','L_UpperArm','R_UpperArm','L_Forearm','R_Forearm','L_Hand','R_Hand','L_Thigh','R_Thigh','L_Calf','R_Calf','L_Foot','R_Foot'];
export const NJ=JOINTS.length;
const[PEL,CHE,NEC,HEA,LS,RS,LE,RE,LH,RH,LHP,RHP,LK,RK,LF,RF]=JOINTS.map((_,i)=>i);
// how far each point stays from anything solid, and how easily it is moved
const RAD=[.135,.14,.095,.17,.11,.11,.08,.08,.08,.08,.115,.115,.09,.09,.095,.095];
const INV=[.5,.5,.9,1,.8,.8,1.1,1.1,1.4,1.4,.6,.6,1,1,1.1,1.1];
const H=1/120,G=11,MU=.75,UP=Math.PI/2;
const STICKS=[[PEL,LHP],[PEL,RHP],[LHP,RHP],[PEL,CHE],[CHE,LS],[CHE,RS],[LS,RS],[NEC,CHE],[NEC,LS],[NEC,RS],[HEA,NEC],
  [LS,LE],[LE,LH],[RS,RE],[RE,RH],[LHP,LK],[LK,LF],[RHP,RK],[RK,RF]];
// may give a little, between these shares of their length standing: the waist and the neck bend, the trunk hardly twists
const GIVE=[[CHE,LHP,.82,1.06],[CHE,RHP,.82,1.06],[LS,LHP,.76,1.07],[RS,RHP,.76,1.07],[LS,RHP,.84,1.07],[RS,LHP,.84,1.07],
  [HEA,CHE,.86,1.02],[HEA,LS,.8,1.12],[HEA,RS,.8,1.12],[NEC,PEL,.86,1.03]];
// never closer than this: arms and legs do not fold flat, knees and feet do not pass through one another
const APART=[[LK,RK,.17],[LF,RF,.15],[LK,RF,.13],[RK,LF,.13],[LK,CHE,.34],[RK,CHE,.34],[LH,HEA,.17],[RH,HEA,.17],[LE,RE,.2]];
const BEND=[[LHP,LK,LF,.45],[RHP,RK,RF,.45],[LS,LE,LH,.38],[RS,RE,RH,.38]];
// limbs stay outside the trunk
const OUT=[LE,RE,LH,RH,LK,RK,HEA];

// ---------- the truck, as the body meets it: x along it, y above the road ----------
// each part is a convex outline seen from the side, as wide as given: [outline, from left, to left]
const PARTS=[
  [[[-.5,.22],[2.4,.22],[2.37,.7],[2.1,1],[1.15,1.18],[-.5,1.18]],-.92,.92],   // bumper, grille, bonnet
  [[[-.5,1],[1.3,1],[1.15,1.18],[.5,1.6],[-.35,1.62],[-.5,1.17]],-.86,.86],    // windscreen and roof
  [[[-2.4,.22],[-.5,.22],[-.5,.68],[-2.4,.68]],-.9,.9],                          // floor of the open bed
  [[[-2.4,.22],[-.5,.22],[-.5,.94],[-2.4,.94]],-.92,-.74],
  [[[-2.4,.22],[-.5,.22],[-.5,.94],[-2.4,.94]],.74,.92],
  [[[-2.42,.22],[-2.24,.22],[-2.24,.94],[-2.42,.94]],-.92,.92]]                  // tailgate
  .map(([P,a,b])=>({a,b,E:P.map((p,i)=>{const q=P[(i+1)%P.length],dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy);return[dy/l,-dx/l,(dy*p[0]-dx*p[1])/l];}).filter(e=>e[1]>-.9)}));
const FRONT=2.4,SIDE=.92,CORNER=2.4*.68+.55*.73;
// how fast the body may be sent: past 14 m/s only part of the truck's speed goes into it, and it goes over the top
export const carried=v=>v<14?v:14+(v-14)*.35;

export function makeSim(){
  const x=new Float64Array(NJ*3),prev=new Float64Array(NJ*3),last=new Float64Array(NJ*3),out=new Float64Array(NJ*3),from=new Float64Array(NJ*3),to=new Float64Array(NJ*3);
  const L=new Float64Array(STICKS.length),lo=new Float64Array(GIVE.length),hi=new Float64Array(GIVE.length),fold=new Float64Array(BEND.length),walled=new Uint8Array(NJ);
  const S={x,out,from,to,t:0,acc:0,still:0,k:0,phase:0,s:1,base:0,hard:0,thud:0,rolled:0};
  const dist=(a,i,j)=>Math.hypot(a[i*3]-a[j*3],a[i*3+1]-a[j*3+1],a[i*3+2]-a[j*3+2]);
  // keeps two points between min and max apart, the lighter one giving way more
  const hold=(i,j,min,max)=>{const a=i*3,b=j*3,dx=x[b]-x[a],dy=x[b+1]-x[a+1],dz=x[b+2]-x[a+2],d=Math.sqrt(dx*dx+dy*dy+dz*dz);if(d>=min&&d<=max||d<1e-6)return;
    const w=INV[i]+INV[j],k=(d-(d<min?min:max))/d/w,p=k*INV[i],q=k*INV[j];x[a]+=dx*p;x[a+1]+=dy*p;x[a+2]+=dz*p;x[b]-=dx*q;x[b+1]-=dy*q;x[b+2]-=dz*q;};
  const add=(i,dx,dy,dz,k)=>{x[i*3]+=dx*k;x[i*3+1]+=dy*k;x[i*3+2]+=dz*k;};
  // the way a joint may go: knees only forwards of the line from hip to foot, elbows only back from shoulder to hand
  const hinge=(a,m,b,lx,ly,lz,sign,min)=>{const A=a*3,M=m*3,B=b*3,ex=x[B]-x[A],ey=x[B+1]-x[A+1],ez=x[B+2]-x[A+2],l2=ex*ex+ey*ey+ez*ez;if(l2<1e-6)return;
    let nx=(ey*lz-ez*ly)*sign,ny=(ez*lx-ex*lz)*sign,nz=(ex*ly-ey*lx)*sign;const n=Math.sqrt(nx*nx+ny*ny+nz*nz);if(n<.35*Math.sqrt(l2))return;nx/=n;ny/=n;nz/=n;
    const t=((x[M]-x[A])*ex+(x[M+1]-x[A+1])*ey+(x[M+2]-x[A+2])*ez)/l2,d=(x[M]-x[A]-ex*t)*nx+(x[M+1]-x[A+1]-ey*t)*ny+(x[M+2]-x[A+2]-ez*t)*nz,c=min-d;if(c<=0)return;
    add(m,nx,ny,nz,c*.6);add(a,nx,ny,nz,-c*.3);add(b,nx,ny,nz,-c*.3);};
  function relax(n){const s=S.s;for(let it=0;it<n;it++){
    for(let k=0;k<STICKS.length;k++)hold(STICKS[k][0],STICKS[k][1],L[k],L[k]);
    for(let k=0;k<GIVE.length;k++)hold(GIVE[k][0],GIVE[k][1],lo[k],hi[k]);
    for(let k=0;k<BEND.length;k++)hold(BEND[k][0],BEND[k][2],fold[k],9);
    for(let k=0;k<APART.length;k++)hold(APART[k][0],APART[k][1],APART[k][2]*s,9);
    {// the hips' own left, for the knees; the shoulders', for the elbows
      let lx=x[LHP*3]-x[RHP*3],ly=x[LHP*3+1]-x[RHP*3+1],lz=x[LHP*3+2]-x[RHP*3+2];hinge(LHP,LK,LF,lx,ly,lz,1,.015*s);hinge(RHP,RK,RF,lx,ly,lz,1,.015*s);
      // and a thigh does not swing far behind the body
      {const ux=x[CHE*3]-x[PEL*3],uy=x[CHE*3+1]-x[PEL*3+1],uz=x[CHE*3+2]-x[PEL*3+2];let fx_=ly*uz-lz*uy,fy=lz*ux-lx*uz,fz=lx*uy-ly*ux;const n=Math.hypot(fx_,fy,fz)||1;fx_/=n;fy/=n;fz/=n;
        for(const[h,k]of[[LHP,LK],[RHP,RK]]){const d=(x[k*3]-x[h*3])*fx_+(x[k*3+1]-x[h*3+1])*fy+(x[k*3+2]-x[h*3+2])*fz,c=-.15*s-d;if(c>0){add(k,fx_,fy,fz,c*.6);add(h,fx_,fy,fz,-c*.4);}}}
      lx=x[LS*3]-x[RS*3];ly=x[LS*3+1]-x[RS*3+1];lz=x[LS*3+2]-x[RS*3+2];hinge(LS,LE,LH,lx,ly,lz,-1,-.02*s);hinge(RS,RE,RH,lx,ly,lz,-1,-.02*s);}
    {const a=PEL*3,b=CHE*3,ex=x[b]-x[a],ey=x[b+1]-x[a+1],ez=x[b+2]-x[a+2],l2=ex*ex+ey*ey+ez*ez||1;for(const i of OUT){const p=i*3,t=clamp(((x[p]-x[a])*ex+(x[p+1]-x[a+1])*ey+(x[p+2]-x[a+2])*ez)/l2),dx=x[p]-x[a]-ex*t,dy=x[p+1]-x[a+1]-ey*t,dz=x[p+2]-x[a+2]-ez*t,d=Math.hypot(dx,dy,dz),min=(i===HEA?.2:.17)*s;
      if(d<min&&d>1e-5){const k=(min-d)/d;add(i,dx,dy,dz,k*.8);add(PEL,dx,dy,dz,-k*.2*(1-t));add(CHE,dx,dy,dz,-k*.2*t);}}}}}
  // joints: where they stand now. base: how far their feet are above the ground (a doorstep, a jetty)
  S.start=(joints,rest,s,vx,vy,vz,base)=>{x.set(joints);S.s=s;S.base=base;S.t=S.acc=S.still=S.k=S.phase=S.hard=S.thud=S.rolled=0;
    const len=(i,j)=>dist(rest,i,j)*s;for(let k=0;k<STICKS.length;k++)L[k]=len(...STICKS[k]);
    for(let k=0;k<GIVE.length;k++){const[i,j,a,b]=GIVE[k],l=len(i,j),now=dist(x,i,j);lo[k]=Math.min(l*a,now);hi[k]=Math.max(l*b,now);}
    for(let k=0;k<BEND.length;k++){const[a,m,b,f]=BEND[k];fold[k]=Math.min((len(a,m)+len(m,b))*f,dist(x,a,b));}
    for(let i=0;i<NJ*3;i+=3){prev[i]=x[i]-vx*H;prev[i+1]=x[i+1]-vy*H;prev[i+2]=x[i+2]-vz*H;}last.set(x);out.set(x);walled.fill(0);};
  // add a velocity to one point
  S.push=(i,vx,vy,vz)=>{prev[i*3]-=vx*H;prev[i*3+1]-=vy*H;prev[i*3+2]-=vz*H;};
  // the bumper arrives. c is the truck; l how far off its middle line the person is, to the right
  S.hit=(c,l,seed)=>{const v=Math.abs(c.v),sg=Math.sign(c.v)||1,dir=c.h+(c.slip||0),fx_=Math.cos(dir)*sg,fz=Math.sin(dir)*sg,ch=Math.cos(c.h),sh=Math.sin(c.h),sd=Math.sign(l)||(seed>.5?1:-1);
    // mostly the way the truck was going. Off centre, a little out to that side as well
    const off=clamp((Math.abs(l)-.3)/.85),a=off*.6,nx=fx_*Math.cos(a)-sh*sd*sg*Math.sin(a),nz=fz*Math.cos(a)+ch*sd*sg*Math.sin(a),
      graze=clamp((1.3-Math.abs(l))/.65,.3,1),V=carried(v)*1.04*graze;
    for(let i=0;i<NJ;i++){const p=i*3,h=(x[p+1]-groundAt(x[p],x[p+2])-S.base)/S.s,side=-(x[p]-c.x)*sh+(x[p+2]-c.z)*ch,
        // the bumper and bonnet edge meet legs and hips; the rest of them lags behind and folds over
        w=h<.25?.7:h<.65?1.02:h<1.1?1:h<1.3?.62:h<1.55?.38:.24,
        // only as much of them as is in the way: the other side is left behind, and round they go
        in_=clamp((1.28-Math.abs(side))/.5,.18,1),d=V*w*in_,
        was=((x[p]-prev[p])*nx+(x[p+2]-prev[p+2])*nz)/H,dv=Math.max(0,d-was),
        lift=Math.min(3.2,(h<.25?.11:h<.65?.085:h<1.1?.05:.01)*V)+Math.min(2,Math.max(0,v-12)*.11)*graze,
        // the bumper catches them: little is left of the way they were running across it
        ax=(x[p]-prev[p])/H,az=(x[p+2]-prev[p+2])/H,keep_=1-.65*in_,along=ax*nx+az*nz;
      prev[p]=x[p]-(nx*(along+dv)+(ax-nx*along)*keep_)*H;prev[p+2]=x[p+2]-(nz*(along+dv)+(az-nz*along)*keep_)*H;prev[p+1]-=lift*in_*H;}
    // nobody is quite symmetrical
    S.push(LH,-sh*(seed-.3)*3,1.5*seed,ch*(seed-.3)*3);S.push(RH,sh*(seed-.3)*2,1.5*(1-seed),-ch*(seed-.3)*2);
    if(v>6){const k=(seed-.5)*2.4;S.push(LF,-sh*k,0,ch*k);S.push(HEA,sh*k*.6,0,-ch*k*.6);}};
  // the point is inside the truck: out by the face it came in through, moving on at least as fast as that face
  function truck(c,tx,tz,px,pz,ch,sh,vx,vz){
    for(let i=0;i<NJ;i++){const p=i*3,dx=x[p]-tx,dz=x[p+2]-tz,u=dx*ch+dz*sh,l=-dx*sh+dz*ch,y=x[p+1]-c.y,r=RAD[i]*S.s;
      if(u<-2.5-r||u>FRONT+r||l<-SIDE-r||l>SIDE+r||y>1.65+r||y<.22-r)continue;
      for(const P of PARTS){if(l<P.a-r||l>P.b+r)continue;let inside=true;for(const e of P.E)if(e[0]*u+e[1]*y-e[2]>r){inside=false;break;}if(!inside)continue;
        // where it was, as the truck saw it then
        const qx=prev[p]-px,qz=prev[p+2]-pz,u0=qx*ch+qz*sh,l0=-qx*sh+qz*ch,y0=prev[p+1]-c.y;
        let best=1e9,pen=0,nu=0,ny=0,nl=0;
        const face=(depth,was,a,b,d)=>{const cost=depth-(was>-.03?10:0);if(cost<best){best=cost;pen=depth;nu=a;ny=b;nl=d;}};
        for(const e of P.E)face(r-(e[0]*u+e[1]*y-e[2]),e[0]*u0+e[1]*y0-e[2]-r,e[0],e[1],0);
        face(P.b+r-l,l0-P.b-r,0,0,1);face(l-P.a+r,P.a-r-l0,0,0,-1);
        // the front corners are round: whoever meets one is turned off to that side
        if(P===PARTS[0]){const sd=l<0?-1:1,d=CORNER+r-(u*.68+l*sd*.73);if(d<=0)continue;face(d,u0*.68+l0*sd*.73-CORNER-r,.68,0,sd*.73);}
        if(pen<=0)continue;
        pen=Math.min(pen,Math.max(.05,Math.abs(c.v)*H*1.15));
        const wx=nu*ch-nl*sh,wz=nu*sh+nl*ch;let ux=(x[p]-prev[p])/H,uy=(x[p+1]-prev[p+1])/H,uz=(x[p+2]-prev[p+2])/H;
        const rel=(ux-vx)*wx+uy*ny+(uz-vz)*wz;if(rel<0){const k=-rel*1.1,was=uy;ux+=wx*k;uy+=ny*k;uz+=wz*k;
          // a sloped bonnet at speed would throw them over the houses: only so much of it goes upwards
          uy=Math.min(uy,Math.max(was,Math.min(4,.6+Math.abs(c.v)*.11)));}
        // bonnets are smooth
        ux+=(vx-ux)*.012;uz+=(vz-uz)*.012;
        // already on the road and the truck coming: flicked out of its way, rolling
        if(S.t>.55&&x[p+1]-groundAt(x[p],x[p+2])<.45&&Math.abs(c.v)>1){const sd=Math.sign(l)||1,out_=Math.min(5,1.5+Math.abs(c.v)*.25),k=out_-(-ux*sh+uz*ch)*sd;if(k>0){ux-=sh*sd*k*.25;uz+=ch*sd*k*.25;}}
        x[p]+=wx*pen;x[p+1]+=ny*pen;x[p+2]+=wz*pen;prev[p]=x[p]-ux*H;prev[p+1]=x[p+1]-uy*H;prev[p+2]=x[p+2]-uz*H;break;}}}
  function ground(){for(let i=0;i<NJ;i++){const p=i*3,floor=groundAt(x[p],x[p+2])+S.base+RAD[i]*S.s;if(x[p+1]>=floor)continue;
      let vx=x[p]-prev[p],vy=x[p+1]-prev[p+1],vz=x[p+2]-prev[p+2];const into=Math.max(0,-vy),h=Math.hypot(vx,vz),k=h>1e-9?Math.max(0,h-MU*(G*H*H+into*.6))/h:0;
      if(into>2.5*H&&(i===PEL||i===CHE))S.hard=Math.max(S.hard,into/H);
      x[p+1]=floor;prev[p]=x[p]-vx*k;prev[p+2]=x[p+2]-vz*k;prev[p+1]=floor-(into>1.8*H?into*.18:0);}}
  function walls(map){for(let i=0;i<NJ;i++){const p=i*3,a=x[p],b=x[p+2];if(!(map.wall(a,b)||map.inside(a,b))){walled[i]=0;continue;}
      if(walled[i]||map.wall(last[p],last[p+2])||map.inside(last[p],last[p+2])){walled[i]=1;continue;} // stood there to begin with
      const vx=a-prev[p],vz=b-prev[p+2];x[p]=last[p];x[p+2]=last[p+2];prev[p]=x[p]+vx*.2;prev[p+2]=x[p+2]+vz*.2;}}
  // c may be null. Returns true once they lie still
  S.step=(dt,c,map)=>{S.acc+=Math.min(dt,.1);const n=Math.min(12,S.acc/H+1e-6|0);S.acc=Math.max(0,S.acc-n*H);
    const v=c?c.v:0,dir=c?c.h+(c.slip||0):0,vx=Math.cos(dir)*v,vz=Math.sin(dir)*v,ch=c?Math.cos(c.h):1,sh=c?Math.sin(c.h):0,near=c&&Math.abs(c.x-x[0])<9+Math.abs(v)*dt&&Math.abs(c.z-x[2])<9+Math.abs(v)*dt;
    for(let k=0;k<n;k++){last.set(x);S.t+=H;
      for(let p=0;p<NJ*3;p+=3){let a=(x[p]-prev[p])*.997,b=(x[p+1]-prev[p+1])*.997,d=(x[p+2]-prev[p+2])*.997;const m=Math.sqrt(a*a+b*b+d*d),most=28*H;if(m>most){a*=most/m;b*=most/m;d*=most/m;}
        prev[p]=x[p];prev[p+1]=x[p+1];prev[p+2]=x[p+2];x[p]+=a;x[p+1]+=b-G*H*H;x[p+2]+=d;}
      relax(4);
      // where the truck was at this moment of the frame
      if(near){const ago=(n-1-k)*H+S.acc,tx=c.x-vx*ago,tz=c.z-vz*ago;truck(c,tx,tz,tx-vx*H,tz-vz*H,ch,sh,vx*carried(Math.abs(v))/(Math.abs(v)||1),vz*carried(Math.abs(v))/(Math.abs(v)||1));}
      relax(2);if(map)walls(map);ground();
      // nobody rides along: off the side they go
      if(c&&S.t>1.1){const dx=x[0]-c.x,dz=x[2]-c.z,u=dx*ch+dz*sh,l=-dx*sh+dz*ch;if(Math.abs(u)<2.6&&Math.abs(l)<1.2&&x[1]-c.y>.5){const sd=Math.sign(l)||1;for(let p=0;p<NJ*3;p+=3){const now=(-(x[p]-prev[p])*sh+(x[p+2]-prev[p+2])*ch)*sd,add_=3.5*H-now;if(add_>0){prev[p]+=sh*sd*add_;prev[p+2]-=ch*sd*add_;}}}}}
    if(!(Math.abs(x[0]+x[1]+x[2]+x[HEA*3+1]+x[LF*3]+x[RH*3+2])<1e7)){x.set(last);for(let i=0;i<NJ*3;i++){if(!Number.isFinite(x[i]))x[i]=out[i];prev[i]=x[i];}S.t=9;}
    const al=clamp(S.acc/H);for(let i=0;i<NJ*3;i++)out[i]=last[i]+(x[i]-last[i])*al;
    let sp=0;for(let p=0;p<NJ*3;p+=3)sp+=(x[p]-prev[p])**2+(x[p+1]-prev[p+1])**2+(x[p+2]-prev[p+2])**2;sp/=NJ*H*H;
    const low=x[1]-groundAt(x[0],x[2])-S.base<.5;
    // on the road and nearly done: the sticks and the road would go on trading little kicks for ever
    if(low&&sp<3&&S.t>.6)for(let i=0;i<NJ*3;i++)prev[i]+=(x[i]-prev[i])*Math.min(.5,dt*9);
    S.sp=sp;S.still=sp<.45&&low&&S.t>.5?S.still+dt:0;return S.still>.22||S.t>3.2&&low||S.t>4.4;};
  // draws the limbs into the pose in S.to; k from 0 to 1
  S.blend=k=>{if(!S.phase){S.phase=1;from.set(out);}S.k=k;const e=k*k*(3-2*k);for(let i=0;i<NJ*3;i++)x[i]=mix(from[i],to[i],e);
    // a straight line between two poses passes through itself and the road: the bones stay their length and on top of it
    if(k<1)for(let it=0;it<8;it++){for(let n=0;n<STICKS.length;n++)hold(STICKS[n][0],STICKS[n][1],L[n],L[n]);for(let i=0;i<NJ;i++){const p=i*3,floor=groundAt(x[p],x[p+2])+S.base+RAD[i]*S.s;if(x[p+1]<floor)x[p+1]+=(floor-x[p+1])*(1-e*e);}}
    out.set(x);last.set(x);prev.set(x);};
  return S;}

// ---------- which way a body lies, for drawing it as one of the crowd ----------
// the crowd's shader turns a figure by yaw, then pitch, then a twist about its own length: find the three
export function lie(o,out){const n=(a,b,c)=>{const l=Math.hypot(a,b,c)||1;return[a/l,b/l,c/l];};
  const u=n(o[CHE*3]-o[0],o[CHE*3+1]-o[1],o[CHE*3+2]-o[2]);let l=[o[LS*3]-o[RS*3]+o[LHP*3]-o[RHP*3],o[LS*3+1]-o[RS*3+1]+o[LHP*3+1]-o[RHP*3+1],o[LS*3+2]-o[RS*3+2]+o[LHP*3+2]-o[RHP*3+2]];
  const d=l[0]*u[0]+l[1]*u[1]+l[2]*u[2];l=n(l[0]-u[0]*d,l[1]-u[1]*d,l[2]-u[2]*d);
  const a=Math.acos(clamp(u[1],-1,1)),yaw=a>.02&&a<Math.PI-.02?Math.atan2(u[0],u[2]):Math.atan2(-l[2],l[0]),c=Math.cos(yaw),s=Math.sin(yaw),lx=l[0]*c-l[2]*s,lz=l[0]*s+l[2]*c;
  out.yaw=yaw;out.pitch=a;out.twist=Math.atan2(l[1]*Math.sin(a)-lz*Math.cos(a),lx);return out;}
// face down when the chest looks at the ground
export function faceDown(o){const ux=o[CHE*3]-o[0],uz=o[CHE*3+2]-o[2],lx=o[LS*3]-o[RS*3],lz=o[LS*3+2]-o[RS*3+2];return uz*lx-ux*lz<0;}

// ---------- the skinned copies ----------
// From the baked person: one mesh per material out of the pieces the crowd is drawn from, and the skeleton at rest.
// P holds, per piece, the positions, normals and weights the bake already worked out. Call with the model standing still.
export function skinned(P,joints,copies){
  const sk=P[0].q.skeleton,bones=sk.bones,inverses=sk.boneInverses,n=bones.length,at=new Map(bones.map((b,i)=>[b,i]));
  const order=[],seen=new Set(),visit=i=>{if(seen.has(i))return;const p=at.get(bones[i].parent);if(p!==undefined)visit(p);seen.add(i);order.push(i);};for(let i=0;i<n;i++)visit(i);
  const rest=bones.map((b,i)=>{const W=b.matrixWorld.clone(),p=at.get(b.parent),pos=new THREE.Vector3(),q=new THREE.Quaternion(),s=new THREE.Vector3();W.decompose(pos,q,s);
    return{p:p??-1,q,s,local:(p===undefined?new THREE.Matrix4():bones[p].matrixWorld.clone().invert()).multiply(W),off:null};});
  for(const r of rest)if(r.p>=0)r.off=new THREE.Vector3().setFromMatrixPosition(r.local);
  const J=JOINTS.map(k=>bones.findIndex(b=>b.name.endsWith('Bip01_'+k))),find=k=>bones.findIndex(b=>b.name.endsWith('Bip01_'+k));
  const vec=(j,k)=>new THREE.Vector3(joints[k*3]-joints[j*3],joints[k*3+1]-joints[j*3+1],joints[k*3+2]-joints[j*3+2]).normalize();
  const basis=(o,up0,up1,l0,l1,out,m,a,b,c)=>{b.set(o[up1*3]-o[up0*3],o[up1*3+1]-o[up0*3+1],o[up1*3+2]-o[up0*3+2]).normalize();a.set(o[l0*3]-o[l1*3],o[l0*3+1]-o[l1*3+1],o[l0*3+2]-o[l1*3+2]);a.addScaledVector(b,-a.dot(b)).normalize();c.crossVectors(a,b);return out.setFromRotationMatrix(m.makeBasis(a,b,c));};
  const M=new THREE.Matrix4(),va=new THREE.Vector3(),vb=new THREE.Vector3(),vc=new THREE.Vector3();
  const hipsRest=basis(joints,PEL,CHE,LHP,RHP,new THREE.Quaternion(),M,va,vb,vc).invert(),chestRest=basis(joints,CHE,NEC,LS,RS,new THREE.Quaternion(),M,va,vb,vc).invert();
  // bone, how it is turned: 0 with the hips, 1 halfway, 2 with the chest, 3 swung from its parent's turn to aim at the next point
  const drive=new Array(n);const set=(k,v)=>{const i=find(k);if(i>=0)drive[i]=v;};
  set('Pelvis',{mode:0,at:PEL});set('Spine',{mode:0});set('Spine1',{mode:1});set('Spine2',{mode:2,at:CHE});set('Neck',{mode:2,at:NEC});set('Head',{mode:3,a:NEC,b:HEA});
  for(const s of['L','R']){const i=s==='L'?0:1;set(s+'_UpperArm',{mode:3,a:LS+i,b:LE+i,at:LS+i});set(s+'_Forearm',{mode:3,a:LE+i,b:LH+i});set(s+'_Thigh',{mode:3,a:LHP+i,b:LK+i,at:LHP+i});set(s+'_Calf',{mode:3,a:LK+i,b:LF+i});}
  for(const d of drive)if(d?.mode===3)d.dir=vec(d.a,d.b);
  // one geometry per material, packed small: positions are model metres, so the bind matrix is the identity
  const groups=new Map();for(const x of P){const m=x.q.material;(groups.get(m)||groups.set(m,[]).get(m)).push(x);}
  const parts=[...groups].map(([m,L])=>{let nv=0,ni=0;for(const x of L){nv+=x.n;ni+=x.q.geometry.index.count;}
    const pos=new Float32Array(nv*3),nor=new Int8Array(nv*4),uv=new Float32Array(nv*2),si=new Uint8Array(nv*4),sw=new Uint8Array(nv*4),ix=new(nv>65535?Uint32Array:Uint16Array)(ni);let v0=0,i0=0;
    for(const x of L){pos.set(x.p,v0*3);const A=x.q.geometry.attributes.uv,I=x.q.geometry.index;for(let i=0;i<x.n;i++){for(let k=0;k<3;k++)nor[(v0+i)*4+k]=Math.round(x.o[i*3+k]*127);uv[(v0+i)*2]=A.getX(i);uv[(v0+i)*2+1]=A.getY(i);for(let k=0;k<4;k++){si[(v0+i)*4+k]=x.si[i*4+k]/16;sw[(v0+i)*4+k]=Math.round(x.sw[i*4+k]*255);}}
      for(let i=0;i<I.count;i++)ix[i0+i]=I.getX(i)+v0;v0+=x.n;i0+=I.count;}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nor,4),3,0,true));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('skinIndex',new THREE.BufferAttribute(si,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4,true));g.setIndex(new THREE.BufferAttribute(ix,1));g.userData.keep=true;
    g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,0,0),2);if(!globalThis.keepPictures)freeze({geometry:g});
    const cut=/opacity/.test(m.name),body=/body/.test(m.name),make=()=>{const o=new THREE.MeshStandardMaterial({map:m.map,roughness:.82,alphaTest:cut?.4:0,side:cut?2:0});o.userData.key=cut?'ragc':'ragp';return fx(o);};
    return{g,cut,body,make,mat:body?null:make()};});
  // the ends that hang past a point: how far they reach, in their own bone, at rest
  for(const[k,c,extra]of[['L_Foot','L_Toe0',1.55],['R_Foot','R_Toe0',1.55],['L_Hand','L_Finger2',2.6],['R_Hand','R_Finger2',2.6]]){const i=find(k),j=find(c);if(i>=0&&j>=0)drive[i]={mode:4,tip:new THREE.Vector3().setFromMatrixPosition(bones[j].matrixWorld).sub(new THREE.Vector3().setFromMatrixPosition(bones[i].matrixWorld)).multiplyScalar(extra)};}
  const identity=new THREE.Matrix4(),one=()=>{
    const B=[...Array(n)].map(()=>({matrixWorld:new THREE.Matrix4()})),skeleton=new THREE.Skeleton(B,inverses);skeleton.computeBoneTexture();
    const world=[...Array(n)].map(()=>new THREE.Quaternion()),mats=[];
    const meshes=parts.map(p=>{const mat=p.mat||p.make();if(p.body)mats.push(mat);const w=new THREE.SkinnedMesh(p.g,mat);w.bindMode=THREE.DetachedBindMode;w.bind(skeleton,identity);w.frustumCulled=false;w.castShadow=!p.cut;w.receiveShadow=true;w.visible=false;w.boundingSphere=new THREE.Sphere(new THREE.Vector3(),2);return w;});
    const hips=new THREE.Quaternion(),chest=new THREE.Quaternion(),q=new THREE.Quaternion(),base=new THREE.Quaternion(),m=new THREE.Matrix4(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),pos=new THREE.Vector3(),o=new Float64Array(NJ*3);
    return{meshes,busy:false,
      // j: the sixteen points in the world. s: the person's size. tint: what their clothes are multiplied by
      pose(j,s,tint){for(let i=0;i<NJ*3;i++)o[i]=(j[i]-j[i%3])/s;
        basis(o,PEL,CHE,LHP,RHP,hips,m,a,b,c).multiply(hipsRest);basis(o,CHE,NEC,LS,RS,chest,m,a,b,c).multiply(chestRest);
        for(const i of order){const r=rest[i],d=drive[i],W=B[i].matrixWorld,P0=r.p<0?null:B[r.p].matrixWorld;
          if(!d){if(P0)W.multiplyMatrices(P0,r.local);else W.copy(r.local);continue;}
          if(d.at!==undefined)pos.set(o[d.at*3],o[d.at*3+1],o[d.at*3+2]);else pos.copy(r.off).applyMatrix4(P0);
          const turn=world[i];
          if(d.mode===4){ // as the limb carries it, unless that puts its end into the ground: then turned up to lie on it
            turn.copy(world[r.p]);a.copy(d.tip).applyQuaternion(turn);const floor=(groundAt(j[0]+pos.x*s,j[2]+pos.z*s)+.035-j[1])/s,low=floor-pos.y;
            if(a.y<low){const l=a.length(),y=Math.min(low,l*.95),h=Math.hypot(a.x,a.z)||1e-6,k=Math.sqrt(l*l-y*y)/h;b.set(a.x*k,y,a.z*k).normalize();turn.premultiply(base.setFromUnitVectors(a.normalize(),b));}
            W.compose(pos,q.copy(turn).multiply(r.q),r.s);continue;}
          if(d.mode===0)turn.copy(hips);else if(d.mode===2)turn.copy(chest);else if(d.mode===1)turn.slerpQuaternions(hips,chest,.5);
          else{
            // the parent's turn first, then the shortest swing onto the line between the two points
            base.copy(d.a===NEC?chest:d.a===LE||d.a===RE||d.a===LK||d.a===RK?world[r.p]:d.a===LS||d.a===RS?chest:hips);a.copy(d.dir).applyQuaternion(base);b.set(o[d.b*3]-o[d.a*3],o[d.b*3+1]-o[d.a*3+1],o[d.b*3+2]-o[d.a*3+2]).normalize();turn.setFromUnitVectors(a,b).multiply(base);}
          W.compose(pos,q.copy(turn).multiply(r.q),r.s);}
        for(const w of meshes){w.visible=true;w.position.set(j[0],j[1],j[2]);w.scale.setScalar(s);w.updateMatrix();w.boundingSphere.center.set(j[0],j[1],j[2]);}
        for(const mat of mats)mat.color.setRGB(tint[0],tint[1],tint[2]);},
      hide(){for(const w of meshes)w.visible=false;}};};
  const all=[...Array(copies)].map(one);return{all,meshes:all.flatMap(p=>p.meshes),J,take:()=>all.find(p=>!p.busy)};}
export const COPIES=LEAN?2:3;
