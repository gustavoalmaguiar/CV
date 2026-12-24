// Style: points, the multiplier, near misses, blooms, the boost meter and medals. The numbers are in docs/GAME.md.
// Besides near, bloom, score and stamp it keeps the screen current with combo {mult,left,boost,drift}.
import * as THREE from 'three';import {on,emit} from './bus.js';import {fx,groundAt,clamp} from './core.js';import {merge,paint} from './kit.js';
const KEY='lap',WINDOW=3,BLOOMS=10,
// sideways from the line the road assist holds: a gentle weave, mostly inside the truck's own reach. At the first place
// it is gentler still, all within reach, so the first boost happens on the way to the first story
OFF=[0,.3,.8,1.4,.7,-.2,-.8,-1.7,-.8,0];
const load=()=>{const P={drive:0,ch:Array(9).fill(0),medals:Array(9).fill(0)};try{const q=JSON.parse(localStorage.getItem(KEY));if(q){P.drive=+q.drive||0;P.ch=P.ch.map((_,i)=>+q.ch?.[i]||0);P.medals=P.medals.map((_,i)=>clamp(q.medals?.[i]|0,0,3));}}catch{}return P;};
// distance between two segments on the ground, [x0,z0,x1,z1]
const pt=(x,z,s)=>{const ex=s[2]-s[0],ez=s[3]-s[1],t=clamp(((x-s[0])*ex+(z-s[1])*ez)/(ex*ex+ez*ez||1));return Math.hypot(x-s[0]-ex*t,z-s[1]-ez*t);};
const gap=(a,b)=>{const side=(s,x,z)=>(s[2]-s[0])*(z-s[1])-(s[3]-s[1])*(x-s[0]);if(side(a,b[0],b[1])*side(a,b[2],b[3])<0&&side(b,a[0],a[1])*side(b,a[2],a[3])<0)return 0;return Math.min(pt(a[0],a[1],b),pt(a[2],a[3],b),pt(b[0],b[1],a),pt(b[2],b[3],a));};
// a mophead: a ball of four-petalled florets, the same from every side, with its leaves held out and up under it.
// Anything that hangs down reads as legs
function flower(){const P=[],cols=['#2443d8','#3560ee','#5a82ff','#4a3fce','#86a6ff'],R=.36,Y=new THREE.Vector3(0,0,1),n=new THREE.Vector3(),q=new THREE.Quaternion(),spin=new THREE.Quaternion(),v=new THREE.Vector3();
  // one petal, along +y from the middle of its floret, the tip lifted a little
  const petal=(c,len,wide,lift,turn,at,shade)=>{const g=new THREE.BufferGeometry(),a=[0,0,0],r=[wide,len*.68,lift*.6],t=[0,len,lift],l=[-wide,len*.68,lift*.6];g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...r,...t,...a,...t,...l],3));g.rotateZ(turn);g.applyQuaternion(q);g.translate(at.x,at.y,at.z);
    // lit as part of the ball, not as a flat card, so it reads as one round head
    const N=new Float32Array(18);for(let i=0;i<6;i++)n.toArray(N,i*3);g.setAttribute('normal',new THREE.BufferAttribute(N,3));P.push(paint(g,c));};
  const M=46;for(let i=0;i<M;i++){const y=1-(i+.5)/M*1.72,r=Math.sqrt(1-y*y),a=i*2.39996;n.set(Math.cos(a)*r,y,Math.sin(a)*r);q.setFromUnitVectors(Y,n).multiply(spin.setFromAxisAngle(Y,i*1.3));
    v.copy(n).multiplyScalar(R*(.97+.08*((i*7)%5)/4));v.y*=.86;for(let k=0;k<4;k++)petal(cols[(i*3+(k&1))%5],.115,.066,.035,k*Math.PI/2,v);
    v.addScaledVector(n,.022);P.push(paint(new THREE.OctahedronGeometry(.021,0),'#b9c8ff',v.x,v.y,v.z));}
  P.push(paint(new THREE.IcosahedronGeometry(R*.9,1),'#1b2b86',0,0,0,0,0,0,1,.86,1));
  for(let i=0;i<3;i++){const a=i*2.094+.5;n.set(0,1,0);q.setFromEuler(new THREE.Euler(-1.2,a,0,'YXZ'));v.set(Math.sin(a)*-.12,-.3,Math.cos(a)*-.12);petal('#3f7a2c',.54,.18,.09,0,v);}
  return merge(P);}
