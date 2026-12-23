// The truck radio: nine songs by Vtype, used with permission. Two media elements take turns, so at most two songs are
// held, and only as compressed bytes. Without site/assets/radio, or without a network, it stays quiet and says nothing.
import {emit,on} from './bus.js';
const LEVEL=.6,FADE=2.5,AHEAD=25; // music level under the master, crossfade seconds, seconds played before the next is fetched
// the path to the speakers after the two decks: cave wall, a touch of car stereo, ducking, level
export function stereo(A,out){const f=(type,hz,q=.7,db=0)=>{const n=A.createBiquadFilter();n.type=type;n.frequency.value=hz;n.Q.value=q;n.gain.value=db;return n;};
  const wall=f('lowpass',20000,.5),bass=f('lowshelf',140,.7,1.5),top=f('highshelf',9000,.7,-2),duck=A.createGain(),level=A.createGain();level.gain.value=LEVEL;wall.connect(bass);bass.connect(top);top.connect(duck);duck.connect(level);level.connect(out);return{wall,duck,level};}
export function makeRadio(au){
  let heard,usual=0,worker,asked=0,list=null,listP=null,stash=null,started=false,cur=null,want=0,pending=false,fails=0,G=null,muffled=false,story=false,finale=false,dipUntil=0,shown=-1;
  const waiting=new Map(),live=new Set();
  const call=i=>new Promise(ok=>{if(!worker){try{worker=new Worker(new URL('./radio-worker.js',import.meta.url));}catch{ok(null);return;}worker.onmessage=({data})=>{waiting.get(data.id)?.(data.v);waiting.delete(data.id);};worker.onerror=e=>{e.preventDefault?.();for(const f of waiting.values())f(null);waiting.clear();};}const id=++asked;waiting.set(id,ok);worker.postMessage({id,i});});
  const index=()=>listP??=call().then(l=>{list=l;if(!l)listP=null;return l;});
  const decks=[0,1].map(()=>{const el=new Audio();el.preload='auto';el.disableRemotePlayback=true;return{el,i:-1,url:null,token:0,ready:null,unlocked:false,g:null};});
  const release=d=>{d.token++;d.cancel?.();d.i=-1;d.ready=null;d.el.pause();if(d.url){d.el.removeAttribute('src');d.el.load();URL.revokeObjectURL(d.url);live.delete(d.url);d.url=null;}if(d.g){d.g.gain.cancelScheduledValues(0);d.g.gain.value=0;}};
  // fetch song i into a deck; resolves true when it can play
  const load=(d,i)=>{release(d);d.i=i;const token=d.token;const bytes=stash&&stash.i===i?stash.p:call(i);stash=null;
    return d.ready=bytes.then(blob=>{if(d.token!==token)return false;if(!blob)return false;d.url=URL.createObjectURL(blob);live.add(d.url);
      return new Promise(ok=>{const el=d.el,done=v=>{d.cancel=null;el.removeEventListener('canplay',yes);el.removeEventListener('error',no);ok(v&&d.token===token);},yes=()=>done(true),no=()=>done(false);el.addEventListener('canplay',yes);el.addEventListener('error',no);d.cancel=no;el.src=d.url;el.load();});});};
  const build=()=>{const A=au.ctx;if(!A||G)return;const an=A.createAnalyser();an.fftSize=2048;an.connect(au.out);const{wall,duck}=stereo(A,an);G={wall,duck,an};
    for(const d of decks){d.g=A.createGain();d.g.gain.value=0;try{A.createMediaElementSource(d.el).connect(d.g);}catch{G=null;return;}d.g.connect(wall);}};
  const ramp=(d,v,s)=>{const t=au.ctx.currentTime,p=d.g.gain,from=p.value;p.cancelScheduledValues(t);p.setValueAtTime(from,t);p.linearRampToValueAtTime(v,t+s);};
  const ducking=()=>{if(!G)return;const t=au.ctx.currentTime,base=finale?.4:story?.45:1,p=G.duck.gain;p.cancelScheduledValues(t);if(performance.now()<dipUntil){p.setTargetAtTime(Math.min(base,.3),t,.08);p.setTargetAtTime(base,t+(dipUntil-performance.now())/1000,.5);}else p.setTargetAtTime(base,t,.3);};
  const dip=ms=>{dipUntil=performance.now()+ms;ducking();};
  on('story',d=>{story=!!d?.on;ducking();});on('finale',d=>{finale=!!d?.on;ducking();});on('stamp',d=>dip(d?.medal>=3?2400:900));
  // ---------- playing ----------
  const may=()=>au.on&&!au.stopped;
  const announce=d=>{if(shown===d.i||!list)return;shown=d.i;emit('song',{artist:list.artist,title:list.titles[d.i]});};
  const play=d=>{if(!may())return;d.el.play().then(()=>{d.unlocked=true;if(cur===d){au.music(true);announce(d);}},e=>{if(e?.name==='NotAllowedError')d.unlocked=false;});};
  // change to song i: load it in the free deck, then cross over
  async function change(i){want=i;if(!started||!may())return;if(!list&&!await index())return;if(!G)return;i=want%=list.titles.length;if(cur?.i===i){pending=false;return;}
    const d=cur===decks[0]?decks[1]:decks[0];pending=true;const p=d.i===i&&d.ready?d.ready:load(d,i),token=d.token,ok=await p;if(want!==i||d.token!==token)return;
    if(!ok){pending=false;release(d);if(++fails<3)change((i+1)%list.titles.length);return;}
    pending=false;fails=0;const old=cur;cur=d;ramp(d,1,old?1.2:FADE);play(d);
    if(old){ramp(old,0,1.2);const was=old.token;setTimeout(()=>{if(old.token===was&&cur!==old)release(old);},1400);}}
  const next=()=>change((want+1)%(list?.titles.length||9));
  for(const d of decks){d.el.addEventListener('timeupdate',()=>{if(d!==cur||pending||!list||d.el.paused)return;const at=d.el.currentTime,len=d.el.duration,n=(d.i+1)%list.titles.length,o=d===decks[0]?decks[1]:decks[0];
        if(at>Math.min(AHEAD,len*.4)&&o.i===-1)load(o,n);
        if(len-at<FADE&&want===d.i)next();});
    d.el.addEventListener('ended',()=>{if(d===cur&&want===d.i)next();});}
  // taps, pause, hidden tab and the sound button
  const sync=why=>{if(why==='fanfare'){dip(900);return;}if(!started)return;if(why===true)unlock(); // a tap: unlock any deck iOS has not yet
    
    if(!may()){for(const d of decks)if(d.url)d.el.pause();au.music(false);return;}
    build();if(!G)return;if(!cur){if(!pending)change(want);return;}if(cur.el.paused&&!cur.el.ended)play(cur);};
  au.watch(sync);
  // a change that was cut short (a pause at the wrong moment, a stalled download) must never leave the radio silent for good
  let stuck=0,clock=-1;setInterval(()=>{if(!started||!may()||!G||!list){stuck=0;clock=-1;return;}
    // a busy machine can freeze the audio clock while it still says running: only a restart wakes it
    const A=au.ctx;if(A.state==='running'&&A.currentTime===clock){clock=-1;A.suspend().then(()=>{if(may())A.resume();});return;}clock=A.currentTime;
    if(pending){if(++stuck>7){stuck=0;pending=false;change((want+1)%list.titles.length);}return;}stuck=0;
    if(!cur)change(want);else if(want!==cur.i)change(want);else if(cur.el.ended)next();else if(cur.el.paused&&cur.unlocked)play(cur);},2000);
  // a few milliseconds of nothing: playing it inside a tap lets iOS start the real song later
  let hushUrl;const silence=()=>{if(!hushUrl){const n=400,b=new DataView(new ArrayBuffer(44+n));const w=(o,s)=>[...s].forEach((c,k)=>b.setUint8(o+k,c.charCodeAt(0)));w(0,'RIFF');b.setUint32(4,36+n,true);w(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);b.setUint32(24,8000,true);b.setUint32(28,8000,true);b.setUint16(32,1,true);b.setUint16(34,8,true);w(36,'data');b.setUint32(40,n,true);new Uint8Array(b.buffer,44).fill(128);hushUrl=URL.createObjectURL(new Blob([b],{type:'audio/wav'}));}return hushUrl;};
  const unlock=()=>{for(const d of decks)if(!d.unlocked&&d.i===-1){d.el.src=silence();d.unlocked=true;d.el.play().then(()=>{if(d.i===-1)d.el.pause();},e=>{if(e?.name==='NotAllowedError')d.unlocked=false;});}};
  return{
    // true on a loud moment of the song, for things that like to go off in time
    beat(){if(!G||!cur||cur.el.paused)return false;heard??=new Float32Array(G.an.fftSize);G.an.getFloatTimeDomainData(heard);let q=0;for(let i=0;i<heard.length;i+=4)q+=heard[i]*heard[i];const r=Math.sqrt(q*4/heard.length),hit=r>usual*1.2&&r>.02;usual+=(r-usual)*.1;return hit;},
    // the game is ready to be played: fetch the first song, if anyone is going to hear it
    warm(){if(!au.on||stash||started)return;setTimeout(async()=>{if(!started&&!stash&&await index())stash={i:0,p:call(0)};},600);},
    // the drive has begun. Safe to call again and again
    start(){if(started)return;build();if(!au.ctx)return;started=true;unlock();change(want);},
    skip(){if(!started||!may())return;next();},
    muffle(v){if(v===muffled||!G)return;muffled=v;const t=au.ctx.currentTime;G.wall.frequency.setTargetAtTime(v?420:20000,t,v?.5:.25);},
    // for the tests
    info(){const b=G?new Float32Array(G.an.fftSize):null;let rms=0;if(b){G.an.getFloatTimeDomainData(b);for(const x of b)rms+=x*x;rms=Math.sqrt(rms/b.length);}
      return{ctx:au.ctx?.state,clock:au.ctx?.currentTime,started,want,title:cur&&list?list.titles[cur.i]:null,playing:!!cur&&!cur.el.paused,time:cur?cur.el.currentTime:0,duration:cur?cur.el.duration:0,rms,blobs:live.size,decks:decks.map(d=>d.i),muffled,duck:G?G.duck.gain.value:1};},
    seek(s){if(cur)cur.el.currentTime=s;}};
}
