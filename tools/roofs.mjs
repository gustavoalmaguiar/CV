// Straight-skeleton roofs (CGAL compiled to WebAssembly) for every building. node roofs.mjs bld.json site/assets
import fs from 'fs';import {createRequire} from 'module';import {packBuildings} from './pack_buildings.mjs';globalThis.self=globalThis;globalThis.window=globalThis;globalThis.document={currentScript:{src:'file:///x.js'}};
const rq=createRequire(process.cwd()+'/x.js');const {SkeletonBuilder}=rq('straight-skeleton');const THREE=rq('three');
const B=JSON.parse(fs.readFileSync(process.argv[2]));await SkeletonBuilder.init();let seed=11;const R=()=>(seed=seed*16807%2147483647)/2147483647;
const area=p=>p.reduce((a,q,i)=>{const n=p[(i+1)%p.length];return a+q[0]*n[1]-n[0]*q[1]},0)/2;
const offset=(p,d)=>p.map((c,i)=>{const a=p[(i+p.length-1)%p.length],b=p[(i+1)%p.length];let e=[c[0]-a[0],c[1]-a[1]],f=[b[0]-c[0],b[1]-c[1]];const le=Math.hypot(...e)||1,lf=Math.hypot(...f)||1;const n=[e[1]/le,-e[0]/le],m=[f[1]/lf,-f[0]/lf];let k=[n[0]+m[0],n[1]+m[1]];const q=Math.max(.5,(k[0]*k[0]+k[1]*k[1])/2);return[c[0]+k[0]/q*d,c[1]+k[1]/q*d]});
const out=[];let ok=0,flat=0,gab=0,tris=0;
for(const b of B){let p=b.p;if(area(p)<0)p=p.slice().reverse();if(p.length>60)continue;const cx=Math.round(p.reduce((a,q)=>a+q[0],0)/p.length),cz=Math.round(p.reduce((a,q)=>a+q[1],0)/p.length);p=p.map(q=>[q[0]-cx,q[1]-cz]);const ar=area(p);
 const o=offset(p,b.k===2?.12:b.k===3?.15:.38);let V=[],T=[],G=[];
 const pitch=b.k===3?.16:b.k===1?.62:.44,cap=b.k===3?2.4:b.k===1?5:3.4;
 try{const r=SkeletonBuilder.buildFromPolygon([[...o,o[0]]]);if(!r)throw 0;V=r.vertices.map(v=>[v[0],v[1],Math.min(cap,v[2]*pitch)]);
  for(const f of r.polygons){const c=f.map(i=>new THREE.Vector2(V[i][0],V[i][1]));for(const t of THREE.ShapeUtils.triangulateShape(c,[]))T.push(t.map(i=>f[i]));}
  // some plain four-sided houses get gables instead of hips
  if(p.length===4&&V.length===6&&(b.k===2||b.k===1||b.k===0&&R()<.42)){gab++;for(const f of r.polygons)if(f.length===3){const e=f.filter(i=>V[i][2]<.01),t=f.find(i=>V[i][2]>=.01);if(e.length===2&&t!==undefined){V[t][0]=(V[e[0]][0]+V[e[1]][0])/2;V[t][1]=(V[e[0]][1]+V[e[1]][1])/2;G.push(f);T=T.filter(q=>!(f.every(i=>q.includes(i))));}}}
  ok++;}catch{V=o.map(q=>[q[0],q[1],.05]);T=THREE.ShapeUtils.triangulateShape(o.map(q=>new THREE.Vector2(...q)),[]);flat++;}
 if(V.length>250||T.length>250)continue;T=[...G,...T];tris+=T.length+p.length*2;
 const buf=Buffer.alloc(10+p.length*4+V.length*6+T.length*3);let k=0;buf.writeInt16LE(cx,k);k+=2;buf.writeInt16LE(cz,k);k+=2;for(const v of[b.k,Math.min(255,Math.round(b.h*10)),p.length,V.length,T.length,G.length])buf[k++]=v;
 for(const q of p){buf.writeInt16LE(Math.round(q[0]*100),k);buf.writeInt16LE(Math.round(q[1]*100),k+2);k+=4;}for(const q of V){buf.writeInt16LE(Math.round(q[0]*100),k);buf.writeInt16LE(Math.round(q[1]*100),k+2);buf.writeUInt16LE(Math.round(q[2]*100),k+4);k+=6;}for(const t of T)for(const i of t)buf[k++]=i;out.push(buf);}
const all=Buffer.concat(out);packBuildings(all,process.argv[3]);console.log('roofs',ok,'flat',flat,'gabled',gab,'bytes',all.length,'tris',tris);process.exit(0);
