// Santa Bárbara, "Connect everything". Downhill from the summit at sunset through eight gates of light on the real road.
// Each gate draws a line back to the masts, and at the end the whole network lights up across the hill.
import * as THREE from 'three';import {groundAt,rng,clamp,mix,ss,keep} from './core.js';
import {register} from './challenge.js';import {emit} from './bus.js';

// metres along the road from the stop, going down; metres off the line the truck takes on its own
const GATES=[[-50,0],[-90,0],[-132,2.7],[-174,0],[-218,-2.7],[-262,0],[-308,2.7],[-354,-2.7]],
FROM=-20,BOOST=5,HALF=2.4,N=8,NET=8,SEG=36,SPARK=['#7fe4ff','#ffffff','#ffd27a'];
const O=new THREE.Object3D(),C=new THREE.Color();

let K;const kit=()=>K??=keep((()=>{
  const glow=new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false});
  // ribbons that face the eye; each belongs to a group, and a group is drawn as far as it has got
  const line=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:2,blending:THREE.AdditiveBlending,uniforms:{prog:{value:new Array(N+1).fill(0)},uT:{value:0},boost:{value:0}},
    vertexShader:'uniform float prog[9],uT,boost;attribute vec3 aDir;attribute vec3 aI;varying float a,u,s;void main(){vec4 q=viewMatrix*vec4(position,1.),d=viewMatrix*vec4(aDir,0.);vec3 side=normalize(cross(d.xyz,q.xyz));float w=.12-q.z*.0022;q.xyz+=side*w*aI.x*(1.+boost*.8);gl_Position=projectionMatrix*q;u=aI.y;s=aI.x;float p=prog[int(aI.z)];a=step(u,p)*step(.001,p)*(1.+2.5*smoothstep(.07,0.,p-u)*step(p,.999));a*=.75+.25*sin(u*38.-uT*9.+aI.z*2.)+boost*(.6+.6*sin(u*9.-uT*14.));}',
    fragmentShader:'varying float a,u,s;void main(){if(a<.01)discard;float k=1.-abs(s);gl_FragColor=vec4(mix(vec3(.25,1.5,2.4),vec3(2.6,2.6,2.6),k*k*k)*a*k,1.);}'});
  return{glow,line,bar:new THREE.BoxGeometry(1,1,1),node:new THREE.OctahedronGeometry(1,0)};
})());

