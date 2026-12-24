// Cows walk, they never glide: they move only where they face, and their legs count the metres. usage: cows.mjs [pictures]
import {open,jump} from './lib.mjs';const pics=process.argv[2],{g,shot,wait,done}=await open({w:960,h:600,limit:58});let bad=0;const say=(ok,...m)=>{if(!ok)bad=1;console.log(ok?'PASS':'FAIL',...m);};
// ---------- the herd on the road, honked at ----------
await jump(g,5);await wait(500);
const road=await g.evaluate(()=>{__game.pause(true);const d=__game.dbg,st=d.slots[d.find(5)],M=st.data.cume,tick=st.ticks,o={n:0,side:0,still:0,jump:0,cleared:0,slow:0};let t=0;const herd=dt=>{t+=dt;for(const f of tick)f(t,dt);};M.held=true;M.live=true;M.walk=.9;M.q.ds=170;M.q.l=0;
  const prev=new Map();for(let i=0;i<60*9;i++){if(i===60||i===240)for(const w of M.cows)if(Math.abs(w.l)<3){const s=Math.sign(w.l)||1;w.to=Math.max(-3.6,Math.min(3.6,s*2.9));w.aside=4;w.t0=t;w.ok=0;}
    herd(1/60);for(const w of M.cows){const p=prev.get(w);if(p){const dx=w.x-p[0],dz=w.z-p[1],m=Math.hypot(dx,dz);if(m>.004){o.n++;o.side=Math.max(o.side,Math.abs(-dx*Math.sin(w.h)+dz*Math.cos(w.h))/m*(m>.012?1:.3));const legs=Math.abs(w.ph-p[2])/(Math.PI*2)*1.55*w.size;o.still=Math.max(o.still,m-legs);}o.jump=Math.max(o.jump,m);}prev.set(w,[w.x,w.z,w.ph]);if(w.t0!==undefined&&!w.ok&&Math.abs(w.l-w.to)<.6){w.ok=1;o.cleared++;o.slow=Math.max(o.slow,t-w.t0);}}}
  M.held=M.live=false;__game.pause(false);return o;});
say(road.n>2000&&road.side<.12&&road.still<.01&&road.jump<.13,'on the road',JSON.stringify(road));
// ---------- cows in a field, with the truck coming ----------
await jump(g,5);const field=await g.evaluate(()=>{__game.pause(true);const d=__game.dbg,D=d.D,c=d.c,st=d.slots[d.find(5)],eye=d.cam.position.clone(),H=st.herd().filter(b=>b!==st.data.bull),o={cows:0,moved:0,n:0,side:0,jump:0,most:0};let t=0;
  for(const b of H.slice(0,9)){o.cows++;const x0=b.position.x,z0=b.position.z,a=o.cows*1.7;D.put(st.s0-60);Object.assign(c,{x:x0-Math.cos(a)*16+Math.sin(a)*.8,z:z0-Math.sin(a)*16-Math.cos(a)*.8,h:a,v:10});if(D.inside())continue;let p=null;
    for(let i=0;i<60*5;i++){D.step(1/60,{go:i<90?.5:0,steer:0,assist:false});t+=1/60;eye.set(c.x-8,c.y+3,c.z);d.life.update(1/60,t,eye,c,d.slots,true);const q=[b.position.x,b.position.z,Math.PI/2-b.rotation.y];if(p){const dx=q[0]-p[0],dz=q[1]-p[1],m=Math.hypot(dx,dz);if(m>.004){o.n++;o.side=Math.max(o.side,Math.abs(-dx*Math.sin(q[2])+dz*Math.cos(q[2]))/m);}o.jump=Math.max(o.jump,m);}p=q;}
    const far=Math.hypot(b.position.x-x0,b.position.z-z0);if(far>.8)o.moved++;o.most=Math.max(o.most,far);}
  D.put(st.s0-60);__game.pause(false);return o;});
say(field.n>200&&field.side<.12&&field.jump<.08&&field.moved>field.cows*.5,'in a field',JSON.stringify(field));
if(pics){await jump(g,5);await g.evaluate(()=>{const d=__game.dbg;d.skip(5,'done');d.stop.reached(5);d.keys.u=1;});await g.waitForFunction(()=>__game.dbg.stop.state==='play',{timeout:9000});await g.evaluate(()=>{window.hk=setInterval(()=>__game.horn(),650);});await wait(1500);for(let i=0;i<12;i++){await shot('cow'+i);await wait(70);}}
console.log(bad?'FAIL':'PASS cows');await done(bad);
