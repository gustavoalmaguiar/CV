// Engine, tyres, horn and the game's effects, all synthesised. Starts only after the first key or touch.
import {on as hear} from './bus.js';
const clamp01=x=>Math.max(0,Math.min(1,x));
// Every sound, built on any context, so a test can render them offline exactly as the game plays them.
export function rig(A,dest){
  // effects go through their own limiter, so a pile-up of them never clips and never pumps the music
  const out=A.createGain();{const c=A.createDynamicsCompressor(),trim=A.createGain();c.threshold.value=-5;c.knee.value=4;c.ratio.value=14;c.attack.value=.002;c.release.value=.18;trim.gain.value=.75;/* undoes the node's built-in make-up gain */out.connect(c);c.connect(trim);trim.connect(dest);}
  const gain=(v=0,to=out)=>{const g=A.createGain();g.gain.value=v;g.connect(to);return g;};
  const filt=(type,f,q=.7,to)=>{const n=A.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;if(to)n.connect(to);return n;};
  const osc=(type,f,to,t,end)=>{const o=A.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);o.connect(to);o.start(t);if(end)o.stop(end);return o;};
  const white=A.createBuffer(1,A.sampleRate*2,A.sampleRate),brown=A.createBuffer(1,A.sampleRate*2,A.sampleRate);{const w=white.getChannelData(0),b=brown.getChannelData(0);let v=0;for(let i=0;i<w.length;i++){w[i]=Math.random()*2-1;v=v*.96+w[i]*.04;b[i]=v*7;}}
  const noise=(to,t,end,buf=white)=>{const n=A.createBufferSource();n.buffer=buf;n.loop=true;n.connect(to);n.start(t,Math.random());if(end)n.stop(end);return n;};
  // silence, up to v, hold, then die away
  const env=(t,v,att,hold,rel,to=out)=>{const g=gain(0,to);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+att);g.gain.setValueAtTime(v,t+att+hold);g.gain.exponentialRampToValueAtTime(Math.max(1e-4,v*.01),t+att+hold+rel);g.gain.linearRampToValueAtTime(0,t+att+hold+rel+.02);return{g,end:t+att+hold+rel+.03};};
  const note=(f,t,v,hold,rel,type='triangle',att=.012)=>{const e=env(t,v,att,hold,rel);osc(type,f,e.g,t,e.end);};
  const sweep=(t,v,att,hold,rel,type,q,path,to=out,buf=white)=>{const e=env(t,v,att,hold,rel,to),f=filt(type,path[0][1],q,e.g);f.frequency.setValueAtTime(path[0][1],t);for(const[dt,hz]of path.slice(1))f.frequency.exponentialRampToValueAtTime(hz,t+dt);noise(f,t,e.end,buf);};
  const fall=(t,v,from,to,dur,type='sine')=>{const e=env(t,v,.006,0,dur),o=osc(type,from,e.g,t,e.end);o.frequency.exponentialRampToValueAtTime(to,t+dur*.8);};
  const now=t=>t??A.currentTime;
  // ---------- engine and road noise ----------
  const bus=gain(1,dest),low=filt('lowpass',320,2),eg=gain(0,bus),eng=[A.createOscillator(),A.createOscillator()];eng[0].type='sawtooth';eng[1].type='square';low.connect(eg);for(const o of eng){o.connect(low);o.start();}
  const hiss=gain(0,bus);noise(hiss,0,0,brown);
  function drive(v,go,air,rough,t){t=now(t);const gear=v<7?v/7:v<15?(v-7)/8:(v-15)/13,r=38+Math.min(1,gear)*46+Math.min(v,27)*.9+(air?22:0);eng[0].frequency.setTargetAtTime(r,t,.05);eng[1].frequency.setTargetAtTime(r*.5,t,.05);low.frequency.setTargetAtTime(220+go*380+v*11,t,.08);eg.gain.setTargetAtTime(.10+go*.09,t,.08);hiss.gain.setTargetAtTime(air?0:Math.min(.55,v*.013)*(rough?1.6:1),t,.1);}
  const idle=t=>{t=now(t);eg.gain.setTargetAtTime(0,t,.1);hiss.gain.setTargetAtTime(0,t,.1);};
  // ---------- tyres: held for as long as the truck slides ----------
  let tyre=null;
  function screech(yes,size=0,t){t=now(t);if(yes){if(!tyre){const g=gain(0),lp=filt('lowpass',2600,.5,g),a=filt('bandpass',950,7,lp),b=filt('bandpass',1420,9,lp),n=noise(a,t);n.connect(b);const lfo=A.createOscillator(),depth=A.createGain();lfo.frequency.value=11;depth.gain.value=55;lfo.connect(depth);depth.connect(a.frequency);depth.connect(b.frequency);lfo.start(t);tyre={g,a,b,n,lfo};g.gain.setTargetAtTime(.85,t,.09);}
        tyre.a.frequency.setTargetAtTime(950+size*70,t,.3);tyre.b.frequency.setTargetAtTime(1420+size*110,t,.3);}
    else if(tyre){const q=tyre;tyre=null;q.g.gain.cancelScheduledValues(t);q.g.gain.setTargetAtTime(0,t,.05);q.n.stop(t+.4);q.lfo.stop(t+.4);}}
  // ---------- one-shots ----------
  let roar=null;
  const s={drive,idle,screech,
    boost(t){t=now(t);const g=gain(1);roar=g;sweep(t,.3,.12,.35,.9,'bandpass',1.1,[[0,260],[.45,1900],[1.4,500]],g);
      const e=env(t,.2,.15,1.1,.7,g),f=filt('lowpass',460,3,e.g);const o=osc('sawtooth',52,f,t,e.end);o.frequency.exponentialRampToValueAtTime(116,t+.6);o.frequency.exponentialRampToValueAtTime(88,e.end);const o2=osc('sawtooth',53.3,f,t,e.end);o2.frequency.exponentialRampToValueAtTime(118,t+.6);
      f.frequency.setValueAtTime(220,t);f.frequency.exponentialRampToValueAtTime(700,t+.5);},
    boostEnd(t){if(roar){roar.gain.setTargetAtTime(0,now(t),.12);roar=null;}},
    near(side=1,hair=false,t){t=now(t);const p=A.createStereoPanner?A.createStereoPanner():null;let to=out;if(p){p.pan.setValueAtTime(side*.9,t);p.pan.linearRampToValueAtTime(side*.55,t+.4);p.connect(out);to=p;}
      sweep(t,hair?1.8:1.4,.11,.02,.3,'bandpass',1.6,[[0,420],[.13,hair?1900:1500],[.42,360]],filt('lowpass',2400,.5,to));},
    bloom(n=1,all=false,t){t=now(t);const S=[392,440,523.25,587.33,659.25,783.99,880,1046.5,1174.66,1318.51],f=S[Math.max(0,Math.min(9,n-1))];note(f,t,.28,.03,.4,'sine');note(f*2,t,.05,0,.18,'sine');note(f,t,.09,0,.22);
      if(all)[523.25,659.25,783.99,1046.5].forEach((q,i)=>note(q,t+.16+i*.08,.17,.04,.5));},
    combo(mult=2,t){t=now(t);const f=330*2**((mult-2)*2/12);note(f,t,.3,.02,.09);note(f*1.5,t+.07,.3,.03,.16);},
    lost(t){t=now(t);note(311,t,.22,.06,.16,'sine',.02);note(233,t+.15,.22,.08,.3,'sine',.02);},
    stamp(t){t=now(t);fall(t,.45,150,52,.2);sweep(t,.3,.004,0,.09,'lowpass',.7,[[0,900],[.08,250]]);
      // two barks from the dog in the back
      for(const[d,k]of[[.17,1],[.36,.93]]){const e=env(t+d,.75,.012,.03,.09),a=filt('bandpass',620*k,2.4,e.g),b=filt('bandpass',1350*k,4,e.g),o=osc('sawtooth',300*k,a,t+d,e.end);o.connect(b);o.frequency.exponentialRampToValueAtTime(430*k,t+d+.025);o.frequency.exponentialRampToValueAtTime(190*k,e.end);noise(a,t+d,e.end);}},
    fanfare(t){t=now(t);const lp=filt('lowpass',1900,.6,out);[[392,0,.1],[523.25,.15,.1],[659.25,.3,.55]].forEach(([f,d,hold])=>{const e=env(t+d,.11,.025,hold,.28,lp);osc('sawtooth',f*.997,e.g,t+d,e.end);osc('sawtooth',f*1.003,e.g,t+d,e.end);note(f/2,t+d,.06,hold,.25);});},
    chime(t){t=now(t);[523,659,784].forEach((f,i)=>note(f,t+i*.09,.15,.1,.18));},
    // the challenges: k 0..1 how hard
    swish(t){t=now(t);sweep(t,.45,.02,.05,.28,'bandpass',.8,[[0,3200],[.1,5200],[.34,1800]]);note(1318,t+.02,.1,.02,.3,'sine');},
    rim(k=1,t){t=now(t);for(const[f,v]of[[540,.3],[1290,.16],[2070,.08]])note(f,t,v*k,.005,.28,'sine',.003);},
    board(k=1,t){t=now(t);fall(t,.4*k,190,90,.14);sweep(t,.2*k,.003,0,.07,'bandpass',2,[[0,900],[.07,600]]);},
    bounce(k=1,t){t=now(t);fall(t,.42*k,170,70,.13);},
    throw(t){t=now(t);sweep(t,.3,.05,.02,.22,'bandpass',1.4,[[0,500],[.12,1500],[.28,700]]);},
    tick(t){t=now(t);note(880,t,.08,.005,.05,'sine',.003);},
    glint(n=0,t){t=now(t);const f=[523,587,659,784,880,1047,1175,1319][n&7];note(f,t,.24,.03,.5,'sine');note(f*2.01,t,.09,.01,.35,'sine');note(f*3,t+.06,.05,0,.3,'sine');},
    dud(t){t=now(t);note(196,t,.2,.04,.18,'triangle',.008);note(147,t+.09,.2,.05,.24,'triangle',.008);},
    clunk(k=1,t){t=now(t);fall(t,.55*k,95,42,.3);note(233,t,.16*k,.01,.35,'triangle',.003);note(377,t,.09*k,.01,.28,'sine',.003);sweep(t,.28*k,.003,0,.12,'bandpass',1.5,[[0,1500],[.1,500]]);},
    boom(t){t=now(t);fall(t,.32,120,40,.4);sweep(t+.03,.12,.01,.05,.5,'highpass',.5,[[0,2600],[.45,1100]]);},
    horn(t){t=now(t);const g=env(t,.10,.02,.34,.06);for(const f of[392,494])osc('square',f,g.g,t,g.end);},
    // somebody taken off their feet: a short "oi", never the same pitch twice
    oof(k=.5,t){t=now(t);const f=(150+Math.random()*140)*(1+k*.2),e=env(t,.2+k*.16,.012,.05,.14),a=filt('bandpass',720,3,e.g),b=filt('bandpass',1150,5,e.g),o=osc('sawtooth',f,a,t,e.end);o.connect(b);o.frequency.exponentialRampToValueAtTime(f*1.5,t+.06);o.frequency.exponentialRampToValueAtTime(f*.7,e.end);},
    // wood, plastic and tin going everywhere
    clatter(k=.5,t){t=now(t);for(let i=0;i<4;i++){const d=i*.045+Math.random()*.04;sweep(t+d,(.32-i*.05)*k,.002,0,.06,'bandpass',4,[[0,700+Math.random()*2200],[.06,500]]);}fall(t,.3*k,230,110,.1,'triangle');},
    thud(k=1,t){t=now(t);fall(t,.5*k,110,38,.24);},
    land(k=1,t){t=now(t);fall(t,.5*clamp01(.35+k),92,36,.3);sweep(t,.28*clamp01(.3+k),.006,.01,.16,'lowpass',.8,[[0,520],[.15,130]],out,brown);},
    splash(t){t=now(t);const soft=filt('lowpass',2600,.5,out);sweep(t,.55,.02,.06,.9,'lowpass',.6,[[0,2400],[.25,1200],[.95,260]],soft);sweep(t+.05,.2,.05,.1,.7,'bandpass',.9,[[0,1400],[.8,700]],soft);fall(t,.3,130,45,.3);
      for(let i=0;i<9;i++){const d=.18+i*.075+Math.random()*.05,f=380+Math.random()*700;fall(t+d,.05,f,f*1.7,.07);}}};
  s.engineBus=bus;return s;}

