// How long the up arrow alone leaves you crawling behind something. usage: pace.mjs [stops]
import {open,jump} from './lib.mjs';const{g,wait,done}=await open({w:700,h:460,limit:78});const Z=process.argv.slice(2).map(Number);let bad=0;
for(const z of Z.length?Z:[0,1,2]){await jump(g,z);await wait(200);await g.keyboard.down('ArrowUp');const V=[];const t0=Date.now();while(Date.now()-t0<24000){await wait(100);const[m,v]=await g.evaluate(()=>[__game.info().mode+__game.info().zone,__game.dbg.c.v]);if(m!=='drive'+z)break;V.push(v);}await g.keyboard.up('ArrowUp');
  const slow=V.slice(20).filter(v=>v<9).length/10,mean=V.reduce((a,b)=>a+b,0)/V.length;console.log(`stop ${z}: ${(V.length/10).toFixed(1)} s, mean ${mean.toFixed(1)} m/s, top ${Math.max(...V).toFixed(0)}, below 9 m/s for ${slow.toFixed(1)} s`);}
await done();
