// Who is driving? Never steered: the road does it, all the way. Steered: the wheel is the player's until they are back on
// the road and leave it alone. usage: steer.mjs
import {open,jump} from './lib.mjs';const{g,wait,done}=await open({w:640,h:400,limit:58});let bad=0;const say=(ok,...m)=>{if(!ok)bad=1;console.log(ok?'PASS':'FAIL',...m);};
await jump(g,5);await wait(300);const r=await g.evaluate(()=>{__game.pause(true);const d=__game.dbg,D=d.D,c=d.c,st=d.slots[d.find(5)],s0=st.s0,DT=1/90,o={};D.enter({...st,solid:{},traffic:[],parked:[],near:(x,z,q)=>q,herd:()=>[]});
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),run=(sec,steer,go=1)=>{for(let i=0;i<sec*90;i++)D.step(DT,{go,steer});},ang=()=>Math.abs(wrap(c.h+c.slip-d.tour.dir(c.s)))*57.3;
  D.put(s0-200);run(6,0);o.auto={own:c.own,off:+c.off.toFixed(1)};
  // turn off the road and let go: it has to keep going where it points
  for(const[k,side]of[['left',-1],['right',1]]){D.put(s0-150);run(2,0);run(.45,side);const a0=ang();run(1.4,0);o[k]={turned:Math.round(a0),after:Math.round(ang()),own:c.own,away:+Math.abs(c.lat).toFixed(1),v:+c.v.toFixed(1),cap:Math.round(c.cap)};}
  // a nudge on the road: the driver keeps it for a while, then the road takes over again
  D.put(s0-180);run(2,0);run(.08,1);run(.08,-1);o.nudge=[c.own];run(2.2,0);o.nudge.push(c.own,+c.off.toFixed(1));
  // just off the road, no hands at all: brought back
  D.put(s0-150,8);c.v=12;run(.05,1);const L=[];for(let i=0;i<14;i++){run(1,0,.6);L.push(Math.round(c.off));}o.back=L;D.enter(st);D.put(s0-60);__game.pause(false);return o;});
say(!r.auto.own&&r.auto.off<2.6,'never steered: the road drives',JSON.stringify(r.auto));for(const k of['left','right'])say(r[k].own&&r[k].after>r[k].turned-9&&r[k].cap>20,'turned off '+k+' and let go: stays off, no speed limit',JSON.stringify(r[k]));
say(r.nudge[0]&&!r.nudge[1],'a nudge: the road takes over again later',JSON.stringify(r.nudge));say(r.back.at(-1)<6||Math.min(...r.back.slice(4))<6,'hands off beside the road: brought back',JSON.stringify(r.back));console.log(bad?'FAIL':'PASS steer');await done(bad);
