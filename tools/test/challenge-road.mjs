// The driving challenges, played by bots. usage: challenge-road.mjs <smateus|cume|lajes> [good clumsy up none skip ...] [phone]
// Checks points, medal, clock, that the truck never stands still in the countdown, Skip, playing again, and that no
// shader is built during play. Screenshots go to OUT.
import {open,jump} from './lib.mjs';
const argv=process.argv.slice(2),phone=argv.includes('phone'),shots=!argv.includes('noshots'),place=argv[0],want=argv.slice(1).filter(a=>!/^(phone|noshots)$/.test(a)),players=want.length?want:['good','up'],tag=phone?'phone':'desk';
const IX={lajes:2,smateus:3,cume:5}[place];
const{g,shot,wait,done}=await open({w:phone?390:1280,h:phone?844:760,dpr:phone?2:1,limit:+process.env.LIMIT||85});let bad=0;const ok=(c,m)=>{if(!c)bad++;console.log(c?'PASS':'FAIL',m);};
await g.evaluate(()=>localStorage.clear());
await jump(g,IX);
// wait for the next place to be built, so that nothing but the challenge could build a shader afterwards
await g.waitForFunction(`__game.dbg.find(${IX})>=0&&__game.dbg.find(${IX+1})>=0`,{timeout:40000,polling:200});await wait(700);
await g.evaluate(()=>{const S=__game.dbg.score,keep=S.challenge;S.challenge=(s,p)=>{window.__points=p;keep(s,p);};const gl=__game.dbg.R.getContext(),f=gl.linkProgram.bind(gl);window.__links=0;window.__stacks=[];let drawn='';const R=__game.dbg.R,draw=R.renderBufferDirect;R.renderBufferDirect=function(cam,sc,geo,mat,o,grp){drawn=[o.type,mat.type,o.count??'',!!mat.map,mat.side,geo.attributes.position.count,o.name,o.isSkinnedMesh?'skinned':''].join(' ');return draw.apply(this,arguments);};gl.linkProgram=p=>{const k=Error().stack;if(!/traverse/.test(k)){window.__links++;window.__stacks.push(drawn+' | '+Error().stack.split('\n').slice(2,9).map(x=>x.trim().replace(/http:..[^/]+./,'')).join(' < '));}f(p);};});
// the hands: each frame a bot looks at the challenge and sets the keys, like a player would
await g.evaluate((place,IX)=>{const d=__game.dbg,k=d.keys,c=d.c;window.__bot=null;let t=0,last=performance.now(),wait=0;
  const st=()=>d.slots[d.find(IX)],steer=e=>{k.l=e<-.12?1:0;k.r=e>.12?1:0;},turnTo=h=>{const e=Math.atan2(Math.sin(h-c.h-c.slip),Math.cos(h-c.h-c.slip));steer(e*3);};
  const B={up:()=>{k.u=1;},none:()=>{},
    good:()=>{const M=st().data[place];k.u=1;k.d=0;k.l=k.r=0;if(d.stop.state!=='play')return;
      if(place==='smateus'){if(M.phase==='chase'){k.u=c.v<Math.max(8,M.vb+(2.6-M.d)*1.5)?1:0;}}
      if(place==='cume'){const q=M.q,near=M.cows.filter(w=>w.ds-q.ds>0&&w.ds-q.ds<13);
        // the freest way through, then honk at what is left in it
        let best=0,score=-1e9;for(let l=-2.6;l<=2.6;l+=.4){let s=-Math.abs(l-q.l)*.5;for(const w of near)if(Math.abs(w.l-l)<1.7)s-=20/(w.ds-q.ds+2);if(s>score){score=s;best=l;}}
        const blocked=near.filter(w=>Math.abs(w.l-q.l)<1.9||Math.abs(w.l-best)<1.7),gap=Math.min(99,...blocked.map(w=>w.ds-q.ds-2.3));if(blocked.length&&t-wait>.6){wait=t;__game.horn();}
        k.u=c.v<Math.max(2,Math.min(8,(gap-3)*.8))?1:0;const h=st().P(q.ds+7,0)[2];turnTo(h+Math.max(-.35,Math.min(.35,(best-q.l)*.18)));}
      if(place==='lajes'){const u=(c.x-M.a[0])*M.cos+(c.z-M.a[1])*M.sin-M.u0,l=-(c.x-M.a[0])*M.sin+(c.z-M.a[1])*M.cos,i=[105,215,320].findIndex(a=>a>u),off=[6.5,-6,6.5][i];if(i>=0&&u>[105,215,320][i]-90)turnTo(M.h+Math.max(-.3,Math.min(.3,(off-l)*.07)));else k.l=k.r=0;}},
    // catches the first ring, or the first two, and otherwise leaves the wheel alone
    one:()=>B.rings(1),two:()=>B.rings(2),
    rings:n=>{const M=st().data.lajes;k.u=1;k.l=k.r=0;if(d.stop.state!=='play')return;const u=(c.x-M.a[0])*M.cos+(c.z-M.a[1])*M.sin-M.u0,l=-(c.x-M.a[0])*M.sin+(c.z-M.a[1])*M.cos,i=[105,215,320].findIndex(a=>a>u);if(i>=0&&i<n&&u>[105,215,320][i]-90)turnTo(M.h+Math.max(-.3,Math.min(.3,([6.5,-6,6.5][i]-l)*.07)));},
    clumsy:()=>{const M=st().data[place];k.u=1;k.d=0;k.l=k.r=0;if(d.stop.state!=='play')return;const w=Math.sin(t*1.9)+Math.sin(t*.73+1);
      if(place==='smateus'){k.u=Math.sin(t*1.3)>-.2?1:0;k.d=Math.sin(t*.9)>.93?1:0;if(k.d)k.u=0;steer(w>1.5?1:w<-1.5?-1:0);}
      if(place==='cume'){steer(w>1.55?.5:w<-1.55?-.5:0);if(t-wait>2.6){wait=t;__game.horn();}}
      if(place==='lajes'){k.u=w>1.4?0:1;B.rings(1);}}};
  const f=now=>{const M=d.stop.state==='play'&&d.find(IX)>=0&&st().data[place];if(M){window.__last={d:M.d,touches:M.touches,passed:M.passed,got:M.got,margin:M.margin,tt:M.tt,time:M.time};if(place==='cume')M.cows.forEach((w,i)=>{if(w.touched&&!w.logged){w.logged=1;(window.__hits??=[]).push({cow:i,stubborn:w.stubborn,l:+w.l.toFixed(1),lat:+M.q.l.toFixed(1),ds:Math.round(w.ds),v:+c.v.toFixed(1)});}});}if(d.stop.state==='count')window.__slow=Math.min(window.__slow??99,c.v);if(d.stop.state==='play')window.__secs=(window.__secs||0)+Math.min(.05,(now-last)/1000);t+=Math.min(.05,(now-last)/1000);last=now;if(window.__bot&&d.find(IX)>=0)B[window.__bot]();requestAnimationFrame(f);};requestAnimationFrame(f);},place,IX);
