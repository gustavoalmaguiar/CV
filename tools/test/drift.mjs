// The drift starts, holds, pays a boost and never spins; a clumsy player is never stuck. usage: drift.mjs [zone ...]
import {open,jump} from './lib.mjs';
const zones=process.argv.slice(2).length?process.argv.slice(2).map(Number):[0,1,2,3,4,5,6,7,8],{g,shot,wait,done}=await open({limit:58});let bad=0;const say=(ok,...m)=>{if(!ok)bad=1;console.log(ok?'PASS':'FAIL',...m);};
await jump(g,2);
// ---------- the model on its own: open ground, no walls ----------
const m=await g.evaluate(async()=>{__game.pause(true);const bus=await import('./world/bus.js'),d=__game.dbg,D=d.D,c=d.c,st=d.slots[d.find(2)],ev=[];for(const t of['drift','boost'])bus.on(t,e=>ev.push({type:t,...e}));
  const DT=1/90,deg=a=>Math.abs(a)*180/Math.PI,run=(sec,inp,each)=>{for(let i=0;i<sec*90;i++){D.step(DT,typeof inp==='function'?inp(i*DT):inp);each?.(i*DT);}};
  const start=v=>{D.enter({solid:{},s0:st.s0,map:null});D.put(st.s0-60);c.v=v;ev.length=0;};const o={};
  for(const[name,steer]of[['into',1],['straight',0],['against',-1]]){start(22);run(.3,{go:1,steer:1,drift:true,assist:false});let lo=99,hi=0;run(2.6,{go:1,steer,drift:true,assist:false},t=>{if(t>.7){lo=Math.min(lo,deg(c.slip));hi=Math.max(hi,deg(c.slip));}});const held=!!c.drift,path=c.h+c.slip,v=c.v;run(1/90,{go:1,steer:0,drift:false,assist:false});const jump=deg(c.h+c.slip-path),boost=c.boost;let top=0;run(.45,{go:1,steer:0,assist:false});const after=deg(c.slip);run(1,{go:1,steer:0,assist:false},()=>top=Math.max(top,c.v));
    const off=ev.find(e=>e.type==='drift'&&!e.on);o[name]={held,slip:[Math.round(lo),Math.round(hi)],speed:+v.toFixed(1),pathJump:+jump.toFixed(1),slipAfter:+after.toFixed(1),size:off?.size,boost:+boost.toFixed(2),top:+top.toFixed(1),boostEvents:ev.filter(e=>e.type==='boost').map(e=>(e.on?'on ':'off ')+e.why).join(', ')};}
  // the three sizes
  o.sizes=[.4,.8,1.7,2.8].map(sec=>{start(20);run(sec,{go:1,steer:1,drift:true,assist:false});run(.05,{go:1,steer:0,assist:false});return[sec,ev.find(e=>e.type==='drift'&&!e.on)?.size,+c.boost.toFixed(1)];});
  // too slow, or not turning: no drift
  start(8);run(.2,{go:0,steer:1,drift:true,assist:false});o.slow=!!c.drift;start(20);run(.5,{go:1,steer:0,drift:true,assist:false});o.noSteer=!!c.drift;
  // 300 drifts with random hands: the nose never gets far from the path
  let seed=5;const R=()=>(seed=seed*16807%2147483647)/2147483647;o.worstSlip=0;o.worstTurn=0;for(let n=0;n<300;n++){start(10+R()*25);let s=R()<.5?-1:1,drift=true;run(5,t=>{if(R()<.03)s=[-1,0,1,R()*2-1][R()*4|0];if(R()<.02)drift=!drift;return{go:R()<.9?1:-1,steer:s,drift,assist:false};},()=>{if(!c.air){o.worstSlip=Math.max(o.worstSlip,deg(c.slip));o.worstTurn=Math.max(o.worstTurn,Math.abs(c.yaw));}});}
  o.worstSlip=Math.round(o.worstSlip);o.worstTurn=+o.worstTurn.toFixed(2);D.enter(st);__game.pause(false);return o;});
