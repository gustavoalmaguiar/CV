// Arcade truck: a slip angle we control, a boost, solid things it slides along. Never steered? The road does the steering.
// Whoever steers is the driver (c.own) and the road lets go at once: no pull back to the lane, no speed limit but
// lifting off for the bends of the road they are following. It takes over
// again only when the truck runs along the road by itself, after a few seconds of no steering close to it, or when somebody
// who is not steering has run into a wall beside it. Out in the fields the truck stays with whoever took it there.
// The direction of travel is c.h + c.slip. Steering turns that path; the nose sits c.slip away from it, so a drift cannot spin out.
import {clamp,mix,ss,groundAt,shoreAt,roadAt} from './core.js';import {emit} from './bus.js';import {step as cars} from './crash.js';
export const TUNE={
  grip:22,turnR:5.5,                       // m/s2 sideways, and the tightest radius: yaw <= min(v/turnR, grip/v)
  top:29,off:22,boostTop:38,boostOff:28,   // m/s
  driftYaw:16,driftLean:.55,slipIn:.68,slipMid:.47,slipOut:.28,driftFrom:9,driftHold:7,
  charge:[.6,1.4,2.5],reward:[.5,.9,1.5],  // seconds held -> seconds of boost
  rise:18,fall:24,airBoost:[.35,.5],
  helpOut:12,helpIn:1.6,helpWait:.15,
  handsOff:1.6,takeMe:3.5,bendHelp:.75,ownBend:11,shyWalls:.6,       // s, s, and the share of a bend the wheels follow by themselves for a driver
  bend:8.5};                                // m/s2 the assist is willing to use in a bend
export const yawMax=v=>Math.min(Math.abs(v)/TUNE.turnR,TUNE.grip/Math.max(Math.abs(v),.1));
// scoring and challenges hand out boost without holding the truck
let live=null;export const boost=(seconds,why)=>live?.boost(seconds,why);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),lerpK=(dt,rate)=>1-Math.exp(-dt*rate),HEAD=.92;

