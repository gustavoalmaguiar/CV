// The truck radio and the game's sounds, in Chrome. usage: radio.mjs [play|events|tap|missing|sfx|mix]   (one part at a time)
// Nobody can hear a test: this proves there is a signal, how loud it is and what reaches the network.
import {CH} from './lib.mjs';import fs from 'fs';import os from 'os';import path from 'path';import {execSync} from 'child_process';
import {fileURLToPath} from 'url';
// lib.mjs reads ROOT as it loads, so it is imported after ROOT is settled
const ROOT=process.env.ROOT||path.join(path.dirname(fileURLToPath(import.meta.url)),'../../site');
const part=process.argv[2]||'play',has=fs.existsSync(path.join(ROOT,'assets/radio/radio.json'));let bad=0;const ok=(v,m)=>{if(!v)bad++;console.log(v?'PASS':'FAIL',m);};
// a copy of the site without the folder, the way the public repository has it
if(part==='missing'){const d=fs.mkdtempSync(path.join(os.tmpdir(),'noradio-'));fs.cpSync(ROOT,d,{recursive:true,filter:f=>!f.endsWith('assets/radio')});process.env.ROOT=d;process.on('exit',()=>fs.rmSync(d,{recursive:true,force:true}));}
const{serve}=await import('./lib.mjs');const{default:puppeteer}=await import('puppeteer-core');
setTimeout(()=>{console.log('TIMEOUT');process.exit(1)},100000).unref();

const srv=await serve(),base=`http://127.0.0.1:${srv.port}/`;
const b=await puppeteer.launch({executablePath:CH,headless:true,args:['--use-angle='+(process.platform==='darwin'?'metal':'default'),'--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy='+(part==='tap'?'document-user-activation-required':'no-user-gesture-required')]});
const g=await b.newPage();await g.setViewport({width:1280,height:760});const errors=[],net=[];
g.on('pageerror',e=>errors.push(e.message));g.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()+(m.location()?.url||'')))errors.push(m.text());});
g.on('response',async r=>{const u=r.url();if(u.startsWith('blob:')||u.startsWith('data:'))return;net.push({u,status:r.status(),type:r.headers()['content-type']||''});});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const radio=()=>g.evaluate(()=>__game.radio.info());
const until=async(f,ms=8000)=>{const t=Date.now();let i;while(Date.now()-t<ms){i=await radio();if(f(i))return i;await wait(120);}return i;};
const loudest=async(ms=700)=>{let m=0;for(let t=0;t<ms;t+=70){m=Math.max(m,(await radio()).rms);await wait(70);}return m;};
const memory=()=>{const root=b.process().pid,L=execSync('ps -A -o pid=,ppid=,rss=').toString().trim().split('\n').map(l=>l.trim().split(/\s+/).map(Number)),set=new Set([root]);for(let k=0;k<5;k++)for(const[p,pp]of L)if(set.has(pp))set.add(p);return Math.round(L.filter(x=>set.has(x[0])).reduce((a,x)=>a+x[2],0)/1024);};
const game=async()=>{const t=Date.now();await g.goto(base+'#debug');await g.waitForFunction('window.__game',{timeout:30000});return Date.now()-t;};
// ask the page's own server for a file and see whether a browser could play it
const playable=u=>g.evaluate(async u=>{const r=await fetch(u),a=await r.arrayBuffer();if(!r.ok)return false;const h=new Uint8Array(a.slice(0,12));const magic=String.fromCharCode(...h);if(/ftyp|^ID3|^OggS|^RIFF|^fLaC/.test(magic))return true;try{await new OfflineAudioContext(1,8,44100).decodeAudioData(a);return true;}catch{return false;}},u);