let S=null;
function build(stage,{world}){
  const k=kit(),g=new THREE.Group(),R=rng(23),P=S={stage,g,t:0,gates:[],prog:k.line.uniforms.prog.value,target:new Array(N+1).fill(0),boost:0};
  const{tour}=world,cx=stage.patch.x,cz=stage.patch.z;
  // the masts that really stand up there
  P.masts=world.far.mast.filter(m=>Math.hypot(m[0]-cx,m[1]-cz)<200).map(([x,z,kind])=>new THREE.Vector3(x,groundAt(x,z)+(kind==='antenna'?17:40),z));
  if(!P.masts.length)P.masts=[new THREE.Vector3(cx,groundAt(cx,cz)+30,cz)];
  P.top=P.masts.reduce((a,m)=>a.add(m),new THREE.Vector3()).divideScalar(P.masts.length);
  stage.data.targets=P.gates;
  const bars=P.bars=new THREE.InstancedMesh(k.bar,k.glow,N*4);bars.frustumCulled=false;
  GATES.forEach(([ds,off],i)=>{const s=stage.s0+ds,lat=clamp(-stage.map.lat(ds)*.9+off,-3,3),[x,z,h]=tour.side(s,lat);P.gates.push({s,lat,x,z,h,y:groundAt(x,z),state:0,pop:0});});
  for(let i=0;i<N*4;i++){bars.setMatrixAt(i,O.matrix);bars.setColorAt(i,C.set('#000'));}g.add(bars);
  // ---------- the lines ----------
  const pos=[],dir=[],info=[],index=[],nodes=[];
  const link=(a,b,group,lift,from=0,to=1)=>{const base=pos.length/3,pts=[];for(let j=0;j<=SEG;j++){const f=j/SEG,p=new THREE.Vector3().lerpVectors(a,b,f);p.y=Math.max(p.y+Math.sin(f*Math.PI)*lift,groundAt(p.x,p.z)+Math.min(3.5,j,SEG-j)+.3);pts.push(p);}
    for(let j=0;j<=SEG;j++){const d=pts[Math.min(SEG,j+1)].clone().sub(pts[Math.max(0,j-1)]).normalize();for(const s of[-1,1]){pos.push(pts[j].x,pts[j].y,pts[j].z);dir.push(d.x,d.y,d.z);info.push(s,mix(from,to,j/SEG),group);}if(j<SEG){const q=base+j*2;index.push(q,q+1,q+2,q+1,q+3,q+2);}}};
  const gtop=P.gates.map(q=>new THREE.Vector3(q.x,q.y+4.6,q.z));
  gtop.forEach((t,i)=>link(t,P.masts[i%P.masts.length],i,9+i*1.2));
  // the rest of the network: gate to gate, mast to mast, and points scattered down the hillside
  for(let i=0;i<N-1;i++)link(gtop[i],gtop[i+1],NET,2.5,i*.07,i*.07+.3);
  P.masts.forEach((m,i)=>link(m,P.masts[(i+1)%P.masts.length],NET,3,0,.25));
  for(let i=0;i<26;i++){const q=P.gates[i%N],side=(i%2?1:-1)*(16+R()*60),x=q.x-Math.sin(q.h)*side+(R()-.5)*30,z=q.z+Math.cos(q.h)*side+(R()-.5)*30,p=new THREE.Vector3(x,groundAt(x,z)+2+R()*3,z),d=clamp(p.distanceTo(P.top)/420),from=d*.65;nodes.push({p,at:from+.3});link(gtop[i%N],p,NET,3,from,from+.3);if(i%3===0)link(p,P.masts[i%P.masts.length],NET,12,from+.2,from+.4);}
  for(const m of P.masts)nodes.push({p:m,at:.02,big:1});P.nodes=nodes;
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('aDir',new THREE.Float32BufferAttribute(dir,3));geo.setAttribute('aI',new THREE.Float32BufferAttribute(info,3));geo.setIndex(index);
  const lines=P.lines=new THREE.Mesh(geo,k.line);lines.frustumCulled=false;lines.visible=false;g.add(lines);
  const dots=P.dots=new THREE.InstancedMesh(k.node,k.glow,nodes.length);dots.frustumCulled=false;for(let i=0;i<nodes.length;i++){dots.setMatrixAt(i,O.matrix);dots.setColorAt(i,C.set('#000'));}g.add(dots);
  bars.visible=dots.visible=false;reset();
  return g;
}
const bar=(i,x,y,z,h,sx,sy,sz)=>{O.position.set(x,y,z);O.rotation.set(0,-h,0);O.scale.set(sx,sy,sz);O.updateMatrix();S.bars.setMatrixAt(i,O.matrix);};
// state of a gate: 0 waiting, 1 through, 2 missed
function paintGates(){
  const P=S;for(let i=0;i<N;i++){const q=P.gates[i],next=i===J?.gi,gold=i===BOOST,grow=1+q.pop*.5,w=HALF*grow,hy=4.4*grow,rx=-Math.sin(q.h),rz=Math.cos(q.h),pulse=next?1+.35*Math.sin(P.t*9):1;
    if(q.state===1)C.setRGB(.25,1.4,2.2);else if(q.state===2)C.setRGB(.12,.1,.14);else if(gold)C.setRGB(2.6*pulse,1.7*pulse,.25);else if(next)C.setRGB(2.2*pulse,1.05*pulse,.3);else C.setRGB(.7,.45,.3);
    C.multiplyScalar(1+q.pop*2.5);const t=next||gold?.2:.14;
    bar(i*4,q.x+rx*w,q.y+hy/2,q.z+rz*w,q.h,t,hy,t);bar(i*4+1,q.x-rx*w,q.y+hy/2,q.z-rz*w,q.h,t,hy,t);bar(i*4+2,q.x,q.y+hy,q.z,q.h,t,t,w*2+t);
    // a faint sheet, so the gate reads as a doorway
    bar(i*4+3,q.x,q.y+hy+.35,q.z,q.h,t*.6,.12,q.state?0:w*(gold?1.6:.8));
    for(let k=0;k<4;k++)P.bars.setColorAt(i*4+k,C);}
  P.bars.instanceMatrix.needsUpdate=true;P.bars.instanceColor.needsUpdate=true;
}
function reset(){
  const P=S;if(!P)return;for(const q of P.gates){q.state=0;q.pop=0;}P.prog.fill(0);P.target.fill(0);P.boost=0;kit().line.uniforms.boost.value=0;P.lines.visible=P.dots.visible=P.bars.visible=false;P.hold=0;
}
function idle(dt,stage){
  const P=S;if(!P||P.stage!==stage||!P.bars.visible)return;P.t+=dt;const k=kit();k.line.uniforms.uT.value=P.t;
  for(let i=0;i<N;i++)P.prog[i]=Math.min(P.target[i],P.prog[i]+dt*1.5);P.prog[NET]=Math.min(P.target[NET],P.prog[NET]+dt*.55);
  for(const q of P.gates)q.pop=Math.max(0,q.pop-dt*2.2);paintGates();
  P.nodes.forEach((n,i)=>{const on=P.target[NET]>0&&P.prog[NET]>=n.at||n.big&&P.lines.visible,flash=P.boost?1+Math.max(0,Math.sin(P.t*11+i*1.7))*2.5:1,s=on?(n.big?2.2:.8)*(1+.2*Math.sin(P.t*6+i)):0;O.position.copy(n.p);O.rotation.set(0,P.t+i,0);O.scale.setScalar(s);O.updateMatrix();P.dots.setMatrixAt(i,O.matrix);P.dots.setColorAt(i,C.setRGB(.4,1.6,2.4).multiplyScalar(on?flash:0));});
  P.dots.instanceMatrix.needsUpdate=P.dots.instanceColor.needsUpdate=true;
}

