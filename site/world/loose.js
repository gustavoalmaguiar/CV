// Loose things, only there to be sent flying: cones, crates, plastic chairs, fish boxes, hay bales and bins. They stand
// still until the truck touches them, never stop it, and sit well clear of the line the road assist holds.
// One instanced mesh per kind for both loaded places, so the whole lot is six draws.
import * as THREE from 'three';import {emit} from './bus.js';import {groundAt,roadAt,shoreAt,rng,clamp} from './core.js';import {VM,merge,box,cyl} from './kit.js';
const PER=40,CAP=PER*2,G_=13,H=Math.PI/2;
// size [x,y,z] as it stands, weight, and the shapes, built around the middle
const chair=()=>{const P=[box(.46,.05,.46,'#e8e8e2',0,0,0),box(.46,.42,.05,'#e8e8e2',0,.25,-.21)];for(const x of[-.2,.2]){for(const z of[-.2,.2])P.push(box(.05,.44,.05,'#dcdcd6',x,-.22,z));P.push(box(.05,.05,.42,'#e8e8e2',x,.2,0));}return merge(P);};
const crate=(w,h,d,a,b)=>{const P=[box(w,.04,d,a,0,-h/2+.02,0)];for(const y of[-.11,.02,.15]){for(const s of[-1,1])P.push(box(w,h*.22,.025,a,0,y*h/.36,s*(d/2-.012)),box(.025,h*.22,d,a,s*(w/2-.012),y*h/.36,0));}for(const x of[-1,1])for(const z of[-1,1])P.push(box(.04,h,.04,b,x*(w/2-.02),0,z*(d/2-.02)));return merge(P);};
const KINDS={
  cone:{size:[.4,.66,.4],n:1,make:()=>merge([box(.4,.05,.4,'#24262a',0,-.305,0),cyl(.035,.15,.62,10,'#e0561c',0,.02,0),cyl(.078,.1,.11,10,'#f2efe6',0,.04,0)])},
  crate:{size:[.56,.36,.4],n:1,make:()=>crate(.56,.36,.4,'#a8834f','#7a5a32')},
  chair:{size:[.48,.9,.48],n:1,make:()=>chair().translate(0,-.01,0)},
  fish:{size:[.68,.24,.44],n:1,make:()=>merge([crate(.68,.24,.44,'#2c6da8','#1d4d7c'),box(.56,.03,.34,'#cfd8dc',0,.04,0)])},
  hay:{size:[.95,.5,.55],n:2,make:()=>merge([box(.95,.5,.55,'#c2a042'),box(.04,.52,.57,'#6d5526',-.24,0,0),box(.04,.52,.57,'#6d5526',.24,0,0)])},
  bin:{size:[.56,.9,.56],n:2,make:()=>merge([cyl(.28,.23,.82,12,'#3f6b4a',0,-.04,0),cyl(.3,.3,.08,12,'#2d4f37',0,.41,0)])}};
