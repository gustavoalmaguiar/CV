// Shared frame, uniforms, atmosphere and height queries. Metres; x east, z south, y up.
import * as THREE from 'three';
export const EX=18432, EZ=13824, clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t, ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
export const rng=s=>()=>(s=s*16807%2147483647)/2147483647;
const V=(x,y,z)=>({value:new THREE.Vector3(x,y,z)});
export const state={u:0,fx:1,fz:0,x:1e9,z:1e9}; // progress through the current stop
export const G={uT:{value:0},uSun:V(0,1,0),uSunC:V(1,1,1),uTop:V(.1,.3,.8),uHor:V(.7,.8,.9),uAmb:V(.4,.5,.7),uGnd:V(.1,.1,.08),uHaze:{value:1/16000},uNight:{value:0},uEye:V(0,0,0),uWet:{value:0},
  uGround:{value:null},uGN:{value:null},uCoast:{value:null},uH:{value:null},uPH0:{value:null},uPH1:{value:null},uPN0:{value:null},uPN1:{value:null},uPR0:{value:null},uPR1:{value:null},uPC:{value:new THREE.Vector4(1e9,1e9,1e9,1e9)},uHole:{value:new THREE.Vector4(1e9,0,1e9,0)}};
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
let done=0,total=0;export const progress={cb:null};const tick=()=>progress.cb?.(++done/total);
export const get=async(n,t='json')=>{total++;const r=await fetch(A+n);if(!r.ok)throw Error(n+' '+r.status);const v=await r[t]();tick();return v;};
const pixels=async n=>{const b=await createImageBitmap(await get(n,'blob'),{colorSpaceConversion:'none',premultiplyAlpha:'none'});const c=document.createElement('canvas');c.width=b.width;c.height=b.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(b,0,0);return x.getImageData(0,0,b.width,b.height);};
export const tex=async(n,o={})=>{const b=await createImageBitmap(await get(n,'blob'),{colorSpaceConversion:'none',premultiplyAlpha:'none',imageOrientation:o.flip===false?'none':'flipY'});const t=new THREE.Texture(b);t.flipY=false;t.wrapS=t.wrapT=o.clamp?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;t.colorSpace=o.srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=o.an??8;t.needsUpdate=true;return t;};
export const HW=2048,HH=1536,CW=4096,CH=3072;let H,C;export const patches=[null,null];
const cu=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
export const shoreAt=(x,z)=>{const u=(x+EX)/(2*EX)*CW-.5,v=(z+EZ)/(2*EZ)*CH-.5,i=clamp(Math.floor(u),0,CW-2),j=clamp(Math.floor(v),0,CH-2),a=u-i,b=v-j,k=j*CW+i;return mix(mix(C[k],C[k+1],a),mix(C[k+CW],C[k+CW+1],a),b)};
const wide=(x,z)=>{const u=(x+EX)/(2*EX)*HW-.5,v=(z+EZ)/(2*EZ)*HH-.5,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,g=(p,q)=>H[clamp(q,0,HH-1)*HW+clamp(p,0,HW-1)];const r=q=>cu(g(i-1,q),g(i,q),g(i+1,q),g(i+2,q),a);const d=shoreAt(x,z);return d>-3?mix(-2.2,Math.max(cu(r(j-1),r(j),r(j+1),r(j+2),b),1.5),ss(-3,9,d)):Math.max(-14,-2.2+(d+3)*.12)};
export const groundAt=(x,z)=>{for(const p of patches)if(p){const u=x-p.x+512,v=z-p.z+512;if(u>3&&v>3&&u<1020&&v<1020){const i=u|0,j=v|0,a=u-i,b=v-j,k=j*1024+i,h=p.h;return mix(mix(h[k],h[k+1],a),mix(h[k+1024],h[k+1025],a),b);}}return wide(x,z)};
export const roadAt=(x,z)=>{for(const p of patches)if(p){const u=Math.round(x-p.x+512),v=Math.round(z-p.z+512);if(u>=0&&v>=0&&u<1024&&v<1024)return p.r[v*1024+u];}return 1e6};
export let coverAt;let GPU;
export async function loadIsland(R){GPU=R;
  const[hp,cp,cv,wasm,gr]=await Promise.all([pixels('height.png'),pixels('coast.png'),pixels('cover.png'),fetch(new URL('./island.wasm',import.meta.url)).then(r=>r.arrayBuffer()),tex('ground.jpg',{srgb:1,clamp:1,flip:false,an:16})]);
  H=new Float32Array(HW*HH);for(let i=0;i<H.length;i++)H[i]=(hp.data[i*4]*256+hp.data[i*4+1])/50;
  C=new Float32Array(CW*CH);const c8=new Uint8Array(CW*CH);for(let i=0;i<C.length;i++){const v=cp.data[i*4],e=(v-128)/127;c8[i]=v;C[i]=Math.sign(e)*e*e*400;}
  const f=new THREE.DataTexture(H,HW,HH,THREE.RedFormat,THREE.FloatType);f.needsUpdate=true;G.uH.value=f;
  const c=new THREE.DataTexture(c8,CW,CH,THREE.RedFormat);c.minFilter=c.magFilter=THREE.LinearFilter;c.unpackAlignment=1;c.needsUpdate=true;G.uCoast.value=c;
  const n=new Uint8Array(HW*HH*4);for(let j=0;j<HH;j++)for(let i=0;i<HW;i++){const k=j*HW+i,x=H[j*HW+Math.min(HW-1,i+1)]-H[j*HW+Math.max(0,i-1)],z=H[Math.min(HH-1,j+1)*HW+i]-H[Math.max(0,j-1)*HW+i],l=1/Math.hypot(x,36,z);n[k*4]=(-x*l*.5+.5)*255;n[k*4+1]=(-z*l*.5+.5)*255;n[k*4+2]=cv.data[k*4];n[k*4+3]=cv.data[k*4+1];}
  const nt=new THREE.DataTexture(n,HW,HH,THREE.RGBAFormat);nt.minFilter=THREE.LinearMipmapLinearFilter;nt.magFilter=THREE.LinearFilter;nt.generateMipmaps=true;nt.anisotropy=8;nt.needsUpdate=true;G.uGN.value=nt;G.uGround.value=gr;
  coverAt=(x,z,k=0)=>{const i=clamp(((x+EX)/(2*EX)*HW)|0,0,HW-1),j=clamp(((z+EZ)/(2*EZ)*HH)|0,0,HH-1);return cv.data[(j*HW+i)*4+k]/255};
  const e=new THREE.DataTexture(new Float32Array([0]),1,1,THREE.RedFormat,THREE.FloatType);e.needsUpdate=true;G.uPH0.value=G.uPH1.value=e;const e2=new THREE.DataTexture(new Uint8Array([128,128,0,0]),1,1);e2.needsUpdate=true;G.uPN0.value=G.uPN1.value=e2;const e3=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);e3.needsUpdate=true;G.uPR0.value=G.uPR1.value=e3;
  await work({op:'init',wasm,h:H,hw:HW,hh:HH,c:C,cw:CW,ch:CH});
}
export async function buildPatch(slot,x,z,segs){
  const d=await work({op:'patch',cx:x,cz:z,n:1024,segs},[segs.buffer]),h=d.h,n=d.nm;await breathe(1);
  const f=new THREE.DataTexture(h,1024,1024,THREE.RedFormat,THREE.FloatType);f.needsUpdate=true;const t=new THREE.DataTexture(n,1024,1024);t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;
  const q=new THREE.DataTexture(d.a,1024,1024);q.minFilter=THREE.LinearMipmapLinearFilter;q.magFilter=THREE.LinearFilter;q.generateMipmaps=true;q.anisotropy=8;q.needsUpdate=true;// one upload per frame
  for(const u of[f,t,q]){GPU.initTexture(u);await breathe(1);}const p={x,z,h,r:d.r,a:d.a,f,t,q,dispose(){f.dispose();t.dispose();q.dispose();}};return p;
}
export const usePatch=(slot,p)=>{patches[slot]=p;const v=G.uPC.value;if(slot){v.z=p?.x??1e9;v.w=p?.z??1e9;}else{v.x=p?.x??1e9;v.y=p?.z??1e9;}if(p){G['uPH'+slot].value=p.f;G['uPN'+slot].value=p.t;G['uPR'+slot].value=p.q;}};
