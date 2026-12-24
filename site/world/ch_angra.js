// From downtown: the truck stops on the school town's court and throws basketballs out of the bed. Five shots, each from
// further out. A marker sweeps an arc, one press throws. Real flight: the ball meets rim, board and ground.
import * as THREE from 'three';import {groundAt,clamp,mix,ss,breathe,keep} from './core.js';import {merge,ball,paint,VM} from './kit.js';import {register} from './challenge.js';import {IDLE,fade,tick,leave} from './ch_common.js';import {emit} from './bus.js';import {makeShooter,RELEASE} from './dog.js';
const SPOTS=[4.2,5.4,6.6,8,9.6],       // metres from the rim
WIN=[.32,.28,.25,.22,.2],              // half width of the green, on a gauge that runs from -1 to 1
MID=[.1,-.22,.26,-.12,.04],            // where the green sits
SWEEP=2.2,HOLD=3.6,R=.12,RIM=.23,TUBE=.012,BED=1.9,TOP=2.5,G=9.81,Dg=Math.PI/180;
const arc=m=>(50+35*m)*Dg;             // where the marker points on screen. The throw leaves at 60+12m degrees
const tri=p=>{p-=Math.floor(p);return p<.5?-1+4*p:3-4*p;};
const sfx=(name,k)=>emit('sfx',{name,k});
let kit,set,run,dog;
const undog=()=>{dog?.restore();dog=null;};
async function makeKit(){
  const balls=merge([ball(R,'#d2611c'),paint(new THREE.TorusGeometry(R*1.006,.004,4,24),'#2a1a12'),paint(new THREE.TorusGeometry(R*1.006,.004,4,24),'#2a1a12',0,0,0,0,Math.PI/2)]);
  // a diamond net: two ways round, four rows deep
  const N=12,H=.42,at=(i,j)=>{const a=(i+j*.5)/N*Math.PI*2,r=mix(RIM,.14,j/4);return new THREE.Vector3(Math.cos(a)*r,-j/4*H,Math.sin(a)*r);},P=[],Y=new THREE.Vector3(0,1,0);
  for(let j=0;j<4;j++,await breathe())for(let i=0;i<N;i++)for(const k of[0,-1]){const a=at(i,j),b=at(i+k,j+1),d=b.clone().sub(a),g=paint(new THREE.CylinderGeometry(.007,.007,d.length(),3,1,true),'#f2f2ec');g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y,d.normalize()));const m=a.add(b).multiplyScalar(.5);P.push(g.translate(m.x,m.y,m.z));}
  const flat=(c,o)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthTest:false,depthWrite:false,fog:false,side:2});
  const zone=WIN.map(w=>new THREE.RingGeometry(1.72,2.42,10,1,-35*w*Dg,70*w*Dg));
  return{balls,net:merge(P),H,
    base:new THREE.RingGeometry(1.86,2.28,40,1,13*Dg,74*Dg),edge:new THREE.RingGeometry(1.82,1.86,40,1,13*Dg,74*Dg),zone,
    hand:new THREE.PlaneGeometry(2.3,.09).translate(1.35,0,0),tip:new THREE.CircleGeometry(.2,20).translate(2.5,0,0),
    mBase:flat('#0b2233',.55),mEdge:flat('#ffffff',.9),mZone:flat('#35d45f',.95),mHand:flat('#ffd23c',1)};
}
async function build(st,{warm}){
  const court=st.data.courts?.[0];if(!court)return;await breathe();kit??=keep(await makeKit());
  // the hoop at the near end: s=-1 of the court in stage.js
  const[mx,mz,h,L]=court,e1=[Math.cos(h),Math.sin(h)],e2=[-Math.sin(h),Math.cos(h)],px=mx-e1[0]*(L/2-.6),pz=mz-e1[1]*(L/2-.6),base=groundAt(px,pz);
  const rim=[px+e1[0]*1.52,pz+e1[1]*1.52],yr=base+3.05;
  const g=new THREE.Group();st.g.add(g);
  const balls=new THREE.InstancedMesh(kit.balls,VM,SPOTS.length);balls.castShadow=true;balls.frustumCulled=false;g.add(balls);
  const net=new THREE.Mesh(kit.net.clone(),VM);net.position.set(rim[0],yr,rim[1]);net.frustumCulled=false;g.add(net);
  const gauge=new THREE.Group(),zones=kit.zone.map((q,i)=>{const m=new THREE.Mesh(q,kit.mZone);m.rotation.z=arc(MID[i]);return m;}),hand=new THREE.Group();
  hand.add(new THREE.Mesh(kit.hand,kit.mHand),new THREE.Mesh(kit.tip,kit.mHand));gauge.add(new THREE.Mesh(kit.base,kit.mBase),new THREE.Mesh(kit.edge,kit.mEdge),...zones,hand);
  [...gauge.children].forEach((o,i)=>o.traverse(q=>{q.renderOrder=20+(o===hand?9:i);}));gauge.visible=false;g.add(gauge);g.visible=false;
  set={st,g,balls,net,netBase:net.geometry.attributes.position.array.slice(),gauge,zones,hand,h,e1,e2,rim,yr,base,px,pz};
  hide();return warm?.(g);
}
const O=new THREE.Object3D();
function hide(){for(let i=0;i<SPOTS.length;i++){O.position.set(0,-99,0);O.scale.setScalar(0);O.updateMatrix();set.balls.setMatrixAt(i,O.matrix);}set.balls.instanceMatrix.needsUpdate=true;}
// court coordinates: x metres from the rim towards the thrower, y world height, z across
const wx=(x,z)=>set.rim[0]+set.e1[0]*x+set.e2[0]*z,wz=(x,z)=>set.rim[1]+set.e1[1]*x+set.e2[1]*z;
const spot=i=>{const x=SPOTS[i],c=run.c;c.x=wx(x+BED,0);c.z=wz(x+BED,0);c.h=set.h;c.v=0;c.y=groundAt(c.x,c.z);};
function setup(ctx){
  run=null;ctx.camera=camera;if(!set||set.st!==ctx.stage)return;const c=ctx.c;
  run={c,ctx,on:false,dead:false,phase:'aim',i:0,at:0,t:0,m:-1,made:0,points:0,balls:SPOTS.map(()=>({x:0,y:-99,vx:0,vy:0,on:false,spin:0,z:0})),ball:null,net:0,netT:0,cam:new THREE.Vector3(),look:new THREE.Vector3(),snap:true,was:null,flash:0};
  const S=run;ctx.tally='';fade(ctx,()=>{if(S.dead)return;S.was={x:c.x,z:c.z,h:c.h,s:c.s,y:c.y};S.on=true;spot(0);set.g.visible=true;set.gauge.visible=true;const d=set.st.data;if(d.net)d.net.visible=false;if(d.loopBall)d.loopBall.visible=false;hide();hold();undog();const pet=ctx.world?.dog?.();dog=pet?makeShooter(pet,{still:ctx.world.still}):null;});
}
// the ball waiting in the thrower's hands, above the bed
const hold=()=>{const b=run.ball=run.balls[run.i];Object.assign(b,{x:SPOTS[run.i],y:run.c.y+BED,z:0,vx:0,vy:0,on:true,live:false,spin:0,t:0,touched:'',in:false,dx:0,bounces:0});};
function start(ctx){if(run?.ctx!==ctx)setup(ctx);if(!run)ctx.done();}
// ---- ball physics: shoot() launches, fly() moves it. Swap these two to change the engine ----
// the press is what is judged: the marker stops there and then. The ball stays in the paws until the top of the jump
function shoot(){
  const S=run;if(S)S.pressed=true;if(!S?.on||S.phase!=='aim')return;S.phase='wind';S.wind=0;S.flash=.45+RELEASE;dog?.shoot();
}
// the ball in the dog's paws, in court coordinates
function grip(b){if(!dog)return;dog.ball(V);const x=V.x-set.rim[0],z=V.z-set.rim[1];b.x=x*set.e1[0]+z*set.e1[1];b.z=x*set.e2[0]+z*set.e2[1];b.y=V.y;}
function launch(S){
  const b=S.ball,i=S.i,w=WIN[i],e=S.m-MID[i];grip(b);
  // inside the green the ball crosses the rim within a few centimetres of the middle. Outside, the miss grows with the error
  const past=Math.abs(e)<=w?e/w*.035:Math.sign(e)*(.16+(Math.abs(e)-w)*1.5);
  const a=(60+12*S.m)*Dg,D=b.x+past,dy=set.yr-b.y,v=Math.sqrt(G*D*D/(2*Math.cos(a)**2*(D*Math.tan(a)-dy)));
  Object.assign(b,{vx:-v*Math.cos(a),vy:v*Math.sin(a),live:true,past});S.phase='fly';S.at=0;S.apex=b.y+b.vy*b.vy/(2*G);sfx('throw');
}
const score=(S,b)=>{const swish=!b.touched,pts=100+50*S.i+(swish?50:0);b.in=true;S.made++;S.points+=pts;S.net=1;S.netT=0;const w=S.ctx.words||{};
  dog?.react(S.made===SPOTS.length?'win':swish?'swish':'made');S.ctx.note=swish?w.swish:b.touched==='board'?w.glass:w.rim;sfx('swish');S.ctx.burst(wx(0,0),set.yr,wz(0,0),['#ffd23c','#ff8a2a','#ffffff','#35d45f'],swish?40:26,2.4,3.4);
  if(S.made===SPOTS.length){S.ctx.note=w.gold;sfx('win');sfx('horn');for(const k of[-1.5,0,1.5])S.ctx.burst(wx(1,k),set.yr+1.6,wz(1,k),['#ffd23c','#e0342a','#ffffff','#2a7be0'],45,4,5);}};