const info=()=>g.evaluate((place,IX)=>{const d=__game.dbg,M=d.slots[d.find(IX)]?.data[place],s=d.stop.state;return{s,mode:__game.info().mode,zone:__game.info().zone,v:d.c.v,medal:d.score.medals[IX],ch:window.__points,off:d.c.off,links:window.__links,calls:__game.info().calls,
  d:M?.d,end:place==='lajes'?M?.over>1.3:place==='cume'?M?.done>1.4:M?.sulk>1,touches:M?.touches,passed:M?.passed,got:M?.got,margin:M?.margin,tt:M?.tt,time:M?.time,panel:document.querySelector('#trial').classList.contains('on')?document.querySelector('#trial').textContent:''};},place,IX);
// puts the truck just before the second light, rolling, with the story already told
const approach=()=>g.evaluate(IX=>{const d=__game.dbg;d.skip(IX,'next');d.D.put(d.tour.stops[IX]+135-75);d.c.v=12;window.__bot='up';},IX);
const keys=()=>g.evaluate(()=>{window.__bot=null;for(const n in __game.dbg.keys)__game.dbg.keys[n]=0;});
async function play(who,{skip,replay}={}){
  await keys();await g.evaluate(IX=>{window.__points=0;const G=__game;localStorage.removeItem('lap');G.dbg.score.medals[IX]=0;},IX);
  if(replay){await g.evaluate(IX=>__game.go(IX),IX);await g.waitForFunction(`__game.info().mode==='drive'&&__game.info().zone===${IX}`,{timeout:60000,polling:100});await wait(400);
    // a fresh arrival: everything is back where it was
    ok(await g.evaluate((place,IX)=>{const M=__game.dbg.slots[__game.dbg.find(IX)].data[place];return place==='smateus'?!M.held&&M.bull.position.distanceTo(M.home.p)<9:place==='cume'?M.cows.every(w=>Math.abs(w.ds-w.ds0)<.1&&!w.touched):M.mode==='wait'&&!M.ring.visible;},place,IX),`${who}: a fresh arrival finds the place as it was`);}
  else await approach();
  if(replay)await approach();
  ok(await g.waitForFunction(`__game.dbg.stop.state==='count'`,{timeout:20000,polling:'raf'}).then(()=>true,()=>false),`${who}: the second light starts it`);
  await g.evaluate(w=>{window.__bot=w;for(const n in __game.dbg.keys)__game.dbg.keys[n]=0;},who);
  const t0=Date.now(),before=await info();let great=false,calls=0,n=0,i;
  await wait(900);if(shots)await shot(`${tag}_${place}_${who}_0_count`);
  while(true){i=await info();if(i.s==='play'){const t=await g.evaluate(()=>window.__secs||0);calls=Math.max(calls,i.calls);
      if(shots&&n<5&&t>[1.2,5,9,13.5,17.6][n]){await shot(`${tag}_${place}_${who}_${++n}`);}
      if(shots&&i.end&&!great){great=true;await shot(`${tag}_${place}_${who}_end`);}
      if(skip&&t>(skip===true?4:skip)){await g.click('#skip');await wait(150);break;}}
    if(!i.s||i.s==='stamp')break;if(Date.now()-t0>90000)break;await wait(120);}
  const secs=await g.evaluate(()=>{const v=window.__secs||0;window.__secs=0;return v;}),end=await info();if(end.s==='stamp'){await wait(600);if(shots)await shot(`${tag}_${place}_${who}_stamp`);}
  if(!end.medal||end.medal<2){await wait(500);if(shots)await shot(`${tag}_${place}_${who}_after`);}
  const e=Object.assign({},end,await g.evaluate(()=>window.__last||{}),Object.fromEntries(Object.entries(await info()).filter(([k])=>k==='medal'||k==='ch'))),slow=await g.evaluate(()=>{const v=window.__slow??99;window.__slow=undefined;return v;});
  const hits=await g.evaluate(()=>{const h=window.__hits;window.__hits=undefined;window.__last=undefined;return h;});if(hits&&who==='good')console.log('touched',JSON.stringify(hits));
  console.log(who,JSON.stringify({points:e.ch,medal:['none','tick','silver','gold'][e.medal],seconds:+secs.toFixed(1),slowestInCountdown:+slow.toFixed(1),touches:e.touches,passed:e.passed,rings:e.got,margin:e.margin&&+e.margin.toFixed(2),raceTime:e.tt&&+e.tt.toFixed(2),planeTime:e.time&&+e.time.toFixed(2),gap:e.d&&+e.d.toFixed(1),drawCalls:calls}));
  if(who==='good')ok(e.medal===3,`good: wins gold (${['none','tick','silver','gold'][e.medal]})`);
  ok(e.links===before.links,`${who}: no shader built (${e.links-before.links})`);if(e.links>before.links)console.log(await g.evaluate(()=>window.__stacks));  if(skip)ok(!e.panel&&secs<8,`${who}: Skip ends it at once`);else ok(secs>8&&secs<=30.5,`${who}: the clock ends it (${secs.toFixed(1)} s)`);
  if(who!=='none'&&!skip)ok(slow>2.5,`${who}: the truck rolls through the countdown (${slow.toFixed(1)} m/s)`);
  ok(await g.waitForFunction(`__game.info().mode==='fly'||__game.info().mode==='end'||__game.info().zone!==${IX}`,{timeout:20000,polling:100}).then(()=>true,()=>false),`${who}: and flies on`);
  if(skip){ok(await g.evaluate((place,IX)=>{const s=__game.dbg.slots[__game.dbg.find(IX)];if(!s)return true;const M=s.data[place];return place==='smateus'?!M.held&&M.bull.position.distanceTo(M.home.p)<.1&&!M.rope.visible&&s.data.rope.visible:place==='cume'?M.cows.every(w=>Math.abs(w.ds-w.ds0)<.1):!M.ring.visible&&!M.line.visible;},place,IX),`${who}: Skip leaves the scene as it was`);}
  await keys();await g.waitForFunction(`__game.info().mode==='drive'||__game.info().mode==='end'`,{timeout:60000,polling:100});}
