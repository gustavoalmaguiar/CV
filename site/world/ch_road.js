// Shared by the driving challenges: the road as a table that can be read without allocating, a camera that eases in
// and out, and legs that can be moved on the animals, which have bones but no walk of their own.
import * as THREE from 'three';import {clamp,mix} from './core.js';
// metres along the road from the stop (ds) and to the right of its centre (l)
export function road(st,from,to){const n=Math.ceil(to-from)+2,a=new Float32Array(n*3);for(let i=0;i<n;i++){const[x,z,h]=st.P(from+i,0);a.set([x,z,i?a[i*3-1]+Math.atan2(Math.sin(h-a[i*3-1]),Math.cos(h-a[i*3-1])):h],i*3);}
  const at=(ds,l,o)=>{const u=clamp(ds-from,0,n-1.001),i=u|0,f=u-i,h=mix(a[i*3+2],a[i*3+5],f);o.x=mix(a[i*3],a[i*3+3],f)-Math.sin(h)*l;o.z=mix(a[i*3+1],a[i*3+4],f)+Math.cos(h)*l;o.h=h;return o;};
  // where a point is on this road; o.ds carries the last answer, so only its neighbourhood is searched
  const find=(x,z,o,span=14)=>{let best=1e18,at_=0;const lo=clamp(Math.floor(o.ds-from-span),0,n-1),hi=clamp(Math.ceil(o.ds-from+span),0,n-1);for(let i=lo;i<=hi;i++){const d=(x-a[i*3])**2+(z-a[i*3+1])**2;if(d<best){best=d;at_=i;}}const h=a[at_*3+2],dx=x-a[at_*3],dz=z-a[at_*3+1];o.ds=from+at_+dx*Math.cos(h)+dz*Math.sin(h);o.l=-dx*Math.sin(h)+dz*Math.cos(h);return o;};
  return{at,find};}
// the challenge's own view: set eye and look, then k from 0 (the chase camera) to 1
export function view(){const eye=new THREE.Vector3(),look=new THREE.Vector3(),o={eye,look,k:0,use(e,l){const k=o.k*o.k*(3-2*o.k);if(k>0){e.lerp(eye,k);l.lerp(look,k);}}};return o;}
// Bones by short name (L_Thigh, Neck1, Head...). set(name,pitch,turn): pitch swings in the animal's own plane, positive
// is backwards; turn is about the vertical. Call once the model stands as it was exported.
export function limbs(obj){const L={},q=new THREE.Quaternion(),p=new THREE.Quaternion(),r=new THREE.Quaternion();obj.updateMatrixWorld(true);obj.getWorldQuaternion(r);
  obj.traverse(b=>{if(!b.isBone)return;const name=b.name.replace(/^[a-z]+_/,'');b.parent.getWorldQuaternion(q).invert();L[name]={b,rest:b.quaternion.clone(),x:new THREE.Vector3(1,0,0).applyQuaternion(r).applyQuaternion(q),y:new THREE.Vector3(0,1,0).applyQuaternion(r).applyQuaternion(q)};});
  return{L,set(name,pitch,turn=0){const e=L[name];if(!e)return;e.b.quaternion.setFromAxisAngle(e.x,pitch).multiply(e.rest);if(turn)e.b.quaternion.premultiply(p.setFromAxisAngle(e.y,turn));},
    // a walk or a gallop: ph runs through the step, a is how far the legs reach
    gait(ph,a,gallop){const S=this.set.bind(this);for(const[leg,knee,off,bend]of[['L_Thigh','L_Calf',0,1],['R_Thigh','R_Calf',gallop?.7:Math.PI,1],['L_UpperArm','L_Forearm',gallop?3.5:Math.PI*1.5,-1],['R_UpperArm','R_Forearm',gallop?4.2:Math.PI*.5,-1]]){const s=Math.sin(ph+off),c=Math.max(0,Math.cos(ph+off));S(leg,s*a);S(knee,c*a*1.2*-bend);}}};}
