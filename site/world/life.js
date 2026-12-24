// Everything that moves and is not the player: people, traffic, gulls. One draw call per material, however many there are.
// People: each walk, talk and wave is played once at load and written to a texture, so the GPU poses the whole crowd.
import * as THREE from 'three';import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';import {state,G,fx,rep,groundAt,shoreAt,clamp,mix,ss,get,work,breathe,shed,Q} from './core.js';import {model,cloneModel,forget} from './kit.js';import {on} from './bus.js';import {SEQ,poser} from './poses.js';import {makeLoose} from './loose.js';import {limbs} from './ch_road.js';import {rejoin,detour,tidy,crashes} from './crash.js';
import {makeSim,skinned,lie as lying,faceDown,carried,JOINTS,NJ,COPIES} from './ragdoll.js';
export const DRIVER='Male_Adult_14';export const WHO=['Male_Adult_02','Female_Adult_07','Male_Adult_05','Female_Adult_09','Male_Adult_14','Female_Adult_05','Male_Adult_03','Gardener_Male_01','Construction_Male_01','Delivery_Male_01'];
// first frame, frames, seconds, plays back and forth
const CLIP={idle:[0,8,3.6,1],walk:[8,16,1.2,0],run:[24,14,.7,0],talk:[38,18,7,1],wave:[56,12,2.8,0],angry:[68,18,6,1]},TW=1024,MAXP=36,MAXC=44;
// the written poses follow the recorded clips: AT[name] is [first frame, frames]
const AT={},SPEC=[];let FR=86;for(const[k,L]of Object.entries(SEQ)){AT[k]=[FR,L.length];FR+=L.length;SPEC.push(...L);}
// how high the hips must be so that nothing is under the ground: one number per frame standing, and a table by pitch
// for the frames a spin turns, and by pitch and roll for the one that rolls
const NP=48,NT=16,TAU=Math.PI*2,SPIN=[...Array(AT.dive[1]+AT.sprawl[1]+AT.tuck[1])].map((_,i)=>AT.dive[0]+i);
export const CARS=[{f:'cars/hatch.glb',len:4.05,paint:/_body$/,skip:/INTERIOR/},{f:'cars/punto.glb',len:3.84,paint:/_body$/,skip:/interior|brakes/},{f:'cars/compact.glb',len:3.3,skip:/void/},{f:'cars/van.glb',len:4.6},{f:'cars/sedan86.glb',len:4.3,paint:/Bodycolor/,skip:/INTERIOR|BADGES/},{f:'cars/sedan.glb',len:4.6,paint:/_body$/,skip:/void/},{f:'truck.glb',len:4.7,paint:/body$/,skip:/interior|badges/i,skipName:/Interior|Dashboard|Engine|Suspension|Exhaust|Transfer|Steering|Seat|Doorcard|Brakes_|Rollbar|BADGES/i}];
export const PAINT=['#e9eae8','#e9eae8','#dfe1e0','#b9bdc0','#8d9296','#4a4e53','#1b1d20','#7d1814','#1d3b66','#3b5d7d','#5b6f52','#c9bfa6'];
// draws nothing itself but gives a body with a hollow underside a solid shadow
export const SHADE=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false});
const half=Math.PI/2;
async function bake(name,clips){
  const src=await model('people/'+name+'.glb'),m=cloneModel(src),root=new THREE.Group(),f=name[0]==='F'?'f':'m';root.add(m);const mx=new THREE.AnimationMixer(m),pick={idle:f+'_idle_neutral_01',walk:f+'_walk_neutral_01',run:f+'_run_neutral_01',talk:'m_gestic_talk_neutral_01',wave:'m_wave_01',angry:f+'_gestic_talk_angry_01'};
  const P=[];m.traverse(q=>{if(!q.isSkinnedMesh)return;const g=q.geometry,a=g.attributes,n=a.position.count,p=new Float32Array(n*3),o=new Float32Array(n*3),si=new Uint16Array(n*4),sw=new Float32Array(n*4),v=new THREE.Vector3();for(let i=0;i<n;i++){v.fromBufferAttribute(a.position,i).applyMatrix4(q.bindMatrix).toArray(p,i*3);v.fromBufferAttribute(a.normal,i).transformDirection(q.bindMatrix).toArray(o,i*3);let s=0;for(let k=0;k<4;k++){si[i*4+k]=a.skinIndex.getComponent(i,k)*16;s+=sw[i*4+k]=a.skinWeight.getComponent(i,k);}for(let k=0;k<4;k++)sw[i*4+k]/=s||1;}P.push({q,n,p,o,si,sw,mats:new Float32Array(FR*q.skeleton.boneMatrices.length)});});
  // pose the skeleton here, let the worker move the skin. The feet also tell us how fast each gait really travels
  const feet=[];m.traverse(b=>{if(b.isBone&&/[LR]_Foot$/.test(b.name))feet.push(b);});const pace={},v=new THREE.Vector3();await breathe();
  // where the joints are in every frame: a ragdoll starts from the picture that is on the screen
  const J=new Float32Array(FR*NJ*3),bones=JOINTS.map(k=>{let q;m.traverse(b=>{if(b.name.endsWith('Bip01_'+k))q=b;});return q;}),note=f=>{for(let k=0;k<NJ;k++)bones[k].getWorldPosition(v).toArray(J,(f*NJ+k)*3);
    // the head's point is in the middle of the head, not at the top of the neck
    const h=(f*NJ+3)*3,n=(f*NJ+2)*3;v.set(J[h]-J[n],J[h+1]-J[n+1],J[h+2]-J[n+2]).setLength(.09);J[h]+=v.x;J[h+1]+=v.y;J[h+2]+=v.z;};
  for(const[k,[f0,nf,sec,pp]]of Object.entries(CLIP)){const c=clips[pick[k]],D=pp?Math.min(sec,c.duration):c.duration;mx.stopAllAction();mx.clipAction(c).reset().play();const Z=[];for(let j=0;j<nf;j++){mx.setTime(pp?D*.999*j/(nf-1):D*j/nf);root.updateMatrixWorld(true);note(f0+j);if(k==='walk'||k==='run')Z.push(feet.map(b=>{b.getWorldPosition(v);return[v.y,v.z];}));for(const x of P){x.q.skeleton.update();x.mats.set(x.q.skeleton.boneMatrices,(f0+j)*x.q.skeleton.boneMatrices.length);}}
    if(Z.length){const V=[];for(let j=0;j<nf;j++){const a=Z[j],b=Z[(j+1)%nf],i=a[0][0]<a[1][0]?0:1,w=(a[i][1]-b[i][1])/(D/nf);if(w>0)V.push(w);}V.sort((a,b)=>a-b);pace[k]={v:V[V.length>>1]||1.2,d:D};}await breathe();}
  mx.stopAllAction();mx.clipAction(clips[pick.idle]).reset().play();mx.setTime(0);root.updateMatrixWorld(true);const pose=poser(m);
  for(let j=0;j<SPEC.length;j++){pose(SPEC[j]);root.updateMatrixWorld(true);note(86+j);for(const x of P){x.q.skeleton.update();x.mats.set(x.q.skeleton.boneMatrices,(86+j)*x.q.skeleton.boneMatrices.length);}await breathe();}
  let lo=1e9;for(const x of P){const n=x.n,r=await work({op:'skin',p:x.p,o:x.o,si:x.si,sw:x.sw,mats:x.mats,n,fr:FR,len:TW*Math.ceil(n*FR/TW)*4});x.d=r.d;lo=Math.min(lo,r.lo);}
  const low=new Float32Array(FR),spin={},roll=[],base=lo/8000+.95;
  // the lowest point of a frame with the hips at nought, rolled by tw and then pitched by a
  const under=(f,a,tw=0)=>{const c=Math.cos(a),s=Math.sin(a),ct=Math.cos(tw),st=Math.sin(tw);let m=9;for(const{n,d}of P)for(let i=0,k=f*n*4;i<n;i++,k+=4){const y=d[k+1]/8000-base,z=(d[k+2]*ct-d[k]*st)/8000,h=y*c-z*s;if(h<m)m=h;}return m;};
  for(let f=0;f<FR;f++){low[f]=under(f,0);if(f%4===3)await breathe();}
  for(const f of SPIN){const T=spin[f]=new Float32Array(NP);for(let i=0;i<NP;i++)T[i]=under(f,i/NP*TAU);await breathe();}
  for(const a of[-half,half]){const T=new Float32Array(NT);for(let i=0;i<NT;i++)T[i]=under(AT.tuck[0],a,i/NT*TAU);roll.push(T);await breathe();}
  const iP=new THREE.InstancedBufferAttribute(new Float32Array(MAXP*4),4).setUsage(THREE.DynamicDrawUsage),iA=new THREE.InstancedBufferAttribute(new Float32Array(MAXP*4),4).setUsage(THREE.DynamicDrawUsage),iC=new THREE.InstancedBufferAttribute(new Float32Array(MAXP*3),3).setUsage(THREE.DynamicDrawUsage),iR=new THREE.InstancedBufferAttribute(new Float32Array(MAXP*3),3).setUsage(THREE.DynamicDrawUsage),meshes=[];
  const head=`uniform highp isampler2D vat;uniform int vn0;uniform float lo;attribute vec4 iP,iA;attribute vec3 iC;attribute vec3 iR;varying vec3 vC;ivec4 vt(float f){int i=int(f)*vn0+gl_VertexID;return texelFetch(vat,ivec2(i%${TW},i/${TW}),0);}vec3 turn(vec3 p){float t=cos(iR.z),u=sin(iR.z);p=vec3(p.x*t+p.z*u,p.y,p.z*t-p.x*u);float a=cos(iR.x),b=sin(iR.x);p=vec3(p.x,p.y*a-p.z*b,p.y*b+p.z*a);float c=cos(iP.w),s=sin(iP.w);return vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);}`,pos='vec3 transformed=turn(mix(vec3(vt(iA.x).xyz),vec3(vt(iA.y).xyz),iA.z)/8000.-vec3(0.,lo+.95,0.))*iA.w+iP.xyz+vec3(0.,iR.y*iA.w,0.);vC=iC;';
  for(const{q,n,d}of P){const t=shed(new THREE.DataTexture(d,TW,d.length/4/TW,THREE.RGBAIntegerFormat,THREE.ShortType));t.internalFormat='RGBA16I';t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;const U={vat:{value:t},vn0:{value:n},lo:{value:lo/8000},tn:{value:/body/.test(q.material.name)?1:0}};
    const g=new THREE.InstancedBufferGeometry();g.index=q.geometry.index;for(const k of['position','normal','uv'])g.setAttribute(k,q.geometry.attributes[k]);g.setAttribute('iP',iP);g.setAttribute('iA',iA);g.setAttribute('iC',iC);g.setAttribute('iR',iR);g.instanceCount=0;const cut=/opacity/.test(q.material.name),o=new THREE.MeshStandardMaterial({map:q.material.map,roughness:.82,alphaTest:cut?.4:0,side:cut?2:0});o.userData={u:U,key:cut?'c':'p'};
    fx(o,s=>{rep(s,'vertexShader','#include <common>','#include <common>\n'+head,'#include <beginnormal_vertex>','ivec4 nt=vt(iA.z<.5?iA.x:iA.y);vec2 oc=vec2(float(nt.w&255),float((nt.w>>8)&255))/127.5-1.;vec3 on=vec3(oc.x,1.-abs(oc.x)-abs(oc.y),oc.y);if(on.y<0.)on.xz=(1.-abs(on.zx))*vec2(on.x<0.?-1.:1.,on.z<0.?-1.:1.);vec3 objectNormal=turn(normalize(on));','#include <begin_vertex>',pos);rep(s,'fragmentShader','#include <common>','#include <common>\nvarying vec3 vC;uniform float tn;','#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=mix(vec3(1.),vC,tn);');});
    const dm=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});dm.onBeforeCompile=s=>{Object.assign(s.uniforms,U);rep(s,'vertexShader','#include <common>','#include <common>\n'+head,'#include <begin_vertex>',pos);};dm.customProgramCacheKey=()=>'crowd';
    const w=new THREE.Mesh(g,o);w.customDepthMaterial=dm;w.frustumCulled=false;w.castShadow=!cut;w.receiveShadow=true;w.matrixAutoUpdate=false;w.visible=false;meshes.push(w);}
  // the model once more, standing still, for the copies that fall
  mx.stopAllAction();mx.clipAction(clips[pick.idle]).reset().play();mx.setTime(0);root.updateMatrixWorld(true);const rag=skinned(P,J.subarray(0,NJ*3),COPIES);await breathe();
  // the callbacks above keep this whole function's variables alive, so the skinning inputs are emptied by hand
  for(const x of P)x.p=x.o=x.si=x.sw=x.mats=x.d=null;
  // the crowd wears only its colour pictures. The man in the truck is drawn from the model itself and keeps the rest
  if(name!==DRIVER){const worn=new Set(P.map(x=>x.q.material.map?.source));src.traverse(o=>{for(const mt of[].concat(o.material||[]))for(const k in mt){const t=mt[k];if(t?.isTexture&&!worn.has(t.source)){t.source.data?.close?.();mt[k]=null;}}});}
  return{iP,iA,iC,iR,pace,meshes,low,spin,roll,J,rag,lo:lo/8000,n:0};
}
async function carModel(c){
  const src=await model(c.f),m=cloneModel(src);m.updateMatrixWorld(true);const by=new Map(),bb=new THREE.Box3(),front=new THREE.Vector3();let fn=0;
  m.traverse(o=>{if(!o.isMesh||c.skipName?.test(o.name))return;const k=o.material,nm=k.name||'';if(c.skip?.test(nm))return;const kind=c.paint?.test(nm)?'paint':k.map?k:'flat';let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();const n=g.attributes.position.count,r=new THREE.BufferGeometry();for(const[a,s]of[['position',3],['normal',3],['uv',2]]){const A=g.attributes[a],v=new Float32Array(n*s);if(A)for(let i=0;i<n;i++){v[i*s]=A.getX(i);v[i*s+1]=A.getY(i);if(s>2)v[i*s+2]=A.getZ(i);}r.setAttribute(a,new THREE.BufferAttribute(v,s));}
    if(kind==='flat'){const q=new Float32Array(n*3),e=/glass/i.test(nm)?[.012,.016,.018]:k.color.toArray();for(let i=0;i<n;i++)q.set(e,i*3);r.setAttribute('color',new THREE.BufferAttribute(q,3));}r.applyMatrix4(o.matrixWorld);r.computeBoundingBox();bb.union(r.boundingBox);if(/head_?light/i.test(nm+o.name)||/Bumper_Front/i.test(o.name)){front.add(r.boundingBox.getCenter(new THREE.Vector3()));fn++;}(by.get(kind)||by.set(kind,{k,L:[]}).get(kind)).L.push(r);});
  const s=bb.getSize(new THREE.Vector3()),ce=bb.getCenter(new THREE.Vector3()),z=s.z>s.x;let sg=c.flip?1:-1;if(fn){front.divideScalar(fn).sub(ce);sg=Math.sign(z?front.z:front.x);}const M=new THREE.Matrix4().makeScale(...Array(3).fill(c.len/Math.max(s.x,s.z))).multiply(new THREE.Matrix4().makeRotationY(z?(sg>0?half:-half):(sg>0?0:Math.PI))).multiply(new THREE.Matrix4().makeTranslation(-ce.x,-bb.min.y,-ce.z)),meshes=[];
  for(const[kind,{k,L}]of by){const g=mergeGeometries(L).applyMatrix4(M);const q=kind==='paint'?new THREE.MeshStandardMaterial({map:k.map,roughness:.32,metalness:.1}):kind==='flat'?new THREE.MeshStandardMaterial({vertexColors:true,roughness:.22}):k.clone();q.transparent=false;q.side=0;q.userData.key=kind==='paint'||kind==='flat'?kind:'t';fx(q);const o=new THREE.InstancedMesh(g,q,MAXC);o.frustumCulled=false;o.count=0;o.visible=false;o.castShadow=kind==='paint'||!c.paint;o.receiveShadow=true;if(kind==='paint')o.setColorAt(0,new THREE.Color());meshes.push(o);}
  {const h=new THREE.InstancedMesh(new THREE.BoxGeometry(c.len*.94,.62,1.62).translate(0,.62,0),SHADE,MAXC);h.frustumCulled=false;h.count=0;h.visible=false;h.castShadow=true;meshes.push(h);}
  if(c.f.startsWith('cars/'))forget(c.f,meshes.map(o=>o.material));
  return{meshes,n:0,wide:z?s.x/s.z*c.len:s.z/s.x*c.len};
}
export function makeLife(scene,{still,up}={}){
  const men=WHO.map(()=>null),cars=CARS.map(()=>null),grp=new THREE.Group();scene.add(grp);const O=new THREE.Object3D(),C=new THREE.Color();O.rotation.order='YZX';const dolls=new THREE.Group();scene.add(dolls);
  const got=(async()=>{const clips=Object.fromEntries((await get('people/clips.json')).map(c=>{const a=THREE.AnimationClip.parse(c);a.uuid=c.name;return[c.name,a];}));const one=async i=>{const B=await bake(WHO[i],clips);if(Q.live)await up?.([...B.meshes,...B.rag.meshes]);men[i]=B;grp.add(...B.meshes);dolls.add(...B.rag.meshes);};const car=async i=>{cars[i]=await carModel(CARS[i]);grp.add(...cars[i].meshes);};await Promise.all([one(0),one(1),...CARS.map((_,i)=>car(i))]);// the rest of the cast comes once the game is running, so it costs the first visit nothing
    (async()=>{while(!Q.live)await new Promise(r=>setTimeout(r,60));const rest=WHO.map((_,i)=>i).slice(2);rest.forEach(i=>model('people/'+WHO[i]+'.glb').catch(()=>{}));for(const i of rest)await one(i);})().catch(e=>console.error(e));})();
  // soft contact shadow, so nothing looks like it hovers
  const cv=document.createElement('canvas');cv.width=cv.height=64;{const x=cv.getContext('2d'),d=x.createImageData(64,64);for(let j=0;j<64;j++)for(let i=0;i<64;i++){const u=Math.abs(i-31.5)/31.5,v=Math.abs(j-31.5)/31.5,r=Math.pow(Math.pow(u,3)+Math.pow(v,3),1/3);d.data[(j*64+i)*4+3]=255*(q=>q*q*(3-2*q))(clamp((1-r)*2.1));}x.putImageData(d,0,0);}
  const blob=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-half),new THREE.MeshBasicMaterial({color:'#05070a',map:new THREE.CanvasTexture(cv),transparent:true,opacity:.86,depthWrite:false,fog:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8}),160);blob.frustumCulled=false;blob.renderOrder=1;scene.add(blob);let bn=0;const shade=(l,w)=>{if(bn>=160)return;O.translateY(.03);O.scale.set(l,1,w);O.updateMatrix();blob.setMatrixAt(bn++,O.matrix);O.scale.set(1,1,1);};
  const put=(x,y,z,h,p=0,r=0)=>{O.position.set(x,y,z);O.rotation.set(0,-h,0);O.rotateZ(p);O.rotateX(-r);O.updateMatrix();};
  // sits a car on the slope it is on
  const seat=v=>{const c=Math.cos(v.h),s=Math.sin(v.h),g=(a,b)=>groundAt(v.x+c*a-s*b,v.z+s*a+c*b),f=g(1.25,0),b=g(-1.25,0),l=g(0,-.7),r=g(0,.7);v.y=(f+b)/2;v.p=Math.atan2(f-b,2.5);v.r=Math.atan2(r-l,1.4);};
  const stat={people:0,cars:0,closest:9,hits:0,dives:0,hit:0,at:[0,0,0],puffs:[],angry:0};const loose=makeLoose(scene);let near_=[];on('arrive',d=>{loose.reset(d.stop);for(const s of near_)if(s&&s.ix===d.stop)tidy(s);});
  // Nobody slides. A person has a place, a heading and a speed, moves only the way they face, and picks the gait that matches.
  // Being knocked over is the one time they leave their feet:
  //   calm > notice > flee (a hop, a sidestep, a sprint, or a dive) > watch
  //   touched: stagger, stumble, or rag (a real fall, ragdoll.js) > down (roll aside) > up > dust > mad > calm
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),along=(p,u)=>{const a=p.path,n=a.length/2-1,q=clamp(u/2,0,n-.001),i=q|0,f=q-i;return[mix(a[i*2],a[i*2+2],f),mix(a[i*2+1],a[i*2+3],f)];},near=[];
  const turn=(p,h,dt,rate)=>{p.h+=clamp(wrap(h-p.h),-rate*dt,rate*dt);};
  const go=(p,h,v,dt,rate=5,acc)=>{turn(p,h,dt,rate);const d=wrap(h-p.h),want=v*clamp(Math.cos(d)*1.25,.12,1);p.v+=clamp(want-p.v,-7*dt,(acc||(v>2?10:2.6))*dt);};
  const G_=13,R_TOUCH=1.16,DIVES=6,ANGRY=4,QUIET=['look','wave','laugh','film'],chance=p=>(p.wit*997+p.ph*31)%1;
  let dives=0,angry=0;
  const set=(p,st,tm=0)=>{p.st=st;p.el=0;p.tm=tm;};
  const watch=(p,delay=0)=>{p.look=QUIET[chance(p)*4|0];set(p,'watch',1.6+p.wit*1.6+delay);p.delay=delay;};
  const home=p=>{set(p,'calm');if(p.path){let b=1e9;for(let u=0;u<p.path.length-2;u+=1){const q=along(p,u),e=Math.hypot(q[0]-p.x,q[1]-p.z);if(e<b){b=e;p.u=u;}}}};
  // at most four cross at once; the rest take it well
  const complain=(p,sec=1.5)=>{p.hit=0;if(angry<ANGRY){angry++;set(p,'mad',sec);}else watch(p);};
  // how far it is clear that way, and whether it is less than r
  const room=(st,p,a,r)=>{for(let d=.4;d<=r;d+=.4){const x=p.x+Math.cos(a)*d,z=p.z+Math.sin(a)*d;if(st.map.inside(x,z)||st.map.wall(x,z))return d-.4;}return r;},walled=(st,p,a,r)=>room(st,p,a,r)<r;
  // jumping clear: h is the heading to land at, to the pitch to land in
  function flight(p,vx,vz,vy,h,to){set(p,'air');p.clear=p.over=p.drop=0;p.vx=vx;p.vz=vz;p.vy=vy;p.face=h;p.to=to;p.lie=0;p.v=0;p.T=(vy+Math.sqrt(vy*vy+4*(G_/2)*.8))/G_;}
  // ---------- hit for real ----------
  // a dozen may be falling at once: the first six in their own skin, the rest drawn as one of the crowd
  const sims=[...Array(12)].map(makeSim),start=new Float64Array(NJ*3),turned={},DOLLS=6;let frameNo=0;
  const who=p=>{if(!men[p.as])p.as=men[p.c]?p.c:p.c&1;return men[p.as];};
  // a point of the figure as the shader would draw it: tipped and twisted about the hips, turned, sized and put down
  function place(o,k,jx,jy,jz,S,x,gy,z,s){const t=Math.cos(S.roll),u=Math.sin(S.roll),a=Math.cos(S.pitch),b=Math.sin(S.pitch),c=Math.sin(S.h),d=Math.cos(S.h),X=jx*t+jz*u,Z=jz*t-jx*u,Y=jy*a-Z*b,W=jy*b+Z*a;
    o[k]=x+(X*c+W*d)*s;o[k+1]=gy+(Y+S.hip)*s;o[k+2]=z+(W*c-X*d)*s;}
  function joints(out,B,S,x,z,s){for(let i=0;i<NJ;i++){const a=(S.a*NJ+i)*3,b=(S.b*NJ+i)*3,J=B.J;place(out,i*3,mix(J[a],J[b],S.w),mix(J[a+1],J[b+1],S.w)-B.lo-.95,mix(J[a+2],J[b+2],S.w),S,x,S.gy,z,s);}return out;}
  const free=p=>{const R=p.rag;if(!R)return;p.rag=null;R.owner=null;if(R.doll){R.doll.hide();R.doll.busy=false;R.doll=null;}};
  // the fall begins from what was on the screen, at the speed they had
  function drop(p,c,st,l){const B=who(p);if(!B)return false;let R=sims.find(q=>!q.owner);if(!R){R=sims.find(q=>q.phase&&!q.doll)||sims.find(q=>q.phase);if(!R)return false;const o=R.owner;free(o);rise(o,R);}
    const S=p.shown&&p.shown.on===p.as?p.shown:{a:0,b:0,w:0,pitch:0,roll:0,h:p.h,hip:.95+p.y/p.s,gy:groundAt(p.x,p.z)};
    const flying=p.st==='air',moving=flying||p.st==='stumble'||p.st==='stagger',vx=moving?p.vx:Math.cos(p.h)*p.v,vz=moving?p.vz:Math.sin(p.h)*p.v;
    R.start(joints(start,B,S,p.x,p.z,p.s),B.J,p.s,vx,flying?p.vy-G_*p.el:0,vz,p.y);R.hit(c,l,chance(p));R.owner=p;R.st=st;p.rag=R;R.man=p.as;
    let n=0;for(const q of sims)if(q.doll)n++;R.doll=n<DOLLS?B.rag.take():null;if(R.doll){R.doll.busy=true;R.doll.pose(R.out,p.s,p.t);}
    set(p,'rag');p.v=p.vx=p.vz=0;p.lie=1;p.dive=0;p.rolled=0;p.sat=0;return true;}
  // where the crowd's figure will lie when it takes over: the points are drawn there before the swap
  function aim(p,R){const B=men[R.man],o=R.out,F=faceDown(o),s=F?'upF':'upB',f=AT[s][0],ux=o[3]-o[0],uz=o[5]-o[2];p.face2=F?'F':'B';
    // head towards the way they face when on their front, away from it on their back
    if(Math.hypot(ux,uz)>.05)p.h=Math.atan2(uz,ux)+(F?0:Math.PI);p.x=o[0];p.z=o[2];p.lie=1;
    const S={a:f,b:f,w:0,pitch:0,roll:0,h:p.h,hip:-B.low[f]+p.y/p.s,gy:footing(p,1)};joints(R.to,B,S,p.x,p.z,p.s);
    // never into a wall for the sake of lying straight
    for(let i=0;i<NJ;i++)if(R.st.map.inside(R.to[i*3],R.to[i*3+2])){R.to[i*3]=mix(R.to[i*3],p.x,.6);R.to[i*3+2]=mix(R.to[i*3+2],p.z,.6);}return f;}
  // on the ground, ready to get up: exactly the picture they were left in
  function rise(p,R){const s=p.face2==='F'?'upF':'upB';set(p,'down',.4+.4*p.wit);p.vx=p.vz=0;p.on='flat';p.fade=1;p.last=p.was=AT[s][0];p.pitchW=0;p.lie=1;}
  function tumble(p,dt,c,st){const R=p.rag;if(!R){p.face2??='B';set(p,'down',.3);return;}R.seen=frameNo;
    if(!R.phase){const done=R.step(dt,c,st.map);
      // the thump of landing, once
      if(R.hard>3.5&&!R.thud){R.thud=1;stat.puffs.push([R.out[0],groundAt(R.out[0],R.out[2]),R.out[2],.8]);}
      if(done){aim(p,R);R.blend(0);}
      else{const x=R.out[0],z=R.out[2];if(!st.map.inside(x,z)||st.map.inside(p.x,p.z)){p.x=x;p.z=z;}const h=Math.atan2(R.out[5]-R.out[2],R.out[3]-R.out[0]);if(Math.hypot(R.out[3]-R.out[0],R.out[5]-R.out[2])>.15)p.h=h;}}
    else{R.blend(clamp(R.k+dt/.45));if(R.k>=1){free(p);rise(p,null);}}}
  function react(p,c,st,nx,nz,l){
    const v=Math.abs(c.v),sg=Math.sign(c.v)||1,fx=Math.cos(c.h)*sg,fz=Math.sin(c.h)*sg,flying=p.st==='air';stat.hits++;stat.hit=Math.max(v,.01);stat.at=[p.x,groundAt(p.x,p.z)+1,p.z];p.hit=1;p.brush=1;p.rolled=0;
    if(!flopping(p,c,fx,fz)){
      if(v<2){set(p,'stagger');p.vx=nx*1.1;p.vz=nz*1.1;p.face=Math.atan2(-nz,-nx);}
      // shoved: backwards, the way the bumper is going, and a little aside
      else{p.launched=(p.launched||0)+1;stumble(p,c,st,fx,fz,l);}}
    else{p.launched=(p.launched||0)+1;if(flying)p.v=0;if(!drop(p,c,st,l))stumble(p,c,st,fx,fz,l);}
    // those nearby turn to see
    for(const q of near)if(q!==p&&q.st==='calm'&&!q.stay&&!q.y&&chance(q)<.7&&Math.hypot(q.x-p.x,q.z-p.z)<11)watch(q,.25+q.wit*.6);}
  function stumble(p,c,st,fx,fz,l){const v=Math.min(Math.abs(c.v),7);let side=Math.sign(l)||1;if(Math.abs(l)<.35&&walled(st,p,c.h+half*side,1.8))side=-side;const out=1+1.6*clamp(Math.abs(l));set(p,'stumble');p.vx=-Math.sin(c.h)*side*out+fx*v*.55;p.vz=Math.cos(c.h)*side*out+fz*v*.55;p.face=Math.atan2(-fz,-fx);}
  // a real fall: anything properly fast, and anything that takes them from behind
  const flopping=(p,c,fx,fz)=>{const v=Math.abs(c.v);return v>4.5||v>2.5&&(p.st==='air'||Math.cos(p.h)*fx+Math.sin(p.h)*fz>-.2);};
  // the nearest the truck's middle line comes to them: a body on the ground is a length, not a point
  function reach(p,c,ch,sh){const L=.85*(p.lie||0),ax=Math.cos(p.h)*L,az=Math.sin(p.h)*L;let best=1e9,nx=0,nz=0;for(let i=L?-1:0;i<=(L?1:0);i++){const x=p.x+ax*i-c.x,z=p.z+az*i-c.z,m=clamp(x*ch+z*sh,-1.75,1.85),dx=x-ch*m,dz=z-sh*m,r=Math.hypot(dx,dz);if(r<best){best=r;nx=dx;nz=dz;}}return[best,nx,nz];}
  function think(p,dt,c,st){
    if(p.st==='rag')return; // theirs to deal with
    // off the road, or pointing away from it: whoever stands there is not a spectator any more
    const astray=p.stay&&((c.off||0)>3.2||Math.abs(Math.sin(c.h-st.P(c.s-st.s0)[2]))>.3);
    const ch=Math.cos(c.h),sh=Math.sin(c.h),dx=p.x-c.x,dz=p.z-c.z,u=dx*ch+dz*sh,l=-dx*sh+dz*ch,sg=Math.sign(c.v)||1,v=Math.abs(c.v),on=u*sg,ahead=on-1.9,ttc=ahead/Math.max(v,.1),perched=Math.abs(p.y)>.45,
      coming=(wide,sec)=>v>1.2&&on>-.5&&on<28&&ttc<sec&&Math.abs(l)<wide;
    // a crowd that is there to watch (stay) holds its place when the truck passes, but not when it leaves the road for them
    if((!p.stay||astray)&&!perched&&dt){
      if((p.st==='calm'||p.st==='watch'||p.st==='mad'||p.st==='dust')&&coming(1.75,1.55+p.wit*.75)){if(p.st==='mad')angry--;p.hit=0;set(p,'notice',.06+.22*(1-p.wit));}
      else if(p.st==='notice'&&p.tm<0){if(coming(2,1.7)){let side=Math.sign(l)||(p.wit>.5?1:-1);const out=c.h+half*side,need=1.7-Math.abs(l);if(walled(st,p,out,need+.5)&&!walled(st,p,out+Math.PI,1.7+Math.abs(l)+.3))side=-side;p.side=side;p.sp2=0;set(p,'flee',3);}else watch(p);}
      // out of time: jump for it
      if((p.st==='flee'||p.st==='notice')&&ttc<.42&&ttc>0&&Math.abs(l)<1.3&&p.wit<.75&&v>5&&dives<DIVES){const side=p.st==='flee'?p.side:Math.sign(l)||1,a=c.h+half*side;if(!walled(st,p,a,2.6)){dives++;stat.dives++;p.h+=clamp(wrap(a-p.h),-1.2,1.2);flight(p,Math.cos(a)*4.4+ch*c.v*.05,Math.sin(a)*4.4+sh*c.v*.05,2.6,a,half);p.dive=1;}}
      // somebody on the ground and the truck coming: over they go
      if((p.st==='down'||p.st==='up'&&p.el<.3||p.st==='stumble'&&p.el>.6)&&!p.rolled&&v>.5&&on>-1.2&&ahead<v*.75+1.2&&Math.abs(l)<1.9){let side=Math.sign(l)||1;if(walled(st,p,c.h+half*side,1.5))side=-side;p.rolled=1;p.sat=p.st==='stumble'||p.st==='down'&&p.face2==='S'||p.st==='up'&&p.el>.08;if(p.face2!=='F'||p.st==='stumble')p.face2='B';set(p,'roll');p.vx=-sh*side;p.vz=ch*side;p.face=c.h+(Math.cos(p.h-c.h)<0?Math.PI:0);}
    }
    if(perched||p.y<-.5)return;
    const[r,nx0,nz0]=reach(p,c,ch,sh),standing=!p.hit&&p.st!=='air'&&!GROUND.test(p.st),lead=standing&&v>7?Math.min(.4,v*.02):0;
    if(r>R_TOUCH+lead+.2){p.touching=0;return;}
    const e=r>.05,nx=e?nx0/r:-sh*(l<0?-1:1),nz=e?nz0/r:ch*(l<0?-1:1),push=c.v*(ch*nx+sh*nz),lift=p.st==='air'?p.lift||0:0;
    // a real fall begins when the bumper gets to them, not a stride before: until then nothing moves them
    if(!p.hit&&!p.touching&&(standing||p.st==='air')&&lift<1.2&&flopping(p,c,ch*sg,sh*sg)&&Math.abs(l)<1.22&&on>-2.5){
      if(on-2.4<.22+v*dt){react(p,c,st,nx,nz,l);p.touching=1;return;}
      if(on>1.9){p.brush=1;return;}}
    if(r<R_TOUCH+(push>.5?lead:0)&&lift<1.2){
      if(standing&&!p.touching&&(push>.4||v>2)){react(p,c,st,nx,nz,l);p.touching=1;}
      else if(!p.hit&&!GROUND.test(p.st)&&p.st!=='flee'&&p.st!=='notice'&&(!p.stay||astray)&&dt){p.side=l<0?-1:1;p.sp2=1.4;set(p,'flee',.6);p.brush=1;}
      p.brush=1;if(p.st==='air'&&v>1)p.over=.12;if(r<R_TOUCH){const k=Math.min(R_TOUCH-r,(p.st==='air'||p.hit?9:14)*Math.max(dt,1/120));let x=p.x+nx*k,z=p.z+nz*k;
        // nowhere to go that way: along the wall instead, out in front
        if(st.map.inside(x,z)||st.map.wall(x,z)&&!st.map.wall(p.x,p.z)){x=p.x+ch*sg*k;z=p.z+sh*sg*k;}if(!st.map.inside(x,z)){p.x=x;p.z=z;}}}}
  function act(p,dt,c,st){
    p.el+=dt;p.tm-=dt;
    switch(p.st){
    case'calm':{p.hit=p.brush=p.dive=0;
      let tx,tz,want=0;if(p.path){const n=p.path.length-2;for(let k=0;k<12;k++){const q=along(p,p.u);if(Math.hypot(q[0]-p.x,q[1]-p.z)>1.4)break;p.u+=p.dir*.3;if(p.u>=n){p.u=n;p.dir=-1;break;}if(p.u<=0){p.u=0;p.dir=1;break;}}[tx,tz]=along(p,p.u);want=p.sp;}else{tx=p.hx;tz=p.hz;const q=Math.hypot(tx-p.x,tz-p.z);want=q>(p.v>.1?.25:.6)?Math.min(1.25,.5+q):0;}
      if(want){let h=Math.atan2(tz-p.z,tx-p.x);
        // keep a polite distance from others and from the truck
        for(const q of near)if(q!==p){const a=q.x-p.x,b=q.z-p.z,r=Math.hypot(a,b);if(r<1.5&&r>.01){const f=(a*Math.cos(p.h)+b*Math.sin(p.h))/r;if(f>.3){const s=-a*Math.sin(p.h)+b*Math.cos(p.h);h-=(s>=0?1:-1)*(1.5-r)*.9;if(r<.75&&f>.7&&q.st!=='calm')want=0;}}}
        if(c){const a=c.x-p.x,b=c.z-p.z,r=Math.hypot(a,b);if(r<4.2&&(a*Math.cos(p.h)+b*Math.sin(p.h))/r>0){const s=-a*Math.sin(p.h)+b*Math.cos(p.h);h-=(s>=0?1:-1)*(4.2-r)*.7;}}
        go(p,h,want,dt);}else{p.v=Math.max(0,p.v-4*dt);turn(p,p.hh,dt,2.5);}break;}
    case'notice':p.v=Math.max(0,p.v-7*dt);if(c)turn(p,Math.atan2(c.z-p.z,c.x-p.x),dt,7);break;
    case'flee':{if(!c){watch(p);break;}const ch=Math.cos(c.h),sh=Math.sin(c.h),dx=p.x-c.x,dz=p.z-c.z,u=(dx*ch+dz*sh)*(Math.sign(c.v)||1),l=-dx*sh+dz*ch,need=1.75-l*p.side,left=(u-1.9)/Math.max(Math.abs(c.v),.1);
      if(need<=0||u<-2||p.tm<0||Math.abs(c.v)<.8&&p.el>.5){if(p.v<.5)watch(p);else p.v=Math.max(0,p.v-9*dt);break;}
      // as fast as the distance and the time left ask for, no faster
      p.sp2=Math.max(p.sp2,clamp(need/Math.max(left,.08),1.4,4.6));let h=c.h+p.side*half,want=p.sp2;
      // round one another, never through
      for(const q of near)if(q!==p&&q.st!=='air'){const a=q.x-p.x,b=q.z-p.z,r=Math.hypot(a,b);if(r<1.25&&r>.01){const f=(a*Math.cos(p.h)+b*Math.sin(p.h))/r;if(f>.2){const s=-a*Math.sin(p.h)+b*Math.cos(p.h);h-=(s>=0?1:-1)*(1.25-r)*1.5;if(r<.8&&f>.6)want*=clamp((r-.55)/.25);
              // in the way and not looking: they had better move too
              if(q.st==='calm'&&!q.stay&&!q.y){q.side=p.side;q.sp2=0;set(q,'notice',.08);}}}}
      go(p,h,want,dt,14,16);break;}
    case'watch':if(p.delay>0){p.delay-=dt;}p.v=Math.max(0,p.v-6*dt);if(c&&!(p.delay>0))turn(p,Math.atan2(c.z-p.z,c.x-p.x),dt,3.5);if(p.tm<0)home(p);break;
    case'stagger':{const k=Math.exp(-dt*6);p.vx*=k;p.vz*=k;p.v=0;turn(p,p.face,dt,10);if(p.el>.5)complain(p,1.2);break;}
    case'stumble':{const k=Math.exp(-dt*(p.el<.45?2:7));p.vx*=k;p.vz*=k;p.v=0;turn(p,p.face,dt,13);if(p.el>.75){p.face2='S';set(p,'down',.4+.4*p.wit);stat.puffs.push([p.x,groundAt(p.x,p.z),p.z,.4]);}break;}
    case'rag':tumble(p,dt,c,st);break;
    case'air':{const k=clamp(p.el/p.T);turn(p,p.face,dt,11);p.pitch=p.to*k*k*(1.6-.6*k);
      // whoever is still over the bonnet rides up over it, never through it
      p.over=Math.max(0,(p.over||0)-dt);const up=p.over&&p.el<p.T+.6;p.drop=up?0:(p.drop||0)+G_*dt;p.clear=clamp((p.clear||0)+(up?8:-p.drop)*dt,0,1.3);p.lift=Math.max(p.vy*p.el-G_/2*p.el*p.el,p.clear);p.lie=Math.abs(Math.sin(p.pitch));
      if(k>=1&&p.lift<.04){p.face2=p.to>0?'F':'B';p.pitch=0;p.lift=p.clear=p.over=0;p.lie=1;p.h=p.face;p.vx*=.45;p.vz*=.45;set(p,'down',.4+.4*p.wit);stat.puffs.push([p.x,groundAt(p.x,p.z),p.z,.5]);}break;}
    case'down':{const k=Math.exp(-dt*7);p.vx*=k;p.vz*=k;p.v=0;
      // two in a heap shuffle apart
      const hx=Math.cos(p.h),hz=Math.sin(p.h);for(const q of near)if(q!==p&&(q.st==='down'||q.st==='up')){const a=p.x-q.x,b=p.z-q.z,r=Math.hypot(a,b);
        // a body is longer than it is wide
        if(r>.01&&((a*hx+b*hz)/1.7)**2+((b*hx-a*hz)/.8)**2<1){const m=1.2*dt,x=p.x+a/r*m,z=p.z+b/r*m;if(!st.map.inside(x,z)&&!st.map.wall(x,z)){p.x=x;p.z=z;}}}if(p.tm<0)set(p,'up');break;}
    case'roll':{p.v=0;turn(p,p.face,dt,12);const k=clamp((p.el-(p.sat?.18:.1))/.45),e=k*k*(3-2*k),was=p.rk||0;p.rk=e;const x=p.x+p.vx*1.1*(e-was),z=p.z+p.vz*1.1*(e-was);if(!st.map.inside(x,z)&&!st.map.wall(x,z)){p.x=x;p.z=z;}if(p.el>(p.sat?.68:.6)){p.rk=0;p.vx=p.vz=0;set(p,'down',.35+.3*p.wit);}break;}
    case'up':if(p.el>1){p.lie=0;const flew=p.dive;set(p,'dust',1.2);p.hit=0;p.dive=0;p.flew=flew;p.rolled=0;}break;
    case'dust':p.v=0;if(p.tm<0){if(p.flew){p.flew=0;watch(p);}else complain(p);}break;
    case'mad':p.v=Math.max(0,p.v-6*dt);if(c&&p.tm>.3)turn(p,Math.atan2(c.z-p.z,c.x-p.x),dt,4);if(p.tm<0){angry--;home(p);}break;
    }
    if(p.st==='calm'||p.st==='flee'){if(p.v>.001){const nx=p.x+Math.cos(p.h)*p.v*dt,nz=p.z+Math.sin(p.h)*p.v*dt;if(st.map.wall(nx,nz)&&!st.map.wall(p.x,p.z)){p.v*=.5;p.side=-p.side;}
      // and never into one another
      else if(p.st==='flee'&&near.some(o=>{if(o===p||o.st==='air'||o.lie>.5)return false;const r=Math.hypot(o.x-nx,o.z-nz);return r<.7&&r<Math.hypot(o.x-p.x,o.z-p.z);}))p.v*=.4;else{p.x=nx;p.z=nz;}}}
    else if((p.st==='air'||p.st==='stumble'||p.st==='stagger'||p.st==='down')&&(p.vx||p.vz)){const nx=p.x+p.vx*dt,nz=p.z+p.vz*dt;if((st.map.inside(nx,nz)||st.map.wall(nx,nz))&&!st.map.inside(p.x,p.z)&&!st.map.wall(p.x,p.z))p.vx=p.vz=0;else{p.x=nx;p.z=nz;}}}
  // which two frames, how far between them, and the pitch and roll that go with them
  const fr=[0,0,0,0,0,''],pair=(a,b,w,pitch=0,roll=0,key='')=>{fr[0]=a;fr[1]=b;fr[2]=w;fr[3]=pitch;fr[4]=roll;fr[5]=key;return fr;};
  const still1=(s,i,key)=>pair(AT[s][0]+i,AT[s][0]+i,0,0,0,key||s+i);
  const seq=(s,u,key,from=0,to=AT[s][1]-1)=>{const k=from+clamp(u)*(to-from),a=Math.min(k|0,to),b=Math.min(a+1,to);return pair(AT[s][0]+a,AT[s][0]+b,k-a,0,0,key||s);};
  const flat=p=>p.face2==='F'?1:0;
  function cycle(p,dt,clip,B,rate){const[f0,nf,sec,pp]=CLIP[clip],dur=B.pace[clip]?.d||sec;p.ph=(p.ph+dt*rate/(pp?dur*2:dur))%1;let k,a,b;if(pp){k=(p.ph<.5?p.ph*2:2-p.ph*2)*(nf-1);a=k|0;b=Math.min(nf-1,a+1);}else{k=p.ph*nf;a=k|0;b=(a+1)%nf;}return pair(f0+a,f0+b,k-(k|0),0,0,clip);}
  // gait follows speed, so feet and ground agree
  const gait=(p,dt,B,clip)=>p.v>2.2?cycle(p,dt,'run',B,p.v/B.pace.run.v):p.v>.12?cycle(p,dt,'walk',B,p.v/B.pace.walk.v):cycle(p,dt,clip,B,1);
  function frame(p,dt,B){
    switch(p.st){
    case'notice':return still1('startle',(p.wit*31|0)%3);
    case'flee':return p.v>.12?gait(p,dt,B,'idle'):still1('startle',(p.wit*31|0)%3);
    case'watch':if(p.delay>0||p.v>.12)break;if(p.look==='film')return still1('film',0);if(p.look==='laugh'){const k=.5+.5*Math.sin(p.el*11);return seq('laugh',k);}if(p.look==='wave')return cycle(p,dt,'wave',B,1);return cycle(p,dt,'idle',B,1);
    case'stagger':return seq('stumble',Math.sin(Math.PI*clamp(p.el/.5)),'stumble',0,2);
    case'stumble':return seq('stumble',p.el/.75);
    case'air':{const D=AT.dive[0],S=AT.sprawl[0]+(p.to>0?1:0),k=p.el/p.T;if(k<.3)return pair(D,D+1,clamp(k/.3),p.pitch,0,'air');if(k<.72)return pair(D+1,D+2,clamp((k-.3)/.3),p.pitch,0,'air');return pair(D+2,S,clamp((k-.72)/.28),p.pitch,0,'air');}
    // falling with no skin of their own: the same fall, drawn as one of the crowd
    case'rag':{const R=p.rag,D=AT.dive[0]+1;if(!R)break;const o=lying(R.out,turned),S=AT.sprawl[0]+(faceDown(R.out)?1:0),k=clamp(1-(R.out[1]-groundAt(R.out[0],R.out[2])-.3)/.6);const g=R.phase?1:k;let yaw=o.yaw,a=o.pitch,tw=o.twist;
      // near the road a figure lies on its front or its back, never on an edge: the arms of this pose stick out
      if(Math.abs(tw)>half){yaw+=Math.PI;a=-a;tw-=Math.sign(tw)*Math.PI;}p.h=half-yaw;a=mix(a,Math.sign(a)*half,g);return pair(R.phase?S:D,S,g,a,tw*(1-.85*g),'rag');}
    case'down':if(p.face2==='S')return still1('stumble',AT.stumble[1]-1,'sat');return still1(flat(p)?'upF':'upB',0,'flat');
    case'up':{if(p.face2==='S')return seq('rise',p.el,'rise');const s=flat(p)?'upF':'upB';if(p.el<.45)return seq(s,p.el/.45,'flat');if(!flat(p))return seq('rise',(p.el-.45)/.55,'rise');
      const u=(p.el-.45)/.55;if(u<.4)return pair(AT.upF[0]+2,AT.knee[0],u/.4,0,0,'rise');if(u<.7)return pair(AT.knee[0],AT.rise[0]+3,(u-.4)/.3,0,0,'rise');return pair(AT.rise[0]+3,AT.rise[0]+4,(u-.7)/.3,0,0,'rise');}
    case'roll':{const pitch=flat(p)?half:-half,S=AT.sprawl[0]+flat(p),T=AT.tuck[0];
      // anybody sitting up lies back first
      if(p.sat&&p.el<.12)return seq(flat(p)?'upF':'upB',1-p.el/.12,'flat');const e=p.el-(p.sat?.12:0),w=p.sat?.06:.1;if(e<w)return pair(S,T,e/w,pitch,0,'roll');
      // the way round follows the way they are going
      const hx=Math.cos(p.h)*(flat(p)?1:-1),hz=Math.sin(p.h)*(flat(p)?1:-1),way=p.vz*hx-p.vx*hz>0?1:-1;if(e<.55)return pair(T,T,0,pitch,way*TAU*(p.rk||0),'roll');return pair(T,S,clamp((e-.55)/.05),pitch,0,'roll');}
    case'dust':{const k=(p.el/.3)%4,a=k|0;return pair(AT.dust[0]+a,AT.dust[0]+(a+1)%4,k-a,0,0,'dust');}
    case'mad':return cycle(p,dt,'angry',B,1);
    }
    return gait(p,dt,B,p.clip==='walk'?'idle':p.clip);}
  const tab=(T,a)=>{const k=((a/TAU)%1+1)%1*T.length,i=k|0;return mix(T[i%T.length],T[(i+1)%T.length],k-i);};
  const under=(B,f,pitch,roll)=>{if(roll&&f===AT.tuck[0])return tab(B.roll[pitch>0?1:0],roll);return pitch&&B.spin[f]?tab(B.spin[f],pitch):B.low[f];};
  const GROUND=/^(air|down|up|stumble|stagger|roll|rag)$/;
  // the height a figure is put down at: the ground at the feet, or the highest of it under a body lying down
  function footing(p,lie){let gy=groundAt(p.x,p.z);if(lie>.3){const hx=Math.cos(p.h)*.75,hz=Math.sin(p.h)*.75,a=groundAt(p.x+hx,p.z+hz),b=groundAt(p.x-hx,p.z-hz),c1=groundAt(p.x-hz*.7,p.z+hx*.7),c2=groundAt(p.x+hz*.7,p.z-hx*.7);gy=mix(gy,Math.max(gy,(a+b)/2,(c1+c2)/2,Math.max(a,b,c1,c2)-.07),lie);}return gy;}
  function folk(st,dt,t,eye,c,live){const L=st.folk;near.length=0;for(const p of L){const ex=p.x-eye.x,ez=p.z-eye.z,d=Math.hypot(ex,ez);p.d=d;
    // far away: only walkers advance, along their path
    if(d>120&&p.st==='calm'){p.as=undefined;if(p.path){p.u+=p.dir*p.sp*dt;const n=p.path.length-2;if(p.u>n){p.u=n;p.dir=-1;}else if(p.u<0){p.u=0;p.dir=1;}[p.x,p.z]=along(p,p.u);p.v=p.sp;}continue;}
    if(d<40)near.push(p);if(p.st==='mad')angry++;if(p.dive&&p.st!=='calm')dives++;}
    for(const p of L){const d=p.d;if(d>120&&p.st==='calm')continue;
    // with reduced motion the street holds still, but whoever the truck reaches still has to get up again
    const q=dt||(p.st==='calm'&&!p.away?0:live),x0=p.x,z0=p.z;
    if(c&&Math.abs(p.x-c.x)<45&&Math.abs(p.z-c.z)<45)think(p,q,c,st);
    if(q){act(p,q,c,st);// whatever pushed them, nobody covers more than a long stride in a frame
      {const a=p.x-x0,b=p.z-z0,m=Math.hypot(a,b),most=p.st==='rag'||p.rag?1e9:14*q;if(m>most){p.x=x0+a/m*most;p.z=z0+b/m*most;}}p.away=p.st!=='calm'||!p.path&&Math.hypot(p.x-p.hx,p.z-p.hz)>.6;}
    if(c&&!p.brush&&Math.abs(p.y)<=.45&&p.st!=='air'){const ch=Math.cos(c.h),sh=Math.sin(c.h),u=clamp((p.x-c.x)*ch+(p.z-c.z)*sh,-1.75,1.85);stat.closest=Math.min(stat.closest,Math.hypot(p.x-c.x-ch*u,p.z-c.z-sh*u));}
    const R=p.rag;if(R?.doll)for(const w of R.doll.meshes)w.visible=false;
    const ex=p.x-eye.x,ez=p.z-eye.z;if(d>13&&(ex*state.fx+ez*state.fz)/d<.45){if(!R)p.as=undefined;continue;}// someone still on their way here is played by one of the first two, until out of sight
    const B=who(p);if(!B)continue;
    if(R?.doll){R.doll.pose(R.out,p.s,p.t);stat.people++;if(d<45){const o=R.out;put((o[0]+o[3])/2,groundAt(o[0],o[2]),(o[2]+o[5])/2,p.h);shade(1.5,1);}continue;}
    if(B.n>=MAXP)continue;
    const[a,b,w0,pitch,roll,key]=frame(p,q,B);let A=a,E=b,w=w0;
    // a new pose is eased into from the last one shown, except where the two are the same picture
    if(key!==p.on){const same=p.on==='air'&&key==='flat'||p.on==='flat'&&key==='roll'||p.on==='roll'&&key==='flat'||p.on==='rag'||key==='rag';p.was=same?A:p.last??A;p.was2=p.pitchW||0;p.on=key;p.fade=same?1:0;}
    if(p.fade<1){p.fade=Math.min(1,p.fade+q*(p.st==='calm'?5.5:8));const k=p.fade;E=w0<.5?a:b;A=p.was;w=k*k*(3-2*k);if(p.fade>=1)p.last=E;}else p.last=w<.5?A:E;p.pitchW=pitch;
    // the hips: never so low that any of them is under the ground
    const i=B.n++*4,j=i/4*3,lie=p.st==='down'?(p.face2==='S'?.45:1):p.st==='up'?clamp(1-p.el*1.7)*(p.face2==='S'?.45:1):p.st==='stumble'?.45*clamp(p.el/.7):p.st==='roll'?1:p.st==='air'?Math.abs(Math.sin(pitch)):0;if(p.st!=='air')p.lie=lie;
    let need=-mix(under(B,A,pitch,roll),under(B,E,pitch,roll),w),hip,gy,px=p.x,pz=p.z;
    if(p.st==='rag'&&p.rag){const o=p.rag.out;gy=groundAt(o[0],o[2]);px=o[0];pz=o[2];hip=Math.max((o[1]-gy)/p.s,need+.06+.2*Math.abs(Math.sin(roll)))-p.y/p.s;}
    else{if(p.st==='air')hip=Math.max(.95+p.lift/p.s,need);else if(GROUND.test(p.st))hip=need;else hip=p.y<0?.95:Math.max(.95,need);gy=footing(p,p.lie);}
    {const S=p.shown??={};S.on=p.as;S.a=A;S.b=E;S.w=w;S.pitch=pitch;S.roll=roll;S.h=p.h;S.hip=hip+p.y/p.s;S.gy=gy;}
    B.iP.array[i]=px;B.iP.array[i+1]=gy;B.iP.array[i+2]=pz;B.iP.array[i+3]=half-p.h;B.iA.array[i]=A;B.iA.array[i+1]=E;B.iA.array[i+2]=w;B.iA.array[i+3]=p.s;B.iC.array.set(p.t,j);B.iR.array[j]=pitch;B.iR.array[j+1]=hip+p.y/p.s;B.iR.array[j+2]=roll;stat.people++;if(d<45&&p.y<.6){put(px,gy,pz,p.h);shade(mix(.95,1.9,p.lie||0),.95);}}}
  // A cow that sees the truck coming turns away and walks off; one that is touched trots, or shoves back first. She goes only
  // where she is facing and her legs count the metres, so she never glides. She is far too heavy to be thrown.
  const cows=new WeakMap(),STRIDE=1.55;
  function herd(st,dt,c){for(const b of st.herd()){if(b===st.data.bull)continue;let m=cows.get(b);const B=b.position;
    if(c){const dx=B.x-c.x,dz=B.z-c.z;if(Math.abs(dx)<11&&Math.abs(dz)<11){const v=Math.abs(c.v),d=c.h+c.slip+(c.v<0?Math.PI:0),ch=Math.cos(c.h),sh=Math.sin(c.h),u=clamp(dx*ch+dz*sh,-1.75,1.85),r=Math.hypot(dx-ch*u,dz-sh*u),
        ahead=dx*Math.cos(d)+dz*Math.sin(d),wide=-dx*Math.sin(d)+dz*Math.cos(d),hit=r<1.65&&v>.3,near=v>1.5&&ahead>-1&&ahead<4+v*.7&&Math.abs(wide)<3.4;
      if((hit||near)&&!(m?.t>0&&(m.hit||!hit))){if(!m){m={legs:limbs(b),n:0,ph:0,v:0};cows.set(b,m);}const side=Math.sign(wide)||1;
        m.t=hit?2.6:2.2;m.hit=hit;m.shove=hit&&m.n++%2===1?.55:0;m.face=Math.atan2(-dz,-dx);m.to=d+side*(hit?1.25:1.05);m.fast=hit?2.6:1.5;
        // no room that way: the other
        if(st.map.wall(B.x+Math.cos(m.to)*2.5,B.z+Math.sin(m.to)*2.5))m.to=d-side*1.25;}}}
    if(!m||!dt||m.t<=0&&m.v<.02&&!m.still)continue;m.t-=dt;if(m.shove>0)m.shove-=dt;
    // the nose of the model is +z
    const h=half-b.rotation.y,want=m.shove>0?m.face:m.t>0?m.to:h,e=wrap(want-h);b.rotation.y-=clamp(e*4,-2.4,2.4)*dt;
    const goal=m.shove>0||m.t<=0?0:m.fast*clamp(1.15-Math.abs(e)*.6,.25,1);m.v+=clamp(goal-m.v,-3*dt,4*dt);const step=m.v*dt+(m.shove>0?Math.sin(clamp(m.shove/.55)*TAU)*.9*dt:0),h2=half-b.rotation.y,x=B.x+Math.cos(h2)*step,z=B.z+Math.sin(h2)*step;
    if(st.map.wall(x+Math.cos(h2),z+Math.sin(h2))||shoreAt(x,z)<4)m.v=0;else b.position.set(x,groundAt(x,z),z);
    b.userData.up=.25;const turning=Math.abs(e)>.2?1:0;m.ph+=(m.v*dt/STRIDE+turning*(m.v<.3?.5*dt:0))*TAU;const a=.3*clamp(m.v/.7+turning*.4);m.legs.gait(m.ph,a);m.still=a>.001;}}
  function drawCar(v,eye){const ex=v.x-eye.x,ez=v.z-eye.z,d=Math.hypot(ex,ez);if(d>320||d<3.4&&Math.abs(eye.y-v.y-1)<2.4||d>16&&(ex*state.fx+ez*state.fz)/d<.4)return;const B=cars[v.m];if(!B||B.n>=MAXC)return;put(v.x,v.y,v.z,v.h,v.p,v.r);const i=B.n++;for(const o of B.meshes){o.setMatrixAt(i,O.matrix);if(o.instanceColor)o.setColorAt(i,C.set(v.c));}stat.cars++;if(d<90)shade(CARS[v.m].len*1.28,2.75);}
  // traffic keeps to its lane, its distance and the speed the bend allows; it stops for the truck
  // Somebody ran into them: from then on crash.js moves them. rock is the body on its springs after a blow
  const rock=(v,dt)=>{if(!v.rk&&!v.rv&&!v.pk&&!v.pv)return;for(let n=Math.ceil(dt*120),q=dt/n;n-->0;){v.rv=(v.rv||0)-((v.rk||0)*95+(v.rv||0)*5)*q;v.rk=clamp((v.rk||0)+v.rv*q,-.2,.2);v.pv=(v.pv||0)-((v.pk||0)*130+(v.pv||0)*6)*q;v.pk=clamp((v.pk||0)+v.pv*q,-.09,.09);}if(Math.abs(v.rk)+Math.abs(v.rv)+Math.abs(v.pk)+Math.abs(v.pv)<.004)v.rk=v.rv=v.pk=v.pv=0;v.r+=v.rk;v.p+=v.pk;};
  function traffic(st,dt,c){for(const v of st.parked)if(v.moved||v.loose||v.rk||v.rv){v.moved=false;seat(v);rock(v,dt);}
    for(const v of st.traffic){if(v.loose&&!rejoin(st,v,c)){seat(v);rock(v,dt);continue;}const[ax,az,ah]=st.P(v.u+v.d*7,v.l??1),turn=Math.abs(Math.atan2(Math.sin(ah-v.h0),Math.cos(ah-v.h0)));let tail=2.6,go=clamp(v.top*(1-turn*1.1),2.5,v.top);if(c){const vx=Math.cos(v.h),vz=Math.sin(v.h),dx=c.x-v.x,dz=c.z-v.z,u=dx*vx+dz*vz,l=Math.abs(-dx*vz+dz*vx);if(u>0&&u<8+v.v*1.3&&l<2.2)go=u<7?0:Math.min(go,(u-6)*1.1);
      // nose and tail count too: a truck standing across the road must not be pushed into a house. Touching means standing still
      for(let f=-1.35;f<1.6;f+=1.425){const ex=dx+Math.cos(c.h)*f,ez=dz+Math.sin(c.h)*f,eu=ex*vx+ez*vz,el=Math.abs(-ex*vz+ez*vx);if(eu>-1&&el<2){if(eu<3.6){go=0;if(el<1.85)v.v=0;}else if(eu<6)go=Math.min(go,(eu-3.6)*1.5);}}
      // the truck is on its tail: a local knows this road, and does not hold anybody up
      if(go&&v.d>0&&u<0&&u>-34&&l<4)tail=9,go=Math.max(go,clamp(Math.abs(c.v)+3,6,27)*(1-turn*.9));}// a car across the road ahead: stop, whoever put it there
    for(const L of[st.traffic,st.parked])for(const w of L)if(w!==v&&(w.loose||w.home&&L===st.parked)){const dx=w.x-v.x,dz=w.z-v.z,u=dx*Math.cos(v.h)+dz*Math.sin(v.h);if(u>0&&u<16&&Math.abs(-dx*Math.sin(v.h)+dz*Math.cos(v.h))<1.9)go=Math.min(go,Math.max(0,(u-6)*1.2));}
    for(const w of st.traffic)if(w!==v&&w.d===v.d&&!w.loose){const g=(w.u-v.u)*v.d;if(g>0&&g<14)go=Math.min(go,Math.max(0,g-7));}
    v.v+=clamp(go-v.v,-9*dt,tail*dt);v.u+=v.v*v.d*dt;if(v.u*v.d>v.end){v.u=-v.end*v.d;}const[x,z,h]=st.P(v.u,v.l??st.map.lat(v.u));v.x=x;v.z=z;v.h0=h;v.h=h+(v.d<0?Math.PI:0);
    // on the way back to its lane: what is left of the detour, and the nose where that leads
    if(v.off){const o=v.off,k=detour(v,0),x1=x+o.x*k,z1=z+o.z*k,q=detour(v,v.v*dt),s=(k-q)/Math.max(v.v*dt,1e-4),a=Math.atan2((-o.z*Math.cos(v.h)+o.x*Math.sin(v.h))*s,1);v.x=x1;v.z=z1;v.h+=mix(o.h,a,ss(0,5,o.s));}
    seat(v);rock(v,dt);}}
  function update(dt,t,eye,truck,slots,show,real=dt){frameNo++;for(const B of men)if(B)B.n=0;for(const B of cars)if(B)B.n=0;bn=0;near_=slots;stat.people=stat.cars=0;grp.visible=blob.visible=show;dives=angry=0;loose.step(real,slots,truck,eye,show,stat.warm);dolls.visible=show;if(!show){for(const q of sims)if(q.owner){const p=q.owner;if(!q.phase)aim(p,q);free(p);rise(p,null);}for(const s of slots)for(const p of s?.folk||[])p.as=undefined;return;}
    if(truck){put(truck.x,truck.y,truck.z,truck.h,truck.pitch,truck.roll);if(!truck.air)shade(6.1,3.1);}
    if(stat.warm&&truck){const x=truck.x+Math.cos(truck.h)*9,z=truck.z+Math.sin(truck.h)*9;CARS.forEach((_,m)=>drawCar({m,x,y:truck.y,z,h:0,p:0,r:0,c:'#888888'},eye));}
    for(const s of slots){if(!s||Math.hypot(s.patch.x-eye.x,s.patch.z-eye.z)>900)continue;if(s.folk){folk(s,still?0:dt,still?0:t,eye,truck,dt);herd(s,dt,truck);}traffic(s,still?0:dt,truck);for(const v of s.parked)drawCar(v,eye);for(const v of s.traffic)drawCar(v,eye);for(const b of s.herd()){const d=Math.hypot(b.position.x-eye.x,b.position.z-eye.z);if(d<60){put(b.position.x,b.position.y,b.position.z,-b.rotation.y+half);shade(2.6,1.3);}}}
    // a place that has been left takes its fallen with it
    for(const q of sims)if(q.owner&&q.seen!==frameNo){const p=q.owner;free(p);rise(p,null);}
    // while loading, every copy is drawn once, in front of the truck: shaders, buffers and shadows are made then
    for(const B of men)if(B)B.rag.all.forEach((D,i)=>{if(stat.warm&&truck){const x=truck.x+Math.cos(truck.h)*(6+i),z=truck.z+Math.sin(truck.h)*(6+i),gy=groundAt(x,z);for(let k=0;k<NJ;k++){start[k*3]=x+B.J[k*3];start[k*3+1]=gy+B.J[k*3+1];start[k*3+2]=z+B.J[k*3+2];}D.pose(start,1,[1,1,1]);D.warm=1;}else if(D.warm){D.warm=0;if(!D.busy)D.hide();}});
    for(const B of men)if(B){for(const w of B.meshes){w.visible=B.n>0;w.geometry.instanceCount=B.n;}if(B.n)B.iP.needsUpdate=B.iA.needsUpdate=B.iC.needsUpdate=B.iR.needsUpdate=true;}for(const B of cars)if(B)for(const o of B.meshes){o.visible=B.n>0;o.count=B.n;if(B.n){o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true;}}blob.count=bn;blob.instanceMatrix.needsUpdate=true;}
  return{ready:got,update,seat,stat,loose,men,sims};
}
export const someone=(R,o)=>{const k=.55+R()*.6,w=R();return{c:R()*7|0,clip:'idle',h:R()*6.28,ph:R(),s:.95+R()*.09,st:'calm',wit:R(),v:0,y:0,pitch:0,tm:0,vx:0,vz:0,vy:0,t:w<.35?[1,1,1]:w<.55?[k,k*.92,k*.8]:w<.75?[k*.7,k*.85,k*1.15]:w<.88?[k*1.2,k*.62,k*.55]:[k*.8,k*1.05,k*.75],...o};};
