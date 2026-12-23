// The driving challenges, played four ways. usage: challenge-drive.mjs <pmartins|barbara|brasil> <good|clumsy|up|none|skip|again> [phone]
// good plays to win, clumsy mashes and wobbles, up holds the arrow and nothing else, none lets go at the second light.
// skip: Skip in the countdown and in the middle leaves the scene as it was. again: the place played once more from the finale.
import {open} from './lib.mjs';
const[place='pmartins',kind='up',size]=process.argv.slice(2),phone=size==='phone',IX={pmartins:0,barbara:6,brasil:8},ix=IX[place],tag=`${place}_${kind}${phone?'_phone':''}`;
const{g,shot,wait,done}=await open({w:phone?390:1280,h:phone?844:760,dpr:phone?2:1,limit:230});let bad=0;const ok=(c,m)=>{if(!c)bad++;console.log(c?'PASS':'FAIL',m);};
const until=(f,ms=30000)=>g.waitForFunction(f,{timeout:ms,polling:50}).then(()=>true,()=>false);
await g.evaluate(()=>localStorage.clear());await g.reload();await g.waitForFunction('window.__game',{timeout:30000});
// to a little before the second light, rolling, with the story already told
const approach=async()=>{await g.evaluate(async ix=>{const G=__game,d=G.dbg;if(G.info().mode==='title')G.begin();while(d.find(ix)<0){await d.load(ix,ix===0?0:1-Math.max(0,d.find(G.info().zone)));await new Promise(r=>setTimeout(r,20));}},ix);
  await until(`__game.dbg.slots[__game.dbg.find(${ix})].data.prop`);await g.evaluate(async ix=>{const d=__game.dbg;d.skip(ix,'next');const{run}=await import('./world/stage.js');d.D.put(d.tour.stops[ix]+run(d.tour.names[ix])[2]-22);},ix);await until(`${ix}>7||__game.dbg.find(${ix}+1)>=0`,15000);/* the next place loads meanwhile: that is not the challenge */await wait(1500);};
// shaders and uploads are counted from the light to the flight
const programs=()=>g.evaluate(()=>window.__links);
await g.evaluate(()=>{const gl=__game.dbg.R.getContext(),link=gl.linkProgram.bind(gl);window.__links=0;window.__log=[];gl.linkProgram=p=>{window.__links++;window.__log.push(gl.getAttachedShaders(p).map(s=>gl.getShaderSource(s).split('void main')[0].slice(-260)).join(' | ').replace(/\s+/g,' '));link(p);};});
// the players
const pilot=()=>g.evaluate((place,kind)=>{const d=__game.dbg,c=d.c;clearInterval(window.__pilot);let n=0,seed=5;const R=()=>(seed=seed*16807%2147483647)/2147483647,press=()=>dispatchEvent(new KeyboardEvent('keydown',{code:'Space'})),release=()=>dispatchEvent(new KeyboardEvent('keyup',{code:'Space'}));let flying=0;
  window.__pilot=setInterval(()=>{const state=d.stop.state;if(state!=='count'&&state!=='play'){d.keys.l=d.keys.r=0;return;}n++;
    if(place==='pmartins'){if(kind==='good'){if(c.air&&d.stop.puppet){flying++;if(flying===6||flying===30){press();release();}}}else if(kind==='clumsy'&&R()<.12){press();release();}return;}
    const st=d.slots[d.find(__game.info().zone)],L=st.data.targets;if(state!=='play'&&kind!=='clumsy')return;
    if(kind==='good'){const i=L.findIndex(q=>c.s>q.s),q=L[i]||L[L.length-1],far=c.s-q.s,prev=L[i-1],aim=Math.max(4,Math.min(13,far)),f=far<=aim?1:aim/far,h=d.tour.dir(c.s),lat=c.lat+(q.lat-c.lat)*Math.min(1,f*1.15),[x,z]=d.tour.side(c.s-aim,lat),e=Math.atan2(z-c.z,x-c.x)-c.h-c.slip,a=Math.atan2(Math.sin(e),Math.cos(e));d.keys.r=a>.035?1:0;d.keys.l=a<-.035?1:0;const b=d.tour.dir(c.s-22)-d.tour.dir(c.s),top=Math.abs(Math.atan2(Math.sin(b),Math.cos(b)))>.6?11:19;d.keys.u=c.v<top?1:0;d.keys.d=c.v>top+3?1:0;}
    else if(kind==='clumsy'){d.keys.u=1;if(n%9===0){const r=R();d.keys.l=r<.14?1:0;d.keys.r=r>.86?1:0;}else if(n%9===4)d.keys.l=d.keys.r=0;}},30);},place,kind);
