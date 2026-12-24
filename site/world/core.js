// Shared frame, uniforms, atmosphere and height queries. Metres; x east, z south, y up.
import * as THREE from 'three';import {gunzip,unpackHeights} from './unpack.js';
export const EX=18432, EZ=13824, clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t, ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
export const rng=s=>()=>(s=s*16807%2147483647)/2147483647;
const V=(x,y,z)=>({value:new THREE.Vector3(x,y,z)});
export const state={u:0,fx:1,fz:0,x:1e9,z:1e9}; // progress through the current stop
export const G={uT:{value:0},uSun:V(0,1,0),uSunC:V(1,1,1),uTop:V(.1,.3,.8),uHor:V(.7,.8,.9),uAmb:V(.4,.5,.7),uGnd:V(.1,.1,.08),uHaze:{value:1/16000},uNight:{value:0},uEye:V(0,0,0),uWet:{value:0},
  uGround:{value:null},uGN:{value:null},uCoast:{value:null},uH:{value:null},uPH0:{value:null},uPH1:{value:null},uPN0:{value:null},uPN1:{value:null},uPR0:{value:null},uPR1:{value:null},uPC:{value:new THREE.Vector4(1e9,1e9,1e9,1e9)},uHole:{value:new THREE.Vector4(1e9,0,1e9,0)},uPad:{value:new THREE.Vector4(1e9,1e9,1,0)},uYard:{value:new THREE.Vector4(1e9,1e9,1,0)}};