if(part==='play'){
  if(!has){console.log('SKIP no site/assets/radio here; run: radio.mjs missing');process.exit(0);}
  console.log('ready',await game(),'ms');ok(!net.some(n=>/\.bin$/.test(n.u)&&/radio/.test(n.u)),'no song was fetched before the game could be played');
  await wait(2500);ok(net.filter(n=>/radio\/\d+\.bin$/.test(n.u)).length===1,'on the title only the first song is fetched');
  await g.evaluate(()=>{window.songs=[];return import('./world/bus.js').then(m=>m.on('song',s=>songs.push(s.title)));});
  const t0=Date.now();await g.keyboard.down('ArrowUp');let i=await until(i=>i.playing&&i.time>.1);console.log('playing',Date.now()-t0,'ms after the key');
  ok(i.title==='NOITE'&&i.playing,'NOITE plays first');const early=await loudest(300);await wait(2600);const full=await loudest();
  ok(full>.01,`it is not silent (rms ${full.toFixed(3)}, ${early.toFixed(3)} while fading in)`);await g.keyboard.up('ArrowUp');
  const m0=memory();
  // pause, then carry on from the same place
  await g.evaluate(()=>__game.pause(true));await wait(300);const p=await radio();await wait(1200);const q=await radio();ok(!q.playing&&Math.abs(q.time-p.time)<.05,`game pause stops the song (held at ${q.time.toFixed(1)} s)`);
  await g.evaluate(()=>__game.pause(false));i=await until(i=>i.playing&&i.time>q.time+.3);ok(i.playing&&i.time<q.time+3,'and it resumes from there');
  await g.evaluate(()=>document.querySelector('[data-cv]').click());await wait(300);ok(!(await radio()).playing,'the CV overlay pauses it');await g.evaluate(()=>document.querySelector('#back').click());ok((await until(i=>i.playing)).playing,'closing the CV resumes it');
  const hide=v=>g.evaluate(v=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>v});document.dispatchEvent(new Event('visibilitychange'));},v);
  await hide(true);await wait(300);ok(!(await radio()).playing,'a hidden tab pauses it');await hide(false);ok((await until(i=>i.playing)).playing,'and it comes back');
  await g.evaluate(()=>__game.sound());await wait(400);ok(!(await radio()).playing,'the sound button stops it');await g.evaluate(()=>__game.sound());ok((await until(i=>i.playing)).playing,'and starts it again');
  // ducking and the cave
  const emit=(t,d)=>g.evaluate((t,d)=>import('./world/bus.js').then(m=>m.emit(t,d)),t,d);
  // the chime of a light also lowers it for a second, on purpose, and the truck may roll into one here: so allow 4 s to come back
  await g.evaluate(()=>__game.dbg.stop?.abort());const c0=(await until(i=>i.duck>.97,6000)).clock,w1=Date.now();await emit('story',{on:true});await wait(1200);const d1=(await radio()).duck;await emit('story',{on:false});await wait(1400);const c1=await until(i=>i.duck>.9,4000),d2=c1.duck;ok(d1<.55&&d2>.9,`a story card lowers it (${d1.toFixed(2)}, then ${d2.toFixed(2)}; audio clock moved ${(c1.clock-c0).toFixed(1)} of ${((Date.now()-w1)/1000).toFixed(1)} s)`);
  // five skips, one by the key
  const seen=[(await radio()).title],held=[];
  for(let k=0;k<5;k++){const was=(await radio()).title;if(k===0)await g.keyboard.press('KeyN');else await g.evaluate(()=>__game.skip());i=await until(i=>i.title!==was&&i.playing&&i.time>.2);seen.push(i.title);await wait(1700);i=await radio();held.push([i.blobs,memory()-m0]);ok(i.title!==was&&i.playing,`skip ${k+1}: ${i.title} (${i.blobs} song held, ${memory()-m0} MB above the first)`);}
  const said=await g.evaluate(()=>songs.slice());await g.evaluate(()=>__game.radio.seek(30));await wait(800);const after=await loudest();ok(new Set(seen).size===6&&said.join()===seen.join(),`each change was a new song and was announced once (${said.length} announced)`);
  ok(after>.01,`still not silent after the skips, 30 s into the song (rms ${after.toFixed(3)})`);
  ok(held.every(h=>h[0]<=2)&&held[4][1]<150,`memory stays bounded: at most ${Math.max(...held.map(h=>h[0]))} blobs, growth ${held.map(h=>h[1]).join(' ')} MB`);
  // skips faster than songs can load
  await g.evaluate(()=>{__game.skip();__game.skip();__game.skip();});await wait(3000);i=await radio();ok(i.playing&&i.blobs<=2&&i.title!==seen.at(-1),`three skips at once land on one song (${i.title}, ${i.blobs} held)`);
  // the next song is fetched late, and takes over at the end
  await wait(500);await g.evaluate(()=>__game.radio.seek(30));await wait(1800);i=await radio();const before=i.title;ok(i.blobs===2,'well into a song, the next one is fetched');
  await g.evaluate(s=>__game.radio.seek(s),i.duration-4);const s0=await radio(),w0=Date.now();i=await until(i=>i.title!==before,9000);await wait(1800);i=await radio();console.log(`audio clock moved ${(i.clock-s0.clock).toFixed(1)} of ${((Date.now()-w0)/1000).toFixed(1)} s at the hand over`);ok(i.title!==before&&i.playing&&i.blobs===1,`at the end it crosses to ${i.title} and lets the old one go`);
  // paused in the very moment a song hands over: it must come back by itself
  {const was=(await radio()).title;await g.evaluate(()=>{__game.skip();__game.pause(true);});await wait(700);await g.evaluate(()=>__game.pause(false));i=await until(i=>i.title!==was&&i.playing&&i.time>.2,9000);ok(i?.playing&&i.title!==was,`cut short by a pause, the change still happens (${i?.title})`);}
  // nothing to save: no audio element in the page, no playable file on the server
  ok(await g.evaluate(()=>!document.querySelector('audio,video,a[href*="radio"],a[download][href$=".m4a"]')),'no audio element, control or link in the page');
  const files=[...new Set(net.filter(n=>n.status===200&&n.u.startsWith(base)).map(n=>n.u))].filter(u=>/assets\/radio/.test(u)).concat([1,2,3,4,5,6,7,8,9].map(n=>`${base}assets/radio/0${n}.bin`));let open=0;for(const u of new Set(files))if(await playable(u))open++;
  ok(open===0&&!net.some(n=>/^audio\/|\.(m4a|mp3|aac|ogg|wav|mp4)(\?|$)/.test(n.type.startsWith('audio/')?n.type:n.u)),`no request returned a playable audio file (${new Set(files).size} radio files tried)`);
}

