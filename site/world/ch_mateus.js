// São Mateus, tourada à corda: the bull runs after the truck down the street, on a rope held by the pastores.
// Stay just ahead. The closer he is, the faster the points tick; the rope stops him at the end.
import * as THREE from 'three';import {register} from './challenge.js';import {groundAt,rng,clamp,mix,breathe} from './core.js';import {emit,on} from './bus.js';
import {VM,merge,box} from './kit.js';import {someone} from './life.js';import {road,view,limbs} from './ch_road.js';
const CAP=13,ROPE=3,SILVER=1500,GOLD=2500,REAR=1.9,NOSE=1.3,N=1600,DUST=['#b9ad97','#8f8676','#d8d0bd'],PETALS=['#6f8cf0','#8ea4ff','#c8322a','#f3efe2','#e8b93a'];
const P={},O=new THREE.Object3D(),V=new THREE.Vector3(),W=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0),trail=new Float32Array(N*3);
let S=null,burst=()=>{},head=0,count=0;
const facing=h=>Math.PI/2-h;
// the truck's own trail, so the bull goes where it went and never through a wall
const drop=(s,x,z)=>{trail[head*3]=s;trail[head*3+1]=x;trail[head*3+2]=z;head=(head+1)%N;count=Math.min(N,count+1);};
const along=(s,o)=>{let i=(head-1+N)%N;for(let k=1;k<count;k++){const j=(i-1+N)%N;if(trail[j*3]<=s){const a=trail[j*3],b=trail[i*3],f=clamp((s-a)/(b-a||1));o.x=mix(trail[j*3+1],trail[i*3+1],f);o.z=mix(trail[j*3+2],trail[i*3+2],f);return o;}i=j;}o.x=trail[i*3+1];o.z=trail[i*3+2];return o;};
const A={},B={};
const heading=s=>{along(s-1,A);along(s+1,B);return Math.atan2(B.z-A.z,B.x-A.x);};

