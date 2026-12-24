// Nobody may slide: people move only the way they face, and never without taking steps. usage: gait.mjs [zone]
import {open,jump} from './lib.mjs';const z=+process.argv[2]||1,{g,wait,done}=await open({w:460,h:520,init:()=>{window.keepPictures=true;}});await jump(g,z);await wait(4000);
// slip: how far people move compared with how far their legs carry them
// and the baked walk must really move the legs
const legs=await g.evaluate(()=>{let m=0;__game.dbg.scene.traverse(q=>{const v=q.material?.userData?.u?.vat;if(!v)return;const a=v.value.image.data,n=q.material.userData.u.vn0.value;for(let i=0;i<n;i+=3){let lo=1e9,hi=-1e9;for(let f=8;f<24;f++){const z=a[(f*n+i)*4+2];lo=Math.min(lo,z);hi=Math.max(hi,z);}m=Math.max(m,(hi-lo)/8000);}});return m});
const slip=await g.evaluate(async z=>{const d=__game.dbg,s=d.slots[d.find(z)],o={n:0,worst:0,side:0};const prev=new Map();for(let i=0;i<90;i++){await new Promise(r=>requestAnimationFrame(r));for(const p of s.folk){if(p.d>100||p.st!=='calm'&&p.st!=='flee'){prev.delete(p);continue;}const q=prev.get(p);if(q){const dx=p.x-q[0],dz=p.z-q[1],m=Math.hypot(dx,dz);if(m>.002){o.n++;const s2=Math.abs(-dx*Math.sin(p.h)+dz*Math.cos(p.h))/m;o.side=Math.max(o.side,s2);if(p.v<.1)o.worst=Math.max(o.worst,m);}}prev.set(p,[p.x,p.z]);}}return o},z);
console.log(legs>.5&&slip.n>200&&slip.side<.15&&slip.worst<.01?'PASS':'FAIL','moving frames',slip.n,'most sideways',slip.side.toFixed(3),'moving without steps',slip.worst.toFixed(3),'stride',legs.toFixed(2),'m');
await done();
