// Serra do Cume, rush hour: thirty cows walking the road with two cars stuck behind them. Honk, and the nearest
// move over; squeeze through and touch none. A touched cow is offended, never hurt.
import * as THREE from 'three';import {register} from './challenge.js';import {groundAt,rng,clamp,mix,ss,breathe,fx,keep} from './core.js';import {emit,on} from './bus.js';
import {model,cloneModel} from './kit.js';import {road,view,limbs} from './ch_road.js';
const COWS=30,STEPS=12,STRIDE=1.55,HURRY=3.6,TURN=3.1,CREEP=1.6,TOP=9.5,HERD=.9,REACH=17,MOO=['#d9d2c0','#b9ad97'],PETALS=['#6f8cf0','#8ea4ff','#9a84e4','#cfd9ff','#e8b93a'];
const O=new THREE.Object3D(),A={x:0,z:0,h:0},E=new THREE.Vector3(),L=new THREE.Vector3(),NONE=new THREE.Matrix4().makeScale(0,0,0),used=Array(STEPS+3).fill(0),SAT=STEPS+1,LOOK=STEPS+2;O.rotation.order='YXZ';
let S=null,burst=()=>{},baked=null;
// the cow has bones and no clips: pose her a few times at load and draw each pose as its own instanced mesh
async function bake(){if(baked)return baked;
  const src=await model('people/Cow_Black_01.glb'),m=cloneModel(src);let skin;m.traverse(o=>{if(o.isSkinnedMesh)skin=o;});const root=new THREE.Group();root.add(m);const legs=limbs(root),v=new THREE.Vector3(),n=skin.geometry.attributes.position.count,out=[];
  const poses=[()=>{},...Array.from({length:STEPS},(_,i)=>()=>{const a=i/STEPS*Math.PI*2;legs.gait(a,.3,false);// a cow nods once for every step of a front leg, and her tail swings along
      legs.set('Neck1',.1+.07*Math.sin(a*2+.6));legs.set('Head',-.05*Math.sin(a*2+.2));legs.set('Tail1',.05,.22*Math.sin(a));}),
    // sat down: hind legs folded under her, front legs straight, head up to say what she thinks
    ()=>{for(const s of['L','R']){legs.set(s+'_Thigh',-1.25);legs.set(s+'_Calf',2.2);legs.set(s+'_UpperArm',.35);}legs.set('Neck1',-.35);legs.set('Head',-.15);},
    // head up and looking
    ()=>{legs.set('Neck1',-.5);legs.set('Head',-.2);}];
  for(let k=0;k<poses.length;k++){for(const name in legs.L)legs.set(name,0);poses[k]();root.updateMatrixWorld(true);skin.skeleton.update();const P=new Float32Array(n*3);for(let i=0;i<n;i++){skin.getVertexPosition(i,v).applyMatrix4(skin.matrixWorld);v.toArray(P,i*3);}
    const g=new THREE.BufferGeometry();g.index=skin.geometry.index;g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('uv',skin.geometry.attributes.uv);g.computeVertexNormals();
    // sat: the rear end on the ground, the whole of her tipped back
    if(k===SAT){g.computeBoundingBox();const b=g.boundingBox;g.translate(0,0,-b.min.z*.55);g.rotateX(-.42);g.translate(0,0,b.min.z*.55);g.computeBoundingBox();g.translate(0,-Math.max(g.boundingBox.min.y,-.42),0);}
    g.computeBoundingSphere();out.push(g);await breathe();}
  const mat=skin.material.clone();fx(mat);return baked=keep({geos:out,mat});}