async function load(st){
  const bull=st.data.bull;if(!bull)return;const R=rng(41),rd=road(st,60,520),M={st,bull,rd,cam:view(),home:{p:bull.position.clone(),r:bull.rotation.y},legs:limbs(bull),crowd:[],men:[],held:false,live:false};
  // a few stretches of low wall to stand on, and balconies where a house front is near the street. The people use three
  // models only: each one in view is a handful of draw calls, and the tints tell them apart
  const walls=[],balc=[],person=(ds,l,o={})=>{const[x,z,h]=st.P(ds,l),p=someone(R,{c:R()*3|0,x,z,hx:x,hz:z,h:h-Math.sign(l)*(Math.PI/2+(R()-.5)*.8),stay:true,...o});p.hh=p.h;p.base=p.clip;st.folk.push(p);M.crowd.push(p);return p;};
  const solid=(x0,z0,x1,z1,h,r)=>(st.solid[Math.floor((x0+x1)/32)+','+Math.floor((z0+z1)/32)]??=[]).push([x0,z0,x1,z1,h,r]);
  for(let ds=140;ds<430;ds+=3.2){await breathe();for(const sd of[-1,1]){
    let front=0;for(let l=3.6;l<9;l+=.25){const[x,z]=st.P(ds,sd*l);if(st.map.wall(x,z)){front=l;break;}}
    if(front>4&&R()<.55&&[-.9,.9].every(u=>st.map.wall(...st.P(ds+u,sd*(front+.35))))){const[x,z,h]=st.P(ds,sd*(front-.4));balc.push([x,groundAt(x,z)+2.65,z,h+(sd>0?Math.PI:0)]);for(const u of[-.45,.45])if(R()<.8)person(ds+u,sd*(front-.35),{y:2.72,clip:R()<.4?'wave':'idle'});}
    const l=4.7,[x,z,h]=st.P(ds,sd*l);if(front&&front<l+.5||!st.map.free(x,z,.5))continue;
    if(Math.floor((ds+sd*9)/16)%2===0){walls.push([x,groundAt(x,z),z,h]);const c=Math.cos(h)*1.6,q=Math.sin(h)*1.6;solid(x-c,z-q,x+c,z+q,1,.25);st.map.mark(x,z,.6);
      for(const u of[-.9,.7])if(R()<.6)person(ds+u,sd*l,{y:.92,clip:R()<.35?'wave':R()<.5?'talk':'idle'});
      if(R()<.7&&st.map.free(...st.P(ds,sd*5.7),.3))person(ds+R(),sd*5.7,{clip:'talk'});}
    else for(let k=0;k<3;k++){const u=ds+R()*3,w=4.3+R()*1.9,[a,b]=st.P(u,sd*w);if(!st.map.free(a,b,.35))continue;st.map.mark(a,b,.4);person(u,sd*w,{clip:R()<.3?'wave':R()<.45?'talk':'idle'});}}}
  const wallGeo=merge([box(3.2,.92,.42,'#4f4b45',0,.42,0),...[...Array(7)].map((_,i)=>box(.44,.16,.5,i%2?'#5d5850':'#3f3b36',-1.38+i*.46,.93,0,0,(i%3-1)*.14)),box(3.25,.07,.5,'#d9d4c4',0,-.01,0)]);
  const balcGeo=merge([box(2,.12,.75,'#d9d4c4',0,0,0),box(2,.05,.05,'#26292b',0,.98,.34),...[...Array(9)].map((_,i)=>box(.035,.95,.035,'#26292b',-.98+i*.245,.52,.34)),box(.05,.05,.7,'#26292b',-.98,.98,0),box(.05,.05,.7,'#26292b',.98,.98,0),box(1.2,.5,.03,'#c8322a',.1,.62,.38)]);
  for(const[geo,list]of[[wallGeo,walls],[balcGeo,balc]]){if(!list.length)continue;const m=new THREE.InstancedMesh(geo,VM,list.length);list.forEach(([x,y,z,h],i)=>{O.position.set(x,y,z);O.rotation.set(0,-h,0);O.scale.set(1,1,1);O.updateMatrix();m.setMatrixAt(i,O.matrix);});m.castShadow=m.receiveShadow=true;m.computeBoundingSphere();st.g.add(m);}
  // the pastores: four men in white shirts, who run behind with the rope
  for(let i=0;i<4;i++){const[x,z,h]=st.P(100-i,0),p=someone(R,{c:[2,0,2,0][i],x,z,hx:x,hz:z,h,t:[1.25,1.25,1.2],path:[x,z,x,z],u:2,dir:1,sp:0,clip:'walk',pastor:true});p.wit=.9;M.men.push(p);}
  const rope=new THREE.InstancedMesh(merge([new THREE.CylinderGeometry(.035,.035,1,5).translate(0,.5,0)].map(g=>{const c=new Float32Array(g.attributes.position.count*3);for(let i=0;i<c.length;i+=3)c.set([.6,.5,.33],i);g.setAttribute('color',new THREE.BufferAttribute(c,3));return g;})),VM,36);rope.frustumCulled=false;rope.visible=false;rope.castShadow=true;st.g.add(rope);M.rope=rope;
  st.data.smateus=M;
  st.ticks.push((t,dt)=>{if(M.held)animate(M,t,dt);});
}

// he runs, stops, sulks; the rope follows. Runs after the stage's own tick, so it has the last word
function animate(M,t,dt){
  const{bull,legs}=M,v=M.vb,k=clamp(v/9);M.ph=(M.ph||0)+dt*(2+v*.75);
  if(M.hop>0)M.hop-=dt;
  bull.position.set(M.x,groundAt(M.x,M.z)+Math.abs(Math.sin(M.ph))*.14*k+(M.hop>0?Math.sin(M.hop*9)*.12:0),M.z);bull.rotation.set(0,facing(M.h),0);
  legs.gait(M.ph,.62*k,true);
  // head down to charge; up, and turned away, once the rope has had its say
  const sulk=M.sulk||0,away=clamp((sulk-1)*1.6);legs.set('Neck1',.34*k-.3*clamp(sulk*2),away*.45);legs.set('Head',.2*k-.25*clamp(sulk*2),away*.6);
  if(sulk>.35&&sulk<1.1)legs.set('R_UpperArm',-.55+Math.sin(sulk*16)*.35);
  // the rope: neck, first man, second man, sagging when it is slack
  let n=0;const neck=V.set(M.x+Math.cos(M.h)*.7,bull.position.y+1.05,M.z+Math.sin(M.h)*.7);let ax=neck.x,ay=neck.y,az=neck.z;
  for(const p of M.men){const hx=p.x,hy=groundAt(p.x,p.z)+1,hz=p.z,d=Math.hypot(hx-ax,hz-az),sag=sulk?0:clamp(1.1-d*.25,.1,.9);let px=ax,py=ay,pz=az;
    for(let i=1;i<=9&&n<36;i++){const f=i/9,x=mix(ax,hx,f),y=mix(ay,hy,f)-Math.sin(f*Math.PI)*sag,z=mix(az,hz,f);W.set(x-px,y-py,z-pz);const len=W.length();O.position.set(px,py,pz);O.quaternion.setFromUnitVectors(UP,W.divideScalar(len||1));O.scale.set(1,len,1);O.updateMatrix();M.rope.setMatrixAt(n++,O.matrix);px=x;py=y;pz=z;}ax=hx;ay=hy;az=hz;}
  M.rope.count=n;M.rope.instanceMatrix.needsUpdate=true;
  // the men keep their distance by running
  M.men.forEach((p,i)=>{const s=M.sb-NOSE-3.2-i*1.35-(i>>1)*.6,q=along(s,A),side=(i%2?1:-1)*.55,h=heading(s),tx=q.x-Math.sin(h)*side,tz=q.z+Math.cos(h)*side,d=Math.hypot(tx-p.x,tz-p.z);
    p.path[0]=p.path[2]=tx;p.path[1]=p.path[3]=tz;p.u=2;p.sp=sulk>.3?0:clamp(v*.9+(d-1.4)*2.2,0,16);if(d>14){p.x=tx;p.z=tz;}});
}
const home=M=>{M.held=M.live=false;M.rope.visible=false;const{bull,legs}=M;bull.position.copy(M.home.p);bull.rotation.set(0,M.home.r,0);for(const n in legs.L)legs.set(n,0);if(M.st.data.rope)M.st.data.rope.visible=true;
  for(const p of M.men){const i=M.st.folk.indexOf(p);if(i>=0)M.st.folk.splice(i,1);}for(const p of M.crowd){p.clip=p.base;p.hh=p.h;}};
