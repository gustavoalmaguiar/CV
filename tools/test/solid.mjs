// Everything that can be seen and driven through. Every static triangle within the truck's reach of a stop is cut at
// bumper height, and each point of the cut must have a wall of the solid world, or a house, where the truck would meet
// it. A point only counts if the truck can actually get to it, flooding out from the road.
// Then the real truck is thrown at house walls, at every speed and slant, and may never get into one.
// usage: solid.mjs [stop ...]   no stops = all nine    env: AUDIT=0 (only drive), DRIVE=0 (only audit)
import {open,jump,OUT} from './lib.mjs';import fs from 'fs';import path from 'path';
const stops=process.argv.length>2?process.argv.slice(2).map(Number):[0,1,2,3,4,5,6,7,8];
// the arrays the game drops once they are on the card are what is being read here
const{g,done}=await open({w:480,h:300,limit:600,rewrite:{'world/core.js':t=>t.replace('export function freeze(o){','export function freeze(o){return;')}});
let bad=0;const report=[];
for(const z of stops){
  await jump(g,z);await new Promise(r=>setTimeout(r,1500));
  if(process.env.AUDIT!=='0'){const r=await g.evaluate(audit,z);report.push(r);
    console.log(`stop ${z} ${r.name}: ${r.meshes} meshes, ${r.points} points cut, ${r.holes.length} holes`);
    for(const h of r.holes.slice(0,+process.env.SHOW||20))console.log('  ',JSON.stringify(h));if(r.holes.length)bad=1;
    if(r.blocked.length){console.log('   LANE BLOCKED at ds',r.blocked.filter((s,i,a)=>!i||s-a[i-1]>.5).join(' '));bad=1;}}
  if(process.env.DRIVE!=='0'){const r=await g.evaluate(drive,z);const ok=r.worst<=.3;if(!ok)bad=1;console.log(ok?'PASS':'FAIL','stop',z,'driving',JSON.stringify(r));}
}
if(report.length){fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,`solid_${stops.join('')}.json`),JSON.stringify(report));}
console.log(bad?'FAIL solid':'PASS solid');await done(bad);