// ---------- the run ----------
let J=null,token=0;
// the road is ours for a minute: whoever was driving on it has pulled over
function clear(on){const P=S;if(!P)return;if(on&&!P.held)P.held=P.stage.traffic.splice(0);else if(!on&&P.held){P.stage.traffic.push(...P.held);P.held=null;}}
function turnRound(ctx){
  clear(true);const D=ctx.world.D;D.put(ctx.stage.s0+FROM,undefined,true);ctx.c.v=15;J.placed=true;S.bars.visible=S.dots.visible=true;
}
const eye=new THREE.Vector3(),look=new THREE.Vector3();
function camera(e,l){
  if(!J||!J.placed)return;
  // held upright, the panel would sit on the gates: look higher, and they come down from under it
  if(J.out<0){if(J.ctx.world.cam.aspect<1)l.y+=3.2;return;}const c=J.ctx.c,t=S.top,dx=c.x-t.x,dz=c.z-t.z,d=Math.hypot(dx,dz)||1,tall=J.ctx.world.cam.aspect<1?1.35:1,u=ss(0,1.3,J.out),swing=Math.sin(J.out*.25)*.25,ax=(dx*Math.cos(swing)-dz*Math.sin(swing))/d,az=(dx*Math.sin(swing)+dz*Math.cos(swing))/d;
  // beyond the truck and above it, looking back up the hill at everything it has wired
  eye.set(c.x+ax*16*tall,c.y+10+5*J.out,c.z+az*16*tall);eye.y=Math.max(eye.y,groundAt(eye.x,eye.z)+6);look.set(mix(c.x,t.x,.5),mix(c.y,t.y,.5)-3,mix(c.z,t.z,.5));
  e.lerp(eye,u);l.lerp(look,u);
}
function finish(ctx){
  J.out=0;const got=J.got,w=ctx.words;J.medal=got===N?3:got>=5?2:0;S.lines.visible=true;S.target[NET]=1;if(got===N){S.boost=1;kit().line.uniforms.boost.value=1;J.points+=600;emit('catch',{n:10});}
  ctx.say(got===N?w.gold:got>=5?w.silver:w.none);
}
function step(dt,ctx){
  if(!J||!S)return;const c=ctx.c;if(!J.placed)return;
  if(J.out<0){
    const q=S.gates[J.gi];
    // through a gate, or past it
    if(c.s<=q.s){const through=Math.abs(c.lat-q.lat)<HALF+.25&&Math.abs(c.x-q.x)+Math.abs(c.z-q.z)<16;
      if(through){q.state=1;q.pop=1;J.got++;S.target[J.gi]=1;S.lines.visible=true;let p=150;if(c.drift)p+=100;if(J.gi===BOOST){p+=c.boost>0?300:150;ctx.world.D.boost(1.3,'ring');}J.points+=p;ctx.burst(q.x,q.y+2,q.z,SPARK,26,3,3.5);emit('catch',{n:J.got});}
      else q.state=2;
      J.gi++;if(J.gi===N)finish(ctx);}
    // nobody is driving: no need to wait out the clock
    J.still=Math.abs(c.v)<1?J.still+dt:0;if(J.out<0&&(J.still>6||ctx.left<4))finish(ctx);
  }else{
    J.out+=dt;const inp=ctx.inp;if(c.v>9){inp.go=0;c.v*=Math.exp(-dt*.9);}else inp.go=Math.min(inp.go,.3);
    if(J.out>3.6)ctx.done();
  }
}
register('barbara',{name:'Connect everything',how:'Drive through the eight gates of light.',seconds:28,drive:true,build,idle,
  ready(ctx){reset();J={gi:0,got:0,points:0,medal:0,out:-1,still:0,placed:false,ctx};ctx.camera=camera;const mine=++token;ctx.world.fade(()=>{if(mine===token&&J&&S)turnRound(ctx);});},
  start(ctx){if(!J.placed&&S){token++;turnRound(ctx);}ctx.say(ctx.words.boost);},
  step,press(){},
  cancel(){token++;if(J?.placed){const{ctx}=J;ctx.world.D.put(ctx.stage.s0-14,undefined,false);}J=null;reset();clear(false);},
  end(){token++;if(!J)return{points:0,medal:0};const r={points:J.points,medal:J.medal};if(J.out<0){reset();clear(false);}J=null;return r;}});