export function makeAudio(){let A,on=true,main,s,paused=false,music=false,mult=1,boosting=false;const hooks=[],last={};try{on=localStorage.getItem('sound')!=='off'}catch{}
  const away=()=>paused||document.hidden;
  // the context sleeps with the game. iOS may also hand it over suspended when it was not made inside a tap
  // (A.state lags behind a suspend() just asked for, so it is not consulted here)
  const wake=()=>{if(!A||away())return;A.resume().catch(()=>{});};
  const tell=gesture=>{for(const f of hooks)f(gesture);};
  const boot=()=>{if(A){wake();return;}const C=window.AudioContext||window.webkitAudioContext;if(!C)return;A=new C();main=A.createGain();main.gain.value=on?.5:0;main.connect(A.destination);s=rig(A,main);wake();tell(true);};
  const gesture=()=>{if(A){wake();tell(true);}};for(const e of['pointerdown','pointerup','touchend','keydown'])addEventListener(e,gesture,{capture:true,passive:true});
  document.addEventListener('visibilitychange',()=>{if(!A)return;document.hidden?A.suspend().catch(()=>{}):wake();tell(false);});
  const live=()=>A&&on&&!away();
  // game events. A thud asked for twice at once (by the bus and by the game loop) sounds once
  const once=(key,ms=150)=>{const t=performance.now();if(t-(last[key]||-1e9)<ms)return false;last[key]=t;return true;};
  const when=(type,f)=>hear(type,d=>{if(live()&&A.state==='running')f(d||{});});
  hear('drift',d=>{if(!d.on)s?.screech(false);else if(live())s.screech(true,d.size||0);});
  hear('boost',d=>{if(!d.on){s?.boostEnd();boosting=false;}else if(live()&&once('boost',300))s.boost();});
  when('near',d=>s.near(d.side<0?-1:1,d.hair));when('bloom',d=>s.bloom(d.n,d.all));
  hear('combo',d=>{const m=d.mult||1;if(m!==mult){const up=m>mult,had=mult>1;mult=m;if(live()){if(up&&m>1)s.combo(m);else if(!up&&m<=1&&had)s.lost();}}});
  // a gate or a lantern caught, and a firework going off
  when('catch',d=>s.bloom(d.n));when('boom',()=>{if(once('boom',140))s.boom();});
  when('stamp',d=>{s.stamp();if(d.medal>=3)s.fanfare(A.currentTime+.65);});
  const land=k=>{if(live()&&once('land',250))s.land(k);};
  when('sfx',d=>d.name==='win'?s.fanfare():d.name==='clatter'?once('clatter',70)&&s.clatter(d.k):s[d.name]?.(d.k));
  hear('air',d=>{if(!d.on&&d.t>.3)land(Math.min(1,d.t*.8));});
  const splash=()=>{if(live()&&once('splash',600))s.splash();};hear('splash',splash);
  return{boot,splash,land,get on(){return on},get ctx(){return A},get out(){return main},get stopped(){return away()},
    // the radio asks to be told of taps, pauses and the sound button
    watch(f){hooks.push(f);},
    // with music playing the engine makes room for it
    music(v){if(!A||v===music)return;music=v;s.engineBus.gain.setTargetAtTime(v?.45:1,A.currentTime,.4);},
    pause(v){paused=!!v;if(A){if(v){s.idle();s.screech(false);s.boostEnd();A.suspend().catch(()=>{});}else wake();}tell(false);},
    toggle(){on=!on;boot();if(A){main.gain.setTargetAtTime(on?.5:0,A.currentTime,.05);if(!on)s.screech(false);}try{localStorage.setItem('sound',on?'on':'off')}catch{}tell(true);return on;},
    horn(){if(live())s.horn();},oof(k){if(live()&&once('oof',220))s.oof(k);},thud(k){if(live())s.thud(k);},chime(){if(live()){s.chime();tell('fanfare');}},
    set(v,go,air,rough){if(!A||away())return;s.drive(v,go,air,rough);if(v<4)s.screech(false);},
    hush(){if(A){s.idle();s.screech(false);s.boostEnd();}}};
}
