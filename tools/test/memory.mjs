// What the game holds in memory, place by place. usage: memory.mjs [phone|desktop] [laps, 3 by default]
// Every byte handed to the card is counted at the WebGL calls themselves, so "textures" and "geometry" are what was
// really allocated and not freed, not a guess from the scene. Heap and ArrayBuffers are read after a full collection,
// workers included. "page" and "gpu" are the physical footprint macOS reports for those two processes.
import {open,jump} from './lib.mjs';import {execFileSync} from 'child_process';
const phone=(process.argv[2]||'phone')!=='desktop',laps=+process.argv[3]||3;
// limits in MB, set a little above what was measured, and at every place. "grow" is the same place one lap later: the
// first lap fills the caches (the whole crowd is baked by then), so the second and third are compared
const LIMIT=phone?{heap:90,buffers:140,textures:180,geometry:140,grow:12}:{heap:100,buffers:150,textures:660,geometry:150,grow:12};
function meter(){
  const P=WebGL2RenderingContext.prototype,M=window.__gl={tex:new Map(),buf:new Map(),rb:new Map()};
  const BPP={0x8058:4,0x8C43:4,0x8051:4,0x8C41:4,0x881A:8,0x8814:16,0x8229:1,0x822B:2,0x822D:2,0x822E:4,0x822F:4,0x8230:8,0x8D88:8,0x8D7C:4,0x8231:1,0x8232:1,0x81A5:2,0x81A6:4,0x8CAC:4,0x88F0:4,0x8CAD:8,0x8C3A:4,0x8059:4,0x8056:2,0x8057:2,0x8D62:2,0x1908:4,0x1907:4,0x1903:1,0x1902:4};
  let unit=0,vao=null;const T={},B={},E=new Map();let R=null;
  const face=t=>t>=0x8515&&t<=0x851A?0x8513:t,cur=t=>T[unit+':'+face(t)];
  const hook=(n,f)=>{const o=P[n];P[n]=function(...a){const r=o.apply(this,a);f.call(this,a,r);return r;};};
  hook('activeTexture',([u])=>unit=u);hook('bindTexture',([t,x])=>T[unit+':'+t]=x);
  const put=(x,k,v)=>{if(!x)return;let m=M.tex.get(x);if(!m)M.tex.set(x,m=new Map());m.set(k,v);};
  hook('texStorage2D',([t,n,f,w,h])=>{let s=0;for(let i=0;i<n;i++)s+=Math.max(1,w>>i)*Math.max(1,h>>i);put(cur(t),'s',{bytes:s*(BPP[f]||4)*(t===0x8513?6:1),w,h,f});});
  hook('texStorage3D',([t,n,f,w,h,d])=>{let s=0;for(let i=0;i<n;i++)s+=Math.max(1,w>>i)*Math.max(1,h>>i)*(t===0x806F?Math.max(1,d>>i):d);put(cur(t),'s',{bytes:s*(BPP[f]||4),w,h,f});});
  hook('texImage2D',a=>{const[t,l,f]=a;let w,h;if(a.length>=9){w=a[3];h=a[4];}else{const s=a[5];w=s.width||s.videoWidth;h=s.height||s.videoHeight;}put(cur(t),t+':'+l,{bytes:w*h*(BPP[f]||4),w,h,f});});
  hook('texImage3D',([t,l,f,w,h,d])=>put(cur(t),t+':'+l,{bytes:w*h*d*(BPP[f]||4),w,h,f}));
  hook('generateMipmap',([t])=>{const x=cur(t),m=M.tex.get(x);if(!m||m.has('s'))return;let s=0;for(const[k,v]of m)if(k!=='mip'&&k.endsWith(':0'))s+=v.bytes;m.set('mip',{bytes:s/3});});
  hook('deleteTexture',([x])=>M.tex.delete(x));
  hook('bindVertexArray',([v])=>vao=v);hook('bindBuffer',([t,b])=>{if(t===0x8893)E.set(vao,b);else B[t]=b;});
  hook('bufferData',([t,d,u,off,len])=>{const b=t===0x8893?E.get(vao):B[t];if(b)M.buf.set(b,typeof d==='number'?d:len?len*(d.BYTES_PER_ELEMENT||1):d?.byteLength||0);});
  hook('deleteBuffer',([b])=>M.buf.delete(b));
  hook('bindRenderbuffer',([t,r])=>R=r);
  hook('renderbufferStorage',([t,f,w,h])=>R&&M.rb.set(R,w*h*(BPP[f]||4)));
  hook('renderbufferStorageMultisample',([t,s,f,w,h])=>R&&M.rb.set(R,w*h*(BPP[f]||4)*Math.max(1,s)));
  hook('deleteRenderbuffer',([r])=>M.rb.delete(r));
}
const {g,b,wait,done}=await open({w:phone?390:1280,h:phone?844:760,dpr:phone?3:2,limit:80+laps*45,init:meter,debug:false});
const cdp=await g.createCDPSession(),root=await b.target().createCDPSession();await cdp.send('HeapProfiler.enable');
const MB=v=>Math.round(v/1048576);
const foot=pid=>{try{const s=execFileSync('footprint',[String(pid)],{stdio:['ignore','pipe','ignore']}).toString(),m=s.match(/Footprint:\s*([\d.]+)\s*(KB|MB|GB)/);return m?Math.round(+m[1]*{KB:1/1024,MB:1,GB:1024}[m[2]]):0;}catch{return 0;}};
async function measure(label){
  for(let i=0;i<2;i++){await cdp.send('HeapProfiler.collectGarbage');await wait(120);}
  const h=await cdp.send('Runtime.getHeapUsage');let heap=h.usedSize,ab=h.backingStorageSize||0,wab=0;
  for(const w of g.workers()){try{const u=await w.client.send('Runtime.getHeapUsage');heap+=u.usedSize;wab+=u.backingStorageSize||0;}catch{}}
  const gl=await g.evaluate(()=>{const M=__gl;let t=0,n=0;const big=[];for(const m of M.tex.values()){let s=0,d='';for(const v of m.values()){s+=v.bytes;if(v.w&&!d)d=v.w+'x'+v.h+':'+v.f.toString(16);}t+=s;n++;big.push([s,d]);}let bu=0;for(const v of M.buf.values())bu+=v;let r=0;for(const v of M.rb.values())r+=v;big.sort((a,b)=>b[0]-a[0]);return{t,bu,r,n,big:big.slice(0,40),geo:__game.dbg.R.info.memory.geometries,tn:__game.dbg.R.info.memory.textures};});
  const info=(await root.send('SystemInfo.getProcessInfo')).processInfo,pids=t=>info.filter(p=>p.type===t).map(p=>p.id);
  const page=Math.max(0,...pids('renderer').map(foot)),gpu=Math.max(0,...pids('GPU').map(foot));
  const row={place:label,heap:MB(heap),buffers:MB(ab+wab),worker:MB(wab),textures:MB(gl.t),geometry:MB(gl.bu),renderbuffers:MB(gl.r),page,gpu,nTex:gl.n,nGeo:gl.geo};
  console.log(JSON.stringify(row));return{...row,big:gl.big};
}
await wait(1500);const rows=[await measure('title')];
if(process.env.BIG)console.log(rows[0].big.map(([s,d])=>(s/1048576).toFixed(1)+' '+d).join(' | '));
for(let lap=0;lap<laps;lap++)for(let z=0;z<9;z++){
  await jump(g,z);await g.evaluate(()=>{__game.dbg.keys.u=1});await wait(1100);await g.evaluate(()=>{__game.dbg.keys.u=0});
  // the next place loads behind this one: both are in memory, as in a real drive
  if(z<8)await g.waitForFunction(z=>__game.dbg.find(z+1)>=0,{timeout:15000},z);
  await wait(400);rows.push({...await measure(z),lap});
}
if(process.env.BIG)console.log(rows.at(-1).big.map(([s,d])=>(s/1048576).toFixed(1)+' '+d).join(' | '));
let bad=0;const P=rows.slice(1);
for(const k of['heap','buffers','textures','geometry']){const max=Math.max(...P.map(r=>r[k]));console.log(`${k.padEnd(9)} max ${String(max).padStart(4)} MB, limit ${LIMIT[k]}`);if(max>LIMIT[k]){bad++;console.log('FAIL',k,'over its limit');}}
// growth: the same place, a lap later
if(laps>1)for(const k of['heap','buffers','textures','geometry'])for(let z=0;z<9;z++){const a=P.find(r=>r.lap===(laps>2?1:0)&&r.place===z)[k],c=P.find(r=>r.lap===laps-1&&r.place===z)[k];if(c-a>LIMIT.grow){bad++;console.log(`FAIL ${k} grew at place ${z}: ${a} to ${c} MB`);}}
console.log(bad?'FAIL':'PASS','memory',phone?'phone':'desktop',`page ${P.at(-1).page} MB, gpu ${P.at(-1).gpu} MB after the last place`);await done(bad?1:0);