async function load(st){
  const{geos,mat}=await bake(),R=rng(77),M={st,rd:road(st,60,430),cam:view(),cows:[],cars:[],held:false,live:false,q:{ds:135,l:0}};
  M.meshes=geos.map(g=>{const m=new THREE.InstancedMesh(g,mat,COWS);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);st.g.add(m);return m;});
  // ten rows of three, wall to wall
  for(let i=0;i<COWS;i++){const row=i/3|0,col=i%3;M.cows.push({ds0:178+row*7.6+R()*2.2+(col===1?1.6:0),l0:(col-1)*2.45+(R()-.5)*.7,size:.9+R()*.16,ph:R()*6.28,yaw:(R()-.5)*.3,stubborn:row>1&&i%7===3,ds:0,l:0,to:0,x:0,z:0,h:0});}
  // the traffic: two cars that have been behind these cows for a while. The one that drives this road joins them
  const own=st.traffic.splice(0)[0];for(const[ds,l,c,m]of[[167,3.2,'#e9eae8',own?.m??1],[218,-3,'#1d3b66',0]])M.cars.push({ds0:ds,l0:l,ds,x:0,y:0,z:0,h:0,p:0,r:0,c,m,d:1,v:0});
  st.parked.push(...M.cars);
  // solid to the truck, like everything else that stands on a road
  const near=st.near;st.near=(x,z,out)=>{near(x,z,out);for(const w of M.cows)if(Math.abs(w.x-x)<6&&Math.abs(w.z-z)<6){const a=Math.cos(w.h)*.6,b=Math.sin(w.h)*.6;out.push([w.x-a,w.z-b,w.x+a,w.z+b,99,.42]);}return out;};
  st.data.cume=M;home(M);let last=0;
  st.ticks.push((t,dt)=>{if(!M.held&&Math.hypot(st.patch.x-M.cows[0].x,st.patch.z-M.cows[0].z)>900)return;herd(M,t,dt);});
}
const home=M=>{M.held=M.live=false;M.won=undefined;M.walk=0;for(const w of M.cows)Object.assign(w,{ds:w.ds0,l:w.l0,to:w.l0,aside:0,sat:0,shove:0,v:0,rel:w.yaw,touched:false,honks:0,look:0,turn:0,turned:null});for(const v of M.cars){v.ds=v.ds0;v.struck=false;}herd(M,0,0);};
// every cow, every frame: where she is, which pose she is in
function herd(M,t,dt){
  const{rd,meshes}=M;
  for(const v of M.cars){if(M.st.loose?.has(v))v.struck=true;if(v.struck)continue;v.ds+=M.walk*dt;rd.at(v.ds,v.l0,A);v.x=A.x;v.z=A.z;v.h=A.h;v.y=groundAt(A.x,A.z);}
  for(let i=0;i<M.cows.length;i++){const w=M.cows[i];
    if(w.aside>0){w.aside-=dt;// she does not wander back into a truck that is alongside
      if(w.aside<=0&&!w.touched){if(Math.abs(w.ds-M.q.ds)<6&&M.live)w.aside=.3;else w.to=w.l0;}}
    // she goes only where she is facing: turn first, then walk, and the legs count the metres. Nobody glides
    const d=w.to-w.l,off=Math.abs(d)>.12;if(w.sat>0)w.sat-=dt;if(w.shove>0)w.shove-=dt;
    // seeing off a clean driver: the last of them trot up behind
    const trot=w.look&&M.q.ds-w.ds>8+i%5*2.2&&M.q.ds-w.ds<45,rush=off&&w.aside>0;
    // in a hurry she cuts across; drifting back to her place she takes her time
    const want=w.shove>0?w.turn:w.look?0:off?Math.atan2(d,rush?.9+Math.max(0,.8-Math.abs(d)):4.5):M.walk?0:w.yaw,e=Math.atan2(Math.sin(want-w.rel),Math.cos(want-w.rel));w.rel+=clamp(e*5,-TURN,TURN)*dt;
    const goal=w.sat>0||w.shove>0?0:trot?7:rush?HURRY*(.45+.55*clamp(Math.abs(d)/.9)):off?Math.max(M.walk,.8):M.walk,fast=goal*clamp(1.15-Math.abs(e)*.55,.3,1);w.v+=clamp(fast-w.v,-9*dt,6.5*dt);
    // no walking into the one in front
    if(w.v>.1&&!trot)for(const o of M.cows)if(o!==w){const a=o.ds-w.ds,b=o.l-w.l,r=Math.hypot(a,b);if(r<1.9&&r>.01){const f=(a*Math.cos(w.rel)+b*Math.sin(w.rel))/r;if(f>.55){w.v=Math.min(w.v,Math.max(o.v*.9,(r-1.15)*1.6,M.live&&Math.abs(w.ds-M.q.ds)<6?.9:0));if(rush&&o.aside<=0&&Math.sign(b)===Math.sign(d)){o.to=clamp(o.l+Math.sign(d)*1.3,-4.4,4.4);o.aside=Math.max(o.aside,w.aside);}}}}
    w.ds+=Math.cos(w.rel)*w.v*dt;w.l=clamp(w.l+Math.sin(w.rel)*w.v*dt,-4.6,4.6);w.ph+=w.v*dt/(STRIDE*w.size)*Math.PI*2;
    rd.at(w.ds,w.l,A);
    const lunge=w.shove>0?Math.sin(clamp(w.shove/.6)*Math.PI)*.45:0,h=A.h+w.rel;w.turned=w.rel;w.x=A.x+Math.cos(h)*lunge;w.z=A.z+Math.sin(h)*lunge;w.h=h;
    const steps=w.v>.12||Math.abs(e)>.25&&!(w.sat>0);if(w.v<=.12&&steps)w.ph+=dt*4;// turning on the spot takes steps too
    const pose=w.sat>0?SAT:w.look&&!trot?LOOK:steps?1+(Math.floor(w.ph/(Math.PI*2)*STEPS)%STEPS+STEPS)%STEPS:0;
    O.position.set(w.x,groundAt(w.x,w.z),w.z);O.rotation.set(0,Math.PI/2-h,0);O.scale.setScalar(w.size);O.updateMatrix();meshes[pose].setMatrixAt(used[pose]++,O.matrix);}
  // each pose draws only the cows that are in it. An unused one keeps a single empty instance, so it stays uploaded
  for(let k=0;k<meshes.length;k++){const m=meshes[k];if(!used[k])m.setMatrixAt(0,NONE);m.count=used[k]||1;m.visible=used[k]>0||(M.seen=(M.seen||0)+1)<COWS*60;used[k]=0;m.instanceMatrix.needsUpdate=true;}
}
// the nearest few ahead hear it and give the truck room, on whichever side they are already
function honk(){const M=S;if(!M?.live||M.over||M.cool>0)return;M.cool=.55;M.honked=true;const tl=M.q.l;let n=0;
  for(const w of M.order){const ahead=w.ds-M.q.ds;if(ahead<-1.5||ahead>REACH||w.sat>0||Math.abs(w.l-tl)>3)continue;if(++n>6)break;
    // some need telling twice
    if(w.stubborn&&++w.honks<2){w.look=0;w.to=w.l+Math.sign(w.l-tl||1)*.35;w.aside=1.2;continue;}
    clearOff(w,tl,5);}
  const w=M.order[0];if(w)burst(w.x,groundAt(w.x,w.z)+1.7,w.z,MOO,2,.6,1.2);}