if(part==='missing'){
  console.log('ready',await game(),'ms');await g.keyboard.down('ArrowUp');await wait(2500);await g.keyboard.press('KeyN');await g.evaluate(()=>{__game.skip();__game.pause(true);__game.pause(false);__game.sound();__game.sound();});await wait(2500);await g.keyboard.up('ArrowUp');
  const i=await radio();ok(!i.playing&&!i.title&&i.blobs===0,'without the folder the radio stays quiet');ok(net.some(n=>/radio\.json$/.test(n.u)&&n.status===404),'(the folder really was missing)');ok((await g.evaluate(()=>__game.info())).v>3,'and the truck still drives');
  // the list is there but a song is not, then no network at all
  const h=await b.newPage();h.on('pageerror',e=>errors.push(e.message));await h.setRequestInterception(true);h.on('request',r=>{const u=r.url();if(/assets\/radio\/radio\.json$/.test(u))r.respond({contentType:'application/json',body:JSON.stringify({artist:'x',tracks:[{f:'01.bin',k:1,t:'a',s:1},{f:'02.bin',k:1,t:'b',s:1}]})});else if(/\.bin$/.test(u)&&/radio/.test(u))r.abort();else r.continue();});
  await h.goto(base+'#debug');await h.waitForFunction('window.__game',{timeout:30000});await h.keyboard.down('ArrowUp');await wait(2500);await h.keyboard.press('KeyN');await wait(800);const j=await h.evaluate(()=>__game.radio.info());ok(!j.playing&&j.blobs===0,'songs that fail to load leave it quiet');
}

