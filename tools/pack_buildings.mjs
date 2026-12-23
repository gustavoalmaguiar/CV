// Splits and packs the roofed buildings for the web: buildings0.bin is what can be seen from the first stop,
// buildings1.bin is the rest of the island and arrives while you play. Both lossless, checked before they are written.
// Run by roofs.mjs. Needs the first stop's stage file in the assets folder.
import fs from 'fs';import zlib from 'zlib';import {eave,unpackBuildings} from '../site/world/unpack.js';
const NEAR=4600; // metres from the first stop: further than anything drawn from its roads (4200)
export function packBuildings(all,assets){
  const D=new DataView(all.buffer,all.byteOffset,all.length),R=[];for(let k=0;k<all.length;){const nf=all[k+6],nr=all[k+7],nt=all[k+8],n=10+nf*4+nr*6+nt*3;R.push({id:R.length,k,n,cx:D.getInt16(k,true),cz:D.getInt16(k+2,true),nf,nr,nt});k+=n;}
  const[X,Z]=JSON.parse(fs.readFileSync(assets+'/stage_pmartins.json')).c,S=768; // the same squares buildings.js draws as one
  const near=r=>{const x=Math.floor(r.cx/S)*S,z=Math.floor(r.cz/S)*S;return Math.hypot(Math.max(0,x-X,X-x-S),Math.max(0,z-Z,Z-z-S))<NEAR;};
  [R.filter(near),R.filter(r=>!near(r))].forEach((L,part)=>{
    const col=Array.from({length:15},()=>[]),[di,dx,dz,K,H,NF,NR,NT,NG,fx,fz,vx,vz,vy,tri]=col;let id=0,cx=0,cz=0;const e=[0,0];
    for(const r of L){const k=r.k;di.push(r.id-id);id=r.id;dx.push(r.cx-cx);cx=r.cx;dz.push(r.cz-cz);cz=r.cz;[K,H,NF,NR,NT,NG].forEach((c,i)=>c.push(all[k+4+i]));
      const f=new Int16Array(r.nf*2);for(let j=0;j<f.length;j++)f[j]=D.getInt16(k+10+j*2,true);for(let j=0,x=0,z=0;j<r.nf;j++){fx.push(f[j*2]-x);fz.push(f[j*2+1]-z);x=f[j*2];z=f[j*2+1];}
      for(let j=0,x=0,z=0,q=k+10+r.nf*4;j<r.nr;j++,q+=6){const a=D.getInt16(q,true),b=D.getInt16(q+2,true);if(j<r.nf){eave(f,r.nf,j,all[k+4],e);vx.push(a-e[0]);vz.push(b-e[1]);}else{vx.push(a-x);vz.push(b-z);}x=a;z=b;vy.push(D.getUint16(q+4,true));}
      for(let q=k+10+r.nf*4+r.nr*6;q<k+r.n;q++)tri.push(all[q]);}
    const words=a=>{const z=a.map(v=>{const s=v<<16>>16;return((s<<1)^(s>>31))&65535;});return[Buffer.from(z.map(v=>v&255)),Buffer.from(z.map(v=>v>>8))];};
    const head=Buffer.alloc(4);head.writeUInt32LE(L.length);const raw=Buffer.concat([head,...col.flatMap((c,i)=>i>2&&i<9||i===14?[Buffer.from(c)]:words(c))]);
    const got=unpackBuildings(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)),want=Buffer.concat(L.map(r=>all.subarray(r.k,r.k+r.n)));
    if(!want.equals(Buffer.from(got.buf))||L.some((r,i)=>got.ids[i]!==r.id))throw Error('buildings do not unpack to what went in');
    const z=zlib.gzipSync(raw,{level:9});fs.writeFileSync(`${assets}/buildings${part}.bin`,z);console.log(`buildings${part}.bin`,L.length,'houses',z.length,'bytes');});
}
