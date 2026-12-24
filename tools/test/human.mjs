// Can a person drive this? A bot that looks ahead and steers with on/off keys, reacts late, misjudges and overcorrects, and
// always has the wheel (it never leaves the keys alone for long). usage: human.mjs [zone ...]   env: BRAKE=1 lifts off before bends
import {open,jump} from './lib.mjs';const zones=process.argv.slice(2).length?process.argv.slice(2).map(Number):[0,1,2,3,4,5,6,7,8],{g,done}=await open({w:480,h:300,limit:100});let bad=0;const all={runs:0,done:0};
for(const z of zones){await jump(g,z);const r=await g.evaluate((z,lift)=>{__game.pause(true);const d=__game.dbg,D=d.D,c=d.c,T=d.tour,st=d.slots[d.find(z)],s0=T.stops[z],rn={algar:[-120,0,86],barbara:[-212,-92,-14]}[T.names[z]]||[-120,0,135],eye=d.cam.position.clone(),DT=1/90,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),o={runs:12,done:0,hits:0,rescues:0,secs:0,own:0,n:0,where:{}};D.enter(st);
  for(let n=1;n<=o.runs;n++){let seed=n*7919+z*131;const R=()=>(seed=seed*16807%2147483647)/2147483647;for(let i=0;i<4;i++)R();D.put(Math.max(14,s0+rn[0]));let t=0,q=[],key=0,err=0,next=0,quiet=0,go=1;const skill=.15+R()*.12;
    for(;t<40;t+=DT){if(t>next){next=t+.5+R();err=(R()-.5)*2.2;}
      const look=6+Math.abs(c.v)*(.32+skill),[x,,]=T.at(c.s+look),p=T.side(c.s+look,D.lane(c.s+look)+err*.5),a=wrap(Math.atan2(p[1]-c.z,p[0]-c.x)-c.h-c.slip);q.push(a);const seen=q.length>18?q.shift():0;// 0.2 s behind
      if(Math.abs(seen)>.09)key=Math.sign(seen);else if(Math.abs(seen)<.035)key=0;let b=0;if(lift)for(let u=4;u<34;u+=5)b=Math.max(b,Math.abs(wrap(T.dir(c.s+u+5,3)-T.dir(c.s+u-5,3))));go=lift&&b>.45&&c.v>13?0:1;
      D.step(DT,{go,steer:key,drift:false});if(Math.round(t/DT)%4===0){eye.set(c.x-8,c.y+3,c.z);d.life.update(4*DT,t,eye,c,d.slots,true);}o.n++;o.own+=c.own?1:0;quiet-=DT;
      if(c.bump===1&&c.hit>3&&quiet<0){quiet=.6;o.hits++;const k=Math.round((c.s-s0)/20)*20;o.where[k]=(o.where[k]||0)+1;}if(c.rescue){c.rescue=0;o.rescues++;D.put(Math.min(c.s,s0+rn[2]-20));q=[];}
      if(c.wet){o.where.sea=(o.where.sea||0)+1;D.put(Math.min(c.s,s0+rn[2]-20));}if(c.s>=s0+rn[2]-4){o.done++;o.secs+=t;break;}}}
  o.secs=+(o.secs/Math.max(1,o.done)).toFixed(1);o.own=+(o.own/o.n).toFixed(2);delete o.n;D.put(s0-20);__game.pause(false);return o;},z,!!process.env.BRAKE);
  all.runs+=r.runs;all.done+=r.done;/* Angra's old town really is this narrow: a square left into an alley five metres wide */const ok=z===1?r.done>=r.runs-3&&r.rescues<=8:r.done>=r.runs-1&&r.rescues<=3;if(!ok)bad=1;console.log(ok?'PASS':'FAIL','zone',z,JSON.stringify(r));}
console.log(bad?'FAIL':'PASS human',all.done+'/'+all.runs);await done(bad);