const AT={pmartins:['chair','fish','crate','bin','cone'],angra:['chair','cone','crate','bin'],lajes:['cone','hay','crate'],smateus:['fish','chair','crate','cone'],algar:['hay','cone','crate'],cume:['hay','crate'],barbara:['cone','crate','hay'],porto:['fish','crate','bin','cone'],brasil:['cone','bin','chair']};
// the chase at São Mateus starts further along: leave its street alone
const END={smateus:128,algar:80,barbara:-20},FROM={algar:-110,barbara:-200};
export function makeLoose(scene){
  const O=new THREE.Object3D(),V=new THREE.Vector3(),U=new THREE.Vector3(),Q=new THREE.Quaternion(),Qi=new THREE.Quaternion(),UP=new THREE.Vector3(0,1,0),meshes={},stat={hits:0,placed:0};
  for(const[k,d]of Object.entries(KINDS)){const m=new THREE.InstancedMesh(d.make(),VM,CAP);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // one of each, too small to see, so the shaders are made with everything else while the game loads
    O.scale.setScalar(0);O.updateMatrix();m.setMatrixAt(0,O.matrix);m.count=1;scene.add(m);meshes[k]=m;}
  const sets=[null,null];
  // half the height a box stands, turned as it is
  const rest=(s,q)=>{Qi.copy(q).invert();U.copy(UP).applyQuaternion(Qi);return(Math.abs(U.x)*s[0]+Math.abs(U.y)*s[1]+Math.abs(U.z)*s[2])/2;};
  function plant(st){
    const R=rng(97+st.ix*13),list=[],names=AT[st.name]||AT.angra,from=FROM[st.name]??-105,to=END[st.name]??130;
    const ok=(x,z)=>st.map.free(x,z,.55)&&!st.map.inside(x,z)&&!st.map.wall(x,z)&&shoreAt(x,z)>6&&!list.some(o=>Math.hypot(o.x-x,o.z-z)<.75)&&!st.folk.some(p=>Math.hypot(p.x-x,p.z-z)<1.1)&&!st.parked.some(p=>Math.hypot(p.x-x,p.z-z)<2.6);
    // never near the line the arrow alone drives, anywhere along the stretch: bends bring it close to what looked far
    const line=[];for(let ds=from-30;ds<=to+30;ds+=2)line.push(st.P(ds,st.map.lat(ds)));const clear=(x,z)=>!line.some(([a,b])=>(a-x)**2+(b-z)**2<2.5*2.5);
    for(let tries=0;tries<700&&list.length<PER;tries++){const ds=from+R()*(to-from),lane=st.map.lat(ds),sd=R()<.5?-1:1,off=2.7+R()*R()*3.4,name=names[R()*names.length|0],k=KINDS[name],[x,z,h]=st.P(ds,lane+sd*off);
      if(!ok(x,z)||!clear(x,z)||Math.abs(groundAt(x,z)-groundAt(...st.P(ds,lane)))>1.4)continue;
      // in little groups: a row of chairs, a stack of boxes
      const n=name==='cone'?1+(R()*3|0):name==='bin'?1:1+(R()*4|0),stack=name==='crate'||name==='fish'||name==='hay';let low=null,level=0;
      for(let i=0;i<n&&list.length<PER;i++){let a=x+Math.cos(h)*i*(k.size[0]+.45),b=z+Math.sin(h)*i*(k.size[0]+.45),y=0;
        if(stack&&low&&level<(name==='hay'?1:2)&&R()<.6){a=low.x;b=low.z;level++;y=level*k.size[1];}else{if(i&&(!ok(a,b)||!clear(a,b)))continue;level=0;}
        const o={name,k,x:a,z:b,y:groundAt(a,b)+k.size[1]/2+y,q:new THREE.Quaternion().setFromAxisAngle(UP,-h+(name==='chair'?(sd>0?Math.PI:0):(R()-.5)*.5)),v:new THREE.Vector3(),w:new THREE.Vector3(),on:0,under:y?low:null};list.push(o);if(!y)low=o;}}
    for(const o of list)o.home={x:o.x,y:o.y,z:o.z,q:o.q.clone()};return{st,list};}
  const stand=S=>{for(const o of S.list){Object.assign(o,{x:o.home.x,y:o.home.y,z:o.home.z,on:0});o.q.copy(o.home.q);o.v.set(0,0,0);o.w.set(0,0,0);}};
  function knock(o,c,u,l){
    const v=Math.abs(c.v),sg=Math.sign(c.v)||1,ch=Math.cos(c.h),sh=Math.sin(c.h),side=Math.sign(l)||(Math.random()<.5?-1:1),light=1/o.k.n**.5;
    const f=v*(.7+Math.random()*.35)*sg*light,s=side*(1.2+Math.random()*2.6+v*.08)*light;o.v.set(ch*f-sh*s,(1.6+Math.random()*2+Math.min(v,24)*.12)*light,sh*f+ch*s);
    o.w.set(Math.random()-.5,Math.random()-.5,Math.random()-.5).multiplyScalar(6+v*.4);o.on=1;stat.hits++;
    emit('sfx',{name:'clatter',k:clamp(.25+v/25)});emit('bump',{k:Math.min(.3,v/60),kind:'prop'});
    // what stood on it comes down
    for(const S of sets)for(const q of S?.list||[])if(q.under===o&&!q.on){q.under=null;q.on=1;q.v.set(o.v.x*.5,.8,o.v.z*.5);q.w.set(Math.random()*4-2,0,Math.random()*4-2);}}
  function fly(o,dt,st){
    const s=o.k.size;o.v.y-=G_*dt;const nx=o.x+o.v.x*dt,nz=o.z+o.v.z*dt;if(st.map.wall(nx,nz)&&!st.map.wall(o.x,o.z)){o.v.x*=-.3;o.v.z*=-.3;}else{o.x=nx;o.z=nz;}o.y+=o.v.y*dt;
    const n=o.w.length();if(n>.01){V.copy(o.w).divideScalar(n);Q.setFromAxisAngle(V,n*dt);o.q.premultiply(Q);}
    const floor=groundAt(o.x,o.z)+rest(s,o.q);if(o.y>floor)return;o.y=floor;
    const hard=-o.v.y;o.v.y=hard>1.6?hard*.34:0;const k=Math.exp(-dt*(o.v.y?2:5));o.v.x*=k;o.v.z*=k;if(hard>1.6){o.w.multiplyScalar(.65);o.v.x*=.75;o.v.z*=.75;return;}
    // sliding to a stop: fall flat on whichever face is nearest
    o.w.multiplyScalar(Math.exp(-dt*9));Qi.copy(o.q).invert();U.copy(UP).applyQuaternion(Qi);const a=Math.abs(U.x),b=Math.abs(U.y),c=Math.abs(U.z);
    V.set(a>=b&&a>=c?Math.sign(U.x):0,b>a&&b>=c?Math.sign(U.y):0,c>a&&c>b?Math.sign(U.z):0).applyQuaternion(o.q);Q.setFromUnitVectors(V,UP);Qi.identity().slerp(Q,1-Math.exp(-dt*11));o.q.premultiply(Qi);o.y=groundAt(o.x,o.z)+rest(s,o.q);
    if(o.v.lengthSq()<.04&&o.w.lengthSq()<.1&&V.y>.999)o.on=2;}
  const count={};
  return{stat,sets,
    step(dt,slots,truck,eye,show,warm){
      for(let i=0;i<2;i++){const st=slots[i];if(!st){sets[i]=null;continue;}if(sets[i]?.st!==st){sets[i]=plant(st);stat.placed=sets[i].list.length;}}
      for(const k in meshes)count[k]=0;
      if(show){const c=truck,ch=c?Math.cos(c.h):1,sh=c?Math.sin(c.h):0,hit=c&&Math.abs(c.v)>.4&&!c.air;
        for(const S of sets){if(!S||Math.hypot(S.st.patch.x-eye.x,S.st.patch.z-eye.z)>900)continue;for(const o of S.list){
          if(hit){const dx=o.x-c.x,dz=o.z-c.z;if(Math.abs(dx)<4&&Math.abs(dz)<4&&Math.abs(o.y-(c.y??o.y))<2.2){const u=dx*ch+dz*sh,l=-dx*sh+dz*ch,r=(o.k.size[0]+o.k.size[2])/4;if(Math.abs(l)<.9+r&&u>-1.75-r&&u<1.85+r&&(o.on!==1||o.v.y<0&&o.v.lengthSq()<9))knock(o,c,u,l);}}
          if(o.on===1&&dt)fly(o,dt,S.st);
          if(Math.abs(o.x-eye.x)>140||Math.abs(o.z-eye.z)>140)continue;const i=count[o.name]++;if(i>=CAP){count[o.name]=CAP;continue;}O.position.set(o.x,o.y,o.z);O.quaternion.copy(o.q);O.scale.set(1,1,1);O.updateMatrix();meshes[o.name].setMatrixAt(i,O.matrix);}}}
      for(const k in meshes){const m=meshes[k];if(warm&&!count[k]){O.scale.setScalar(0);O.updateMatrix();m.setMatrixAt(0,O.matrix);count[k]=1;}m.visible=count[k]>0;m.count=count[k];if(count[k])m.instanceMatrix.needsUpdate=true;}},
    // a place revisited is tidy again
    reset(ix){for(const S of sets)if(S&&S.st.ix===ix)stand(S);}};
}
