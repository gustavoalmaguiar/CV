// Random player. Presses real keys and buttons in a seeded, unreasonable order and checks the game survives it.
//   node tools/test/random.mjs <seed> [--secs=60] [--real] [--log] [--only=name,name]
// URL=http://... tests a server that is already running; otherwise ROOT (default ../../site) is served.
// OUT sets where failure screenshots go. CHROME sets the browser. --real turns off the debug teleports
// (teleports are how one minute reaches all nine places). Prints PASS, or FAIL lines and the last actions; exit 1.
// The seed fixes the choices; timing still depends on the machine, so replay a failure a few times.
import {execSync} from 'child_process';import fs from 'fs';import path from 'path';import http from 'http';import {fileURLToPath} from 'url';import puppeteer from 'puppeteer-core';
const HERE=path.dirname(fileURLToPath(import.meta.url)),args=process.argv.slice(2),opt=n=>args.find(a=>a.startsWith('--'+n))?.split('=')[1];
const SEED=+(args.find(a=>!a.startsWith('--'))??1),SECS=+(opt('secs')??60),REAL=args.includes('--real'),LOG=args.includes('--log'),OUT=process.env.OUT||path.join(HERE,'shots');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let seed=(SEED*2654435761)>>>0;const rnd=()=>{seed=(seed+0x6D2B79F5)>>>0;let t=seed;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;},int=n=>rnd()*n|0,pick=a=>a[int(a.length)];
async function serve(){const root=process.env.ROOT||path.join(HERE,'../../site'),T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm','.json':'application/json'};
  const s=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(d);});});
  await new Promise(ok=>s.listen(0,'127.0.0.1',ok));return`http://127.0.0.1:${s.address().port}/`;}

const fails=new Map(),log=[],t0=Date.now();const stamp=()=>((Date.now()-t0)/1000).toFixed(1);
let page,busy=false;
async function fail(key,detail){if(fails.has(key))return;const shot=path.join(OUT,`seed${SEED}_${key.replace(/\W+/g,'_').slice(0,40)}.png`);fails.set(key,{detail,shot,at:stamp(),trail:log.slice(-14)});if(LOG)console.log('!!',key,detail);await page.screenshot({path:shot}).catch(()=>{});}

const url=process.env.URL||await serve();fs.mkdirSync(OUT,{recursive:true});
import {CH} from './lib.mjs';
// never launch while the person's own Chrome is closed: on a Mac a click on Chrome would then only wake this invisible one
const ownChrome=()=>process.platform!=='darwin'||!CH.startsWith('/Applications/Google Chrome.app')||!!process.env.ALONE||execSync('ps -Ao command').toString().split('\n').some(l=>/MacOS\/Google Chrome( |$)/.test(l)&&!/headless|Helper/.test(l));
while(!ownChrome()){console.log('waiting: open your own Chrome first (ALONE=1 overrides)');await sleep(60000);}
// three.js comes from a CDN: without a network the result would say nothing about the game
const CDN='https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js',online=()=>fetch(CDN,{method:'HEAD',signal:AbortSignal.timeout(8000)}).then(r=>r.ok,()=>false);
const offline=async()=>{console.log(`STOPPED seed ${SEED}: the network is down (cannot reach the three.js CDN), nothing was tested`);await browser?.close().catch(()=>{});process.exit(3);};
let browser;if(!await online())await offline();
browser=await puppeteer.launch({executablePath:CH,headless:true,args:['--use-angle='+(process.platform==='darwin'?'metal':'default'),'--enable-gpu','--ignore-gpu-blocklist','--hide-scrollbars','--autoplay-policy=no-user-gesture-required']});
setTimeout(async()=>{console.log(`FAIL seed ${SEED}: the run itself hung\n`+log.slice(-10).join('\n'));await browser.close().catch(()=>{});process.exit(1)},(SECS+90)*1000).unref();
page=await browser.newPage();const other=await browser.newPage();await page.bringToFront();let size=[1280,760];await page.setViewport({width:size[0],height:size[1]});
page.on('pageerror',e=>fail('pageerror '+e.message.slice(0,60),e.stack?.slice(0,700)||e.message));
page.on('console',m=>{if(m.type()==='error'&&!/favicon|Failed to load resource/.test(m.text()))fail('console '+m.text().slice(0,60),m.text().slice(0,500));});
page.on('requestfailed',r=>{const e=r.failure()?.errorText;if(e==='net::ERR_INTERNET_DISCONNECTED'){offline();return;}if(e!=='net::ERR_ABORTED'&&!r.url().startsWith('blob:'))fail('request failed',r.url()+' '+e);});
page.on('response',r=>{if(r.status()>=400&&!/favicon/.test(r.url()))fail('http '+r.status(),r.url());});
await page.evaluateOnNewDocument(()=>{window.__audio=[];const A=window.Audio;window.Audio=function(...a){const x=new A(...a);__audio.push(x);return x;};localStorage.clear();});
await page.goto(url+'#debug');

