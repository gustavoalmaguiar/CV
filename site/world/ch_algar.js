// What is underneath: the dive into the volcano, and eight glints on the way down. Press while one is inside the ring.
// One press per glint. The last one is the cave painting, and the camera always ends there.
import * as THREE from 'three';import {clamp,mix,ss,breathe,keep} from './core.js';import {register} from './challenge.js';import {IDLE,fade,tick,leave} from './ch_common.js';import {emit} from './bus.js';
const AT=[2.6,5.3,8,10.7,13.3,15.8,18.2,21.4],     // seconds: when each glint crosses the middle
HALF=[.55,.48,.42,.38,.34,.3,.26,.4],              // seconds either side that it spends inside the ring
RING=.075,SEEN=1.35,N=AT.length,END=AT[N-1];
// which way each one crosses, and where the camera has to turn to find it: [across, up]
const WAY=[[1,0],[-1,0],[.3,1],[1,-.3],[-.8,-.6],[.8,.7],[-1,.2],[0,-1]],TURN=[[0,0],[.42,-.1],[-.5,.05],[.45,.3],[-.55,-.15],[.5,.1],[-.4,.35]];
const sfx=(name,k)=>emit('sfx',{name,k});
let set,run,kit;
const Y=new THREE.Vector3(0,1,0),E=new THREE.Vector3(),L=new THREE.Vector3(),A=new THREE.Vector3(),B=new THREE.Vector3(),F=new THREE.Vector3(),R=new THREE.Vector3(),U=new THREE.Vector3();
// the camera path of the side quest's dive, from above the mouth down to the painting
function path(shots,u,e,l){const J=shots.filter(q=>q[1]);let m=0;while(m<J.length-1&&u>J[m+1][0])m++;const a=J[m],b=J[Math.min(J.length-1,m+1)],g=ss(a[0],b[0]+1e-6,u);e.set(...a[1]).lerp(U.set(...b[1]),g);l.set(...a[2]).lerp(U.set(...b[2]),g);}
// starts just inside the mouth, so that the first thing on screen is the way down
function pose(t,e,l){const s=set.st.shots;path(s,mix(.36,s[s.length-1][0],clamp(t/END)),e,l);back(e,l,ss(.8,1,t/END));}
// a tall screen is narrow: step back from the painting until all of it fits, and hang it a little low
function back(e,l,k){const asp=innerWidth/innerHeight;if(asp>=1||!k)return;const f=clamp(4.6/(11*Math.tan(31*Math.PI/180)*asp),1,1.5);e.lerp(l,-(f-1)*k);l.y+=1.1*k;}
// turn a direction a little: x to its right, y up
function turn(d,x,y){R.crossVectors(d,Y).normalize();U.crossVectors(R,d);return d.addScaledVector(R,Math.tan(x)).addScaledVector(U,Math.tan(y)).normalize();}
function makeKit(){
  const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');let g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.1,'rgba(255,255,255,.8)');g.addColorStop(.35,'rgba(255,255,255,.12)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);
  x.fillStyle='#fff';for(const a of[0,Math.PI/2]){x.save();x.translate(64,64);x.rotate(a);x.beginPath();x.moveTo(-62,0);x.quadraticCurveTo(0,-7,62,0);x.quadraticCurveTo(0,7,-62,0);x.fill();x.restore();}
  const t=new THREE.CanvasTexture(c);const spr=(col,o=1)=>new THREE.SpriteMaterial({map:t,color:new THREE.Color(...col),transparent:true,opacity:o,blending:THREE.AdditiveBlending,depthTest:false,depthWrite:false,fog:false});
  const flat=(col,o)=>new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:o,depthTest:false,depthWrite:false,fog:false,side:2});
  return{ring:new THREE.RingGeometry(.9,1,64),outer:new THREE.RingGeometry(1,1.07,64),lit:spr([3.2,3,2.2]),got:spr([2.6,1.7,.5]),lost:spr([.35,.4,.55],.5),mRing:flat('#ffffff',.85),mDark:flat('#000000',.45),mGot:flat('#ffc53d',.95),mBad:flat('#ff6a55',.9)};
}
async function build(st,{warm}){
  if(!st.cave?.wall||!st.shots)return;kit??=keep(makeKit());
  const g=new THREE.Group();st.g.add(g);g.visible=false;set={st,g,marks:[],glints:[],ring:null};
  const s=set,ray=new THREE.Raycaster();st.cave.wall.updateMatrixWorld();
  for(let i=0;i<N;i++){await breathe();if(set!==s)return;
    let p;if(i===N-1){const[eye,art]=st.shots[st.shots.length-1].slice(1);p=new THREE.Vector3(...art).addScaledVector(A.set(...eye).sub(B.set(...art)).normalize(),.4);}
    else{pose(AT[i],E,L);const d=turn(L.sub(E).normalize(),...TURN[i]);ray.set(E,d);const hit=ray.intersectObject(st.cave.wall)[0];p=E.clone().addScaledVector(d,hit?Math.max(2,hit.distance-.6):12);}
    const m=new THREE.Sprite(kit.lit);m.position.copy(p);m.renderOrder=30;m.visible=false;g.add(m);set.glints.push(m);}
  const ring=new THREE.Group();ring.add(new THREE.Mesh(kit.ring,kit.mRing),new THREE.Mesh(kit.outer,kit.mDark));ring.children.forEach((o,i)=>o.renderOrder=32-i);g.add(ring);set.ring=ring;
  return warm?.(g);
}
function setup(ctx){
  run=null;ctx.camera=camera;if(!set?.ring||set.st!==ctx.stage)return;
  run={ctx,on:false,dead:false,t:0,play:false,done:Array(N).fill(0),got:0,points:0,flash:0,bad:false,over:0,blend:0,eye:new THREE.Vector3(),look:new THREE.Vector3(),endAt:0};
  const S=run;set.glints.forEach(m=>{m.material=kit.lit;m.visible=false;});fade(ctx,()=>{if(S.dead)return;S.on=true;set.g.visible=true;});
}
const tally=S=>{S.ctx.tally=S.got+'/'+N;};
function settle(S,i,ok,why){
  S.done[i]=ok?1:-1;const m=set.glints[i],w=S.ctx.words||{};m.material=ok?kit.got:kit.lost;S.flash=.45;S.bad=!ok;
  if(ok){S.got++;S.points+=i===N-1?500:200;S.ctx.note=i===N-1?w.art:w.hit;sfx('glint',i);S.ctx.burst(m.position.x,m.position.y,m.position.z,['#ffd23c','#fff2c0','#ffffff'],16,.9,1.4);
    if(S.got===N){S.ctx.note=w.gold;sfx('win');for(let k=0;k<N-1;k++){const p=set.glints[k].position;S.ctx.burst(p.x,p.y,p.z,['#ffd23c','#ffffff'],12,1.2,2);}}}
  else{S.ctx.note=w[why]||'';sfx('dud');}
  tally(S);
}
// the glint on show: the first one not yet judged whose time has come
const current=S=>{for(let i=0;i<N;i++)if(!S.done[i]&&S.t>=AT[i]-SEEN&&(i===N-1||S.t<=AT[i]+HALF[i]))return i;return-1;};
const inside=(S,i)=>i===N-1?S.t>=AT[i]-HALF[i]:Math.abs(S.t-AT[i])<=HALF[i];
function press(){const S=run;if(S)S.pressed=true;if(!S?.on||S.leaving)return;const i=current(S);if(i<0)return sfx('tick');settle(S,i,inside(S,i),'early');if(i===N-1)S.over=S.t+1.5;}
function start(ctx){if(run?.ctx!==ctx)setup(ctx);if(!run){ctx.done();return;}run.play=true;tally(run);}
function step(dt,ctx){
  const S=run;if(!S?.on)return;S.t+=dt;S.idle=(S.idle||0)+dt;
  // nobody there: swing down to the painting, show it, and go
  if(!S.pressed&&S.idle>=IDLE&&!S.leaving)S.leaving=S.t;
  if(S.leaving){if(S.t>S.leaving+2)ctx.done();return;}
  for(let i=0;i<N-1;i++)if(!S.done[i]&&S.t>AT[i]+HALF[i]){S.done[i]=-1;set.glints[i].material=kit.lost;if(S.pressed)S.ctx.note=ctx.words?.gone||'';tally(S);}
  // the painting waits a moment for its press, not for the clock
  if(!S.done[N-1]&&S.t>END+1.6){S.done[N-1]=-1;S.over=S.t+.4;tally(S);}
  if(S.over&&S.t>S.over)ctx.done();
}
// which way to look: through glint i, a little off it until its moment, so that it slides into the middle and out again
function toward(S,i,e,out){
  out.copy(set.glints[i].position).sub(e).normalize();const past=i===N-1?Math.max(0,AT[i]-S.t):AT[i]-S.t,a=clamp(past*RING/HALF[i],-.3,.3);return turn(out,WAY[i][0]*a/Math.hypot(...WAY[i]),WAY[i][1]*a/Math.hypot(...WAY[i]));
}
function camera(eye,look){
  const S=run;if(!S?.on)return false;const dt=tick(S);
  if(S.dead||S.leaving){
    // the end: whatever happened, come to rest on the painting
    S.blend=Math.min(1,S.blend+dt*.9);const s=set.st.shots,k=s[s.length-1],g=ss(0,1,S.blend);A.set(...k[1]);B.set(...k[2]);back(A,B,1);eye.copy(S.eye).lerp(A,g);look.copy(S.look).lerp(B,g);
  }else{
    pose(S.t,E,L);let i=0;while(i<N-1&&S.t>AT[i]+HALF[i]+.15)i++;
    // between two glints the view swings from one to the next
    toward(S,i,E,F);if(i>0){const a=AT[i-1]+HALF[i-1]+.15,b=AT[i]-HALF[i]-.15,k=ss(a,Math.max(a+.3,b),S.t);if(k<1){toward(S,i-1,E,A);F.lerpVectors(A,F,k).normalize();}}
    eye.copy(E);look.copy(E).addScaledVector(F,8);S.eye.copy(eye);S.look.copy(look);
  }
  // the ring hangs in the middle of the view, two metres out
  S.flash=Math.max(0,S.flash-dt);const ring=set.ring;F.copy(look).sub(eye).normalize();ring.position.copy(eye).addScaledVector(F,2);ring.lookAt(eye);
  ring.scale.setScalar(2*Math.tan(RING)*(1+S.flash*.5));ring.children[0].material=S.flash>0?S.bad?kit.mBad:kit.mGot:kit.mRing;ring.visible=!S.dead&&!S.leaving;
  for(let i=0;i<N;i++){const m=set.glints[i],d=S.done[i],age=S.t-AT[i],live=!d&&age>-SEEN&&(i===N-1||age<HALF[i]);m.visible=i===N-1?S.flash>0&&!!d||live&&!S.dead&&!S.leaving:!S.leaving&&(live||!!d);
    if(m.visible){const far=m.position.distanceTo(eye),pulse=1+.25*Math.sin(S.t*11+i);m.scale.setScalar(far*(d?d>0?.045:.022:.075*pulse*ss(-SEEN,-SEEN+.4,age)));m.material.rotation=d?0:S.t*.8;}}
  return eye.y<set.st.cave.y-1;
}
function end(){
  const S=run;if(!S)return{points:0,medal:0};
  if(!S.on&&!S.ctx.leaving){S.t=END;pose(END,S.eye,S.look);fade(S.ctx,()=>{if(run===S)S.on=true,set.g.visible=true;});}
  S.dead=true;leave(S.ctx,camera,()=>{S.on=false;if(run===S)run=null;set.g.visible=false;});
  return{points:S.points,medal:S.got>=N?3:S.got>=5?2:0};
}
register('algar',{name:'What is underneath',how:'Press when a glint is inside the ring.',seconds:25,build,
  ready:setup,start,step,press,end,
  cue:()=>{const S=run;if(!S?.on||!S.play)return false;const i=current(S);return i>=0&&Math.abs(S.t-AT[i])<HALF[i]*.5;}});