export function makeDrive(tour){
  const c={x:0,y:0,z:0,h:0,v:0,vy:0,steer:0,s:0,lat:0,air:0,pitch:0,roll:0,slip:0,free:0,help:1,bump:0,hit:0,yaw:0,boost:0,why:'',drift:null,back:0,rescue:0,on:null,spin:0,skid:0,own:false},ok={x:0,z:0,h:0};let zone=null;const moving=[];
  // the truck's own bookkeeping: smoothed hands, time in the air, how long it has been getting nowhere
  const m={hold:{x:0,z:0,t:0},hand:0,auto:0,air:0,told:false,fw:1,reach:0,lead:0,near:{x:0,z:0,t:0},far:{x:0,z:0,t:0},tries:0,since:9,spot:{x:0,z:0},quiet:0,idle:9};
  const nearest=()=>{let b=1e9,bs=c.s;for(let s=c.s-24;s<=c.s+24;s+=2){const[x,z]=tour.at(s),d=(x-c.x)**2+(z-c.z)**2;if(d<b){b=d;bs=s;}}const h=tour.dir(bs),[x,z]=tour.at(bs);c.s=bs;c.lat=-(c.x-x)*Math.sin(h)+(c.z-z)*Math.cos(h);return Math.sqrt(b);};
  const relocate=()=>{let b=1e9,bs=c.s;for(let s=zone.s0-330;s<=zone.s0+330;s+=4){const[x,z]=tour.at(s),d=(x-c.x)**2+(z-c.z)**2;if(d<b){b=d;bs=s;}}c.s=bs;return Math.sqrt(b);};
  const lane=s=>zone?.map?zone.map.lat(s-zone.s0):1.25;
  const anchor=()=>{for(const a of[m.near,m.far])Object.assign(a,{x:c.x,z:c.z,t:0});};
  const giveBoost=(seconds,why)=>{c.boost=Math.max(c.boost,seconds);c.why=why;emit('boost',{on:true,why});};
  const endBoost=()=>{if(!c.boost)return;c.boost=0;emit('boost',{on:false,why:c.why});};
  const tier=t=>TUNE.charge.reduce((n,at)=>n+(t>at),0);
  const endDrift=pay=>{const d=c.drift;if(!d)return;c.drift=null;const size=pay?tier(d.t):0;emit('drift',{on:false,t:d.t,size});if(size)giveBoost(TUNE.reward[size-1],'drift');};
  // back: face down the road, the way a challenge drives a dead end
  const put=(s,l=lane(s),back=false)=>{endDrift(false);endBoost();if(m.told)emit('air',{on:false,t:m.air});const[x,z,h0]=tour.side(s,back?-lane(s)*.9:l),h=back?h0+Math.PI:h0;c.rev=back;Object.assign(c,{x,z,h,s,v:0,vy:0,steer:0,air:0,free:0,help:1,slip:0,hit:0,yaw:0,back:0,rescue:0,land:0,pitch:0,roll:0,spin:0,skid:0,own:false});Object.assign(m,{idle:9,hand:0,auto:0,air:0,told:false,tries:0,since:9,quiet:0,fw:1,reach:0,jumped:false,byHand:false,wait:0,lead:0,aim:null});if(back)m.fw=-1;Object.assign(m.hold,{x,z,t:0});anchor();Object.assign(ok,{x,z,h});c.y=groundAt(x,z);};
  // deepest contact of a disc with walls, houses, trunks, posts, parked cars, traffic and cattle: [x0,z0,x1,z1,height,radius]
  const touch=(px,pz,r,cars=true)=>{let best=null;const test=(q,mv)=>{const ex=q[2]-q[0],ez=q[3]-q[1],t=clamp(((px-q[0])*ex+(pz-q[1])*ez)/(ex*ex+ez*ez||1)),dx=px-q[0]-ex*t,dz=pz-q[1]-ez*t,l=Math.hypot(dx,dz)||1e-4,p=r+q[5]-l;if(p>0&&!(q[4]<2&&c.y-groundAt(c.x,c.z)>.45)&&(!best||p>best.p))best={p,nx:dx/l,nz:dz/l,h:q[4],q,mv};};
    const g=zone?.solid;if(g){const i=Math.floor(px/16),j=Math.floor(pz/16);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const L=g[(i+a)+','+(j+b)];if(L)for(const q of L)test(q,false);}}for(const q of moving)if(cars||!q[6])test(q,true);return best;};
  const kind=q=>{const[x0,z0,x1,z1,,r]=q.q;if(q.mv)return r===.88?'car':'animal';return r===.88?'car':x0===x1&&z0===z1||r===.25?'prop':'wall';};
  const knock=(q,vn)=>{if(c.own&&m.idle>.25&&m.off<16){c.own=false;c.help=0;}if(vn<=2.2)return;c.bump=1;c.hit=vn;if(m.quiet<=0){m.quiet=.3;emit('bump',{k:clamp(vn/14),kind:q?kind(q):'wall',v:Math.abs(c.v)});}};
  const low=(x,z)=>{const y=c.y;c.y=groundAt(c.x,c.z);const q=touch(x,z,.9);c.y=y;return q&&q.h<2;};
  const inside=()=>{const map=zone?.map;if(!map)return false;const a=Math.cos(c.h),b=Math.sin(c.h);return map.inside(c.x,c.z)||map.inside(c.x+a*1.6,c.z+b*1.6)||map.inside(c.x-a*1.5,c.z-b*1.5);};
  // take the part of the motion that goes into a surface with normal (nx,nz); f says which end of the truck met it
  function glance(nx,nz,f){
    const back=c.v<0?Math.PI:0,trav=c.h+c.slip+back,ux=Math.cos(trav),uz=Math.sin(trav),into=-(ux*nx+uz*nz),sp=Math.abs(c.v);if(into<=0||sp<.01)return 0;
    if(into>.3)endDrift(false);
    if(into>HEAD){ // square on: a small bounce, and nothing at all at walking pace
      c.v=sp>3?-c.v*.22:c.v*.5;const side=Math.cos(c.h)*nz-Math.sin(c.h)*nx;c.h+=(side<0?-1:1)*(f>0?1:-1)*(sp>3?.06:.025);
    }else{ // slide: the path follows the wall at once, the nose most of the way, and the squarer the hit the more it costs
      const path=Math.atan2(uz+nz*into,ux+nx*into)-back,d=wrap(path-c.h);c.h+=d*.6;c.slip=clamp(wrap(path-c.h),-TUNE.slipIn,TUNE.slipIn);c.v*=1-into*into;}
    return into*sp;}
  function solve(dt){c.bump=0;{const v=Math.abs(c.v),hit=cars(zone,c,dt);if(hit>1.2){if(hit>4)endDrift(false);if(hit>2.2){c.bump=1;c.hit=hit;if(m.quiet<=0){m.quiet=.3;emit('bump',{k:clamp(hit/14),kind:'car',v});}}}}
    moving.length=0;zone?.near?.(c.x,c.z,moving);
    for(let k=0;k<6;k++){let any=0;for(const f of[1.5,.1,-1.35]){const q=touch(c.x+Math.cos(c.h)*f,c.z+Math.sin(c.h)*f,.9,false);if(!q)continue;any=1;c.x+=q.nx*q.p;c.z+=q.nz*q.p;
      const trav=c.h+c.slip+(c.v<0?Math.PI:0),ux=Math.cos(trav),uz=Math.sin(trav),sp=Math.abs(c.v),vn=-(ux*q.nx+uz*q.nz)*sp;if(vn<=0)continue;
      // a field wall is a wall. Boosting at it on purpose is a jump, and a truck that jumped into a field may jump back out
      if(q.h<2&&vn>8.5&&!c.air&&(c.boost>0&&m.byHand||m.jumped&&(Math.cos(tour.dir(c.s))*uz-Math.sin(tour.dir(c.s))*ux)*c.lat<0)){m.jumped=true;c.vy=3.4+Math.min(1.6,sp*.06);c.air=1;c.y+=.5;c.v*=.8;c.bump=2;c.hit=vn;return;}
      knock(q,glance(q.nx,q.nz,f));
    }if(!any)break;}
    // whatever happens, never end up inside a house: step back, then slide along what the footprint map says is there.
    // The same when a wall and a post hold the truck between them and the six pushes above could not get it out of both
    const stuck=()=>inside()||[1.5,.1,-1.35].some(f=>{const q=touch(c.x+Math.cos(c.h)*f,c.z+Math.sin(c.h)*f,.9,false);return q&&!q.mv&&q.h>2&&q.p>.35;});
    if(stuck()){const map=zone.map,a=Math.cos(c.h),b=Math.sin(c.h);let nx=0,nz=0,f=0;for(const at of[1.6,0,-1.5]){const px=c.x+a*at,pz=c.z+b*at;if(!map.inside(px,pz))continue;f=at||1;for(let k=0;k<8;k++){const X=Math.cos(k*.785),Z=Math.sin(k*.785);if(map.inside(px+X*1.2,pz+Z*1.2)){nx-=X;nz-=Z;}}break;}
      // a turn that fits where it stood is kept, or a wedged truck could never come round
      c.x=ok.x;c.z=ok.z;if(stuck())c.h=ok.h;const h=c.h,l=Math.hypot(nx,nz);if(l>.5)knock(null,glance(nx/l,nz/l,f));else{knock(null,Math.abs(c.v));c.v*=-.2;c.slip=0;}if(stuck())c.h=h;}
    else{ok.x=c.x;ok.z=c.z;ok.h=c.h;}}
  // where the road wants the truck to go: chase a point ahead in the lane, and ease off for what is coming
  // the lane to aim for: swung wide where the road turns tighter than the truck can
  const aim=(s,fw)=>{const l=fw>0?lane(s):-lane(s)*.9,b=wrap(tour.dir(s+4*fw,3)-tour.dir(s-4*fw,3));return tour.side(s,fw*clamp(l-Math.sign(b)*ss(.5,1.3,Math.abs(b))*1.8,-2,2));};
  // how fast the bends ahead can be taken: g is the grip to use, brake how late to slow down
  const bends=(fw,g,brake,far)=>{let cap=99;for(let d=0;d<far;d+=4){const p=tour.dir(c.s+d*fw,3),q=tour.dir(c.s+(d+9)*fw,3),b=Math.abs(wrap(q-p));if(b>.06){const vb=clamp(Math.sqrt(g*9/b),4.8,TUNE.boostTop);cap=Math.min(cap,Math.sqrt(vb*vb+2*brake*Math.max(0,d-3)));}}return cap;};
  function assist(off){const sp=Math.abs(c.v),fw=m.fw,look=4+sp*.38;let[tx,tz]=aim(c.s+look*fw,fw),shy=99;
    // something stands or grazes where the truck means to go: aim beside it
    for(const f of[1,.55]){const q=touch(c.x+(tx-c.x)*f,c.z+(tz-c.z)*f,1.25);if(q&&q.q[6]!==1){const k=Math.min(q.p,2)/Math.max(f,.6);tx+=q.nx*k;tz+=q.nz*k;}}
    // a cow or the bull in the lane: slow down and go round
    for(const b of zone?.herd?.()||[]){const B=b.position;if((B.x-c.x)**2+(B.z-c.z)**2>1600)continue;let near=1e9,at=0;for(let u=0;u<=40;u+=2){const[x,z]=tour.at(c.s+u*fw),d=(x-B.x)**2+(z-B.z)**2;if(d<near){near=d;at=u;}}if(near>36)continue;const[x,z]=tour.at(c.s+at*fw),h=tour.dir(c.s+at*fw),lat=-(B.x-x)*Math.sin(h)+(B.z-z)*Math.cos(h),mine=fw*lane(c.s+at*fw);if(Math.abs(mine-lat)<2.6&&at<look+9){[tx,tz]=tour.side(c.s+Math.max(at,6)*fw,clamp(lat+(mine>=lat?2.7:-2.7),-3,3));}if(Math.abs(mine-lat)<2.6)shy=Math.min(shy,9+Math.max(0,at-8)*.6);}
    const dx=tx-c.x,dz=tz-c.z,a=wrap(Math.atan2(dz,dx)-c.h-c.slip),curve=2*Math.sin(clamp(a,-1.57,1.57))/Math.max(3,Math.hypot(dx,dz)),lock=1+.4*(1-ss(6,11,sp)),steer=clamp(curve*sp/Math.max(yawMax(c.v),.01)*1.1,-lock,lock); // at a crawl the road may turn tighter than the player can
    let cap=Math.min(shy,bends(fw,TUNE.bend,9,84));
    // coming back from the verge, or sideways to the road: not flat out
    if(Math.abs(a)>.3)cap=Math.min(cap,mix(off>4?15:24,6,ss(.3,1.1,Math.abs(a))));
    // whoever drives ahead in this lane, round the bend too: follow, and wait if they stop
    let wait=false;for(const v of zone?.traffic||[]){if(v.loose)continue;const gap=(v.u-(c.s-zone.s0))*fw;if(v.d!==fw||gap<=0||gap>34||Math.hypot(v.x-c.x,v.z-c.z)>40)continue;const k=gap<7.5?v.v*.9:Math.max(v.v,2)+(gap-7.5)*.7;if(k<cap){cap=k;wait=gap<10&&v.v<1;}}
    return{steer,cap,wait};}
  // the way out: as close to the road ahead as there is room for
  const wayOut=()=>{const f=c.rev?-1:1,[tx,tz]=tour.side(c.s+9*f,f*lane(c.s+9*f)),base=Math.atan2(tz-c.z,tx-c.x),clear=a=>[2,3.5,5,6.5].every(k=>{const x=c.x+Math.cos(a)*k,z=c.z+Math.sin(a)*k;return!touch(x,z,1.25)&&!zone?.map?.inside(x,z);});
    // straight on is what just failed
    for(const d of[0,.45,-.45,.9,-.9,1.35,-1.35,1.9,-1.9])if(Math.abs(wrap(base+d-c.h))>.6&&clear(base+d))return base+d;return base+(wrap(c.h-base)>0?-.9:.9);};
  // throttle held and going nowhere: back out and point at the road. Twice in the same place: ask for the fade.
  function unstick(dt,go,wait){m.since+=dt;m.wait=wait?(m.wait||0)+dt:0;
    // the last word, backing out included: three seconds of throttle and never three metres from here
    const h=m.hold;if(!(go>0)||Math.hypot(c.x-h.x,c.z-h.z)>3)Object.assign(h,{x:c.x,z:c.z,t:0});else if((h.t+=dt)>2.75){h.t=0;c.back=0;m.tries=0;c.rescue=1;anchor();return;}
    if(!(go>0)||c.air||c.back>0||m.wait>0&&m.wait<1.5){anchor();return;}
    const{near,far}=m;if(Math.hypot(c.x-near.x,c.z-near.z)>.8)Object.assign(near,{x:c.x,z:c.z,t:0});else near.t+=dt;if(Math.hypot(c.x-far.x,c.z-far.z)>4)Object.assign(far,{x:c.x,z:c.z,t:0});else far.t+=dt;
    if(near.t<.8&&far.t<1.8)return;anchor();endDrift(false);endBoost();
    if(m.tries&&m.since<2&&Math.hypot(c.x-m.spot.x,c.z-m.spot.z)<5){m.tries=0;c.rescue=1;}else{m.tries=1;Object.assign(m.spot,{x:c.x,z:c.z});c.back=.85;m.ahead=false;m.fw=c.rev?-1:1;m.reach=0;m.aim=null;}}

  function step(dt,inp){
    const off=m.off=nearest(),input=clamp(inp.steer||0,-1,1),manual=Math.abs(input)>.04,go=inp.go||0;m.byHand=manual;if(off<4.2&&!c.air)m.jumped=false;
    if(off>40&&(c.look=(c.look||0)+dt)>.5){c.look=0;relocate();}
    m.quiet-=dt;if(c.boost){c.boost-=dt;if(c.boost<=0){c.boost=1e-9;endBoost();}}
    // ---- drift: hold the button while turning at speed
    if(c.drift){if(!c.air)c.drift.t+=dt;c.drift.size=tier(c.drift.t);if(!inp.drift||c.v<TUNE.driftHold||c.back>0)endDrift(true);}
    else if(inp.drift&&Math.abs(input)>.2&&c.v>TUNE.driftFrom&&!c.air&&!c.back){c.drift={dir:Math.sign(input),t:0,size:0};emit('drift',{on:true,t:0,size:0});}
    // ---- help leaves fast when the player steers and comes back softly
    if(manual||c.drift){const f=Math.cos(c.h-tour.dir(c.s));if(f>.3)m.fw=1;else if(f<-.85&&c.v>5)m.fw=-1;}
    // how far out the player meant to be: an overshoot after letting go still gets the road's help, a trip into a field does not
    m.reach=manual||c.drift?off:Math.min(m.reach,off);const near=Math.max(1-ss(8,18,off),(1-ss(16,30,m.reach))*(1-ss(30,45,off)));
    if(manual)c.free=TUNE.helpWait;else c.free=Math.max(0,c.free-dt);
    m.idle=manual||c.drift?0:m.idle+dt;// a thumb that wobbles is not a hand on the wheel
    if(Math.abs(input)>.3||c.drift)c.own=true;
    else if(c.own){const a=wrap(c.h+c.slip-tour.dir(c.s)-(m.fw<0?Math.PI:0));if(m.idle>TUNE.takeMe&&off<16||m.idle>TUNE.handsOff&&off<3.4&&Math.abs(a)<.22&&!c.air)c.own=false;}
    const want=c.own?0:c.free>0?c.help:1;c.help+=(want-c.help)*lerpK(dt,want<c.help?TUNE.helpOut:TUNE.helpIn);
    m.lead-=dt;const w=inp.assist===false||c.v<.3&&!(m.lead>0&&go>0)||c.back>0||c.drift?0:m.lead>0?1:c.help*near;
    let auto={steer:0,cap:99};if(w>.001)auto=m.lead>.6?{steer:clamp(wrap(m.aim-c.h)*2.5,-1,1),cap:9}:assist(off);
    // a driver who is lined up with the road gets part of the bend for free; steering against it, or off it, ends that
    let bend=0,ease=99;if(c.own&&off<4.4&&c.v>5&&!c.drift&&!c.back){const a=wrap(c.h+c.slip-tour.dir(c.s)-(m.fw<0?Math.PI:0)),k=wrap(tour.dir(c.s+(3+c.v*.18)*m.fw,3)-tour.dir(c.s+(c.v*.18-3)*m.fw,3))/6;if(Math.abs(a)<.8&&!c.boost)ease=bends(m.fw,TUNE.ownBend,11,56);if(Math.abs(a)<.6&&input*k>=0)bend=clamp(k*c.v/yawMax(c.v),-1,1)*TUNE.bendHelp*(1-ss(.3,.6,Math.abs(a)));
      // hands off and nearly parallel: the wheel comes back to straight along the road, wherever on it the truck is
      if(!manual&&off<4.4&&Math.abs(a)<.34)bend=clamp(bend-a*1.6*(1-ss(.2,.34,Math.abs(a))),-1,1);}
    // about to scrape along a house: lean away from it, the more the nearer. Square on it does nothing, and an open side street
    // has no wall to lean away from
    if(c.own&&c.v>5&&!c.drift&&!c.back&&!c.air){const p=c.h+c.slip,px=Math.cos(p),pz=Math.sin(p);let lean=0;for(const f of[.55,1]){const L=(3+c.v*.3)*f,q=touch(c.x+px*L,c.z+pz*L,1.15,false);if(q&&!q.mv&&q.h>2){const side=q.nz*px-q.nx*pz;lean+=side*Math.min(1,q.p/.8)*TUNE.shyWalls;}}if(input*lean>=0)bend=clamp(bend+lean,-1,1);}// never against the hands
    m.bend=(m.bend||0)+(bend-(m.bend||0))*lerpK(dt,10);
    m.hand+=(input-m.hand)*lerpK(dt,9);m.auto+=(auto.steer-m.auto)*lerpK(dt,12);c.steer=mix(clamp(m.hand+m.bend,-1,1),m.auto,w);
    const road=off<4.2||roadAt(c.x,c.z)<.3,boosting=c.boost>0,top=boosting?(road?TUNE.boostTop:TUNE.boostOff):(road?TUNE.top:TUNE.off),lim=mix(top,Math.min(top,auto.cap),w);c.cap=lim;
    const sp=Math.abs(c.v);
    if(c.back>0){ // backing out: ours to drive for a moment
      c.back-=dt;if(c.back<.5&&c.back>0&&Math.hypot(c.x-m.spot.x,c.z-m.spot.z)<.5)m.ahead=true;c.v+=((m.ahead?5.5:-5.5)-c.v)*lerpK(dt,6);m.aim??=wayOut();const d=wrap(m.aim-c.h);c.h+=clamp(d,-2.8*dt,2.8*dt);c.slip=0;c.yaw=0;
      if(c.back<=0){c.back=0;c.v=0;c.free=0;c.help=1;m.since=0;m.lead=1.2;c.own=false;anchor();}
    }else if(!c.air){
      if(go<0){endBoost();c.v+=c.v>.4?-21*dt:(c.v>-7?-8*dt:0);}
      else if(c.boost>0){if(c.v<lim)c.v=Math.min(lim,c.v+22*dt);}
      else if(go>0&&c.v<lim)c.v+=mix(14,4.5,ss(0,TUNE.top,c.v))*go*dt;
      if(!c.boost)c.v-=c.v*(go>0?.05:.42)*dt;if(c.drift)c.v-=c.v*.05*dt;
      // too fast for this ground: bleed it off. Too fast for the bend the road is steering: brake
      if(c.v>top)c.v=Math.max(top,c.v-Math.min(9,(c.v-top)*(road?1.3:1.6)+.6)*dt);if(w>0&&c.v>auto.cap)c.v-=Math.min(15,(c.v-auto.cap)*10)*w*dt;
      if(c.v>ease&&go>=0)c.v-=Math.min(13,(c.v-ease)*8)*dt;
      if(!go&&sp<.35)c.v*=Math.exp(-dt*6);
      let path=c.h+c.slip,yaw,slip,rate;
      if(c.drift){const d=c.drift.dir,lean=clamp(m.hand*d,-1,1);yaw=d*TUNE.driftYaw/Math.max(c.v,10)*(1+TUNE.driftLean*lean);slip=-d*mix(TUNE.slipMid,lean>0?TUNE.slipIn:TUNE.slipOut,Math.abs(lean));rate=6;}
      else{yaw=Math.sign(c.v)*c.steer*yawMax(c.v);slip=clamp(-yaw*sp*.0035,-.09,.09);rate=c.skid>0?2.2:9;}
      // knocked round: the body turns under its own motion, and the tyres pull that motion round after it
      if(c.spin){c.h+=c.spin*dt;c.slip=wrap(c.slip-c.spin*dt);c.spin*=Math.exp(-dt*(c.skid>0?3.2:9));if(Math.abs(c.spin)<.02)c.spin=0;}
      if(c.skid>0){c.skid-=dt;path-=c.slip*(1-Math.exp(-dt*3.5));}
      path+=yaw*dt;c.slip=wrap(c.slip+(slip-c.slip)*lerpK(dt,rate));c.h=path-c.slip;c.yaw=yaw;
    }else{ // in the air the stick turns the nose and the path carries on
      const path=c.h+c.slip,turn=input*1.9*dt;c.slip=clamp(wrap(c.slip-turn),-.8,.8);c.h=path-c.slip;c.yaw=0;}
    const dir=c.h+c.slip;c.x+=Math.cos(dir)*c.v*dt;c.z+=Math.sin(dir)*c.v*dt;solve(dt);unstick(dt,go,w>.5&&auto.wait);
    // height, slope and landing
    const ch=Math.cos(c.h),sh=Math.sin(c.h),g=(a,b)=>groundAt(c.x+ch*a-sh*b,c.z+sh*a+ch*b),fl=g(1.4,-.7),fr=g(1.4,.7),rl=g(-1.4,-.7),rr=g(-1.4,.7),gy=(fl+fr+rl+rr)/4;
    if(c.air){c.vy-=(c.vy>0?TUNE.rise:TUNE.fall)*dt;c.y+=c.vy*dt;m.air+=dt;if(!m.told&&m.air>.15){m.told=true;emit('air',{on:true,t:0});}
      if(c.vy<0&&c.y<gy+.6&&[1.5,.1,-1.35].some(f=>low(c.x+ch*f,c.z+sh*f))){c.vy=1.9;if(Math.abs(c.v)<4)c.v=c.v<0?-4:4;}
      if(c.y<=gy){c.y=gy;c.land=Math.min(1,-c.vy*.1);c.air=0;c.vy=0;if(m.told)emit('air',{on:false,t:m.air});if(m.air>TUNE.airBoost[0])giveBoost(TUNE.airBoost[1],'air');m.told=false;m.air=0;}
    }else{const dy=(gy-c.y)/dt;if(dy<c.vy-TUNE.rise*dt-1.6&&sp>9){c.air=1;m.air=0;c.y+=c.vy*dt;}else{c.vy=clamp(dy,-9,9);c.y=gy;}}
    const k=lerpK(dt,c.air?2:14);c.pitch=mix(c.pitch,c.air?clamp(c.vy*.03,-.2,.22):Math.atan2((fl+fr-rl-rr)/2,2.8),k);c.roll=mix(c.roll,c.air?c.roll*.9:Math.atan2((fr+rr-fl-rl)/2,1.4),k);
    c.off=zone?.paved?.(c.x,c.z)?0:off;c.wet=shoreAt(c.x,c.z)<-1.5&&c.y<.6;}
  const api={c,lane,put,step,touch,inside,boost:giveBoost,enter(z){zone=z;}};live=api;return api;
}
