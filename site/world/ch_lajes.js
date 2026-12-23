// Lajes, beat the plane: cut to the runway, roll up beside the airliner, three, two, one. Three rings of boost;
// the line is where the plane lifts off, over the truck or in front of it.
import * as THREE from 'three';import {register} from './challenge.js';import {groundAt,clamp,mix,ss,state} from './core.js';import {emit,on} from './bus.js';
import {VM,merge,box,paint} from './kit.js';import {boost} from './drive.js';import {view} from './ch_road.js';
// metres: from the start to the line, and where the rings are, to the right of the centre line
const RUN=420,RINGS=[[105,6.5],[215,-6],[320,6.5]],SIDE=-17,ROLL=9,PUSH=1.9;
// the plane's time to the line: measured so that the up arrow with one ring is an even race
export const PLANE={time:14.8,give:.28};
let S=null,burst=()=>{};const E=new THREE.Vector3(),L=new THREE.Vector3(),O=new THREE.Object3D(),SPARK=['#ffb02e','#ffd27a','#fff3d6'],SMOKE=['#e9e6da','#b9bdc0'];
const put=(M,u,l,o)=>{o.x=M.a[0]+M.cos*u-M.sin*l;o.z=M.a[1]+M.sin*u+M.cos*l;return o;},A={x:0,z:0};
function load(st){
  const rw=st.data.runway,q=st.data.plane;if(!rw||!q||!st.data.track)return;const{a,h}=rw,t=st.data.track,cos=Math.cos(h),sin=Math.sin(h);
  // the start is well back along the runway from where the track meets it
  const u0=(t.X-a[0])*cos+(t.Z-a[1])*sin-300,M={st,a,h,cos,sin,u0,plane:q,cam:view(),mode:'wait',live:false,rings:[]};
  const ring=new THREE.InstancedMesh(new THREE.TorusGeometry(2.7,.2,8,36),new THREE.MeshBasicMaterial({color:new THREE.Color(3.4,1.9,.35)}),RINGS.length);ring.frustumCulled=false;ring.visible=false;
  const flat=[];for(let i=0;i<46;i++)for(let j=0;j<2;j++)if((i+j)%2===0)flat.push(box(1,.03,1,'#f2f2ee',-.5+j,0,-22.5+i));else flat.push(box(1,.03,1,'#16181a',-.5+j,0,-22.5+i));
  for(const s of[-1,1])flat.push(box(.5,5.5,.5,'#c8322a',0,2.75,s*23.5),box(.56,.9,.56,'#f2f2ee',0,4.4,s*23.5),box(.56,.9,.56,'#f2f2ee',0,2.2,s*23.5),box(.1,1.6,2.6,'#ffb02e',0,6.2,s*23.5));
  const line=new THREE.Mesh(merge(flat),VM);put(M,u0+RUN,0,A);line.position.set(A.x,groundAt(A.x,A.z)+.06,A.z);line.rotation.y=-h;line.visible=false;line.receiveShadow=true;
  st.g.add(ring,line);M.ring=ring;M.line=line;st.data.lajes=M;
  // the runway is road: no rumble on it
  st.paved=(x,z)=>{const u=(x-a[0])*cos+(z-a[1])*sin,l=-(x-a[0])*sin+(z-a[1])*cos;return Math.abs(l)<23&&Math.abs(u-u0)<900;};
  st.ticks.push((time,dt)=>{if(M.mode!=='wait')fly(M,time,dt);});
}
// where the plane is once the race has it: on the roll, then up and away for good
function fly(M,time,dt){
  const q=M.plane;if(M.mode!=='line')M.pt+=dt;
  // a steady push from a rolling start, sized to reach the line on time; past it, it keeps what it has
  const T=M.time,acc=2*(RUN-ROLL*T)/(T*T),t=M.mode==='line'?0:M.pt,in_=Math.min(t,T);
  M.s=M.mode==='line'?M.lead:M.lead*(1-ss(0,T,in_))+ROLL*in_+acc*in_*in_/2+(t>T?(ROLL+acc*T)*(t-T)+4*(t-T)*(t-T):0);
  const up=Math.max(0,M.s-RUN),u=M.u0+M.s,l=SIDE*(1-.75*ss(0,160,up));put(M,u,l,A);
  const base=groundAt(clamp(M.a[0]+M.cos*(M.u0+RUN),-18000,18000),M.a[1]+M.sin*(M.u0+RUN)),climb=up<60?up*up*.0028:10+(up-60)*.3;
  q.visible=up<3500;q.position.set(A.x,(up>0?base+climb:groundAt(A.x,A.z))+.1,A.z);
  // nose up, and for a winner a wave of the wings
  const wave=M.won===2&&up>0?Math.sin(Math.min(up/110,3)*Math.PI*2)*.2*(1-ss(250,330,up)):0;
  q.rotation.set(0,-M.h+Math.PI/2,0);q.rotateX(-.2*ss(-18,70,M.s-RUN));q.rotateZ(wave);
}
const rings=(M,time)=>{for(let i=0;i<RINGS.length;i++){const r=M.rings[i];put(M,M.u0+RINGS[i][0],RINGS[i][1],A);O.position.set(A.x,groundAt(A.x,A.z)+2.5,A.z);O.rotation.set(0,Math.PI/2-M.h,0);O.scale.setScalar(r.got?Math.max(0,1-r.got*5):1+Math.sin(time*5+i)*.05);O.updateMatrix();M.ring.setMatrixAt(i,O.matrix);}M.ring.instanceMatrix.needsUpdate=true;};
const clear=M=>{M.ring.visible=M.line.visible=false;M.mode='wait';M.live=false;M.plane.visible=true;M.plane.rotation.set(0,-M.h+Math.PI/2,0);};
// a new arrival: the plane waits on the runway again
on('arrive',()=>{if(S&&S.mode!=='wait')clear(S);});
const quiet=()=>emit('counting',{on:false});
// the truck, set down on the runway, rolling
const line=(M,ctx)=>{const c=ctx.c;put(M,M.u0,0,A);Object.assign(c,{x:A.x,z:A.z,y:groundAt(A.x,A.z),h:M.h,v:ROLL,vy:0,steer:0,slip:0,air:0,boost:0,help:1,free:0,pitch:0,roll:0,drift:null,back:0});M.cut=true;M.mode='line';M.ring.visible=M.line.visible=true;M.cam.k=1;};
register('lajes',{name:'Beat the plane',how:'',seconds:22,count:3,drive:true,load,
  build(st,ctx){burst=ctx.burst;},
  ready(ctx){S=ctx.stage.data.lajes;ctx.tall=innerWidth<innerHeight;const M=S,token=M.token=(M.token||0)+1;Object.assign(M,{live:true,cut:false,mode:'wait',pt:0,s:0,lead:14,won:undefined,margin:0,tt:0,over:0,got:0,mine:0,crossed:false,ct:0,told:false,time:PLANE.time+(Math.random()*2-1)*PLANE.give,shown:''});M.rings=RINGS.map(()=>({got:0,missed:false}));M.cam.k=0;emit('counting',{on:true});
    ctx.fade(()=>{if(M.token===token&&M.live&&!M.cut)line(M,ctx);});},
  cancel(){quiet();if(S){S.token++;if(S.live)clear(S);}},
  wait(dt,ctx){const M=S;M.ct+=dt;if(!M.cut){if(M.ct>.8)line(M,ctx);else return;}ctx.c.v=ROLL;ctx.c.h=M.h;ctx.c.slip=0;put(M,(ctx.c.x-M.a[0])*M.cos+(ctx.c.z-M.a[1])*M.sin,0,A);ctx.c.x=A.x;ctx.c.z=A.z;
    // both roll while the numbers go down, the plane a length ahead
    M.u0=(A.x-M.a[0])*M.cos+(A.z-M.a[1])*M.sin;this.aim(dt,ctx);rings(M,M.ct);},
  start(ctx){const M=S;if(!M.cut)line(M,ctx);M.mode='race';M.pt=0;ctx.note=ctx.words.how;},
  press(){},
  // the truck in the lower middle, the plane off its left shoulder, then above
  aim(dt,ctx){const M=S,c=ctx.c,u=(c.x-M.a[0])*M.cos+(c.z-M.a[1])*M.sin,l=-(c.x-M.a[0])*M.sin+(c.z-M.a[1])*M.cos,rel=M.u0+M.s-u,cam=M.cam;
    const tall=ctx.tall?1:0,watch=(1-ss(20,70,Math.abs(rel)))*(M.crossed?0:1);
    // a win is watched from in front: the line behind, and the plane coming up off it and over the roof
    if(M.crossed&&M.won){const p=M.plane.position,k=Math.min(1,dt*4.5);put(M,u+17+tall*8,l+6,A);E.set(A.x,c.y+2,A.z);L.set(mix(c.x,p.x,.3),c.y+1.6+clamp((p.y-c.y)*.45,0,7),mix(c.z,p.z,.3));cam.eye.lerp(E,k);cam.look.lerp(L,k);return;}
    put(M,u-11-tall*3,l+2.5,A);cam.eye.set(A.x,c.y+4.2+tall*1.5,A.z);
    {put(M,u+22,l-watch*(5+tall*4),A);cam.look.set(A.x,c.y+1.6+watch,A.z);}},
  step(dt,ctx){const M=S,c=ctx.c,inp=ctx.inp,w=ctx.words,u=(c.x-M.a[0])*M.cos+(c.z-M.a[1])*M.sin,l=-(c.x-M.a[0])*M.sin+(c.z-M.a[1])*M.cos,d=u-M.u0;
    if(inp.go>0)M.mine+=dt;
    // nobody steering: hold the centre line
    if(Math.abs(inp.steer)<.05){const e=Math.atan2(Math.sin(M.h-clamp(l*.045,-.4,.4)-c.h-c.slip),Math.cos(M.h-clamp(l*.045,-.4,.4)-c.h-c.slip));inp.steer=clamp(e*2.2,-1,1)||0;}
    else if(Math.abs(l)>21&&l*inp.steer>0)inp.steer=0;
    // past the line: keep rolling, gently
    if(M.crossed){if(c.v>24)c.v-=14*dt;}
    for(let i=0;i<RINGS.length;i++){const[at,off]=RINGS[i],r=M.rings[i];if(r.got){r.got+=dt;continue;}if(!r.missed&&d>=at){if(Math.abs(l-off)<3.3&&!M.crossed){r.got=dt;M.got++;boost(PUSH,'ring');burst(c.x,c.y+1.5,c.z,SPARK,40,4,3);}else r.missed=true;}}
    rings(M,ctx.t);
    if(!M.crossed&&d>=RUN){M.crossed=true;M.tt=ctx.t;const margin=M.time-ctx.t;M.margin=margin;if(M.won===undefined){M.won=margin>=1?2:margin>0?1:0;ctx.say(M.won===2?w.gold:M.won?w.silver:w.miss);}burst(c.x,c.y+3,c.z,SPARK,60,5,4);}
    if(M.won===undefined&&M.s>=RUN){M.won=0;ctx.say(w.miss);}
    if(M.s>=RUN&&!M.told){M.told=true;const p=M.plane.position;burst(p.x,p.y+.5,p.z,SMOKE,40,6,1);}
    // the result is in, and the plane has had its moment
    if(M.s>=RUN){M.over+=dt;if(M.over>2.4&&(M.crossed||M.over>2.6))ctx.done();}
    this.aim(dt,ctx);M.cam.k=M.over>1.8?clamp((2.4-M.over)/.6):1;
    const n=M.crossed?w.time(M.margin):w.lead(Math.max(0,Math.round(RUN-d)),M.got);if((ctx.t>2.5||M.crossed)&&n!==M.shown){M.shown=n;ctx.note=n;}},
  camera(eye,look){if(S?.live&&S.cut)S.cam.use(eye,look);},
  end(){const M=S;quiet();if(!M)return{points:0,medal:0};M.live=false;M.token++;const crossed=M.crossed,won=crossed?M.won:0,points=M.got*200+(won?1000+Math.round(Math.max(0,M.margin)*50)*10:0)+(won===2?500:0);
    // skipped before the end: rings and line go, the plane is back where it waits
    if(!crossed&&!(M.s>=RUN))clear(M);else{M.ring.visible=false;M.mode='gone';}return{points,medal:won===2?3:won?2:0};}
});