const quiet=()=>{emit('counting',{on:false});};
// a new arrival at any place: the street is as it was
on('arrive',()=>{if(S?.held)home(S);});

register('smateus',{name:'Tourada à corda',how:'',seconds:20,drive:true,load,
  build(st,ctx){burst=ctx.burst;},
  ready(ctx){S=ctx.stage.data.smateus;ctx.tall=innerWidth<innerHeight;const M=S,c=ctx.c;M.q=M.rd.find(c.x,c.z,{ds:135},80);Object.assign(M,{held:true,live:true,points:0,shown:-1,d:14,sb:0,vb:8,T:0,shove:0,pay:0,hop:0,flat:2,sulk:0,surge:2.6,phase:'chase',touches:0,told:false,best:99,done:false});
    head=count=0;const back=34;for(let i=back;i>0;i--){const[x,z]=M.st.P(M.q.ds-i,M.q.l);drop(back-i,x,z);}drop(back,c.x,c.z);M.T=back;M.sb=back-17;
    for(const p of M.men){if(!M.st.folk.includes(p))M.st.folk.push(p);const q=along(M.sb-6,A);p.x=q.x;p.z=q.z;p.h=c.h;p.v=8;p.st='calm';p.y=0;p.pitch=0;}
    M.rope.visible=true;if(M.st.data.rope)M.st.data.rope.visible=false;M.cam.k=0;emit('counting',{on:true});this.move(0,ctx);},
  cancel(){quiet();if(S?.held)home(S);},
  wait(dt,ctx){this.move(dt,ctx);},
  start(ctx){ctx.note=ctx.words.how;},
  press(){},
  // the chase itself, from the first frame of the countdown
  move(dt,ctx){const M=S,c=ctx.c,stopping=M.phase==='rope';
    if(!stopping&&c.v>CAP)c.v=Math.max(CAP,c.v-22*dt);
    if(c.v>0)M.T+=c.v*dt;const last=trail[((head-1+N)%N)*3];if(M.T-last>.5)drop(M.T,c.x,c.z);
    const d=M.T-M.sb-REAR-NOSE;
    if(!stopping){M.surge-=dt;if(M.surge<-1.1)M.surge=2.4+(M.touches%3)*.4;
      let want=ctx.playing?11.9+(M.surge<0?3.6*clamp((d-1)/3.5):0):c.v+(M.d-9)*1.5;if(d>7)want=Math.max(want,c.v+(d-7)*2.2);
      // with the arrow simply held down he keeps a respectful few metres
      M.flat=ctx.inp?.go>0?M.flat+dt:0;if(M.flat>2)want=Math.min(want,c.v+(d-5)*1.6);if(M.shove>0){M.shove-=dt;want=0;}
      // where the road makes the truck slow down, he takes the bend carefully too
      if(c.cap<CAP-1&&ctx.inp?.go>0)want=Math.min(want,c.v+(d-2.5)*1.6);
      M.vb+=clamp(want-M.vb,-30*dt,9*dt);M.sb+=M.vb*dt;
      // a shove and some dust: nobody is hurt, and the chain is over
      if(M.T-M.sb-REAR-NOSE<=0){M.sb=M.T-REAR-NOSE;if(M.shove<=0){M.shove=.55;M.pay=1.3;M.hop=.5;M.touches++;M.sb-=.7;M.vb=0;c.v=clamp(c.v+5,6,CAP);burst(c.x-Math.cos(c.h)*2,c.y+.5,c.z-Math.sin(c.h)*2,DUST,26,2.6,2.4);emit('bump',{k:.5,kind:'animal',v:Math.abs(c.v)});if(M.touches===1)ctx.say(ctx.words.shove);}}
    }else{M.vb*=Math.exp(-dt*7);M.sb+=M.vb*dt;M.sulk+=dt;}
    M.d=M.T-M.sb-REAR-NOSE;along(M.sb,A);M.x=A.x;M.z=A.z;if(!stopping)M.h=heading(M.sb);this.aim(dt,ctx);},
  step(dt,ctx){const M=S,c=ctx.c,w=ctx.words;ctx.playing=true;
    if(M.phase==='chase'&&ctx.left<=ROPE){M.phase='rope';
      // a side to look at him from with no house in the way
      M.side=[.42,-.42,.15,-.15,.8,-.8].find(a=>[2,3,4,5,6,7].every(u=>!M.st.map.wall(M.x+Math.cos(M.h+a)*u,M.z+Math.sin(M.h+a)*u)))??0;const won=M.points>=GOLD?2:M.points>=SILVER?1:0;M.won=won;ctx.say(won===2?w.gold:won?w.silver:w.miss);
      if(won===2){for(const p of M.crowd)p.clip='wave';for(const p of M.crowd)if(Math.hypot(p.x-c.x,p.z-c.z)<45&&p.y>.5)burst(p.x,groundAt(p.x,p.z)+p.y+1.6,p.z,PETALS,7,2.4,2);burst(c.x,c.y+4,c.z,PETALS,60,5,3);}}
    this.move(dt,ctx);
    if(M.phase==='chase'){M.pay-=dt;M.best=Math.min(M.best,M.d);
      if(M.pay<=0&&c.v>6){const near=clamp(1-(M.d-.5)/7);M.points+=(30+330*near*near)*dt;}}
    // the street reacts as he passes: arms up, faces to the bull
    for(const p of M.crowd){const dx=M.x-p.x,dz=M.z-p.z,near=dx*dx+dz*dz<170;if(M.won===2&&M.phase==='rope')continue;if(near){p.clip='wave';p.hh=Math.atan2(dz,dx);}else if(p.clip!==p.base)p.clip=p.base;}
    const shown=Math.round(M.points/10)*10;if(M.phase==='rope')ctx.note=w.rope+' '+shown.toLocaleString('en-US');else if(ctx.t>3&&shown!==M.shown){M.shown=shown;ctx.note=shown.toLocaleString('en-US')+(M.d<2.5?'  '+w.close:'');}},
  camera(eye,look){const M=S;if(!M?.live)return;M.cam.use(eye,look);},
  // where to look: behind the pair, down the street; then once at him, as he takes it personally
  aim(dt,ctx){const M=S,c=ctx.c,cam=M.cam;
    if(M.phase==='chase'){const tall=ctx.tall?1:0,q=along(M.T-16-tall*2,A);cam.eye.set(q.x,groundAt(q.x,q.z)+6+tall,q.z);cam.look.set(c.x-Math.cos(c.h)*1.5,c.y+.4,c.z-Math.sin(c.h)*1.5);cam.k=Math.min(1,cam.k+dt*1.6);}
    else{const a=M.h+M.side,far=6.2-clamp(M.sulk/2)*.8,x=M.x+Math.cos(a)*far,z=M.z+Math.sin(a)*far;cam.eye.set(x,groundAt(x,z)+2.1,z);cam.look.set(M.x,groundAt(M.x,M.z)+1,M.z);cam.k=M.sulk<2.2?1:Math.max(0,1-(M.sulk-2.2)*1.4);}},
  end(){const M=S,p=Math.round((M?.points||0)/10)*10;quiet();if(!M)return{points:0,medal:0};M.live=false;
    // skipped in the middle of the chase: put the street back. Seen through: he stays where the rope left him
    if(M.phase!=='rope')home(M);else{M.sulk=Math.max(M.sulk,3);for(const q of M.crowd)q.clip=M.won===2?'wave':q.base;}
    return{points:p,medal:p>=GOLD?3:p>=SILVER?2:0};}
});