// ---------- what the page looks like now ----------
const look=()=>page.evaluate(()=>{const B=document.body,G=window.__game,on=s=>{const e=document.querySelector(s);if(!e||e.hidden)return null;const c=getComputedStyle(e);if(c.visibility==='hidden'||+c.opacity<.5||c.display==='none')return null;const r=e.getBoundingClientRect();return r.width&&r.height?r:null;};
  const o={cv:B.classList.contains('cv'),nogl:B.classList.contains('nogl'),end:B.classList.contains('end'),hidden:document.hidden,fade:!!on('#fade'),over:[],ready:!!G};
  const boxes=['#card','#trial','#stamp','#hint','#end'].map(s=>[s,s==='#end'&&!o.end?null:on(s)]).filter(q=>q[1]);
  if(!o.cv)for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const[a,A]=boxes[i],[b,C]=boxes[j],w=Math.min(A.right,C.right)-Math.max(A.left,C.left),h=Math.min(A.bottom,C.bottom)-Math.max(A.top,C.top);if(w>24&&h>24)o.over.push(a+' '+b);}
  o.playingAudio=(window.__audio||[]).filter(a=>!a.paused&&a.src.startsWith('blob:')&&a.duration>5).length;
  if(!G)return o;const d=G.dbg,c=d.c,i=G.info(),st=d.slots;
  Object.assign(o,{mode:i.mode,zone:i.zone,phase:i.phase,v:i.v,stop:d.stop.state,puppet:d.stop.puppet,x:c.x,y:c.y,z:c.z,pitch:c.pitch,roll:c.roll,air:c.air,ground:d.ground(c.x,c.z),total:d.score.total,medals:d.score.medals.slice(),quests:G.quests.size,ctx:G.radio.info().ctx,snd:G.soundOn(),
    nan:['x','y','z','h','v','s','pitch','roll','slip','vy'].filter(k=>!Number.isFinite(c[k])).concat(d.cam.position.toArray().every(Number.isFinite)&&d.cam.quaternion.toArray().every(Number.isFinite)?[]:['camera'])});
  if(!window.__dog)d.scene.traverse(q=>{if(!window.__dog&&Math.abs(q.position.x+1.25)<1e-6&&Math.abs(q.position.y-.78)<1e-6)window.__dog=q;});
  const left=[];if(!d.stop.state&&i.mode==='drive'){if(window.__dog&&!__dog.visible)left.push('dog missing from the truck');
    for(const s of st)if(s){const q=s.data;if(q.smateus?.held&&!q.smateus.sulk)left.push('bull still on the challenge rope');if(q.crane&&q.crane.hang&&!q.crane.hang.visible)left.push('crane load hidden');if(q.net&&!q.net.visible)left.push('basket net hidden');
      if(q.lajes&&q.lajes.mode!=='gone'&&(q.lajes.ring.visible||q.lajes.line.visible))left.push('runway rings left');if(q.cume?.live)left.push('herd still live');}}
  o.left=left;return o;});
async function blank(){const b=await page.screenshot({encoding:'base64',type:'jpeg',quality:60}).catch(()=>null);if(!b)return false;return page.evaluate(async b=>{const im=await createImageBitmap(await(await fetch('data:image/jpeg;base64,'+b)).blob()),c=new OffscreenCanvas(64,40),x=c.getContext('2d');
  // the middle of the picture, away from the panels at the edges
  x.drawImage(im,im.width*.25,im.height*.3,im.width*.5,im.height*.5,0,0,64,40);const p=x.getImageData(0,0,64,40).data;let s=0,q=0,n=64*40;for(let i=0;i<n;i++){const l=p[i*4]*.3+p[i*4+1]*.6+p[i*4+2]*.1;s+=l;q+=l*l;}return Math.sqrt(Math.max(0,q/n-(s/n)**2))<3.5;},b);}

