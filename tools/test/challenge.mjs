// Plays one place's challenge. usage: challenge.mjs <angra|algar|porto> [perfect|random|none|skip|again|odds]
// perfect presses on the challenge's own cue(), random presses whenever, none never does. odds runs 300 random games
// without drawing them. W and H set the screen, SHOTS=1 saves pictures of the countdown, each new message and the end.
import {open,jump} from './lib.mjs';
const AT={angra:1,algar:4,porto:7},place=process.argv[2]||'angra',way=process.argv[3]||'perfect',ix=AT[place],w=+process.env.W||1280,h=+process.env.H||760,shots=!!process.env.SHOTS;
const{g,shot,wait,done}=await open({w,h,dpr:w<500?2:1,limit:way==='again'?100:80});
let bad=0;const check=(ok,what)=>{if(!ok)bad++;console.log(ok?'ok  ':'FAIL',what);};
const state=()=>g.evaluate(()=>__game.dbg.stop.state);
const until=async(f,sec=20)=>{const t=Date.now();while(Date.now()-t<sec*1000){if(await f())return true;await wait(60);}return false;};
const is=s=>until(async()=>await state()===s,45);
// what a challenge may move and must put back
const scene=()=>g.evaluate(ix=>{const d=__game.dbg,st=d.slots[d.find(ix)];if(!st)return'null';const q=st.data,c=d.c,r=v=>+v.toFixed(2);return JSON.stringify({truck:[r(c.x),r(c.z),r(c.h)],net:q.net?.visible,ball:q.loopBall?.visible,hook:q.crane?.hang.visible,digger:q.digger&&[r(q.digger.position.x),r(q.digger.position.z),r(q.digger.rotation.y)],props:st.g.children.filter(o=>o.type==='Group'&&o.visible).length});},ix);
await g.evaluate(async place=>{const{CHALLENGES}=await import('/world/challenge.js'),{on}=await import('/world/bus.js'),ch=CHALLENGES[place],end=ch.end,press=ch.press;window.__ch=ch;window.__log={ends:0,presses:0,result:null,medal:0};
  ch.end=()=>{const r=end();__log.ends++;__log.result=r;return r;};ch.press=()=>{__log.presses++;press();};on('stamp',d=>__log.medal=d.medal);},place);
await jump(g,ix);await wait(900);
const tap=()=>g.evaluate(()=>{dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}));dispatchEvent(new KeyboardEvent('keyup',{code:'Space'}));});
const arrive=async()=>{await g.evaluate(ix=>{__game.dbg.toStory(ix);},ix);await until(async()=>await g.evaluate(ix=>ix>7||__game.dbg.find(ix+1)>=0,ix),12);await wait(900);};
// the second light
const start=()=>g.evaluate(ix=>{__game.dbg.stop.reached(ix);},ix),over=()=>until(async()=>!['count','play'].includes(await state()),12);
const programs=()=>g.evaluate(()=>__game.dbg.R.info.programs.map(p=>p.id));
const names=ids=>g.evaluate(ids=>__game.dbg.R.info.programs.filter(p=>ids.includes(p.id)).map(p=>p.name+' '+p.cacheKey.slice(0,60)).join(' | '),ids);
const bot=way=>g.evaluate(way=>{clearInterval(window.__bot);cancelAnimationFrame(window.__raf);const go=()=>{dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}));dispatchEvent(new KeyboardEvent('keyup',{code:'Space'}));};
  if(way==='perfect'){let last=0;const f=t=>{window.__raf=requestAnimationFrame(f);if(__game.dbg.stop.state==='play'&&t-last>400&&__ch.cue()){last=t;go();}};window.__raf=requestAnimationFrame(f);}
  if(way==='random'){const f=()=>{if(__game.dbg.stop.state==='play')go();window.__bot=setTimeout(f,250+Math.random()*1350);};f();}},way);