// ---------------- runs inside the page ----------------
function audit(z){
  __game.lock=1;
  const d=__game.dbg,D=d.D,tour=d.tour,st=d.slots[d.find(z)],s0=tour.stops[z],ground=d.ground,cx=st.patch.x,cz=st.patch.z;
  const REACH=478; // main.js sends the truck back beyond this
  const CUTS=[.6,1.3],CELL=.5,N=REACH*2/CELL+8|0;
  // the solid world as the truck meets it
  const hash=st.solid,near=(x,z,fn)=>{const i=Math.floor(x/16),j=Math.floor(z/16);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const q of hash[(i+a)+','+(j+b)]||[])if(fn(q))return true;return false;};
  const off=(q,x,z)=>{const ex=q[2]-q[0],ez=q[3]-q[1],t=Math.max(0,Math.min(1,((x-q[0])*ex+(z-q[1])*ez)/(ex*ex+ez*ez||1)));return Math.hypot(x-q[0]-ex*t,z-q[1]-ez*t)-q[5];};
  const moving=(x,z)=>st.near(x,z,[]),solid=(x,z)=>near(x,z,q=>off(q,x,z)<.6)||moving(x,z).some(q=>off(q,x,z)<.6);
  // a house the last resort of the physics keeps the truck out of: in the footprint and not on the lane
  const walled=(x,z)=>st.map.inside(x,z);
  // where the middle of the truck's discs can get to
  const can=new Uint8Array(N*N),X0=cx-REACH-2,Z0=cz-REACH-2,free=(x,z)=>!walled(x,z)&&!near(x,z,q=>off(q,x,z)<.85)&&!moving(x,z).some(q=>off(q,x,z)<.85);
  {const Q=[];const visit=(i,j)=>{if(i<0||j<0||i>=N||j>=N||can[j*N+i])return;const x=X0+i*CELL,z=Z0+j*CELL;if(Math.max(Math.abs(x-cx),Math.abs(z-cz))>REACH){can[j*N+i]=2;return;}if(!free(x,z)||d.shore(x,z)<-3){can[j*N+i]=2;return;}can[j*N+i]=1;Q.push(i,j);};
    for(let s=-300;s<=300;s+=2){const[x,z]=st.P(s,st.map.lat(s));visit(Math.round((x-X0)/CELL),Math.round((z-Z0)/CELL));}
    while(Q.length){const j=Q.pop(),i=Q.pop();visit(i+1,j);visit(i-1,j);visit(i,j+1);visit(i,j-1);}}
  const reached=(x,z)=>{const i=Math.round((x-X0)/CELL),j=Math.round((z-Z0)/CELL);for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)if(Math.hypot(a,b)*CELL<=1.0&&can[(j+b)*N+i+a]===1)return true;return false;};
  // every static mesh of the place, and the houses
  const list=[],walk=o=>{if(!o.visible&&!o.isInstancedMesh)return; /* the level of detail hides only instances */if(o.isMesh&&!o.isSkinnedMesh)list.push(o);for(const c of o.children)walk(c);};
  st.g.children.forEach(walk); // the place itself may be hidden while the game is paused
  const houses=new Set(d.bld.grp.children);list.push(...houses);
  // soft on purpose: flowers (two-sided instances), shadow stand-ins, whatever is drawn by its own shader (tree cards,
  // light pools, the cave), flower pots, dishes, the cloth on washing lines, shop awnings overhead, the bull's rope, the basketball, and concrete poured on the ground to be driven on
  const soft=o=>{const m=[].concat(o.material)[0];return /^(pot|dish|w0|w1|head|awn|paving)$/.test(o.name)||m.isShaderMaterial||m.colorWrite===false||o.isInstancedMesh&&m.vertexColors&&m.side===2||o===st.data.rope||o===st.data.net||o===st.data.loopBall;};
  const found=new Map();let points=0,meshes=0;
  const V=d.cam.position.clone(),M=d.cam.matrixWorld.clone(),I=M.clone();
  for(const o of list){if(soft(o))continue;o.updateWorldMatrix(true,false);const P=o.geometry.attributes.position,ix=o.geometry.index;if(!P?.array)throw Error('no arrays to read');
    if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();const n=o.isInstancedMesh?o.count:1,tris=(ix?ix.count:P.count)/3;meshes++;
    for(let k=0;k<n;k++){if(o.isInstancedMesh){o.getMatrixAt(k,I);M.multiplyMatrices(o.matrixWorld,I);}else M.copy(o.matrixWorld);
      const bs=o.geometry.boundingSphere;V.copy(bs.center).applyMatrix4(M);const r=bs.radius*M.getMaxScaleOnAxis();if(Math.max(Math.abs(V.x-cx),Math.abs(V.z-cz))-r>REACH)continue;
      const W=new Float64Array(P.count*4),have=new Uint8Array(P.count),vert=i=>{if(!have[i]){have[i]=1;V.fromBufferAttribute(P,i).applyMatrix4(M);W.set([V.x,V.y,V.z,V.y-ground(V.x,V.z)],i*4);}return i*4;};
      for(let t=0;t<tris;t++){const a=vert(ix?ix.getX(t*3):t*3),b=vert(ix?ix.getX(t*3+1):t*3+1),c=vert(ix?ix.getX(t*3+2):t*3+2);
        for(const h of CUTS){const ends=[];for(const[p,q]of[[a,b],[b,c],[c,a]]){const u=W[p+3]-h,v=W[q+3]-h;if((u>0)!==(v>0)){const f=u/(u-v);ends.push([W[p]+(W[q]-W[p])*f,W[p+2]+(W[q+2]-W[p+2])*f]);}}
          if(ends.length!==2)continue;const[p,q]=ends,L=Math.hypot(q[0]-p[0],q[1]-p[1]),m=Math.max(1,Math.ceil(L/.5));
          for(let s=0;s<=m;s++){const x=p[0]+(q[0]-p[0])*s/m,y=p[1]+(q[1]-p[1])*s/m;if(Math.max(Math.abs(x-cx),Math.abs(y-cz))>REACH)continue;points++;
            if(walled(x,y)||solid(x,y)||!reached(x,y))continue;
            const key=Math.round(x*2)+','+Math.round(y*2);if(!found.has(key))found.set(key,{x,z:y,h,o,k,lane:st.map.lane(x,y)});}}}}}
  // neighbouring points of one thing are one hole
  const cells=new Map();for(const p of found.values()){const key=Math.floor(p.x/2)+','+Math.floor(p.z/2);(cells.get(key)??cells.set(key,[]).get(key)).push(p);}
  const seen=new Set(),holes=[];
  const what=o=>{const g=o.geometry;g.computeBoundingBox();const b=g.boundingBox,s=[b.max.x-b.min.x,b.max.y-b.min.y,b.max.z-b.min.z].map(v=>+v.toFixed(1)).join('x'),m=[].concat(o.material)[0];
    o.getWorldPosition(V);return houses.has(o)?'house':o.isInstancedMesh?`instanced ${o.name} ${s} x${o.count}`:`mesh ${o.name} ${s} at ${Math.round(V.x)},${Math.round(V.z)}${m.map?' textured':''}${m.vertexColors?'':' '+m.color?.getHexString()}`;};
  for(const key of cells.keys()){if(seen.has(key))continue;seen.add(key);const todo=[key],pts=[];while(todo.length){const k=todo.pop();pts.push(...cells.get(k));const[i,j]=k.split(',').map(Number);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const n=(i+a)+','+(j+b);if(cells.has(n)&&!seen.has(n)){seen.add(n);todo.push(n);}}}
    if(pts.length<3)continue; // a sliver under half a metre
    const x=pts.reduce((q,p)=>q+p.x,0)/pts.length,y=pts.reduce((q,p)=>q+p.z,0)/pts.length,span=Math.hypot(Math.max(...pts.map(p=>p.x))-Math.min(...pts.map(p=>p.x)),Math.max(...pts.map(p=>p.z))-Math.min(...pts.map(p=>p.z)));
    let ds=0,best=1e18;for(let s=-500;s<=500;s+=2){const[a,b]=tour.at(s0+s),q=(a-x)**2+(b-y)**2;if(q<best){best=q;ds=s;}}
    holes.push({at:[+x.toFixed(1),+y.toFixed(1)],ds,off:+Math.sqrt(best).toFixed(1),points:pts.length,span:+span.toFixed(1),lane:pts.some(p=>p.lane),what:[...new Set(pts.map(p=>what(p.o)))].slice(0,3)});}
  // and the lane itself must be clear: nothing solid where the arrow alone drives
  const blocked=[];for(let s=-300;s<=300;s+=.5){const[x,z]=st.P(s,st.map.lat(s));if(Math.max(Math.abs(x-cx),Math.abs(z-cz))<REACH&&near(x,z,q=>off(q,x,z)<.9))blocked.push(s);}
  __game.lock=0;
  return{blocked,z,name:tour.names[z],meshes,points,holes:holes.sort((a,b)=>b.points-a.points)};
}
function drive(z){
  __game.pause(true);__game.lock=1;
  const d=__game.dbg,D=d.D,c=d.c,tour=d.tour,st=d.slots[d.find(z)],s0=tour.stops[z];
  let seed=11+z;const R=()=>(seed=seed*16807%2147483647)/2147483647;
  // how far into a house a point is, from the footprints themselves (the lane is not excused)
  const near=d.bld.list.filter(b=>Math.abs(b[0]-st.patch.x)<520&&Math.abs(b[1]-st.patch.z)<520),grid={};for(const b of near)(grid[(b[0]>>5)+','+(b[1]>>5)]??=[]).push(b);
  const deep=(x,y)=>{let worst=0;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const b of grid[((x>>5)+i)+','+((y>>5)+j)]||[]){const f=b[5];let inn=false,m=1e9;for(let p=0,q=f.length-1;p<f.length;q=p++){const ax=f[p][0]+b[0],az=f[p][1]+b[1],ex=f[q][0]+b[0]-ax,ez=f[q][1]+b[1]-az;if((az>y)!==(az+ez>y)&&x<ex*(y-az)/ez+ax)inn=!inn;const t=Math.max(0,Math.min(1,((x-ax)*ex+(y-az)*ez)/(ex*ex+ez*ez||1)));m=Math.min(m,Math.hypot(x-ax-ex*t,y-az-ez*t));}if(inn)worst=Math.max(worst,m);}return worst;};
  const body=()=>{const a=Math.cos(c.h),b=Math.sin(c.h);let w=deep(c.x,c.z);for(const u of[2.25,-2.25])for(const v of[.85,-.85])w=Math.max(w,deep(c.x+a*u-b*v,c.z+b*u+a*v));return w;};
  // walls a truck can stand in front of: the middle of a house side with room before it, nearest the road first
  const walls=[];for(const b of near){const f=b[5];for(let i=0;i<f.length;i++){const p=f[i],q=f[(i+1)%f.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l<3)continue;const nx=(q[1]-p[1])/l,nz=-(q[0]-p[0])/l,x=(p[0]+q[0])/2+b[0],y=(p[1]+q[1])/2+b[1];if(deep(x+nx*3,y+nz*3)||deep(x+nx*6,y+nz*6))continue;let ds=0,best=1e18;for(let s=-200;s<=200;s+=4){const[u,v]=tour.at(s0+s),e=(u-x)**2+(v-y)**2;if(e<best){best=e;ds=s;}}walls.push({x,y,nx,nz,ds,off:Math.sqrt(best)});}}
  walls.sort((a,b)=>a.off-b.off);const pick=[];for(const w of walls){if(pick.length>=60)break;if(!pick.some(o=>Math.hypot(o.x-w.x,o.y-w.y)<6))pick.push(w);}
  const how=['flat','boost','drift','reverse','jump','pushed'],out={walls:pick.length,runs:0,worst:0,hits:0,by:{},where:null},moving=[];
  const was=st.near;st.near=(x,y,list)=>{was(x,y,list);list.push(...moving);return list;};
  for(const w of pick)for(const v of[12,29,38])for(const slant of[20,45,70,90])for(const kind of how){
    if(R()>.2)continue; // a fifth of every combination, a different fifth on each wall
    const side=R()<.5?1:-1,into=Math.atan2(-w.nz,-w.nx),h=into+side*(90-slant)*Math.PI/180; // the way it travels
    let run=9;while(run>2.5&&(deep(w.x-Math.cos(h)*run,w.y-Math.sin(h)*run)||D.touch(w.x-Math.cos(h)*run,w.y-Math.sin(h)*run,2.2)))run-=.5;
    const x=w.x-Math.cos(h)*run,y=w.y-Math.sin(h)*run,back=kind==='reverse',nose=back?h+Math.PI:h;
    D.put(s0+w.ds);Object.assign(c,{x,z:y,h:nose,v:back?-v:v,y:d.ground(x,y),free:9,help:0});if(body()>.05||[1.5,.1,-1.35].some(f=>D.touch(x+Math.cos(nose)*f,y+Math.sin(nose)*f,.9)))continue;
    if(kind==='boost')D.boost(3,'test');if(kind==='jump')Object.assign(c,{air:1,vy:3.5,y:c.y+1});
    moving.length=0;if(kind==='pushed'){const a=Math.cos(h),b=Math.sin(h),m=[x-a*5,y-b*5];moving.push([m[0]-a*1.35,m[1]-b*1.35,m[0]+a*1.35,m[1]+b*1.35,99,.88]);}
    out.runs++;let touched=0;
    for(let i=0;i<120;i++){const q=moving[0];
      // the car behaves as traffic does (life.js): it stands still once the truck's nose, middle or tail is at its own nose
      // and a car keeps to the road: it is never driven into a house itself
      if(q&&!deep(q[2]+Math.cos(h)*2,q[3]+Math.sin(h)*2)&&![-1.35,.075,1.5].some(f=>{const ex=c.x+Math.cos(c.h)*f-(q[0]+q[2])/2,ey=c.z+Math.sin(c.h)*f-(q[1]+q[3])/2,eu=ex*Math.cos(h)+ey*Math.sin(h);return eu>-1&&eu<3.6&&Math.abs(-ex*Math.sin(h)+ey*Math.cos(h))<2;})){const u=Math.cos(h)*18/90,w2=Math.sin(h)*18/90;q[0]+=u;q[2]+=u;q[1]+=w2;q[3]+=w2;}
      D.step(1/90,{go:back?-1:1,steer:kind==='drift'?side*.9:i%40<20?.05:-.05,drift:kind==='drift',assist:false});if(c.bump)touched=1;
      const p=body();out.by[kind]=Math.max(out.by[kind]||0,+p.toFixed(2));if(p>out.worst){out.worst=p;out.where={at:[+c.x.toFixed(1),+c.z.toFixed(1)],ds:w.ds,v,slant,kind};}}
    out.hits+=touched;moving.length=0;}
  st.near=was;out.worst=+out.worst.toFixed(2);__game.lock=0;D.put(s0-20);__game.pause(false);return out;
}