// from the finale: the last place has no challenge of mine, so driving through its light ends the lap
const toFinale=async()=>{await jump(g,8);await g.evaluate(()=>{const d=__game.dbg;d.skip(8,'next');d.D.put(d.tour.stops[8]+135-60);d.c.v=12;d.keys.u=1;});await g.waitForFunction(`__game.info().mode==='end'||__game.dbg.stop.state==='count'`,{timeout:40000,polling:100});await g.evaluate(()=>{if(__game.dbg.stop.state)__game.dbg.stop.skip();});await g.waitForFunction(`__game.info().mode==='end'`,{timeout:40000,polling:100});await keys();};
let first=true;for(const w of players){if(w==='finale'){await toFinale();await play('up',{replay:true});ok(await g.waitForFunction(`__game.info().mode==='end'`,{timeout:20000,polling:100}).then(()=>true,()=>false),'played again from the finale, and back to it');}else if(w==='skip'){await play('up',{skip:true,replay:!first});}else if(w==='skipcount'){await approach();await g.evaluate(()=>window.__bot='up');await g.waitForFunction(`__game.dbg.stop.state==='count'`,{timeout:20000,polling:'raf'});await g.evaluate(()=>__game.dbg.stop.skip());await wait(900);const e=await info();ok(!e.s&&!e.panel&&(e.mode==='fly'||e.zone!==IX),'Skip during the countdown');ok(await g.evaluate((place,IX)=>{const s=__game.dbg.slots[__game.dbg.find(IX)];if(!s)return true;const M=s.data[place];return place==='smateus'?!M.held&&!M.rope.visible:place==='cume'?M.cows.every(w=>Math.abs(w.ds-w.ds0)<.1):!M.ring.visible&&M.mode==='wait';},place,IX),'and the scene is as it was');await keys();await g.waitForFunction(`__game.info().mode==='drive'||__game.info().mode==='end'`,{timeout:60000,polling:100});}else await play(w,{replay:!first});first=false;}
console.log(bad?`FAIL ${bad}`:`PASS challenge ${place} ${tag} ${players.join(' ')}`);await done();