// ---------- the checks ----------
let prev=null,modeFor=0,stopFor=0,still=0,from=null,held=new Set(),over={},leftover={},twice=0,last=Date.now(),blanks=0,silentBad=0,histBad=0;
async function check(){const s=await look().catch(e=>null);if(!s)return null;const now=Date.now(),dt=(now-last)/1000;last=now;const live=!s.cv&&!s.hidden;
  for(const k of s.over){over[k]=(over[k]||0)+dt;if(over[k]>.8)await fail('two overlays '+k,`${k} mode=${s.mode} stop=${s.stop} size=${size}`);}for(const k in over)if(!s.over.includes(k))delete over[k];
  if((s.cv||s.hidden)&&(s.playingAudio&&s.ctx==='running')){silentBad+=dt;if(silentBad>1.5)await fail('music while paused',`cv=${s.cv} hidden=${s.hidden}`);}else silentBad=0;
  if(s.playingAudio>1){twice+=dt;if(twice>4)await fail('two songs at once',s.playingAudio+' decks');}else twice=0;
  if(!s.ready)return s;
  if(s.nan.length)await fail('NaN',s.nan.join());
  if(Math.abs(s.x)>18432||Math.abs(s.z)>13824)await fail('truck off the island',`${s.x|0},${s.z|0}`);
  if(s.mode!=='title'&&s.mode!=='fly'&&s.mode!=='end'&&!s.puppet){if(s.y<s.ground-1.5)await fail('truck under ground',`y=${s.y} ground=${s.ground} zone=${s.zone}`);if(s.y>s.ground+14)await fail('truck in the sky',`y=${s.y} ground=${s.ground}`);if(Math.abs(s.roll)>1.2||Math.abs(s.pitch)>1.2)await fail('truck rolled over',`roll=${s.roll} pitch=${s.pitch}`);}
  if(live){modeFor=prev&&prev.mode===s.mode&&prev.zone===s.zone?modeFor+dt:0;stopFor=s.stop?stopFor+dt:0;
    if(['fly','cave','swim','lost'].includes(s.mode)&&modeFor>(s.mode==='cave'?32:22))await fail('stuck in '+s.mode,'zone '+s.zone);
    if(stopFor>48)await fail('challenge never ends',`${s.stop} zone ${s.zone}`);
    if(s.mode==='drive'&&held.has('ArrowUp')&&held.size===1&&!s.stop){if(!from||Math.hypot(s.x-from[0],s.z-from[1])>5){from=[s.x,s.z];still=0;}else if((still+=dt)>20)await fail('truck stuck with the throttle held',`zone ${s.zone} at ${s.x|0},${s.z|0}`);}else{from=null;still=0;}}
  if(prev?.ready){if(s.total<prev.total)await fail('score went down',prev.total+' -> '+s.total);if(s.medals.some((m,i)=>m<prev.medals[i]))await fail('medal went down',prev.medals+' -> '+s.medals);}
  const h=await page.evaluate(()=>({cv:document.body.classList.contains('cv'),st:history.state?.cv===1,path:location.href})).catch(()=>null);if(h&&!h.path.startsWith(url))await fail('left the site',h.path);
  if(h&&h.cv!==h.st&&live){histBad+=dt;if(histBad>2)await fail('CV and history disagree',JSON.stringify(h));}else histBad=0;
  if(s.quests>6)await fail('more than six quests',''+s.quests);
  for(const k of s.left){leftover[k]=(leftover[k]||0)+dt;if(leftover[k]>2.5)await fail('left behind: '+k,'zone '+s.zone);}for(const k in leftover)if(!s.left.includes(k))delete leftover[k];
  prev=s;return s;}