export const ATMOS=`uniform vec3 uSun,uSunC,uTop,uHor,uAmb,uGnd,uEye;uniform float uHaze,uNight,uT;
vec3 skyCol(vec3 v){float h=max(v.y,0.);vec3 c=mix(uHor,uTop,1.-exp(-h*5.2));float s=max(dot(v,uSun),0.);return c+uSunC*(pow(s,4.)*.05+pow(s,24.)*.10+pow(s,180.)*.22)*(1.-.75*uNight);}
vec3 atmos(vec3 c,vec3 e,vec3 v,float d){float k=1./1500.,y=abs(v.y)<1e-3?1e-3:v.y;float t=uHaze*exp(-max(e.y,0.)*k)*(1.-exp(-d*y*k))/(y*k);return mix(c,skyCol(normalize(vec3(v.x,.045,v.z))),1.-exp(-t));}`;
export const NOISE=`float h21(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
export const HEIGHT=`uniform sampler2D uH,uCoast,uPH0,uPH1;uniform vec4 uPC;
float fb(sampler2D t,vec2 u){vec2 i=floor(u),f=u-i;ivec2 a=ivec2(i),m=textureSize(t,0)-1;return mix(mix(texelFetch(t,clamp(a,ivec2(0),m),0).r,texelFetch(t,clamp(a+ivec2(1,0),ivec2(0),m),0).r,f.x),mix(texelFetch(t,clamp(a+ivec2(0,1),ivec2(0),m),0).r,texelFetch(t,clamp(a+1,ivec2(0),m),0).r,f.x),f.y);}
float shore(vec2 p){float e=(texture2D(uCoast,(p+vec2(18432.,13824.))/vec2(36864.,27648.)).r*255.-128.)/127.;return sign(e)*e*e*400.;}
float ground(vec2 p){vec2 a=p-uPC.xy+512.,b=p-uPC.zw+512.;if(min(min(a.x,a.y),min(1023.-a.x,1023.-a.y))>3.)return fb(uPH0,a);if(min(min(b.x,b.y),min(1023.-b.x,1023.-b.y))>3.)return fb(uPH1,b);
 float d=shore(p),h=fb(uH,(p+vec2(18432.,13824.))/vec2(36864.,27648.)*vec2(2048.,1536.)-.5);return d>-3.?mix(-2.2,max(h,1.5),smoothstep(-3.,9.,d)):max(-14.,-2.2+(d+3.)*.12);}`;
// our own aerial perspective replaces three's fog everywhere
THREE.ShaderChunk.fog_pars_vertex='varying vec3 vFogV;';THREE.ShaderChunk.fog_vertex='vFogV=mvPosition.xyz;';
THREE.ShaderChunk.fog_pars_fragment='varying vec3 vFogV;\n'+ATMOS;THREE.ShaderChunk.fog_fragment='{vec3 wv=(vec4(vFogV,0.)*viewMatrix).xyz;float fd=length(wv);gl_FragColor.rgb=atmos(gl_FragColor.rgb,cameraPosition,wv/fd,fd);}';
export const fx=(m,edit)=>{m.fog=true;m.onBeforeCompile=s=>{Object.assign(s.uniforms,G,m.userData.u||{});edit?.(s);};m.customProgramCacheKey=()=>(edit?edit.toString().length+edit.toString().slice(0,400):'fx')+(m.userData.key||'');return m;};
export const rep=(s,k,...p)=>{for(let i=0;i<p.length;i+=2){if(!s[k].includes(p[i]))console.error('shader hook missing',p[i]);s[k]=s[k].replace(p[i],p[i+1]);}};
// ---------- memory ----------
// Safari on a phone closes a page that holds too much, so phones get smaller pictures, and no copy of anything stays
// on this side once the card has it. What that costs: a lost WebGL context cannot be refilled, the page has to reload.
export const LEAN=typeof window!=='undefined'&&(Math.min(innerWidth,innerHeight)<560||matchMedia('(pointer:coarse)').matches);
// half the size, before the full picture ever reaches the card
export async function shrink(b,w=b.width>>1,h=b.height>>1){let s=await createImageBitmap(b,{resizeWidth:w,resizeHeight:h,resizeQuality:'high',premultiplyAlpha:'none',colorSpaceConversion:'none'});
  if(s.width!==w){s.close?.();const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(b,0,0,w,h);s=c;}b.close?.();return s;}
// the same for raw RGBA pixels
export const halve=(a,w,h)=>{const o=new Uint8Array(w*h);for(let j=0;j<h/2;j++)for(let i=0;i<w/2;i++){const k=(j*w+i)*8,q=(j*w/2+i)*4;for(let c=0;c<4;c++)o[q+c]=(a[k+c]+a[k+4+c]+a[k+w*4+c]+a[k+w*4+4+c]+2)>>2;}return o;};
// lets go of a texture's picture (bitmap, canvas or array) as soon as it has been uploaded. Textures that share a picture
// share it on the card too when they are sampled alike; one of each kind has to go up before the picture can go.
const waiting=new WeakMap();
export function shed(t){if(globalThis.keepPictures)return t; // a test that reads them back asks for this
  const src=t.source,kind=[t.wrapS,t.wrapT,t.magFilter,t.minFilter,t.anisotropy,t.colorSpace,t.flipY,t.format,t.type].join();let w=waiting.get(src);if(!w)waiting.set(src,w=new Set());w.add(kind);
  t.onUpdate=()=>{t.onUpdate=null;w.delete(kind);const d=src.data;if(w.size||!d)return;if(d.close)d.close();else if(d.getContext)d.width=d.height=0;else if(d.data)d.data=null;};return t;}
// the same for a mesh that will never be changed: its arrays go once they are buffers. Bounds are taken first
const free=function(){this.array=null;};
export function freeze(o){const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();if(!g.boundingBox)g.computeBoundingBox();for(const k in g.attributes)(g.attributes[k].data||g.attributes[k]).onUpload(free);g.index?.onUpload(free);}
// ?debug: a line on screen saying what the card has been given, for trying the game on a real phone. The last line is
// kept, so that after Safari has closed and reloaded the page it can still be read. Counts from the calls, not the card
export function meter(R,now){
  const gl=R.getContext(),BPP={0x8058:4,0x8C43:4,0x881A:8,0x8814:16,0x8229:1,0x822D:2,0x822E:4,0x8D88:8,0x8C3A:4,0x81A6:4,0x88F0:4},size=new Map(),sum=[0,0,0],bound={};let unit=0,vao=null,rb=null,lost=0;
  const put=(o,k,n)=>{if(!o)return;const was=size.get(o);if(was)sum[was[0]]-=was[1];size.set(o,[k,n]);sum[k]+=n;},drop=o=>{const was=size.get(o);if(was){sum[was[0]]-=was[1];size.delete(o);}};
  const hook=(n,f)=>{const o=gl[n];gl[n]=(...a)=>{const r=o.apply(gl,a);f(...a);return r;};};
  hook('activeTexture',u=>unit=u);hook('bindTexture',(t,x)=>bound[unit+':'+t]=x);const tx=t=>bound[unit+':'+(t>=0x8515&&t<=0x851A?0x8513:t)];
  const chain=(n,w,h,f)=>{let s=0;for(let i=0;i<n;i++)s+=Math.max(1,w>>i)*Math.max(1,h>>i);return s*(BPP[f]||4);};
  hook('texStorage2D',(t,n,f,w,h)=>put(tx(t),0,chain(n,w,h,f)*(t===0x8513?6:1)));hook('texStorage3D',(t,n,f,w,h,d)=>put(tx(t),0,chain(n,w,h,f)*d));
  hook('deleteTexture',drop);hook('bindVertexArray',v=>vao=v);const index=new Map();hook('bindBuffer',(t,b)=>{if(t===0x8893)index.set(vao,b);else bound[t]=b;});
  hook('bufferData',(t,d,u,off,len)=>put(t===0x8893?index.get(vao):bound[t],1,typeof d==='number'?d:len?len*(d.BYTES_PER_ELEMENT||1):d?.byteLength||0));hook('deleteBuffer',drop);
  hook('bindRenderbuffer',(t,r)=>rb=r);hook('renderbufferStorage',(t,f,w,h)=>put(rb,2,w*h*(BPP[f]||4)));hook('renderbufferStorageMultisample',(t,s,f,w,h)=>put(rb,2,w*h*(BPP[f]||4)*Math.max(1,s)));hook('deleteRenderbuffer',drop);
  const el=document.createElement('pre');el.id='meter';el.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:99;margin:0;padding:2px 6px;background:#000c;color:#fff;font:11px/1.35 monospace;white-space:pre-wrap;pointer-events:none';document.body.append(el);
  let before='';try{before=localStorage.getItem('meter')||'';}catch{}
  R.domElement.addEventListener('webglcontextlost',()=>lost++);const t0=Date.now(),mb=n=>Math.round(n/1048576);
  setInterval(()=>{let s;try{const n=now();s=`place ${n.zone} tier ${n.tier} ${R.domElement.width}x${R.domElement.height} tex ${mb(sum[0])} buf ${mb(sum[1])} rb ${mb(sum[2])} MB lost ${lost} ${Math.round((Date.now()-t0)/1000)}s`;}catch{return;}
    el.textContent=(before?'last visit: '+before+'\n':'')+s;try{localStorage.setItem('meter',s);}catch{}},1000);
}
// ---------- work between frames ----------
// Long jobs call breathe() often. While someone is playing they get a sliver of time after each frame, never a whole one.
export const Q={live:false,wait:[],t0:0,log:null};
export const breathe=async f=>{const d=performance.now()-Q.t0;if(Q.log&&d>5)Q.log.push([+d.toFixed(1),(Error().stack||'').split('\n')[2]?.trim().replace(/.*world./,'')]);if(!f&&d<(Q.live?2.2:12))return;await new Promise(r=>Q.live?Q.wait.push(r):setTimeout(r));Q.t0=performance.now();};
export const pump=()=>{const r=Q.wait.shift();if(r){Q.t0=performance.now();r();}};
// ---------- worker ----------
const W=new Worker(new URL('./worker.js',import.meta.url));let id=0;const wait={};W.onmessage=({data:d})=>{const[r,j]=wait[d.id];delete wait[d.id];d.err?j(Error(d.err)):r(d)};W.onerror=e=>{for(const k in wait)wait[k][1](Error(e.message||'worker'))};
export const work=(m,t=[])=>new Promise((r,j)=>{m.id=++id;wait[id]=[r,j];W.postMessage(m,t)});
// ---------- data ----------
const A=new URL('../assets/',import.meta.url).href;export const asset=n=>A+n;
// While the title screen waits, files report their bytes as they come in, so the percentage also moves inside a big one.
const gate=globalThis.gate,counted=async r=>{const all=[],rd=r.body.getReader();let n=0;for(;;){const{done,value}=await rd.read();if(done)break;all.push(value);gate.got(r.url,n+=value.length);}return new Response(new Blob(all));};
export const get=async(n,t='json')=>{// a server that never answers counts as no answer, so that whoever waits can try again
  const stop=new AbortController(),late=setTimeout(()=>stop.abort(),45000),r=await fetch(A+n,{signal:stop.signal}).finally(()=>clearTimeout(late));if(!r.ok)throw Error(n+' '+r.status);const q=gate&&!gate.ready&&r.body?await counted(r):r;// not r.blob(): Chrome fails it ("Failed to fetch") when the preload it came from is still arriving
  return t==='blob'?new Blob([await q.arrayBuffer()],{type:r.headers.get('content-type')||''}):q[t]();};
const pixels=async n=>{const b=await createImageBitmap(await get(n,'blob'),{colorSpaceConversion:'none',premultiplyAlpha:'none'});const c=document.createElement('canvas');c.width=b.width;c.height=b.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(b,0,0);const d=x.getImageData(0,0,b.width,b.height);b.close();c.width=c.height=0;return d;};
// what is made once and used by several places: a place that leaves must not throw it away, nor empty its arrays
export function keep(x){const seen=new Set(),go=o=>{if(!o||typeof o!=='object'||ArrayBuffer.isView(o)||seen.has(o))return;seen.add(o);if(o.isBufferGeometry||o.isTexture)o.userData.keep=true;
  else if(o.isMaterial){for(const k in o)if(o[k]?.isTexture)go(o[k]);}else if(o.isObject3D)o.traverse(c=>{go(c.geometry);[].concat(c.material||[]).forEach(go);});else Object.values(o).forEach(go);};go(x);return x;}
const pictures=new Map();
export const tex=(n,o={})=>{const key=n+JSON.stringify(o);let p=pictures.get(key);if(!p)pictures.set(key,p=(async()=>{let b=await createImageBitmap(await get(n,'blob'),{colorSpaceConversion:'none',premultiplyAlpha:'none',imageOrientation:o.flip===false?'none':'flipY'});if(LEAN&&b.width>=(o.srgb?1024:512)){const k=o.srgb||b.width<1024?2:4;b=await shrink(b,b.width/k,b.height/k);/* maps that only shape the light go to a quarter */}const t=new THREE.Texture(b);t.flipY=false;t.wrapS=t.wrapT=o.clamp?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;t.colorSpace=o.srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=o.an??8;t.needsUpdate=true;t.userData.keep=true;return shed(t);})());p.catch(()=>pictures.delete(key));return p;};
export const HW=2048,HH=1536,CW=4096,CH=3072;let H,C;const SHORE=new Float32Array(256).map((_,v)=>{const e=(v-128)/127;return Math.sign(e)*e*e*400;});export const patches=[null,null];
const cu=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
export const shoreAt=(x,z)=>{const u=(x+EX)/(2*EX)*CW-.5,v=(z+EZ)/(2*EZ)*CH-.5,i=clamp(Math.floor(u),0,CW-2),j=clamp(Math.floor(v),0,CH-2),a=u-i,b=v-j,k=j*CW+i;return mix(mix(SHORE[C[k]],SHORE[C[k+1]],a),mix(SHORE[C[k+CW]],SHORE[C[k+CW+1]],a),b)};
const wide=(x,z)=>{const u=(x+EX)/(2*EX)*HW-.5,v=(z+EZ)/(2*EZ)*HH-.5,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,g=(p,q)=>H[clamp(q,0,HH-1)*HW+clamp(p,0,HW-1)]/50;const r=q=>cu(g(i-1,q),g(i,q),g(i+1,q),g(i+2,q),a);const d=shoreAt(x,z);return d>-3?mix(-2.2,Math.max(cu(r(j-1),r(j),r(j+1),r(j+2),b),1.5),ss(-3,9,d)):Math.max(-14,-2.2+(d+3)*.12)};
export const groundAt=(x,z)=>{for(const p of patches)if(p){const u=x-p.x+512,v=z-p.z+512;if(u>3&&v>3&&u<1020&&v<1020){const i=u|0,j=v|0,a=u-i,b=v-j,k=j*1024+i,h=p.h;return mix(mix(h[k],h[k+1],a),mix(h[k+1024],h[k+1025],a),b);}}return wide(x,z)};
export const roadAt=(x,z)=>{for(const p of patches)if(p){const u=Math.round(x-p.x+512),v=Math.round(z-p.z+512);if(u>=0&&v>=0&&u<1024&&v<1024)return p.r[v*1024+u]/256;}return 1e6};
let GPU;
export async function loadIsland(R){GPU=R;
  const[hp,cp,cv,wasm,gr]=await Promise.all([get('height.bin','arrayBuffer').then(gunzip),pixels('coast.webp'),pixels('cover.webp'),fetch(new URL('./island.wasm',import.meta.url)).then(r=>r.arrayBuffer()),tex('ground.webp',{srgb:1,clamp:1,flip:false,an:16})]);
  const hv=H=unpackHeights(hp,HW,HH);
  // half floats on the card: the far terrain is within a quarter of a metre, and every stop has its own exact patch
  const half=new Uint16Array(HW*HH),F=new Float32Array(1),U=new Uint32Array(F.buffer);for(let i=0;i<half.length;i++)if(hv[i]){F[0]=hv[i]/50;half[i]=(U[0]+4096>>>13)-114688;}
  const c8=C=new Uint8Array(CW*CH);for(let i=0;i<c8.length;i++)c8[i]=cp.data[i*4];
  const f=shed(new THREE.DataTexture(half,HW,HH,THREE.RedFormat,THREE.HalfFloatType));f.needsUpdate=true;G.uH.value=f;
  let sea=c8,sw=CW,sh=CH;if(LEAN){sw/=2;sh/=2;sea=new Uint8Array(sw*sh);for(let j=0;j<sh;j++)for(let i=0;i<sw;i++){const k=j*2*CW+i*2;sea[j*sw+i]=(c8[k]+c8[k+1]+c8[k+CW]+c8[k+CW+1]+2)>>2;}}
  const c=new THREE.DataTexture(sea,sw,sh,THREE.RedFormat);c.minFilter=c.magFilter=THREE.LinearFilter;c.unpackAlignment=1;c.needsUpdate=true;G.uCoast.value=c;
  const n=new Uint8Array(HW*HH*4),wood=new Uint8Array(HW*HH),town=new Uint8Array(HW*HH);for(let j=0;j<HH;j++)for(let i=0;i<HW;i++){const k=j*HW+i,x=(hv[j*HW+Math.min(HW-1,i+1)]-hv[j*HW+Math.max(0,i-1)])/50,z=(hv[Math.min(HH-1,j+1)*HW+i]-hv[Math.max(0,j-1)*HW+i])/50,l=1/Math.hypot(x,36,z);n[k*4]=(-x*l*.5+.5)*255;n[k*4+1]=(-z*l*.5+.5)*255;n[k*4+2]=wood[k]=cv.data[k*4];n[k*4+3]=town[k]=cv.data[k*4+1];}
  const nt=shed(LEAN?new THREE.DataTexture(halve(n,HW,HH),HW/2,HH/2,THREE.RGBAFormat):new THREE.DataTexture(n,HW,HH,THREE.RGBAFormat));nt.minFilter=THREE.LinearMipmapLinearFilter;nt.magFilter=THREE.LinearFilter;nt.generateMipmaps=true;nt.anisotropy=8;nt.needsUpdate=true;G.uGN.value=nt;G.uGround.value=gr;
  coverMaps=[wood,town];
  EMPTY=[new THREE.DataTexture(new Float32Array([0]),1,1,THREE.RedFormat,THREE.FloatType),new THREE.DataTexture(new Uint8Array([128,128,0,0]),1,1),new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1)];for(const e of EMPTY)e.needsUpdate=true;[G.uPH0.value,G.uPN0.value,G.uPR0.value]=[G.uPH1.value,G.uPN1.value,G.uPR1.value]=EMPTY;
  const hc=hv.slice(),cc=c8.slice();await work({op:'init',wasm,h:hc,hw:HW,hh:HH,c:cc,cw:CW,ch:CH,shore:SHORE},[hc.buffer,cc.buffer]);
}
// kept outside loadIsland: a function made inside it would hold on to every picture it read
let coverMaps,EMPTY;
export const coverAt=(x,z,k=0)=>{const i=clamp(((x+EX)/(2*EX)*HW)|0,0,HW-1),j=clamp(((z+EZ)/(2*EZ)*HH)|0,0,HH-1);return coverMaps[k][j*HW+i]/255};
export async function buildPatch(slot,x,z,segs){
  const d=await work({op:'patch',cx:x,cz:z,n:1024,segs},[segs.buffer]),h=d.h,w=LEAN?512:1024,n=LEAN?halve(d.nm,1024,1024):d.nm;await breathe(1); // normals and verges at 2 m on a phone
  const f=shed(new THREE.DataTexture(h,1024,1024,THREE.RedFormat,THREE.FloatType));f.needsUpdate=true;const t=shed(new THREE.DataTexture(n,w,w));t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;
  const q=new THREE.DataTexture(d.a,1024,1024);q.minFilter=THREE.LinearMipmapLinearFilter;q.magFilter=THREE.LinearFilter;q.generateMipmaps=true;q.anisotropy=8;q.needsUpdate=true;// one upload per frame
  for(const u of[f,t,q]){GPU.initTexture(u);await breathe(1);}// a texture thrown away while a shader still points at it comes straight back, so the uniforms let go first
  const p={x,z,h,r:d.r,a:d.a,f,t,q,dispose(){for(const i of[0,1])if(G['uPH'+i].value===f){G['uPH'+i].value=EMPTY[0];G['uPN'+i].value=EMPTY[1];G['uPR'+i].value=EMPTY[2];}f.dispose();t.dispose();q.dispose();p.h=p.r=p.a=null;}};return p;
}
export const usePatch=(slot,p)=>{patches[slot]=p;const v=G.uPC.value;if(slot){v.z=p?.x??1e9;v.w=p?.z??1e9;}else{v.x=p?.x??1e9;v.y=p?.z??1e9;}if(p){G['uPH'+slot].value=p.f;G['uPN'+slot].value=p.t;G['uPR'+slot].value=p.q;}};
