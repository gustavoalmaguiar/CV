// Arcade truck: grip, weight, solid things that stay solid. No input? The road does the steering.
import {clamp,mix,ss,groundAt,shoreAt} from './core.js';
export function makeDrive(tour){
  const c={x:0,y:0,z:0,h:0,v:0,vy:0,steer:0,s:0,lat:0,air:0,pitch:0,roll:0,slip:0,free:0,bump:0,hit:0,on:null},ok={x:0,z:0,h:0};let zone=null;const moving=[];
  const nearest=()=>{let b=1e9,bs=c.s;for(let s=c.s-24;s<=c.s+24;s+=2){const[x,z]=tour.at(s),d=(x-c.x)**2+(z-c.z)**2;if(d<b){b=d;bs=s;}}const h=tour.dir(bs),[x,z]=tour.at(bs);c.s=bs;c.lat=-(c.x-x)*Math.sin(h)+(c.z-z)*Math.cos(h);return Math.sqrt(b);};
  const relocate=()=>{let b=1e9,bs=c.s;for(let s=zone.s0-330;s<=zone.s0+330;s+=4){const[x,z]=tour.at(s),d=(x-c.x)**2+(z-c.z)**2;if(d<b){b=d;bs=s;}}c.s=bs;return Math.sqrt(b);};
  const lane=s=>zone?.map?zone.map.lat(s-zone.s0):1.25;const put=(s,l=lane(s))=>{const[x,z,h]=tour.side(s,l);Object.assign(c,{x,z,h,s,v:0,vy:0,steer:0,air:0,free:0,slip:0,hit:0});Object.assign(ok,{x,z,h});c.y=groundAt(x,z);};
  // deepest contact of a disc with walls, houses, trunks, posts, parked cars, traffic and cattle: [x0,z0,x1,z1,height,radius]
  const touch=(px,pz,r)=>{let best=null;const test=q=>{const ex=q[2]-q[0],ez=q[3]-q[1],t=clamp(((px-q[0])*ex+(pz-q[1])*ez)/(ex*ex+ez*ez||1)),dx=px-q[0]-ex*t,dz=pz-q[1]-ez*t,l=Math.hypot(dx,dz)||1e-4,p=r+q[5]-l;if(p>0&&!(q[4]<2&&c.y-groundAt(c.x,c.z)>.45)&&(!best||p>best.p))best={p,nx:dx/l,nz:dz/l,h:q[4]};};
    const g=zone?.solid;if(g){const i=Math.floor(px/16),j=Math.floor(pz/16);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const L=g[(i+a)+','+(j+b)];if(L)for(const q of L)test(q);}}for(const q of moving)test(q);return best;};
  const low=(x,z)=>{const y=c.y;c.y=groundAt(c.x,c.z);const q=touch(x,z,.9);c.y=y;return q&&q.h<2;};
  const inside=()=>{const m=zone?.map;if(!m)return false;const a=Math.cos(c.h),b=Math.sin(c.h);return m.inside(c.x,c.z)||m.inside(c.x+a*1.6,c.z+b*1.6)||m.inside(c.x-a*1.5,c.z-b*1.5);};
  function solve(){c.bump=0;moving.length=0;zone?.near?.(c.x,c.z,moving);
    for(let k=0;k<3;k++){let any=0;for(const f of[1.5,.1,-1.35]){const q=touch(c.x+Math.cos(c.h)*f,c.z+Math.sin(c.h)*f,.9);if(!q)continue;any=1;const dir=c.h+c.slip,vn=-c.v*(Math.cos(dir)*q.nx+Math.sin(dir)*q.nz),sp=Math.abs(c.v);
      // a field wall taken fast and head on is a jump, anything else is a wall
      if(q.h<2&&vn>8.5&&!c.air){c.vy=3.4+Math.min(1.6,sp*.06);c.air=1;c.y+=.5;c.v*=.8;c.bump=2;c.hit=vn;return;}
      c.x+=q.nx*q.p;c.z+=q.nz*q.p;if(vn>0){if(vn>2.2){c.bump=1;c.hit=vn;}c.v-=Math.sign(c.v)*vn*(vn/Math.max(sp,.01))*1.18;const side=Math.cos(c.h)*q.nz-Math.sin(c.h)*q.nx;c.h+=side*(f>0?1:f<0?-1:0)*Math.min(.05,.008+vn*.005);}}if(!any)break;}
    // whatever happens, never end up inside a house
    if(inside()){c.x=ok.x;c.z=ok.z;c.h=ok.h;if(Math.abs(c.v)>2.2){c.bump=1;c.hit=Math.abs(c.v);}c.v*=-.2;}else{ok.x=c.x;ok.z=c.z;ok.h=c.h;}}
  function step(dt,inp){
    const off=nearest();let st=inp.steer,manual=Math.abs(st)>.04;c.free=manual?.5:Math.max(0,c.free-dt);
    if(off>40&&(c.look=(c.look||0)+dt)>.5){c.look=0;relocate();}
    // road assist: look ahead along the tour and aim for the right-hand lane
    c.cap=29;if(!manual&&c.free<=0&&off<18&&c.v>.3&&inp.assist!==false){const fw=Math.cos(c.h-tour.dir(c.s))>=0?1:-1,look=4.5+Math.abs(c.v)*.5,[tx,tz]=tour.side(c.s+look*fw,fw>0?lane(c.s+look):-lane(c.s-look)*.9);let a=Math.atan2(tz-c.z,tx-c.x)-c.h;a=Math.atan2(Math.sin(a),Math.cos(a));st=clamp(a*2.6,-1,1);
      // ease off for bends, and for whoever is in front
      for(let d=0;d<56;d+=7){const p=tour.dir(c.s+d*fw,3),q=tour.dir(c.s+(d+9)*fw,3),b=Math.abs(Math.atan2(Math.sin(q-p),Math.cos(q-p)));if(b>.06){const vb=clamp(Math.sqrt(8.5*9/b),4.8,29);c.cap=Math.min(c.cap,Math.sqrt(vb*vb+2*9*Math.max(0,d-2)));}}
      for(const v of zone?.traffic||[]){const dx=v.x-c.x,dz=v.z-c.z,u=dx*Math.cos(c.h)+dz*Math.sin(c.h),l=Math.abs(-dx*Math.sin(c.h)+dz*Math.cos(c.h));if(u>0&&u<34&&l<1.7&&Math.cos(v.h-c.h)>0)c.cap=Math.min(c.cap,Math.max(v.v,3)+Math.max(0,u-9)*.7);}}
    const sp=Math.abs(c.v);c.steer+=(st-c.steer)*(1-Math.exp(-dt*(manual?8:10)));
    if(!c.air){const road=off<4.2,top=road?c.cap:17,acc=inp.go>0?mix(13,2.8,ss(0,top,c.v))*(c.v<top?1:0):0;c.v+=acc*inp.go*dt;if(inp.go<0)c.v+=c.v>.4?-21*dt:(c.v>-7?-8*dt:0);c.v-=c.v*(inp.go>0?.05:.42)*dt+(c.v>top?Math.min(15,(c.v-top)*(road?7:1.8))*dt:0);if(!inp.go&&sp<.35)c.v*=Math.exp(-dt*6);
      const max=mix(.62,.11,ss(2,25,sp)),yaw=c.v/2.75*Math.tan(c.steer*max);c.h+=yaw*dt;c.slip=mix(c.slip,-yaw*sp*.0125,1-Math.exp(-dt*5));c.yaw=yaw;}
    const dir=c.h+c.slip;c.x+=Math.cos(dir)*c.v*dt;c.z+=Math.sin(dir)*c.v*dt;solve();
    // height, slope and landing
    const ch=Math.cos(c.h),sh=Math.sin(c.h),g=(a,b)=>groundAt(c.x+ch*a-sh*b,c.z+sh*a+ch*b),fl=g(1.4,-.7),fr=g(1.4,.7),rl=g(-1.4,-.7),rr=g(-1.4,.7),gy=(fl+fr+rl+rr)/4;
    if(c.air){c.vy-=16*dt;c.y+=c.vy*dt;if(c.vy<0&&c.y<gy+.6&&[1.5,.1,-1.35].some(f=>low(c.x+ch*f,c.z+sh*f))){c.vy=1.9;if(Math.abs(c.v)<4)c.v=c.v<0?-4:4;}if(c.y<=gy){c.y=gy;c.land=Math.min(1,-c.vy*.12);c.air=0;c.vy=0;}}else{const dy=(gy-c.y)/dt;if(dy<c.vy-16*dt-1.6&&sp>9){c.air=1;c.y+=c.vy*dt;}else{c.vy=clamp(dy,-9,9);c.y=gy;}}
    const k=1-Math.exp(-dt*(c.air?2:14));c.pitch=mix(c.pitch,c.air?clamp(c.vy*.03,-.2,.22):Math.atan2((fl+fr-rl-rr)/2,2.8),k);c.roll=mix(c.roll,c.air?c.roll*.9:Math.atan2((fr+rr-fl-rl)/2,1.4),k);
    c.off=off;c.wet=shoreAt(c.x,c.z)<-1.5&&c.y<.6;}
  return{c,lane,put,step,touch,inside,enter(z){zone=z;}};
}
