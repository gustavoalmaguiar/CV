// The percentage on the Drive button has to be honest: it starts early, never steps back, never sits still for long, and
// follows the clock. usage: node tools/test/loading.mjs [mbit=10] [phone] [pressed]    URL=https://... tests a live site.
import {CH,OUT,serve} from './lib.mjs';import p from 'puppeteer-core';import fs from 'fs';
const a=process.argv.slice(2),mbit=+(a.find(x=>+x)??10),phone=a.includes('phone'),pressed=a.includes('pressed');setTimeout(()=>{console.log('TIMEOUT');process.exit(1)},55000).unref();
const s=process.env.URL?null:await serve(),url=process.env.URL||`http://127.0.0.1:${s.port}/`,bad=[];
const b=await p.launch({executablePath:CH,headless:true,args:['--use-angle='+(process.platform==='darwin'?'metal':'default'),'--enable-gpu','--ignore-gpu-blocklist']}),g=await b.newPage(),c=await g.createCDPSession();
await g.setViewport(phone?{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true}:{width:1280,height:760});g.on('pageerror',e=>bad.push(e.message));
await c.send('Network.enable');await c.send('Network.emulateNetworkConditions',{offline:false,latency:30,downloadThroughput:mbit*125000,uploadThroughput:mbit*125000});
await g.evaluateOnNewDocument(()=>{const L=window.__pct=[];const look=()=>{const n=document.querySelector('.spin b');if(n){const v=parseInt(n.textContent);if(L.at(-1)?.[1]!==v)L.push([performance.now(),v]);}if(window.__game)window.__end??=performance.now();else requestAnimationFrame(look);};requestAnimationFrame(look);});
await g.goto(url,{waitUntil:'domcontentloaded'});if(pressed)await g.click('#drive');fs.mkdirSync(OUT,{recursive:true});const name=`${OUT}/loading_${phone?'phone':'wide'}${pressed?'_pressed':''}.png`;
await g.waitForFunction('window.__pct?.at(-1)?.[1]>=45||window.__game');await g.screenshot({path:name});
await g.waitForFunction('window.__end',{timeout:45000});
const r=await g.evaluate(()=>({L:__pct,end:__end,w:performance.getEntriesByType('resource').filter(e=>!/fonts/.test(e.name)).reduce((n,e)=>n+e.decodedBodySize,0),src:+(document.documentElement.innerHTML.match(/sum\/(\d+)/)?.[1])}));
let back=0,gap=0,gapAt=0,off=0;for(let i=1;i<r.L.length;i++){if(r.L[i][1]<r.L[i-1][1])back++;const d=r.L[i][0]-r.L[i-1][0];if(d>gap){gap=d;gapAt=r.L[i-1][1];}}
for(const[t,v]of r.L)off=Math.max(off,Math.abs(v-t/r.end*100));const last=r.L.at(-1),tail=r.end-last[0],drift=(r.w/r.src-1)*100;
console.log(`${mbit} Mbit ${phone?'phone':'wide'}: ready ${(r.end/1000).toFixed(1)} s, first figure at ${(r.L[0][0]/1000).toFixed(2)} s, last ${last[1]}% held ${(tail/1000).toFixed(2)} s`);
console.log([.1,.2,.3,.4,.5,.6,.7,.8,.9].map(k=>`${k*100|0}%:${r.L.filter(x=>x[0]<=k*r.end).at(-1)?.[1]??'-'}`).join('  '),' <- time passed : figure shown');
const ok=(v,m)=>{console.log(v?'PASS':'FAIL',m);if(!v)process.exitCode=1;};
ok(!bad.length,'no page errors '+bad.slice(0,2).join(' '));ok(!back,'never steps back');ok(last[1]>=85,'gets to 85 or more before the game starts');ok(gap<Math.max(1200,r.end*.15),`longest wait on one figure ${(gap/1000).toFixed(2)} s, at ${gapAt}%`);ok(off<25,`furthest from the clock ${off.toFixed(0)} points`);ok(Math.abs(drift)<3,`WEIGHT in tools/page.py is ${r.src}, really ${r.w} (${drift.toFixed(1)}%)`);
console.log('picture',name);await b.close();s?.close();process.exit(process.exitCode||0);