// every event on the bus makes a sound while driving, and none while paused or muted
if(part==='events'){
  await g.evaluateOnNewDocument(()=>{window.made=0;for(const k of['createOscillator','createBufferSource']){const f=BaseAudioContext.prototype[k];BaseAudioContext.prototype[k]=function(){made++;return f.call(this);};}});
  console.log('ready',await game(),'ms');await g.keyboard.down('ArrowUp');await wait(1500);await g.keyboard.up('ArrowUp');
  const L=[['drift',{on:true,t:.5}],['boost',{on:true,why:'drift'}],['near',{side:-1}],['bloom',{n:1}],['combo',{mult:2,left:1}],['combo',{mult:1,left:0}],['stamp',{stop:0,medal:3}],['air',{on:false,t:1}],['splash',{}]];
  const fire=(t,d)=>g.evaluate((t,d)=>import('./world/bus.js').then(m=>{const a=made;m.emit(t,d);return made-a;}),t,d);
  const all=async()=>{const out=[];for(const[t,d]of L){out.push(await fire(t,d));await wait(700);}await fire('drift',{on:false,size:1});await fire('boost',{on:false});return out;};
  const n=await all();ok(n.every(v=>v>0),`each event starts a sound (${L.map((e,i)=>e[0]+' '+n[i]).join(', ')})`);
  await g.evaluate(()=>__game.pause(true));const p=await all();ok(p.every(v=>!v),'none while paused');await g.evaluate(()=>__game.pause(false));
  await g.evaluate(()=>__game.sound());const q=await all();ok(q.every(v=>!v),'none with the sound off');await g.evaluate(()=>__game.sound());
}

// iPhone: Drive asked for during loading starts the drive later, outside any tap. Nothing is evaluated before that, as it would count as a tap
if(part==='tap'){
  if(!has){console.log('SKIP no site/assets/radio here');process.exit(0);}
  await g.evaluateOnNewDocument(()=>{const C=window.AudioContext;window.AudioContext=class extends C{constructor(){super();window.ctx=this;}};
    const t=setInterval(()=>{if(!window.__game)return;clearInterval(t);__game.begin();setTimeout(()=>{const i=__game.radio.info();console.log('before '+JSON.stringify({ctx:i.ctx,playing:i.playing,started:i.started}));},2500);},100);});
  // the page reports by itself: asking it would count as a tap
  const said=new Promise(ok=>g.on('console',m=>{if(m.text().startsWith('before '))ok(JSON.parse(m.text().slice(7)));}));
  await g.goto(base+'#debug');const a=await Promise.race([said,wait(40000)]);ok(a&&a.started&&a.ctx==='suspended'&&!a.playing,`with no tap the context is ${a?.ctx} and nothing plays`);
  await g.keyboard.press('ArrowUp');const i=await until(i=>i.playing&&i.time>.5);ok(i.ctx==='running'&&i.playing&&i.title==='NOITE',`the next key wakes it: ${i.ctx}, ${i.title}`);ok((await loudest(2500))>.01,'and it is heard');
  // sound switched off before the visit: no song is downloaded until it is switched on
  await g.evaluate(()=>localStorage.setItem('sound','off'));const h=await b.newPage();h.on('pageerror',e=>errors.push(e.message));let bins=0;h.on('request',r=>{if(/\.bin$/.test(r.url())&&/radio/.test(r.url()))bins++;});
  await h.goto(base+'#debug');await h.waitForFunction('window.__game',{timeout:30000});await h.keyboard.press('ArrowUp');await wait(2000);ok(bins===0,'with the sound off no song is fetched');
  await h.click('#snd');await wait(2500);const j=await h.evaluate(()=>__game.radio.info());ok(j.playing&&j.title==='NOITE'&&bins===1,'switching it on starts NOITE');
}

