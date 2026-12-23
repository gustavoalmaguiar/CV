// Lajes: the track to the runway is open, and the plane leaves once and does not come back.
import {open,jump} from './lib.mjs';const{g,shot,wait,done}=await open({w:1100,h:700,limit:75});await jump(g,2);await wait(300);
const T=await g.evaluate(()=>{const d=__game.dbg,st=d.slots[d.find(2)];return st.data.track;});console.log('track',JSON.stringify(T));
await g.evaluate(T=>{const d=__game.dbg,c=d.c;Object.assign(c,{x:T.x,z:T.z,h:Math.atan2(T.Z-T.z,T.X-T.x),v:0});},T);await wait(200);await shot('runway_0_track');
// drive the track with physics only, steering along it like a person would
const r=await g.evaluate(T=>{const d=__game.dbg,c=d.c,h=Math.atan2(T.Z-T.z,T.X-T.x),L=Math.hypot(T.X-T.x,T.Z-T.z);let hits=0,air=0,t=0;for(;t<60;t+=1/60){const l=-(c.x-T.x)*Math.sin(h)+(c.z-T.z)*Math.cos(h),u=(c.x-T.x)*Math.cos(h)+(c.z-T.z)*Math.sin(h);if(u>L-8)break;const e=Math.atan2(Math.sin(h-c.h-l*.06),Math.cos(h-c.h-l*.06));d.D.step(1/60,{go:1,steer:Math.max(-1,Math.min(1,e*2))||.05,drift:false});if(c.bump)hits++;air+=c.air?1/60:0;}return{metres:Math.round(L),seconds:+t.toFixed(1),hits,air:+air.toFixed(1)};},T);
let bad=0;const ok=(v,t)=>{console.log(v?'PASS':'FAIL',t);bad+=!v;};ok(r.seconds<59&&!r.hits,'the track reaches the runway without touching anything '+JSON.stringify(r));
const P=()=>g.evaluate(()=>{const p=__game.dbg.slots[__game.dbg.find(2)].data.plane;return{x:p.position.x,y:p.position.y,z:p.position.z,v:p.visible};});
await g.evaluate(()=>{__game.dbg.keys.u=0;});await wait(900);const S=[];for(let i=0;i<11;i++){S.push(await P());if(i===4)await shot('runway_1_takeoff');await wait(2500);}
const far=S.map(p=>Math.hypot(p.x-S[0].x,p.z-S[0].z));console.log('metres away',far.map(v=>Math.round(v)).join(' '),'height',S.map(p=>Math.round(p.y)).join(' '));ok(far.every((v,i)=>!i||v>=far[i-1]-.1)&&far.at(-1)>far.at(-3)+20,'the plane keeps going and never comes back');ok(S.at(-1).y>S[0].y+60,'and climbs');await shot('runway_2_gone');if(bad)process.exitCode=1;await done();
