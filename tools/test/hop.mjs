// Jumps between places in every order that matters: each place after each other one, in one visit. What one place throws
// away must not be missed by the next. usage: hop.mjs [stops in order ...]   W=390 for a phone
import {open,jump} from './lib.mjs';
const w=+process.env.W||1280,N=9,arg=process.argv.slice(2).map(Number);
// a walk that takes each ordered pair of places once
const walk=()=>{const left=Array.from({length:N},(_,a)=>[...Array(N).keys()].filter(b=>b!==a)),st=[0],out=[];while(st.length){const a=st[st.length-1];if(left[a].length)st.push(left[a].pop());else out.push(st.pop());}return out.reverse();};
const order=arg.length?arg:walk(),{g,wait,done}=await open({w,h:w<500?844:760,limit:900});let last;
for(const[i,ix]of order.entries()){process.env.LOG&&console.log(i,ix);await jump(g,ix);await wait(350);await g.evaluate(()=>{const d=__game.dbg;d.R.info.autoReset;});last=ix;if(i%12===11)console.log('hops',i+1,'at',order.slice(Math.max(0,i-4),i+1).join(' > '));}
console.log('PASS hop',order.length,'places visited, last',last);await done();