// render the game's own sound code offline
const render=()=>g.evaluate(async()=>{
  const{rig}=await import('./world/audio.js');const R=44100;
  const k=async buf=>{const C=new OfflineAudioContext(2,buf.length,R),n=C.createBufferSource();n.buffer=buf;const h=C.createBiquadFilter();h.type='highshelf';h.frequency.value=1500;h.gain.value=4;const q=C.createBiquadFilter();q.type='highpass';q.frequency.value=38;n.connect(h);h.connect(q);q.connect(C.destination);n.start();return C.startRendering();};
  const stats=async(buf,from=0)=>{let pk=0,end=0;const n=buf.length;for(let c=0;c<buf.numberOfChannels;c++){const d=buf.getChannelData(c);for(let i=0;i<n;i++){const a=Math.abs(d[i]);if(a>pk)pk=a;if(a>.002&&i>end)end=i;}}
    // loudest 400 ms, weighted as ears are (roughly LUFS), and the share of energy above 3 kHz
    const w=await k(buf),W=R*.4|0;let best=0;for(let a=from*R|0;a+W<=n;a+=R*.05|0){let s=0;for(let c=0;c<2;c++){const d=w.getChannelData(c);for(let i=a;i<a+W;i++)s+=d[i]*d[i];}best=Math.max(best,s/W);}
    const H=new OfflineAudioContext(2,n,R),src=H.createBufferSource();src.buffer=buf;let node=src;for(let j=0;j<2;j++){const f=H.createBiquadFilter();f.type='highpass';f.frequency.value=3000;node.connect(f);node=f;}node.connect(H.destination);src.start();const hi=await H.startRendering();let e=0,eh=0,l=0,r=0;for(let c=0;c<2;c++){const d=buf.getChannelData(c),x=hi.getChannelData(c);for(let i=0;i<n;i++){e+=d[i]*d[i];eh+=x[i]*x[i];if(c)r+=d[i]*d[i];else l+=d[i]*d[i];}}
    return{peak:pk,lufs:-.69+10*Math.log10(best),len:end/R,high:e?eh/e:0,side:(r-l)/(r+l||1)};};
  // master at .5, as in the game
  const run=async(sec,f,from)=>{const O=new OfflineAudioContext(2,R*sec,R),m=O.createGain();m.gain.value=.5;m.connect(O.destination);f(rig(O,m),O,m);return stats(await O.startRendering(),from);};
  window.run=run;window.stats=stats;return true;});

if(part==='sfx'){
  await g.goto(base+'cv.md');await render();
  const rows=await g.evaluate(async()=>{const L=[['screech (1.2 s hold)',s=>{s.screech(true,1,.05);s.screech(false,0,1.25);}],['boost',s=>s.boost(.05)],['near left',s=>s.near(-1,false,.05)],['near right, by a hair',s=>s.near(1,true,.05)],['bloom 1',s=>s.bloom(1,false,.05)],['bloom 10, all',s=>s.bloom(10,true,.05)],['combo x2',s=>s.combo(2,.05)],['combo x5',s=>s.combo(5,.05)],['combo lost',s=>s.lost(.05)],['stamp + bark',s=>s.stamp(.05)],['stamp + gold fanfare',s=>{s.stamp(.05);s.fanfare(.7);}],['landing',s=>s.land(1,.05)],['splash',s=>s.splash(.05)],['horn',s=>s.horn(.05)],['bump',s=>s.thud(1,.05)],['quest chime',s=>s.chime(.05)],
      ['all at once',s=>{s.drive(29,1,false,true,0);s.screech(true,3,0);s.boost(.3);s.near(1,true,.3);s.bloom(10,true,.3);s.combo(5,.3);s.stamp(.3);s.fanfare(.3);s.splash(.3);s.land(1,.3);s.horn(.3);}]];const out=[];for(const[name,f]of L)out.push([name,await run(4,f)]);return out;});
  console.log('sound                        peak   ~LUFS  length s  >3kHz  right-left');
  for(const[n,r]of rows)console.log(n.padEnd(28),r.peak.toFixed(3),r.lufs.toFixed(1).padStart(6),r.len.toFixed(2).padStart(8),(r.high*100).toFixed(1).padStart(6)+'%',r.side.toFixed(2).padStart(9));
  const one=rows.slice(0,-1);ok(rows.every(([,r])=>r.peak<.99),'nothing clips, even all at once');ok(one.every(([,r])=>r.peak>.08&&r.lufs>-29),'every sound is loud enough to be heard over a song (songs play at about -15)');ok(one.every(([,r])=>r.len>.15&&r.len<2.6),'every sound ends within 2.6 s');ok(one.every(([,r])=>r.high<.2),'no sound has more than a fifth of its energy above 3 kHz');
  const side=n=>rows.find(r=>r[0].startsWith(n))[1].side;ok(side('near left')<-.5&&side('near right')>.5,'near misses come from the correct side');
}