// ---------- things a visitor does (and a few debug shortcuts to get to the interesting places) ----------
const click=async sel=>{const p=await page.evaluate(sel=>{const e=document.querySelector(sel);if(!e)return null;const t=e.querySelector?.('.dot')||e,r=t.getBoundingClientRect(),c=getComputedStyle(e);if(!r.width||c.visibility==='hidden')return null;const x=r.x+r.width/2,y=r.y+r.height/2,h=document.elementFromPoint(x,y);return h&&(e===h||e.contains(h))?[x,y]:null;},sel);if(!p)return false;await page.mouse.click(...p);return sel;};
const tap=async(k,ms=60)=>{await page.keyboard.down(k);held.add(k);await sleep(ms);await page.keyboard.up(k);held.delete(k);return k;};
const ev=(f,a)=>page.evaluate(f,a);
const A={
  up:[14,async()=>{await page.keyboard.down('ArrowUp');held.add('ArrowUp');await sleep(500+int(3500));return'hold up';}],
  release:[3,async()=>{for(const k of held)await page.keyboard.up(k);held.clear();return'release all';}],
  steer:[8,()=>tap(pick(['ArrowLeft','ArrowRight']),100+int(1500))],
  back:[2,()=>tap('ArrowDown',200+int(2000))],
  space:[7,()=>tap('Space',40+int(900))],
  horn:[2,()=>tap('KeyH')],song:[1,()=>tap('KeyN')],reset:[2,()=>tap('KeyR')],enter:[2,()=>tap('Enter')],
  esc:[3,async()=>{await tap('Escape');await sleep(int(700));if(rnd()<.8&&(await look()).cv)await tap('Escape');return'escape';}],
  skip:[5,()=>click('#skip')],
  cv:[3,async()=>{const r=await click('#top [data-cv]')||await click('#end [data-cv]')||await click('#hero [data-cv]');await sleep(200+int(1500));if(rnd()<.85)await click('#back');return r&&'cv';}],
  map:[6,()=>click(`#map a:nth-of-type(${1+int(9)})`)],
  mapHere:[2,async()=>{const n=await ev(()=>window.__game?[...document.querySelectorAll('#map a')].findIndex(a=>a.hasAttribute('aria-current')):-1);return n<0?false:click(`#map a[aria-current]`);}],
  snd:[2,()=>click('#snd')],quests:[2,()=>click('#qs')],songName:[1,()=>click('#song')],
  drive:[2,()=>click('#drive')],again:[5,()=>click('#again')],place:[6,()=>click(`#places li:nth-child(${1+int(9)}) button`)],
  orbit:[1,async()=>{const[w,h]=size;await page.mouse.move(w*.5,h*.6);await page.mouse.down();await page.mouse.move(w*rnd(),h*rnd(),{steps:4});await page.mouse.up();return'drag';}],
  resize:[2,async()=>{size=pick([[1280,760],[390,700],[1920,1000],[800,360],[320,568],[1100,700]]);await page.setViewport({width:size[0],height:size[1]});return'resize '+size;}],
  hide:[2,async()=>{await other.bringToFront();const ms=300+int(3000);await sleep(ms);await page.bringToFront();last=Date.now();return'tab hidden '+ms+'ms';}],
  wait:[5,async()=>{await sleep(500+int(2500));return'wait';}],
  // ---- history: the CV is an entry of its own, so Back and Forward are fair game
  histBack:[3,async()=>{const u=page.url();if(!await ev(()=>history.state?.cv===1))return false;await ev(()=>history.back());await sleep(int(400));return'Back';}],
  histFwd:[2,async()=>{await ev(()=>history.forward());await sleep(int(400));return'Forward';}],
  double:[3,async()=>{const sel=pick(['#top [data-cv]','#back','#map a:nth-of-type('+(1+int(9))+')','#skip','#snd','#again']);const p=await click(sel);if(!p)return false;await click(sel);await click(sel);return'double '+sel;}],
  escTwice:[2,async()=>{await tap('Escape',20);await sleep(int(120));await tap(pick(['Escape','Escape','Enter']),20);return'escape twice';}],
  cvOpenReload:[REAL?0:1,async()=>{if(rnd()>.3)return false;if(!await click('#top [data-cv]'))return false;await page.reload();prev=null;held.clear();await page.waitForFunction('window.__game',{timeout:40000});const s=await look();if(s.cv)await fail('reload with the CV open left it open','mode='+s.mode);return'reload with CV open';}],
  // ---- debug shortcuts
  tpPlace:[3,()=>REAL?false:ev(([ix,p])=>{const G=__game;if(G.info().mode!=='drive'||G.dbg.stop.state)return false;const d=G.dbg;if(d.find(ix)<0){d.load(ix,1-Math.max(0,d.find(G.info().zone)));return'preload '+ix;}d.skip(ix,p);return'debug skip '+ix+' '+p;},[int(9),pick(['story','next'])])],
  tpGoal:[9,async()=>{if(REAL)return false;const r=await ev(async()=>{const G=__game,i=G.info(),d=G.dbg;if(i.mode!=='drive'||d.stop.state||i.phase==='done')return false;const{run}=await import(new URL('world/stage.js',location.href).href),r=run(d.tour.names[i.zone]),s0=d.tour.stops[i.zone];
      d.D.put(s0+(i.phase==='story'?r[1]:Math.min(r[2],d.tour.LEN-s0-12))-9);return'debug: just short of the light, '+i.zone+' '+i.phase;});if(r){await page.keyboard.down('ArrowUp');held.add('ArrowUp');await sleep(1200+int(2500));}return r;}],
  tpSpot:[2,()=>REAL?false:ev(r=>{const G=__game;if(G.info().mode!=='drive'||G.dbg.stop.state)return false;const d=G.dbg,c=d.c;for(const s of d.slots){if(!s||s.ix!==G.info().zone)continue;if(s.cave){c.x=s.cave.x;c.z=s.cave.z;c.y=d.ground(c.x,c.z);return'debug: into the cave';}}
    for(let k=20;k<500;k+=10)for(let a=0;a<6.28;a+=.4){const x=c.x+Math.cos(a+r)*k,z=c.z+Math.sin(a+r)*k;if(d.shore(x,z)<-4){c.x=x;c.z=z;c.y=0;return'debug: into the sea';}}return false;},rnd()*6)],
};
const only=opt('only')?.split(',');const bag=Object.entries(A).filter(([k])=>!only||only.includes(k)).flatMap(([k,[w]])=>Array(w).fill(k));