const clearOff=(w,tl,t)=>{let s=Math.sign(w.l-tl)||(tl>0?-1:1),to=clamp(tl+s*2.7,-3.6,3.6);// she only crosses to the other side while there is plenty of road between them
  if(Math.abs(to-tl)<2&&S&&w.ds-S.q.ds>9)to=clamp(tl-s*2.7,-3.6,3.6);w.to=to;w.aside=t;};
on('honk',honk);
on('arrive',()=>{if(S?.held)home(S);});
const quiet=()=>emit('counting',{on:false});
register('cume',{horn:true,name:'Rush hour',how:'',seconds:28,drive:true,load,
  build(st,ctx){burst=ctx.burst;},
  ready(ctx){S=ctx.stage.data.cume;const M=S,c=ctx.c;home(M);Object.assign(M,{held:true,live:true,blare:ctx.blare,over:false,cool:0,honked:false,steered:false,blocked:0,touches:0,hold:0,shown:'',walk:HERD,done:0});M.order=M.cows.slice();M.q.ds=135;M.rd.find(c.x,c.z,M.q,80);M.cam.k=0;emit('counting',{on:true});},
  cancel(){quiet();if(S?.held)home(S);},
  wait(dt,ctx){this.pace(dt,ctx);},
  start(ctx){ctx.note=ctx.words.how;},
  press(from){if(from==='pointerdown'&&S?.live){S.blare?.();honk();}},
  // ease off for the herd, and keep the view high enough to see over it
  pace(dt,ctx){const M=S,c=ctx.c;M.rd.find(c.x,c.z,M.q);M.cool-=dt;
    // until a hand is on the horn or the wheel, the truck eases off for whoever is in the way
    let gap=99;for(const q of M.cows){const ahead=q.ds-M.q.ds;if(ahead>0&&Math.abs(q.l-M.q.l)<1.55)gap=Math.min(gap,ahead-2.3);}M.gap=gap;
    const cap=!M.honked&&!M.steered?Math.min(TOP,Math.max(CREEP*1.5,(gap-.5)*1.1)):TOP;if(!M.over&&c.v>cap)c.v=Math.max(cap,c.v-30*dt);
    const hx=Math.cos(c.h),hz=Math.sin(c.h),proud=M.over&&M.won===2;
    // a clean run is looked back on: up and over to the front of the truck, with thirty faces behind it
    if(proud&&c.v>3.5)c.v-=14*dt;const q=proud?ss(0,1,M.done*1.5):0;
    M.cam.eye.set(c.x-hx*10.5,c.y+5.8,c.z-hz*10.5).lerp(E.set(c.x+hx*8-hz*1.6,c.y+4,c.z+hz*8+hx*1.6),q);M.cam.eye.y+=Math.sin(q*Math.PI)*4;
    M.cam.look.set(c.x+hx*6,c.y+.4,c.z+hz*6).lerp(L.set(c.x-hx*5,c.y+.8,c.z-hz*5),q);
    M.cam.k=clamp(M.cam.k+dt*(M.over&&M.done>(proud?2:.9)?-2.4:1.2));},
  step(dt,ctx){const M=S,c=ctx.c,inp=ctx.inp,w=ctx.words,tl=M.q.l,at=M.q.ds;this.pace(dt,ctx);
    if(Math.abs(inp.steer)>.1)M.steered=true;
    // nearest first, for the horn
    for(let i=1;i<M.order.length;i++){const x=M.order[i],k=x.ds<at-1.5?1e9:x.ds;let j=i-1;while(j>=0&&(M.order[j].ds<at-1.5?1e9:M.order[j].ds)>k){M.order[j+1]=M.order[j];j--;}M.order[j+1]=x;}
    let last=0,passed=0;const gap=M.gap,hx=Math.cos(c.h),hz=Math.sin(c.h);
    for(const q of M.cows){last=Math.max(last,q.ds);if(q.ds<at-2)passed++;
      const dx=q.x-c.x,dz=q.z-c.z;if(q.touched||dx*dx+dz*dz>25)continue;const u=clamp(dx*hx+dz*hz,-1.45,1.6),ex=dx-hx*u,ez=dz-hz*u,cx=Math.cos(q.h)*.6,cz=Math.sin(q.h)*.6,v=clamp((-ex*cx-ez*cz)/.36,-1,1);
      if(Math.hypot(ex+cx*v,ez+cz*v)<.9+.42-.06&&Math.abs(c.v)>.8&&!M.over){q.touched=true;M.touches++;c.v*=.55;
        // one shoves back, the next sits down on the spot. Both then move, in their own time
        if(M.touches&1){q.shove=.6;q.turn=Math.atan2(-dz,-dx)-(q.h-(q.turned||0));}else q.sat=1.6;
        clearOff(q,tl,30);burst(q.x,groundAt(q.x,q.z)+.6,q.z,MOO,14,1.8,1.6);emit('bump',{k:.25,kind:'animal',v:Math.abs(c.v)});if(M.touches<3)ctx.say(M.touches===1?w.shove:w.sit);}}
    // nosing up against them: whoever is in front of the bumper, or leaning on the doors, makes room
    if(inp.go>0&&Math.abs(c.v)<3.2&&!M.over)for(const q of M.cows){const a=q.ds-at,b=q.l-tl;if(a>-2.6&&a<5&&Math.abs(b)<2.3&&q.sat<=0&&!(q.aside>1)){const s=Math.sign(b)||1,to=clamp(tl+s*2.9,-4.4,4.4);q.to=to;q.aside=2;}}
    // the up arrow alone: after a moment behind somebody, lean on the horn
    if(!M.honked&&!M.steered&&!M.over){
      M.blocked=gap<7.5?M.blocked+dt:0;if(M.blocked>.55&&M.cool<=0){const before=M.honked;honk();M.honked=before;M.cool=.6;M.blocked=.25;ctx.blare?.();}}
    if(!M.over&&at>last+3){M.over=true;M.won=!M.honked?0:M.touches===0?2:M.touches<=3?1:0;M.left=ctx.left;
      ctx.say(M.won===2?w.gold:M.won?w.silver:M.honked?w.miss:w.auto);
      // thirty heads come up and turn to watch you go
      if(M.won===2){for(const q of M.cows){q.look=1;q.sat=0;}burst(c.x+hx*4,c.y+3,c.z+hz*4,PETALS,90,5,4);}}
    if(M.over){M.done+=dt;if(M.done>(M.won===2?2.4:1.1))ctx.done();}
    else if(ctx.left<=0){// most of the way with good manners is worth something too
      M.over=true;M.won=M.honked&&passed>=20&&M.touches<=3?1:0;ctx.say(M.won?w.silver:w.late);}
    const n=w.count(passed,M.touches);if(ctx.t>3&&n!==M.shown){M.shown=n;ctx.note=n;}M.passed=passed;},
  camera(eye,look){if(S?.live)S.cam.use(eye,look);},
  end(){const M=S;quiet();if(!M)return{points:0,medal:0};M.live=false;const through=M.over,won=through?M.won:0,points=(M.passed||0)*30+(won===2?1500:won?700:0)+(through&&M.honked?Math.round((M.left||0)*4)*10:0);
    // skipped or stuck: the herd goes back to where it was
    if(!through)home(M);return{points,medal:won===2?3:won?2:0};}
});