if(part==='mix'){
  if(!has){console.log('SKIP no site/assets/radio here');process.exit(0);}
  await g.goto(base+'cv.md');await render();
  // the song through the radio's own chain, master .5
  const r=await g.evaluate(async()=>{const R=44100,J=await(await fetch('assets/radio/radio.json')).json(),W=new Worker('world/radio-worker.js');
    const get=i=>new Promise(ok=>{W.onmessage=e=>ok(e.data.v);W.postMessage({id:1,i});});
    const{stereo}=await import('./world/radio.js');const songs=[];
    for(const i of[0,4]){const blob=await get(i),full=await new OfflineAudioContext(2,R,R).decodeAudioData(await blob.arrayBuffer());
      const O=new OfflineAudioContext(2,R*30,R),m=O.createGain();m.gain.value=.5;m.connect(O.destination);const n=O.createBufferSource();n.buffer=full;n.connect(stereo(O,m).wall);n.start(0,40);const out=await O.startRendering();songs.push([J.tracks[i].t,await stats(out),out]);}
    const engine=(v,go,duck)=>window.run(4,s=>{s.engineBus.gain.value=duck;s.drive(v,go,false,false,0);},1);
    const res={songs:songs.map(s=>[s[0],s[1]]),idle:await engine(0,0,.45),cruise:await engine(14,1,.45),fast:await engine(29,1,.45),alone:await engine(14,1,1)};
    // worst case in play: the loudest song, engine flat out and a pile of effects
    const sum=await window.run(4,(s,O,m)=>{const n=O.createBufferSource();n.buffer=songs[1][2];const g=O.createGain();g.gain.value=2;n.connect(g);g.connect(m);n.start(0,5);s.engineBus.gain.value=.45;s.drive(29,1,false,true,0);s.screech(true,3,0);s.boost(.5);s.stamp(.5);s.fanfare(1.1);s.splash(.5);s.land(1,.5);s.near(1,true,.5);});
    res.sum=sum;return res;});
  const row=(n,x)=>console.log(n.padEnd(34),'peak',x.peak.toFixed(3),' ~LUFS',x.lufs.toFixed(1));
  for(const[t,x]of r.songs)row('radio: '+t,x);row('engine idle, radio on',r.idle);row('engine 50 km/h, radio on',r.cruise);row('engine flat out, radio on',r.fast);row('engine 50 km/h, no radio',r.alone);row('song + engine + many effects',r.sum);
  const music=Math.max(...r.songs.map(s=>s[1].lufs));ok(music-r.fast.lufs>5,`the music sits ${(music-r.cruise.lufs).toFixed(1)} LU over the cruising engine, ${(music-r.fast.lufs).toFixed(1)} LU over it flat out`);ok(r.sum.peak<.99,'the worst pile-up does not clip');
}
ok(!errors.length,'no page errors'+(errors.length?': '+errors.join(' | ').slice(0,600):''));
console.log(bad?`${bad} problems`:'ok');await b.close();srv.close();process.exit(bad?1:0);