// one game from the second light to its end. Returns seconds on the clock
async function play(how,tag){
  await arrive();const before=await scene();await start();check(await is('count'),'the countdown starts');const p0=await programs();await bot(how);
  if(shots){await wait(500);await shot(`${tag}_count`);}check(await is('play'),'play starts');const t0=Date.now(),draws=[];let note='',n=0,mid=false;
  while(await state()==='play'){const m=await g.evaluate(()=>[document.querySelector('#trial p').textContent,__game.info().calls]);draws.push(m[1]);
    if(shots&&m[0]&&m[0]!==note&&n<9){await wait(120);await shot(`${tag}_msg${++n}`);console.log('    msg',n,m[0]);}note=m[0];if(shots&&!mid&&Date.now()-t0>5200){mid=true;await shot(`${tag}_mid`);}await wait(90);}
  const secs=(Date.now()-t0)/1000,p1=await programs();if(shots)await shot(`${tag}_stamp`);
  check(p1.every(i=>p0.includes(i)),`no shader built during play (${p0.length} programs, ${p1.filter(i=>!p0.includes(i)).length} new) ${p1.some(i=>!p0.includes(i))?await names(p1.filter(i=>!p0.includes(i))):''}`);
  console.log('    most draw calls in play',Math.max(0,...draws));return{secs,before};
}
const result=()=>g.evaluate(()=>__log);
if(way==='perfect'||way==='random'||way==='none'){
  const{secs,before}=await play(way,`${place}_${way}${w<500?'_phone':''}`);const r=await result(),limit=await g.evaluate(()=>__ch.seconds);
  console.log('    result',way,'points',r.result.points,'medal',r.result.medal,'presses',r.presses,'seconds',secs.toFixed(1),'of',limit);
  check(secs<=limit+1.2,'ends by its own clock');check(r.ends===1,'end() called once');
  if(way==='perfect'){check(r.result.medal===3,'a perfect game is gold');check(secs>=12&&secs<=30,'between 12 and 30 seconds of play');}
  if(way==='none'){check(r.result.medal===0&&r.result.points===0,'no presses: no medal, no points');check(secs<9,'flown on a few seconds in: '+secs.toFixed(1));}
  if(way==='random')check([0,2,3].includes(r.result.medal),'medal is 0, 2 or 3');
  if(await state()==='stamp'&&shots){await wait(1800);await shot(`${place}_${way}${w<500?'_phone':''}_end`);}
  check(await until(async()=>await state()===null,8),'the stamp ends');await wait(150);if(ix<8){const after=await scene();console.log('    after',after);const b=JSON.parse(before),a=JSON.parse(after)||b;/* null: already unloaded */check(await g.evaluate(ix=>{const i=__game.info();return i.mode==='fly'||i.zone!==ix;},ix),'flies on after the stamp');
    delete a.truck;delete b.truck;check(JSON.stringify(a)===JSON.stringify(b),'the place is left as it was');}
}
if(way==='skip'){
  for(const when of['count','early','late']){
    await jump(g,ix);await wait(1200);await arrive();const before=await scene();await start();await is('count');
    if(when==='count')await wait(400);else{await is('play');await bot(when==='late'?'perfect':'none');await wait(when==='late'?7000:250);await bot('none');}
    await g.click('#skip');check(await over(),`skip (${when}) ends it`);if(shots){await wait(1400);await shot(`${place}_skip_${when}`);}
    // hold the flight back, to look at the place as the challenge left it
    await g.evaluate(()=>{const s=__game.dbg.stop,go=__game.go;window.__z=__game.info().zone;});check(await until(async()=>await state()===null,6),'and on');
    const after=await scene();const a=JSON.parse(after),b=JSON.parse(before);if(a.truck)check(Math.hypot(a.truck[0]-b.truck[0],a.truck[1]-b.truck[1])<8,`truck back on the road (${when}) ${a.truck} was ${b.truck}`);delete a.truck;delete b.truck;check(JSON.stringify(a)===JSON.stringify(b),`scene as it was (${when}) ${JSON.stringify(a)}`);
  }
  const r=await result();check(r.ends===3,'end() called once each time: '+r.ends);
}
if(way==='again'){
  // once, skipped
  await arrive();await start();await is('count');await g.evaluate(()=>__game.dbg.stop.skip());await is(null);
  check(await until(async()=>await g.evaluate(ix=>__game.info().mode==='drive'&&__game.info().zone===ix+1,ix),25),'flown on to the next place');
  // the finale, the short way: the last place has no challenge here, so stamp it and go back
  await jump(g,8);await wait(600);await g.evaluate(()=>{const s=__game.dbg.stop;s.reached(8);});await wait(400);await g.evaluate(()=>{const s=__game.dbg.stop;if(s.state)s.skip();});
  check(await until(async()=>await g.evaluate(()=>__game.info().mode)==='end',20),'the finale');
  await g.evaluate(ix=>__game.go(ix),ix);check(await until(async()=>await g.evaluate(ix=>__game.info().mode==='drive'&&__game.info().zone===ix,ix),25),'back at the place from the finale');await wait(1500);
  await play('perfect',place+'_again');const r=await result();console.log('    again points',r.result.points,'medal',r.medal);check(r.ends===2&&r.result.points>0&&r.medal===3,'plays again from the finale, to gold');
}
if(way==='odds'){
  const out=await g.evaluate(ix=>{const d=__game.dbg,st=d.slots[d.find(ix)],c=d.c,eye=d.cam.position.clone(),look=eye.clone(),ch=__ch,tally={0:0,2:0,3:0};let points=0;const home={x:c.x,z:c.z,h:c.h,s:c.s};
    const run=(perfect)=>{const ctx={c,ix,stage:st,burst(){},fade:f=>f(),snap(){},words:{},dt:1/60,note:'',tally:'',camera:null,after:null,leaving:false,over:false,done(){this.over=true;},left:ch.seconds,t:0};ch.ready(ctx);ch.start(ctx);let next=Math.random()*1.6,last=-1;
      for(let t=0;t<ch.seconds&&!ctx.over;t+=1/60){ctx.t=t;ctx.left=ch.seconds-t;ctx.camera(eye,look);if(perfect?t-last>.4&&ch.cue():t>next){last=t;next=t+.25+Math.random()*1.35;ch.press();}ch.step(1/60,ctx);}
      const r=ch.end();ctx.after?.();return r;};
    const N=300;for(let i=0;i<N;i++){const r=run(false);tally[r.medal]++;points+=r.points;}let gold=0;const P=40;for(let i=0;i<P;i++)if(run(true).medal===3)gold++;Object.assign(c,home);
    return{games:N,noMedal:tally[0],silver:tally[2],gold:tally[3],points:Math.round(points/N),perfectGold:gold+'/'+P};},ix);
  console.log('    random presses, every 0.25 to 1.6 s',JSON.stringify(out));check(out.gold/out.games<.02,'random presses rarely win gold');check(out.perfectGold==='40/40','a perfect player wins gold every time');
}
console.log(bad?`FAIL ${place} ${way}: ${bad}`:`PASS ${place} ${way}`);await done();