// bounce off a point (the rim in this plane) or a face, losing some of the speed. Backspin drags the ball back
const hit=(b,nx,ny,e)=>{const vn=b.vx*nx+b.vy*ny;if(vn>=0)return 0;b.vx-=(1+e)*vn*nx;b.vy-=(1+e)*vn*ny;return -vn;};
function fly(S,b,dt){
  const px=b.x,py=b.y;b.vy-=G*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.t+=dt;b.spin+=dt*(b.bounces?b.vx*7:9);
  if(!b.in)for(const q of[-RIM,RIM]){const dx=b.x-q,dy=b.y-set.yr,d=Math.hypot(dx,dy),min=R*.85+TUBE;if(d<min&&d>1e-4){const nx=dx/d,ny=dy/d,v=hit(b,nx,ny,.55);b.x=q+nx*min;b.y=set.yr+ny*min;if(v>.4){b.touched='rim';b.vx*=.85;sfx('rim',clamp(v/6,.3,1));}}}
  // the board stands a quarter of a metre behind the rim
  if(b.x-R<-.245&&px-R>=-.245&&b.y>set.base+2.91&&b.y<set.base+3.98){b.x=-.245+R;const v=hit(b,1,0,.6);b.vy-=.35;if(!b.touched)b.touched='board';sfx('board',clamp(v/6,.3,1));}
  if(!b.in&&b.vy<0&&py>set.yr&&b.y<=set.yr&&Math.abs(b.x)<RIM-R*.6&&S.phase==='fly'){score(S,b);b.vx*=.25;b.vy*=.55;}
  if(b.in&&b.y>set.yr-kit.H){const d=b.x;if(Math.abs(d)>.07){b.x=Math.sign(d)*.07;b.vx*=-.3;}b.vy=Math.max(b.vy,-2.6);}
  const gy=groundAt(wx(b.x,b.z),wz(b.x,b.z))+.06+R;if(b.y<gy){b.y=gy;if(b.vy<-.7){sfx('bounce',clamp(-b.vy/7,.15,1));b.vy*=-.68;b.vx=b.vx*.62+(b.bounces?0:.7);b.bounces++;}else{b.vy=0;b.vx*=Math.exp(-dt*1.2);}}
}
function settle(S){const b=S.ball,w=S.ctx.words||{};if(!b.in){const air=!b.touched;S.ctx.note=b.touched?w.out:b.past<0?w.short:w.long;if(Math.abs(b.past)>1&&air){S.ctx.note=w.air;}sfx('dud');}}
function next(S){S.ctx.tally=S.made+'/'+SPOTS.length;if(++S.i>=SPOTS.length){S.phase='done';S.at=0;return;}S.phase='move';S.at=0;S.from=SPOTS[S.i-1];}
function step(dt,ctx){
  const S=run;if(!S?.on)return;S.at+=dt;S.idle=(S.idle||0)+dt;if(!S.pressed&&S.idle>=IDLE)return ctx.done();
  if(S.phase==='aim'){if(S.at>HOLD){if(S.pressed){S.ctx.note=ctx.words?.clock||'';sfx('dud');}S.ball.on=false;if(S.pressed)dog?.react('miss');next(S);}}
  else if(S.phase==='wind'){} // the dog has it: camera() lets it go at the top of the jump
  else if(S.phase==='fly'){const b=S.ball;if(S.at>1.9||b.in&&S.at>1.1||b.bounces>0){settle(S);S.ctx.tally=S.made+'/'+SPOTS.length;S.phase='after';S.at=0;}}
  else if(S.phase==='after'){if(S.at>.25)next(S);}
  else if(S.phase==='move'){const k=ss(0,.65,S.at),x=mix(S.from,SPOTS[S.i],k),c=S.c;c.x=wx(x+BED,0);c.z=wz(x+BED,0);if(S.at>.32&&!S.up){S.up=true;dog?.ready();}if(S.at>.62){S.up=false;S.phase='aim';S.at=0;S.snapped=0;ctx.note='';hold();sfx('tick');}}
  else if(S.at>(S.made===SPOTS.length?1.3:.35))ctx.done();
}
const E=new THREE.Vector3(),L=new THREE.Vector3(),V=new THREE.Vector3();
// every frame from the countdown to the end of the stamp: the balls, the net, the marker, the dog and the view
function camera(eye,look){
  const S=run;if(!S?.on)return;const dt=tick(S),c=S.c;S.t+=dt;
  if(S.phase==='aim')S.m=tri(S.t/SWEEP);
  const b0=S.ball,held=S.phase==='aim'||S.phase==='wind';
  if(S.phase==='wind'){const left=RELEASE-S.wind;S.wind+=dt;dog?.update(Math.min(dt,left));if(dt>=left){launch(S);dog?.update(dt-left);}}
  else{
    // the win is danced out under the stamp, and then he is a dog again
    if(S.dead&&dog&&dog.mode!=='down'&&(dog.mode!=='win'||dog.time>2.7))dog.down();
    dog?.update(dt);}
  if(held&&S.phase!=='fly'){if(dog){grip(b0);b0.on=!S.dead&&S.t>.25;}else{b0.x=SPOTS[S.i];b0.y=c.y+BED;}}
  for(const b of S.balls)if(b.live){const n=Math.ceil(dt*240);for(let k=0;k<n;k++)fly(S,b,dt/n);}
  for(const b of S.balls)if(b.live){b.z*=Math.exp(-dt*3);if(!b.in&&b.vy<0&&(b.y<set.yr-.45||b.bounces)&&b===S.ball&&S.phase==='fly'&&dog?.mode==='shot')dog.react('miss');}
  S.balls.forEach((b,i)=>{O.position.set(wx(b.x,b.z),b.on?b.y:-99,wz(b.x,b.z));O.rotation.set(0,-set.h,b.spin);O.scale.setScalar(b.on?1.15:0);O.updateMatrix();set.balls.setMatrixAt(i,O.matrix);});set.balls.instanceMatrix.needsUpdate=true;
  // the net stretches and swings when the ball goes through
  if(S.net>0){S.netT+=dt;S.net=S.netT>1.2?0:1;const a=S.net*Math.exp(-S.netT*3.5),p=set.net.geometry.attributes.position,q=p.array,o=set.netBase,s=Math.cos(S.netT*16);
    for(let i=0;i<q.length;i+=3){const k=clamp(-o[i+1]/kit.H),bulge=1+a*.55*Math.sin(k*Math.PI)*s+a*.35*k;q[i]=o[i]*bulge+a*.09*k*Math.sin(S.netT*13);q[i+1]=o[i+1]*(1+a*.45*s);q[i+2]=o[i+2]*bulge;}p.needsUpdate=true;}
  // view: from the side, a little behind the truck, close enough to enjoy the dog. A tall screen looks more down the throw
  const tall=innerWidth<innerHeight,d=S.phase==='move'?mix(S.from,SPOTS[S.i],ss(0,.65,S.at)):SPOTS[Math.min(S.i,SPOTS.length-1)],az=(tall?58:24)*Dg,asp=innerWidth/innerHeight;
  // and in a step closer for the jump itself
  S.push=mix(S.push||0,S.phase==='wind'||S.phase==='fly'&&S.at<.35?1:0,1-Math.exp(-dt*7));
  // a high ball takes the view up with it, from the moment it is known how high it goes
  S.lift=mix(S.lift||0,!tall&&S.phase==='fly'&&!S.ball.in&&S.ball.vy>-4?clamp(S.apex-set.base-3.9,0,2):0,1-Math.exp(-dt*5));
  const half=(d+(tall?2.6:4.6))/2*Math.cos(az)+(tall?.9:.9),dist=clamp(half/(Math.tan((tall?31:25)*Dg)*asp),7.6,22)*(1-(tall?.05:.1)*S.push)+S.lift*1.1;
  // the story card covers the lower left of a wide screen during the first shot: keep the thrower clear of it
  S.clear=mix(S.clear??1,S.i===0?1:0,1-Math.exp(-dt*2));const mid=mix((d+(tall?.7:2.6))/2,d,.12*S.push)+(tall?0:1.9*S.clear),lx=wx(mid,0),lz=wz(mid,0),ly=set.base+(tall?3:2.15)+S.lift*.75,f=Math.cos(az)*dist,g=Math.sin(az)*dist;
  E.set(lx-set.e2[0]*f+set.e1[0]*g,ly+.9+dist*.07,lz-set.e2[1]*f+set.e1[1]*g);L.set(lx,ly,lz);
  if(S.snap){S.cam.copy(E);S.look.copy(L);S.snap=false;}else{const k=1-Math.exp(-dt*3.5);S.cam.lerp(E,k);S.look.lerp(L,k);}
  eye.copy(S.cam);look.copy(S.look);
  // the gauge faces the camera, standing on the release point
  S.flash=Math.max(0,S.flash-dt);const show=S.phase==='aim'||S.flash>0;set.gauge.visible=show;
  if(show){const i=Math.min(S.i,SPOTS.length-1);if(S.phase==='aim')set.gauge.position.set(wx(SPOTS[i],0),S.c.y+TOP,wz(SPOTS[i],0));set.gauge.lookAt(V.copy(eye));set.zones.forEach((z,k)=>z.visible=k===i);set.hand.rotation.z=arc(S.m);}
}
function restore(S){
  if(!S.on)return;S.on=false;undog();const c=S.c,w=S.was,d=set.st.data;set.g.visible=false;hide();if(d.net)d.net.visible=true;if(d.loopBall)d.loopBall.visible=true;
  Object.assign(c,{x:w.x,z:w.z,h:w.h,s:w.s,y:w.y,v:0});S.ctx.snap?.();
}
function end(){
  const S=run;if(!S)return{points:0,medal:0};S.dead=true;S.phase='done';S.at=0;set.gauge.visible=false;
  if(S.on)leave(S.ctx,camera,()=>restore(S));
  return{points:S.points,medal:S.made>=5?3:S.made>=3?2:0};
}
register('angra',{name:'From downtown',how:'Press to throw while the marker is on green.',seconds:30,build,
  ready:setup,start,step,press:shoot,end,
  // for tools/test/challenge.mjs: is this the moment a good player presses?
  cue:()=>run?.on&&run.phase==='aim'&&Math.abs(run.m-MID[run.i])<WIN[run.i]*.4});