const state=()=>g.evaluate(()=>__game.dbg.stop.state);
const result=()=>g.evaluate(ix=>{const s=JSON.parse(localStorage.getItem('lap'));return{points:s?.ch?.[ix]|0,medal:s?.medals?.[ix]|0};},ix);
const scene=()=>g.evaluate(ix=>{const d=__game.dbg,c=d.c,st=d.slots[d.find(ix)];let shown=0;return{off:+c.off.toFixed(1),state:d.stop.state,puppet:d.stop.puppet,mode:__game.info().mode};},ix);
const SHOTS={pmartins:[.3,1.5,2.5,3.2,4.1,5,6.4,8,9.6,11,12.2],barbara:[.4,2.5,5,8,11,14,17,19,20.5,22],brasil:[.4,2.5,6,10,14,18,22,24.5,26]}[place];
async function play(shoot){
  await g.keyboard.down('ArrowUp');ok(await until(`__game.dbg.stop.state==='count'`),'the second light starts the challenge');const t0=Date.now(),links=await programs(),v0=await g.evaluate(()=>+__game.dbg.c.v.toFixed(1));
  if(kind==='none')await g.keyboard.up('ArrowUp');await pilot();let k=0,tp=0,minv=99,samples=[];
  while(Date.now()-t0<45000){const s=await state(),t=(Date.now()-t0)/1000;if(s==='play'&&!tp)tp=t;if(s!=='count'&&s!=='play')break;if(t<1.6)minv=Math.min(minv,await g.evaluate(()=>__game.dbg.c.v));if(shoot&&!process.env.NOSHOTS&&k<SHOTS.length&&t>=SHOTS[k])await shot(`${tag}_${++k}`);await wait(60);}
  const secs=(Date.now()-t0)/1000-tp,s=await state();if(s==='stamp'){await wait(700);if(shoot)await shot(`${tag}_stamp`);}
  const targets=await g.evaluate(ix=>{const d=__game.dbg;return d.slots[d.find(ix)]?.data.targets?.map(q=>q.state===1?'x':'-').join('')},ix);if(targets)console.log('caught',targets);await until(`!__game.dbg.stop.state`,8000);const after=await programs();await g.keyboard.up('ArrowUp');await g.evaluate(()=>{clearInterval(window.__pilot);for(const k in __game.dbg.keys)__game.dbg.keys[k]=0;});
  if(after>links)console.log('built:',JSON.stringify(await g.evaluate(n=>window.__log.slice(n),links)).slice(0,1500));
  return{secs:+secs.toFixed(1),built:after-links,v0,minv:+minv.toFixed(1),...await result()};
}
if(kind==='skip'){await approach();let built=0;
  for(const at of['count','play']){if(at==='play')await approach();await g.keyboard.down('ArrowUp');await until(`__game.dbg.stop.state==='count'`);const links=await programs();await until(`__game.dbg.stop.state==='${at}'`);await wait(at==='count'?700:place==='pmartins'?2300:4000);await g.click('#skip');await g.keyboard.up('ArrowUp');await wait(500);const s=await scene();const n=await programs()-links;built+=n;if(n)console.log('built:',JSON.stringify(await g.evaluate(n=>window.__log.slice(-n),n)).slice(0,1500));await shot(`${tag}_${at}`);
    ok(!s.puppet&&(s.mode==='fly'||s.mode==='end'),`Skip in the ${at} flies on (${JSON.stringify(s)})`);await wait(200);await until(`__game.info().mode!=='fly'`,9000);}
  ok(built===0,`no shader was built (${built})`);}
else if(kind==='again'){await approach();await g.keyboard.down('ArrowUp');await until(`__game.dbg.stop.state==='count'`);await g.click('#skip');await g.keyboard.up('ArrowUp');
  // to the finale by the last place, its challenge skipped, then back
  if(ix!==8){await until(`__game.info().mode==='drive'`,40000);await g.evaluate(async()=>{const d=__game.dbg;while(d.find(8)<0){await d.load(8,1-Math.max(0,d.find(__game.info().zone)));await new Promise(r=>setTimeout(r,20));}d.skip(8,'next');d.D.put(d.tour.stops[8]+135-22);});await g.keyboard.down('ArrowUp');await until(`__game.dbg.stop.state==='count'`);await g.click('#skip');await g.keyboard.up('ArrowUp');}
  ok(await until(`__game.info().mode==='end'`,40000),'reached the finale');await wait(800);await g.evaluate(ix=>__game.go(ix),ix);ok(await until(`__game.info().mode==='drive'&&__game.info().zone===${ix}`,20000),'back at the place from the finale');
  await until(`__game.dbg.slots[__game.dbg.find(${ix})].data.prop`);await approach();const r=await play(false);ok(r.secs>3&&r.built===0,`played again ${JSON.stringify(r)}`);ok(await until(`__game.info().mode==='end'`,40000),'and back to the finale');}
else{await approach();const r=await play(true);console.log('RESULT',tag,JSON.stringify(r));ok(r.built===0,`no shader built during play (${r.built})`);ok(r.secs<=30,`over in ${r.secs} s`);ok(r.v0>3&&r.minv>1,`no stop at the countdown (v ${r.v0}, lowest ${r.minv})`);
  ok(await g.evaluate(()=>__game.info().mode!=='drive'||!__game.dbg.stop.state),'flies on');
  if(kind==='good')ok(r.medal===3,'a good player gets gold');if(kind==='clumsy'&&place==='pmartins')ok(r.medal>=2,'a clumsy one gets at least silver');if(kind==='up'||kind==='none')ok(r.medal===1,'no medal for no effort, only the tick');}
console.log(bad?`FAIL ${bad}`:'PASS challenge '+tag);await done();