for(const k of['into','straight','against']){const r=m[k];say(r.held&&r.slip[0]>=15&&r.slip[1]<=40&&r.size===3&&r.boost>1.4&&r.slipAfter<6&&r.pathJump<3&&r.top>27,'drift',k,JSON.stringify(r));}
say(JSON.stringify(m.sizes.map(s=>s[1]))==='[0,1,2,3]','boost sizes [held s, size, boost s]',JSON.stringify(m.sizes));
say(!m.slow&&!m.noSteer,'no drift when slow or going straight');say(m.worstSlip<=40&&m.worstTurn<=2.3,'300 random drifts: most slip',m.worstSlip,'deg, fastest turn',m.worstTurn,'rad/s');
// ---------- with the real keys ----------
// on the runway at Lajes, where there is room
const runway=back=>g.evaluate(back=>{const d=__game.dbg,c=d.c,{a,h,near}=d.slots[d.find(2)].data.runway;d.D.put(d.tour.stops[2]);Object.assign(c,{x:a[0]+Math.cos(h)*(near-back),z:a[1]+Math.sin(h)*(near-back),h});},back);
await jump(g,2);await runway(200);await wait(300);
const programs=await g.evaluate(()=>__game.dbg.R.info.programs.map(p=>p.id));await g.keyboard.down('ArrowUp');await wait(2300);await g.keyboard.down('ArrowRight');await g.keyboard.down('Space');await wait(900);await shot('drift_1_hold');
const k1=await g.evaluate(()=>({drift:!!__game.dbg.c.drift,v:+__game.dbg.c.v.toFixed(1),slip:Math.round(__game.dbg.c.slip*57.3)}));await g.keyboard.up('ArrowRight');await g.keyboard.down('ArrowLeft');await wait(500);await shot('drift_2_against');await g.keyboard.up('ArrowLeft');await g.keyboard.up('Space');await wait(350);await shot('drift_3_boost');
const k2=await g.evaluate(()=>({drift:!!__game.dbg.c.drift,boost:+__game.dbg.c.boost.toFixed(2),v:+__game.dbg.c.v.toFixed(1),programs:__game.dbg.R.info.programs.map(p=>[p.id,p.name,p.cacheKey.slice(0,120)])}));await g.keyboard.up('ArrowUp');
const after=k2.programs;delete k2.programs;say(k1.drift&&!k2.drift&&k2.boost>0,'keys: arrows and Space drift, letting go boosts',JSON.stringify([k1,k2]));const fresh=after.filter(p=>!programs.includes(p[0]));say(!fresh.length,'no shader built while drifting and boosting',JSON.stringify(fresh));
// a jump: fly off a lift, land, get the dip and the short boost
await runway(250);await g.evaluate(()=>{__game.dbg.c.v=22;__game.dbg.keys.u=1;});await wait(500);await g.evaluate(()=>{const c=__game.dbg.c;c.air=1;c.vy=8.5;c.y+=.3;});await wait(380);await shot('air_1_up');await g.waitForFunction(()=>!__game.dbg.c.air,{timeout:4000});await wait(70);await shot('air_2_landing');
const air=await g.evaluate(()=>({boost:+__game.dbg.c.boost.toFixed(2),why:__game.dbg.c.why,air:__game.dbg.c.air}));await g.evaluate(()=>__game.dbg.keys.u=0);say(!air.air&&air.why==='air','air time pays a boost',JSON.stringify(air));
// ---------- a clumsy player, 30 runs at every stop ----------
for(const z of zones){await jump(g,z);const r=await g.evaluate(async z=>{__game.pause(true);const d=__game.dbg,D=d.D,c=d.c,tour=d.tour,st=d.slots[d.find(z)],s0=tour.stops[z],RUN={algar:[-120,0,86],barbara:[-212,-92,-14]},rn=RUN[tour.names[z]]||[-120,0,135];D.enter(st);const start=Math.max(s0+rn[0],14),end=s0+rn[2],eye=d.cam.position.clone(),DT=1/90,o={runs:30,done:0,longest:0,backOuts:0,fades:0,drifts:0,mostSlip:0};
  for(let n=1;n<=30;n++){let seed=n*7919+z*131;const R=()=>(seed=seed*16807%2147483647)/2147483647;for(let i=0;i<4;i++)R();D.put(start);let t=0,next=0,steer=0,drift=false,go=1,at={x:c.x,z:c.z,t:0},was=0,slid=false,knocked=-9;
    for(;t<30;t+=DT){if(t>next){next=t+.1+R()*1.3;const q=R();steer=q<.45?0:q<.72?1:-1;drift=R()<.25;go=R()<.06?-1:1;if(go<0)next=t+.2+R()*.5;}
      D.step(DT,{go,steer,drift,assist:true});if((t*90|0)%2===0){eye.set(c.x-8,c.y+3,c.z);d.life.update(2*DT,t,eye,c,d.slots,true);if(d.life.stat.hit){c.v*=.9;d.life.stat.hit=0;}}
      if(c.back>0&&!was)o.backOuts++;was=c.back>0;if(c.drift&&!slid)o.drifts++;slid=!!c.drift;if(c.skid>0)knocked=t;if(!c.air&&Math.abs(t-knocked)>.4)o.mostSlip=Math.max(o.mostSlip,Math.abs(c.slip)*57.3);
      // stuck: throttle held, and never three metres from where it was
      if(go<0||Math.hypot(c.x-at.x,c.z-at.z)>3)at={x:c.x,z:c.z,t:0};else{at.t+=DT;o.longest=Math.max(o.longest,at.t);}
      // what the game does when it gives up, or the truck swims or leaves the map
      if(c.rescue||c.wet||Math.max(Math.abs(c.x-st.patch.x),Math.abs(c.z-st.patch.z))>478||st.cave&&Math.hypot(c.x-st.cave.x,c.z-st.cave.z)<7.6){if(c.rescue)o.fades++;D.put(Math.max(start,Math.min(c.s,end-20)));at={x:c.x,z:c.z,t:0};}
      if(c.s>=end-2&&c.off<6){o.done++;break;}}}
  o.longest=+o.longest.toFixed(1);o.mostSlip=Math.round(o.mostSlip);__game.pause(false);return o;},z);
  say(r.longest<=3&&r.mostSlip<=46.5,'zone',z,'clumsy',JSON.stringify(r));}
console.log(bad?'FAIL':'PASS drift');await done();