export function makeScore({scene,c,tour,run,boost,burst,still=false}){
  const P=load();let held=false,counting=false,mult=0,left=0,meter=0,drift=null,air=false,hits=null,told='',live=0,dirty=false,warm=false;
  const total=()=>P.drive+P.ch.reduce((a,b)=>a+b,0),save=()=>{if(!dirty)return;dirty=false;try{localStorage.setItem(KEY,JSON.stringify(P));}catch{}};addEventListener('pagehide',save);
  const fill=n=>{meter+=n;if(meter>=100){meter=0;boost(2,'combo');}};
  const bank=(why,base)=>{const points=Math.round(base*mult);P.drive+=points;dirty=true;emit('score',{why,points,mult,total:total()});};
  // every event raises the multiplier by one and restarts its timer
  const add=(why,base,charge=0)=>{mult=left>0?Math.min(5,mult+1):1;left=WINDOW;bank(why,base);fill(charge);};
  const reset=()=>{drift=null;if(left>0)save();mult=0;left=0;};
  on('bump',d=>{if(d.kind==='person'||d.kind==='animal'||d.v>5)reset();});
  on('drift',d=>{if(d.on){drift??={t:0};}else if(drift){const s=drift.t;drift=null;if(s>=.4)add('drift',Math.round(s*10)*10);}});
  // a challenge that scores passing close itself asks for near misses to be left out, or everything would pay twice
  on('counting',d=>counting=d.on);
  on('air',d=>{air=!!d.on;if(!held&&!d.on&&d.t>.3)add('air',Math.round(200+200*d.t),30);});
  // ---------- blooms: one set of ten for each of the two loaded places ----------
  const geo=flower(),mat=fx(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,side:2,emissive:'#14238a',emissiveIntensity:.45})),O=new THREE.Object3D(),sets=[0,1].map(()=>{const m=new THREE.InstancedMesh(geo,mat,BLOOMS);m.frustumCulled=false;for(let i=0;i<BLOOMS;i++){O.scale.setScalar(0);O.updateMatrix();m.setMatrixAt(i,O.matrix);}scene.add(m);return{m,st:null,list:[],n:0};});
  const draw=(S,t)=>{S.list.forEach((b,i)=>{O.position.set(b.x,b.y+(still?0:Math.sin(t*2.4+i)*.06),b.z);O.rotation.set(0,still?i:t*.9+i,0);O.scale.setScalar(b.got?0:1.1);O.updateMatrix();S.m.setMatrixAt(i,O.matrix);});S.m.instanceMatrix.needsUpdate=true;};
  const plant=(S,st)=>{const[r0,r1]=run(tour.names[st.ix]),from=Math.max(st.s0+r0,14)-st.s0+16,to=r1-14;S.st=st;S.n=0;S.list=OFF.map((off,i)=>{const ds=from+(to-from)*i/(BLOOMS-1),lane=st.map.lat(ds);let[x,z]=st.P(ds,lane+off*(st.ix?1:.25));if(st.map.inside(x,z))[x,z]=st.P(ds,lane);return{x,z,y:groundAt(x,z)+.62,got:false};});draw(S,0);};
  const pick=S=>{for(const b of S.list){if(b.got||Math.abs(c.x-b.x)>3||Math.abs(c.z-b.z)>3||Math.abs(c.y-b.y)>2)continue;const h=[c.x-Math.cos(c.h)*1.2,c.z-Math.sin(c.h)*1.2,c.x+Math.cos(c.h)*1.5,c.z+Math.sin(c.h)*1.5];if(pt(b.x,b.z,h)>1.15)continue;
    b.got=true;S.n++;burst(b.x,b.y,b.z,['#6f8cf0','#8ea4ff','#9a84e4','#cfd9ff'],18,2.2,3);const all=S.n===BLOOMS;add('bloom',50,10);if(all)bank('blooms',500);emit('bloom',{n:S.n,all});}};
  // ---------- near misses: cars, cows and the bull. Never people ----------
  const seen=new WeakMap(),mine=[0,0,0,0];
  const pass=(o,x,z,hx,hz,len,r,kind)=>{const dx=x-c.x,dz=z-c.z;if(Math.abs(dx)>9||Math.abs(dz)>9)return;const d=gap(mine,[x-hx*len,z-hz*len,x+hx*len,z+hz*len])-.9-r;let s=seen.get(o);if(!s)seen.set(o,s={min:9,side:0,done:false});
    if(d<=.06){if(!s.done&&kind!=='car')reset();s.done=true;return;}
    if(d>4){s.min=9;s.done=false;return;}if(s.done)return;
    if(d<s.min&&Math.abs(c.v)>12){s.min=d;s.side=-dx*Math.sin(c.h)+dz*Math.cos(c.h)>0?1:-1;}
    else if(s.min<=1.2&&d>s.min+.6){s.done=true;const hair=s.min<=.5;emit('near',{hair,kind,side:s.side});add(hair?'hair':'near',hair?250:100,hair?35:25);}};
  const passes=st=>{if(counting)return;const hx=Math.cos(c.h),hz=Math.sin(c.h);mine[0]=c.x-hx*1.35;mine[1]=c.z-hz*1.35;mine[2]=c.x+hx*1.5;mine[3]=c.z+hz*1.5;
    for(const L of[st.traffic,st.parked])for(const v of L)if(!v.loose&&!st.loose?.has(v)/* a car you just rammed is not a near miss */)pass(v,v.x,v.z,Math.cos(v.h),Math.sin(v.h),1.35,.88,'car');
    for(const b of st.herd()){const h=b.rotation.y;pass(b,b.position.x,b.position.z,Math.sin(h),Math.cos(h),.7,.42,b===st.data.bull?'bull':'cow');}};
  const tell=()=>{const d=drift&&drift.t>=.4?Math.round(drift.t*10)*10:0,k=mult+' '+left.toFixed(2)+' '+(meter|0)+' '+d;if(k!==told){told=k;emit('combo',{mult,left:left/WINDOW,boost:meter/100,drift:d});}};
  return{
    // slots: the loaded places. here: the one being driven, or -1 when nothing can be scored
    step(dt,slots,here,stat){live+=dt;
      // one petal far underground while the island loads, so the first bloom does not build the particles' shader
      if(!warm){warm=true;burst(c.x,-200,c.z,['#000000'],1,0,0);}for(const st of slots)if(st&&sets[st.slot].st!==st)plant(sets[st.slot],st);
      const st=slots[here];
      if(drift&&st&&Math.abs(c.v)>9){const was=drift.t;drift.t+=dt;if(drift.t>=.4)fill((was<.4?drift.t:dt)*20);}
      else if(left>0&&!air){left=Math.max(0,left-dt);if(!left){mult=0;save();}}
      if(hits!==null&&stat.hits>hits)reset();hits=stat.hits;
      if(st){const S=sets[st.slot];if(S.st===st){pick(S);draw(S,live);}if(!held)passes(st);}
      tell();},
    // a challenge is counting: it pays for air and close calls itself
    set hold(v){held=v;},
    // a fresh arrival: the flowers are back and the chain starts over
    arrive(ix){reset();for(const S of sets)if(S.st?.ix===ix){S.n=0;for(const b of S.list)b.got=false;}},
    quest(){add('quest',1000,50);save();},
    challenge(stop,points){const gain=Math.max(0,(points|0)-P.ch[stop]);P.ch[stop]+=gain;dirty=true;if(gain)emit('score',{why:'challenge',points:gain,mult:1,total:total()});},
    // been there: a tick in the passport, nothing more
    visit(stop){if(!P.medals[stop]){P.medals[stop]=1;dirty=true;}save();emit('visit',{stop});},
    stamp(stop,medal){medal=clamp(medal|0,1,3);P.medals[stop]=Math.max(P.medals[stop],medal);dirty=true;save();emit('stamp',{stop,medal});},
    get total(){return total();},get medals(){return P.medals;},get mult(){return mult;},get meter(){return meter;},blooms:sets
  };
}