// during loading
const early=['up','space','enter','esc','cv','resize','hide','map','drive','snd','release','quests'];
while(!await ev(()=>!!window.__game||document.body.classList.contains('nogl')).catch(()=>false)&&Date.now()-t0<40000){if(rnd()<.35){const k=pick(early),r=await A[k][1]();if(r)log.push(`${stamp()} loading: ${r}`);}await sleep(250);await check();}
if(!await ev(()=>!!window.__game))await fail('game never started','no __game after 40 s');
else{
  if(rnd()<.6&&(await look()).mode==='title'){await ev(()=>__game.begin());log.push(stamp()+' begin');}
  const start=Date.now();let n=0;
  while(Date.now()-start<SECS*1000){const k=pick(bag);let r=false;try{r=await A[k][1]();}catch(e){await fail('script '+k,e.message);}
    if(r){const s=await check();const line=`${stamp()} ${r} -> ${s?.cv?'CV ':''}${s?.mode} z${s?.zone} ${s?.phase}${s?.stop?' ['+s.stop+']':''}`;log.push(line);if(LOG)console.log(line);
      await sleep(80+int(500));const q=await check();
      if(++n%7===0&&q&&!q.cv&&q.mode!=='title'&&!q.fade&&!q.hidden&&await blank()){await sleep(1500);const z=await look();if(!z.fade&&!z.cv&&await blank())await fail('black or flat picture',`mode=${z.mode} zone=${z.zone}`);}}}
  // afterwards, the up arrow alone must still move the story along
  for(const k of held)await page.keyboard.up(k);held.clear();if((await look()).cv)await click('#back');await page.keyboard.down('ArrowUp');held.add('ArrowUp');for(let i=0;i<50;i++){await sleep(500);await check();}
}
await browser.close();
if(fails.size){console.log(`FAIL seed ${SEED}: ${fails.size}`);for(const[k,f]of fails)console.log(`* ${k} @${f.at}s\n  ${f.detail}\n  ${f.shot}\n   `+f.trail.join('\n    '));process.exit(1);}
console.log(`PASS seed ${SEED} (${stamp()} s, ${log.length} actions)`);process.exit(0);
