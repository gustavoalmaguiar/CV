// Still digging: the quay crane swings a Shoovels container, one press lets it go. Six of them, one on another, and the
// error stays in the stack: the next one has to land on whatever is there. What misses, the excavator deals with.
import * as THREE from 'three';import {fx,groundAt,mix,ss,breathe,keep} from './core.js';import {merge,box,paint,VM} from './kit.js';import {register} from './challenge.js';import {IDLE,fade,tick,leave} from './ch_common.js';import {emit} from './bus.js';
const N=6,W=6.06,H=2.59,D=2.44,SWING=3.8,DROP=3,TOP=26.4,FALL=18,
PERIOD=i=>3.4-i*.14,                    // seconds there and back: a little quicker every time
TOL=lean=>Math.max(1.05,2-.4*Math.abs(lean)); // metres off the one below that still holds
const sfx=(name,k)=>emit('sfx',{name,k});
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
let set,run,kit;
function makeKit(){
  const flat=(c,o)=>fx(new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false}));
  return{trolley:merge([box(3.4,1.2,3.2,'#e9e6da',0,0,0),box(.9,.5,.9,'#23272a',-1.1,-.8,0),box(.9,.5,.9,'#23272a',1.1,-.8,0)]),
    spreader:merge([box(6.2,.34,.5,'#23272a',0,.17,-.9),box(6.2,.34,.5,'#23272a',0,.17,.9),box(.5,.34,2.3,'#23272a',-2.85,.17,0),box(.5,.34,2.3,'#23272a',2.85,.17,0),box(1.3,.5,1.3,'#d9a21f',0,.45,0)]),
    cable:paint(new THREE.CylinderGeometry(.06,.06,1,5),'#1b1e20',0,.5,0),
    // where it would land: a flat footprint on top of the stack, and two lines down to it
    plate:new THREE.PlaneGeometry(W,D+.3).rotateX(-Math.PI/2),line:new THREE.PlaneGeometry(.09,1).translate(0,.5,0),
    mark:merge([box(W+.5,.06,.22,'#f4c23a',0,0,-D/2-.3),box(W+.5,.06,.22,'#f4c23a',0,0,D/2+.3),box(.22,.06,D+.8,'#f4c23a',-W/2-.25,0,0),box(.22,.06,D+.8,'#f4c23a',W/2+.25,0,0),box(.3,.06,D+.8,'#f4c23a',0,0,0)]),
    good:flat('#35d45f',.75),bad:flat('#ffffff',.38),line0:flat('#ffffff',.7)};
}
async function build(st,{warm}){
  const cr=st.data.crane,boxes=st.data.boxes;if(!cr||!boxes)return;await breathe();kit??=keep(makeKit());await breathe();
  // everything is laid out in the crane's own frame: x along the quay, z towards the water, where the camera stands
  const[cx,cz,h]=cr.at,y=groundAt(cx,cz),g=new THREE.Group();g.position.set(cx,y,cz);g.rotation.y=h;st.g.add(g);
  const mesh=(geo,m=VM,shadow=true)=>{const o=new THREE.Mesh(geo,m);o.castShadow=o.receiveShadow=shadow;g.add(o);return o;};
  const conts=Array.from({length:N},(_,i)=>{const m=mesh(boxes.geos[(i*5+1)%boxes.geos.length]);for(const s of[-1,1]){const l=new THREE.Mesh(new THREE.PlaneGeometry(4.6,1.15),boxes.label);l.position.set(0,1.35,s*(D/2+.065));l.rotation.y=s>0?0:Math.PI;m.add(l);}return m;});
  const trolley=mesh(kit.trolley),spreader=mesh(kit.spreader),cables=[mesh(kit.cable),mesh(kit.cable)],mark=mesh(kit.mark,VM,false);mark.receiveShadow=true;
  const plate=mesh(kit.plate,kit.bad,false),lines=[mesh(kit.line,kit.line0,false),mesh(kit.line,kit.line0,false)];
  trolley.position.set(0,TOP,0);mark.position.y=.1;g.visible=false;
  set={st,g,cx,cz,y,h,conts,spreader,cables,plate,lines,mark};
  return warm?.(g);
}
// local to world
const world=(x,y,z,out)=>out.set(set.cx+Math.cos(set.h)*x+Math.sin(set.h)*z,set.y+y,set.cz-Math.sin(set.h)*x+Math.cos(set.h)*z);
const V=new THREE.Vector3(),E=new THREE.Vector3(),L=new THREE.Vector3();
function setup(ctx){
  run=null;ctx.camera=camera;if(!set||set.st!==ctx.stage)return;
  run={ctx,on:false,dead:false,play:false,t:0,at:0,i:0,stack:[],points:0,phase:'swing',x:0,y:0,vy:0,dir:1,loose:[],shake:0,digger:null,push:null,cam:new THREE.Vector3(),look:new THREE.Vector3(),snap:true};
  const S=run;fade(ctx,()=>{if(S.dead)return;S.on=true;set.g.visible=true;set.conts.forEach(m=>{m.visible=false;m.rotation.set(0,0,0);});const d=set.st.data;d.crane.hang.visible=false;
    // the excavator waits behind the stack
    const e=d.digger;if(e){S.digger={o:e,p:e.position.clone(),r:e.rotation.y,long:longAxis(e)};park(S,-7,-6.5);}
    fresh(S);});
}
// which way the model's arm points, as a yaw: its long side
function longAxis(e){const r=e.rotation.y;e.rotation.y=0;e.updateMatrixWorld(true);const s=new THREE.Box3().setFromObject(e).getSize(V);e.rotation.y=r;return s.x>s.z?Math.PI/2:0;}
// put the excavator at local (x,z), facing the water
function park(S,x,z){const e=S.digger?.o;if(!e)return;world(x,0,z,e.position);e.position.y=groundAt(e.position.x,e.position.z);e.rotation.y=set.h-S.digger.long;S.digger.x=x;S.digger.z=z;}
const top=S=>S.stack.length?S.stack[S.stack.length-1].x:0;
const floor=S=>S.stack.length*H+.1;
const sway=(S,i)=>{const lean=top(S);return S.stack.length?Math.min(.55,Math.abs(lean)*.17)*(i+1)/S.stack.length*Math.sin(S.t*2.3):0;};
function fresh(S){
  if(S.i>=N){S.phase='done';S.at=0;return;}
  S.phase='come';S.at=0;S.dir=S.i%2?-1:1;const m=set.conts[S.i];m.visible=true;m.rotation.set(0,0,0);S.x=-S.dir*SWING;S.y=floor(S)+DROP;
}
function press(){const S=run;if(S)S.pressed=true;if(!S?.on||S.phase!=='swing')return;S.phase='fall';S.at=0;S.vy=0;sfx('tick');}
// ---- container physics: the fall, holds(), land() and loose(). Swap these to change the engine ----
// does the pile stay up with this one on it? Each container must carry the middle of everything above it
function holds(S,x){const xs=[...S.stack.map(s=>s.x),x];for(let k=0;k<xs.length-1;k++){let sum=0;for(let j=k+1;j<xs.length;j++)sum+=xs[j];if(Math.abs(sum/(xs.length-1-k)-xs[k])>W/2-.3)return false;}return true;}
function land(S){
  const under=top(S)+(S.stack.length?sway(S,S.stack.length-1):0),off=S.x-under,tol=TOL(top(S)),x=top(S)+off,w=S.ctx.words||{},y=floor(S);
  S.shake=.35;const n=(k,c)=>{for(const s of[-1,1]){world(x+s*W*.45,y+.1,D/2,V);S.ctx.burst(V.x,V.y,V.z,c,k,2.2,1.6);}};
  if(Math.abs(off)<=tol&&holds(S,x)){
    const q=Math.abs(off)/tol,flush=Math.abs(off)<.35;S.stack.push({x,m:set.conts[S.i]});S.points+=150+Math.round((1-q)*10)*10;
    S.ctx.note=S.stack.length===N?w.gold:flush?w.flush:q>.7?w.edge:w.good;sfx('clunk',.9);n(14,['#c9c5bb','#8f8b84','#e9e6da']);if(flush)sfx('glint',S.stack.length-1);
    if(S.stack.length===N){S.gold=true;sfx('win');sfx('horn');for(const k of[-1,0,1]){world(k*6,y+5,0,V);S.ctx.burst(V.x,V.y,V.z,['#ffd23c','#e0342a','#35d45f','#2a7be0','#ffffff'],60,5,5);}}
    S.i++;S.ctx.tally=S.stack.length+'/'+N;S.phase='rest';S.at=0;
  }else{
    // over it goes: off the side it was on, and down to the quay
    const side=Math.sign(off)||1;S.loose.push({m:set.conts[S.i],x,y,side,vx:side*3,vy:0,a:0,to:side*(W+.7),state:'slide',t:0});
    S.ctx.note=w.miss;sfx('clunk',.45);sfx('dud');n(8,['#c9c5bb','#8f8b84']);S.i++;S.phase='rest';S.at=-.7;
  }
}
// what fell off: it lands beside the pile, and the excavator shoves it off the quay into the harbour
function loose(S,dt){
  const q=S.loose[0];for(const o of S.loose){if(o.state==='slide'){o.vy-=FALL*dt;o.x+=o.vx*dt;o.y+=o.vy*dt;if((o.x-o.to)*o.side>0){o.x=o.to;o.vx=0;}o.a=Math.min(.55,o.a+dt*1.6);
        if(o.y<=.1){o.y=.1;o.state='lie';o.a=0;o.t=0;sfx('clunk',1);S.shake=.3;world(o.x,.3,0,V);S.ctx.burst(V.x,V.y,V.z,['#8f8b84','#57524d','#c9c5bb'],30,3,2.5);}}
    else if(o.state==='sea'){o.vy-=FALL*.5*dt;o.z+=o.vz*dt;o.y+=o.vy*dt;o.a-=dt*.5;if(o.y<-4.5){o.state='gone';o.m.visible=false;}else if(!o.wet&&o.y<-set.y+.2){o.wet=true;world(o.x,-set.y+.3,o.z,V);S.ctx.burst(V.x,V.y,V.z,['#ffffff','#bfe6ee','#7cc4d4'],90,4,7);emit('splash',{k:1});S.ctx.note=S.ctx.words?.sea||'';}}
    const m=o.m;m.position.set(o.x,o.y+Math.sin(Math.abs(o.a))*W*.3,o.z||0);m.rotation.set(o.z?o.a:0,0,o.z?0:-o.side*o.a);}
  const d=S.digger;if(!d)return;
  const job=S.loose.find(o=>o.state==='lie'||o.state==='pushed');
  if(job){job.t+=dt;if(job.state==='lie'){
      // round the back to it
      const k=ss(0,.45,job.t);park(S,mix(S.from??=d.x,job.x,k),-6.5);if(job.t>.45){job.state='pushed';job.t=0;job.z=0;S.from=null;sfx('board',.8);}}
    else{const z=job.t*10;job.z=Math.max(0,z-1);park(S,job.x,Math.min(3.5,-6.5+z));
      if(job.z>9){job.state='sea';job.vz=7;job.vy=1;job.a=.01;}}}
  else if(!S.loose.some(o=>o.state==='slide')&&Math.abs(d.x+7)+Math.abs(d.z+6.5)>.1){const k=1-Math.exp(-dt*3);park(S,mix(d.x,-7,k),mix(d.z,-6.5,k));}
}
// a new one comes down from the trolley, then swings
function hangs(S){if(S.phase==='come'){if(S.at>.5){S.phase='swing';S.at=0;}}else S.x=-S.dir*SWING*Math.cos(S.at/PERIOD(S.i)*Math.PI*2);}
function step(dt,ctx){
  const S=run;if(!S?.on)return;S.at+=dt;S.idle=(S.idle||0)+dt;if(!S.pressed&&S.idle>=IDLE)return ctx.done();
  if(S.phase==='come'||S.phase==='swing')hangs(S);
  else if(S.phase==='fall'){S.vy+=FALL*dt;S.y-=S.vy*dt;if(S.y<=floor(S)){S.y=floor(S);land(S);}}
  else if(S.phase==='rest'){if(S.at>.7)fresh(S);}
  // all six are down, so the result is certain: a moment to look, longer for six high
  else if(S.phase==='done'&&S.at>(S.gold?2:.5))ctx.done();
}
function start(ctx){if(run?.ctx!==ctx)setup(ctx);if(!run){ctx.done();return;}run.play=true;ctx.tally='0/'+N;}
function camera(eye,look){
  const S=run;if(!S?.on)return;const dt=tick(S);S.t+=dt;// it already swings during the countdown, and the excavator finishes its job under the stamp
  if(!S.play){S.at+=dt;if(S.phase==='come'||S.phase==='swing')hangs(S);}
  loose(S,dt);
  S.stack.forEach((s,i)=>{s.m.position.set(s.x+sway(S,i),i*H+.1,0);});
  // the load hangs from the trolley until it is let go; then the empty spreader stays up
  const hang=S.phase==='come'||S.phase==='swing',m=set.conts[Math.min(S.i,N-1)];
  let sx=S.x,sy=S.y+H;if(S.phase==='come'){const k=1-ss(0,.5,S.at);sy+=k*7;}
  if(hang){m.position.set(sx,sy-H,0);m.rotation.set(0,0,sx*.012);}else if(S.phase==='fall')m.position.set(S.x,S.y,0);
  if(S.phase==='fall'){sy=floor(S)+DROP+H;}else if(S.phase==='rest'||S.phase==='done'){sx*=Math.exp(-S.at*3);sy=floor(S)+DROP+H+Math.max(0,S.at)*4;sy=Math.min(sy,TOP-2);}
  set.spreader.position.set(sx,sy,0);
  set.cables.forEach((c,i)=>{const x0=i?1:-1,x1=sx+(i?1:-1)*1,dx=x1-x0,dy=sy+.6-(TOP-.8);c.position.set(x0,TOP-.8,0);c.scale.y=Math.hypot(dx,dy);c.rotation.z=Math.atan2(dx,-dy)-Math.PI;});
  const aim=S.phase==='swing'||S.phase==='fall',y=floor(S),under=top(S)+(S.stack.length?sway(S,S.stack.length-1):0),ok=Math.abs(S.x-under)<=TOL(top(S));
  set.plate.visible=aim;set.plate.position.set(S.x,y+.06,0);set.plate.material=ok?kit.good:kit.bad;
  set.lines.forEach((l,i)=>{l.visible=aim&&S.y-y>.2;l.position.set(S.x+(i?1:-1)*W/2,y,D/2);l.scale.y=Math.max(0,S.y-y);});
  set.mark.visible=!S.stack.length;
  // the view rises with the stack, and steps back at the end to take in all of it
  const tall=innerWidth<innerHeight,asp=innerWidth/innerHeight,tan=Math.tan((tall?31:25)*Math.PI/180),full=S.phase==='done',h=S.stack.length*H;
  const dist=Math.max(full?30:23,(tall?7.4:9)/(tan*asp)),mid=full?Math.max(5,h*.55+1.5):Math.max(4.6,h+1.9);
  world(tall?0:.8,mid+(full?4:3.2),dist,E);world(0,mid+(tall?.6:1),0,L);E.y=Math.max(E.y,2.4);
  if(S.snap){S.cam.copy(E);S.look.copy(L);S.snap=false;}else{const k=1-Math.exp(-dt*2.6);S.cam.lerp(E,k);S.look.lerp(L,k);}
  eye.copy(S.cam);look.copy(S.look);S.shake*=Math.exp(-dt*9);if(!still)eye.y+=Math.sin(S.t*55)*S.shake*.25;
}
function restore(S){
  if(!S.on)return;S.on=false;set.g.visible=false;set.st.data.crane.hang.visible=true;const d=S.digger;if(d){d.o.position.copy(d.p);d.o.rotation.y=d.r;}
}
function end(){
  const S=run;if(!S)return{points:0,medal:0};S.dead=true;const n=S.stack.length;
  if(S.on){
    // a container still in the air is taken back up: what was not landed does not count
    if(S.phase==='swing'||S.phase==='fall'||S.phase==='come')set.conts[S.i].visible=false;
    S.phase='done';S.play=false;S.at=0;leave(S.ctx,camera,()=>restore(S));}
  return{points:S.points,medal:n>=6?3:n>=4?2:0};
}
register('porto',{name:'Still digging',how:'Press to drop the container.',seconds:27,build,
  ready:setup,start,step,press,end,
  cue:()=>{const S=run;if(!S?.on||S.phase!=='swing')return false;
    // press now and it lands square: the drop goes straight down
    const under=top(S);return Math.abs(S.x-under)<.45;}});
