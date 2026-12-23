// Points, the multiplier, what resets it, blooms, the story stop, the challenge wrapper, saved progress and the finale.
// usage: score.mjs [desk|phone] [points|stop|finale ...]
import {open,jump} from './lib.mjs';import fs from 'fs';import path from 'path';import {OUT} from './lib.mjs';
const argv=process.argv.slice(2),phone=argv.includes('phone'),want=argv.filter(a=>!/desk|phone/.test(a)),parts=want.length?want:['points','stop','finale'],tag=phone?'phone':'desk';
const{g,shot,wait,done}=await open({w:phone?390:1280,h:phone?844:760,dpr:phone?2:1,limit:80});let bad=0;const ok=(c,m)=>{if(!c)bad++;console.log(c?'PASS':'FAIL',m);};
const base=g.url().split(/[?#]/)[0];
const load=async q=>{await g.goto(base+q);await g.reload();await g.waitForFunction('window.__game',{timeout:30000});};
const emit=(type,d)=>g.evaluate(async(type,d)=>(await import('./world/bus.js')).emit(type,d),type,d);
const S=()=>g.evaluate(()=>{const s=__game.dbg.score;return{total:s.total,mult:s.mult,meter:Math.round(s.meter),medals:s.medals.join(''),state:__game.dbg.stop.state,mode:__game.info().mode,zone:__game.info().zone,save:(()=>{try{return JSON.parse(localStorage.getItem('lap'));}catch{return null;}})()};});
const until=(f,ms=20000)=>g.waitForFunction(f,{timeout:ms,polling:100}).then(()=>true,()=>false);
// puts the truck just before the story light, rolling
const toStory=ix=>g.evaluate(ix=>{__game.dbg.toStory(ix);},ix);
await g.evaluate(()=>localStorage.clear());await load('#debug');

if(parts.includes('points')){await jump(g,0);await wait(400);let a=await S();ok(a.total===0&&a.mult===0,'starts at zero');
  await emit('air',{on:false,t:1});let b=await S();ok(b.total===400&&b.mult===1,`air of 1 s is 400 at x1 (${b.total} x${b.mult})`);
  await emit('air',{on:false,t:1});b=await S();ok(b.total===1200&&b.mult===2,`the next one is doubled (${b.total} x${b.mult})`);
  await emit('air',{on:false,t:.2});ok((await S()).total===1200,'a hop under 0.3 s is nothing');
  for(let i=0;i<6;i++)await emit('air',{on:false,t:1});b=await S();ok(b.mult===5,'the multiplier stops at x5');
  const kept=b.total;await emit('bump',{k:.2,kind:'wall',v:3});ok((await S()).mult===5,'a soft touch keeps the chain');
  await emit('bump',{k:.8,kind:'wall',v:9});b=await S();ok(b.mult===0&&b.total===kept,'a hard hit resets to x1, banked points stay');
  await emit('air',{on:false,t:1});await emit('bump',{k:.1,kind:'person',v:1});ok((await S()).mult===0,'touching a person resets it too');
  await emit('air',{on:false,t:1});{const w=Date.now();while((await S()).mult>0&&Date.now()-w<12000)await wait(100);}ok((await S()).mult===0,'the chain runs out after 3 s');
  // a drift only counts above 9 m/s and after 0.4 s
  const t0=(await S()).total;await emit('drift',{on:true});await wait(700);await emit('drift',{on:false,size:1});ok((await S()).total===t0,`a drift standing still is nothing (${(await S()).total-t0}, v ${await g.evaluate(()=>__game.dbg.c.v.toFixed(1))})`);
  await g.evaluate(()=>{__game.dbg.keys.u=1;});await until('__game.info().v>13',8000);await emit('drift',{on:true});await wait(900);await shot(`${tag}_drift`);await emit('drift',{on:false,size:1});const t1=(await S()).total;ok(t1>t0+40,`a drift at speed scores (${t1-t0})`);
  await until('__game.dbg.score.blooms.some(s=>s.n>=5)',9000);await shot(`${tag}_combo`);await emit('near',{hair:true,kind:'car',side:-1});await wait(350);await shot(`${tag}_near`);
  await until('__game.info().phase==="next"',15000);const n=await g.evaluate(()=>{const b=__game.dbg.score.blooms,q=b.find(s=>s.st?.ix===0);return q?q.n:JSON.stringify([__game.info(),b.map(s=>[s.st?.ix,s.n])]);});ok(n===10,`at the first place the up arrow alone takes all ten, which fills the boost (${n}/10)`);
  await g.evaluate(()=>{__game.dbg.keys.u=0;});
  await g.evaluate(()=>__game.dbg.win('bull'));const q=await S();ok(q.total>=t1+1000,'a side quest is worth 1000');
  // near misses come from the real cars: drive past one, a metre off its side
  const near=await g.evaluate(async()=>{const{on}=await import('./world/bus.js'),d=__game.dbg,c=d.c,st=d.slots[d.find(0)],got=[];on('near',e=>got.push(e));__game.lock=1;d.stop.abort();
    const v={x:c.x+Math.cos(c.h)*12,z:c.z+Math.sin(c.h)*12,h:c.h};const keep=[st.parked.splice(0),st.traffic.splice(0)];const h=c.h,x=c.x,z=c.z;
    for(const off of[2.2,2.7,1.78+2]){v.x=x+Math.cos(h)*12-Math.sin(h)*off;v.z=z+Math.sin(h)*12+Math.cos(h)*off;const car={...v};st.parked.push(car);for(let i=0;i<60;i++){Object.assign(c,{x:x+Math.cos(h)*i*.4,z:z+Math.sin(h)*i*.4,h,v:20});d.score.step(1/60,d.slots,d.find(0),d.life.stat);}st.parked.pop();got.push('|');}
    st.parked.push(...keep[0]);st.traffic.push(...keep[1]);Object.assign(c,{x,z,v:0});__game.lock=0;return got.map(e=>e==='|'?e:(e.hair?'hair':'close')+':'+e.side).join(' ');});
  ok(near==='hair:1 | close:1 | |',`0.4 m is by a hair, 0.9 m is close, 2 m is nothing (${near})`);}

if(parts.includes('points')){await emit('song',{artist:'Vtype',title:'NOITE'});await wait(500);ok(await g.evaluate(()=>document.querySelector('#song.on')?.textContent)==='Vtype, NOITE','the song is named');await shot(`${tag}_song`);await g.click('#song');}

if(parts.includes('points')){await g.evaluate(()=>localStorage.clear());await load('#debug');await jump(g,3);await g.keyboard.down('ArrowUp');await until('__game.info().zone===3&&__game.info().phase==="next"');await g.keyboard.up('ArrowUp');const n=await g.evaluate(()=>__game.dbg.score.blooms.find(s=>s.st?.ix===3).n);ok(n>=6&&n<10,`elsewhere it takes most of them, not all (${n}/10)`);}

if(parts.includes('stop')){await load('?trial#debug');await jump(g,1);await wait(500);await toStory(1);await g.keyboard.down('ArrowUp');
  await wait(900);ok(await until(`document.querySelector('#card').classList.contains('on')`),'the story is open');ok(await g.evaluate(()=>__game.info().v>2&&!__game.dbg.stop.state),'and the truck keeps driving');await shot(`${tag}_story`);
  ok(await until('__game.dbg.stop.state==="count"',30000),'the second light starts the challenge');await g.keyboard.up('ArrowUp');await wait(400);await shot(`${tag}_trial_count`);
  ok(await until('__game.dbg.stop.state==="play"'),'countdown, then the clock');for(let i=0;i<7;i++){await g.keyboard.press('Space');await wait(120);}await wait(300);await shot(`${tag}_trial_play`);
  ok(await until('__game.dbg.stop.state==="stamp"'),'it ends on its own clock');await wait(700);await shot(`${tag}_stamp`);let a=await S();ok(a.medals[1]==='3',`seven presses is gold (${a.medals})`);ok(a.save?.medals?.[1]===3&&a.save.ch[1]>=600,'saved');
  ok(await until('__game.info().mode==="fly"',8000),'then it flies on by itself');await wait(700);await shot(`${tag}_teaser`);
  // nothing pressed: no medal, no overlay, just on with the lap
  await until('__game.info().mode==="drive"');await g.keyboard.down('ArrowUp');ok(await until('__game.info().zone===2&&__game.dbg.stop.state==="count"',40000),'on to the next one');await g.keyboard.up('ArrowUp');await until('__game.dbg.stop.state==="play"');await g.click('#skip');await wait(250);
  ok((await S()).medals[2]==='1'&&await g.evaluate(()=>!document.querySelector('#stamp').classList.contains('on')),'no medal means no overlay, only a tick');
  await load('#debug');a=await S();ok(a.medals.startsWith('031')&&a.total>0,`progress is back after a reload (${a.medals}, ${a.total})`);
  // a broken or missing store must not break the game
  await g.evaluate(()=>{localStorage.setItem('lap','{nonsense');Storage.prototype.setItem=()=>{};});await load('#debug');ok((await S()).total===0,'a broken save is ignored');}

if(parts.includes('finale')){await load('#debug');await g.evaluate(()=>localStorage.setItem('lap',JSON.stringify({drive:11200,ch:[0,0,0,0,0,0,0,0,0],medals:[3,2,1,1,2,3,1,2,0]})));await load('?beat=12400#debug');
  await wait(1200);ok(await g.evaluate(()=>document.querySelector('#beat').textContent)==='A friend scored 12,400.','?beat is shown');await shot(`${tag}_title_beat`);
  await load('?beat=<b>9</b>#debug');ok(await g.evaluate(()=>document.querySelector('#beat').hidden&&!document.querySelector('#beat').children.length),'nonsense in ?beat is not shown');
  await jump(g,8);await wait(500);await toStory(8);await g.keyboard.down('ArrowUp');ok(await until('__game.info().mode==="end"',30000),'the last place ends in the finale on one key');await g.keyboard.up('ArrowUp');await wait(8000);await shot(`${tag}_finale`);
  const f=await g.evaluate(()=>({mail:document.querySelector('#write').getAttribute('href'),marks:document.querySelectorAll('#marks li[data-m]').length,sum:document.querySelector('#sum').textContent}));ok(/^mailto:me@gustavoaaguiar\.com\?subject=\S+/.test(f.mail),'Write to me '+f.mail);ok(f.marks===10,`ten stamps (${f.marks})`);ok(/points/.test(f.sum),f.sum);
  // the postcard, caught on its way to the download
  const png=await g.evaluate(()=>new Promise(res=>{Object.defineProperty(navigator,'canShare',{value:()=>false,configurable:true});HTMLAnchorElement.prototype.click=function(){fetch(this.href).then(r=>r.blob()).then(async b=>{const i=await createImageBitmap(b),r=new FileReader();r.onload=()=>res({w:i.width,h:i.height,name:this.download,data:r.result});r.readAsDataURL(b);});};document.querySelector('#share').click();}));
  ok(png.w===1080&&png.h===1350,`postcard ${png.w}x${png.h} ${png.name}`);fs.writeFileSync(path.join(OUT,`${tag}_postcard.png`),Buffer.from(png.data.split(',')[1],'base64'));
  await g.click('#again');await wait(300);await shot(`${tag}_finale_again`);await g.click('#places li:nth-child(1) button');ok(await until('__game.info().mode==="drive"&&__game.info().zone===0'),'play a place again');ok(await g.evaluate(()=>!document.body.classList.contains('end')),'the finale closes');
  await toStory(0);await g.keyboard.down('ArrowUp');ok(await until('__game.info().mode==="end"',30000),'and comes back to the finale');await g.keyboard.up('ArrowUp');
  await wait(2500);await g.click('#end [data-cv]');await wait(400);ok(await g.evaluate(()=>document.body.classList.contains('cv')),'CV opens from the finale');}
console.log(bad?`FAIL ${bad}`:'PASS score '+tag+' '+parts.join(' '));await done();
