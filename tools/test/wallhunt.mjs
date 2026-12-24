// Many kinds of player drive every stop, physics only (D.step, no rendering), and every wall they meet is counted.
// usage: wallhunt.mjs [stop ...]   no stops = all nine, in two browsers   env: SEEDS (24), ONLY=up,taps,... , ROOT, OUT
import fs from 'fs';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';import {open,jump,OUT} from './lib.mjs';
const SEEDS=+process.env.SEEDS||24;
const PLAYERS=process.env.ONLY?process.env.ONLY.split(','):['up','taps','press','late','offroad','upagain','reverse'];
const args=process.argv.slice(2).map(Number);
fs.mkdirSync(OUT,{recursive:true});
if(args.length||process.env.PART){await worker(args);}else{await main();}

async function main(){
  const t0=Date.now(),groups=[[1,2,4,7],[0,3,5,6,8]];
  const parts=await Promise.all(groups.map((g,i)=>new Promise((ok,no)=>{const f=path.join(OUT,`walls${i}.json`);const p=spawn(process.execPath,[fileURLToPath(import.meta.url),...g],{env:{...process.env,PART:f},stdio:['ignore','inherit','inherit']});p.on('exit',c=>c?no(Error('worker '+c)):ok(JSON.parse(fs.readFileSync(f))));})));
  const all=parts.flat().sort((a,b)=>a.z-b.z);fs.writeFileSync(path.join(OUT,'walls.json'),JSON.stringify(all));const ok=report(all);console.log('took',((Date.now()-t0)/1000).toFixed(0),'s');console.log(ok?'PASS walls':'FAIL walls');process.exit(ok?0:1);
}

async function worker(stops){
  const{g}=await open({w:1280,h:760,limit:600});const out=[];
  for(const z of stops){
    await g.evaluate(()=>__game.pause(false));await jump(g,z);
    await new Promise(r=>setTimeout(r,400));await g.waitForFunction(z=>{const d=__game.dbg;return d.find(z)>=0},{},z);
    const r=await g.evaluate(sim,z,SEEDS,PLAYERS);out.push(r);
    process.stdout.write(`stop ${z} ${r.name} simulated\n`);
  }
  fs.writeFileSync(process.env.PART||path.join(OUT,'walls.json'),JSON.stringify(out));if(!process.env.PART)report(out);process.exit(0);
}

// ---------------- runs inside the page ----------------
function sim(z,SEEDS,PLAYERS){
  __game.pause(true);__game.lock=1;
  const d=__game.dbg,D=d.D,c=d.c,tour=d.tour,st=d.slots[d.find(z)],name=tour.names[z],s0=tour.stops[z];
  D.enter(st);
  const RUN={algar:[-120,0,86],barbara:[-212,-92,-14]},rn=RUN[name]||[-120,0,135];
  const start=Math.max(s0+rn[0],14),end=Math.min(s0+rn[2],tour.LEN-12);
  const eye=d.cam.position.clone(),DT=1/90,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const folk0=st.folk.map(p=>({...p})),traf0=st.traffic.map(v=>({...v}));
  // ---- what is a solid entry? told apart by height and radius, as the game registers them
  const kind=(q,moving)=>{const[x0,z0,x1,z1,h,r]=q,pt=x0===x1&&z0===z1;if(moving)return r===.42?'cow':'traffic';
    if(h===99){if(r===0)return 'building';if(r===.88)return 'parked car';if(r===.1)return 'road sign';if(r===.2&&pt)return 'power pole';if(r===.12&&pt)return 'lamp post';if(r===.25&&pt)return 'bench/bin';if(r===.08)return 'bunting mast';if(r===.6)return 'bus shelter';if(r===.55)return 'recycling bins';if(r===.7)return 'stone cross';if(r===.75)return 'cafe table';if(r===1.25)return 'container';if(r===1.9)return 'excavator';return pt?'tree':'other';}
    return h>=2?'high wall':'field wall';};
  const entries=()=>{const L=[];for(const k in st.solid)for(const q of st.solid[k])L.push(q);return L;};
  const segd=(px,pz,q)=>{const ex=q[2]-q[0],ez=q[3]-q[1],t=Math.max(0,Math.min(1,((px-q[0])*ex+(pz-q[1])*ez)/(ex*ex+ez*ez||1))),dx=px-q[0]-ex*t,dz=pz-q[1]-ez*t,l=Math.hypot(dx,dz)||1e-4;return{gap:l-q[5],nx:dx/l,nz:dz/l};};
  // nearest solid to the three discs of the truck
  const culprit=(x,y,h,fixed)=>{let best=null;const mv=[];if(!fixed)st.near(x,y,mv);const test=(q,m)=>{if(Math.abs((q[0]+q[2])/2-x)>12||Math.abs((q[1]+q[3])/2-y)>12)return;for(const f of[1.5,.1,-1.35]){const e=segd(x+Math.cos(h)*f,y+Math.sin(h)*f,q),gap=e.gap-.9;if(!best||gap<best.gap)best={gap,nx:e.nx,nz:e.nz,q,m,f};}};
    const i=Math.floor(x/16),j=Math.floor(y/16);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const q of st.solid[(i+a)+','+(j+b)]||[])test(q,false);for(const q of mv)test(q,true);return best;};

  // ---- the road itself: how much room is there for a truck on the lane, and how sharp is it
  const geo={tight:[],sharp:[],minR:1e9};{const all=entries();let open=null;
    for(let s=start;s<=end;s+=.5){const l=D.lane(s),[x,y,h]=tour.side(s,l);
      // room beside the truck (1.8 m wide, 2.85 m between the end discs) when it sits on the lane
      const room=side=>{let o=0;for(;o<=3;o+=.1){const[X,Y]=tour.side(s,l+side*o);const q=culprit(X,Y,h,true);if(q&&q.gap<0)return{o:+o.toFixed(1),q};}return{o:3,q:null};};
      const here=culprit(x,y,h,true),L=room(-1),R=room(1),blocked=here&&here.gap<0,w=blocked?0:L.o+R.o;
      if(blocked||w<1.2){const q=(blocked?here:(L.o<R.o?L:R).q);const k=q?kind(q.q,q.m):'?';if(!open||s-open.to>1){open={from:+(s-s0).toFixed(1),to:s,room:w,depth:0,x:+x.toFixed(1),z:+y.toFixed(1),lat:+l.toFixed(2),kind:{},};geo.tight.push(open);}open.to=s;open.room=Math.min(open.room,+w.toFixed(1));if(blocked)open.depth=Math.max(open.depth,+(-here.gap).toFixed(2));open.kind[k]=(open.kind[k]||0)+1;}
      const turn=Math.abs(wrap(tour.dir(s+5)-tour.dir(s-5))),rad=10/Math.max(turn,1e-6);geo.minR=Math.min(geo.minR,rad);if(rad<14){const last=geo.sharp.at(-1);if(last&&s-last.to<2){last.to=s;if(rad<last.r)Object.assign(last,{r:rad,x:+x.toFixed(1),z:+y.toFixed(1)});}else geo.sharp.push({from:+(s-s0).toFixed(1),to:s,r:rad,x:+x.toFixed(1),z:+y.toFixed(1)});}}
    for(const t of geo.tight)t.to=+(t.to-s0).toFixed(1);for(const t of geo.sharp){t.to=+(t.to-s0).toFixed(1);t.r=+t.r.toFixed(1);}geo.minR=+geo.minR.toFixed(1);
    // wall pieces dropped by wallSeg only look at their middle: how many kept pieces still reach into the lane?
    let ends=0,worstEnd=9;for(const q of all){for(const[px,pz]of[[q[0],q[1]],[q[2],q[3]]]){let bs=null,bd=36;for(let s=start;s<=end;s+=4){const[a,b]=tour.at(s),e=(a-px)**2+(b-pz)**2;if(e<bd){bd=e;bs=s;}}if(bs===null)continue;let md=9;for(let s=bs-4;s<=bs+4;s+=.25){const[a,b]=tour.side(s,D.lane(s));md=Math.min(md,Math.hypot(a-px,b-pz)-q[5]);}if(md<.9){ends++;worstEnd=Math.min(worstEnd,md);break;}}}geo.piecesInLane=ends;geo.closestPiece=+worstEnd.toFixed(2);}

  // ---- players
  const runs=[],events=[],where=[];
  for(const player of PLAYERS)for(let seed=1;seed<=SEEDS;seed++){
    let rs=(seed*7919+z*131+PLAYERS.indexOf(player)*17)%2147483646+1;const R=()=>(rs=rs*16807%2147483647)/2147483647;for(let i=0;i<5;i++)R();
    st.folk.forEach((p,i)=>Object.assign(p,folk0[i]));st.traffic.forEach((v,i)=>{Object.assign(v,traf0[i]);v.u+=v.d*R()*140;if(v.u*v.d>v.end)v.u-=v.d*v.end*2;const[x,y,h]=st.P(v.u,v.l??st.map.lat(v.u));Object.assign(v,{x,z:y,h0:h,h:h+(v.d<0?Math.PI:0)});});d.life.stat.hit=0;
    D.put(start);c.cap=29;c.yaw=0;c.look=0;c.pitch=c.roll=0;
    let t=0,go=1,steer=0,ev=null,contactT=0,slowT=0,done=false,why='time',hist=[],jumps=0,turnedBack=false,rescues=0;
    // plans
    const pressAt=start+10+R()*(end-start-30),side=R()<.5?-1:1;let pressLeft=player==='press'?.5+R()*.5:player==='offroad'?.7+R()*.9:(player==='upagain'||player==='reverse')?.6+R()*.8:0,pressing=false;
    let nextTap=R()*1.5,tapEnd=0,tapDir=0,lag=Math.round((.22+R()*.25)/DT),want=0,decide=0,phase='drive',phaseT=0;
    while(t<45){
      go=1;steer=0;
      if(player==='taps'){if(t>nextTap){tapDir=R()<.5?-1:1;tapEnd=t+.06+R()*.22;nextTap=tapEnd+.5+R()*1.8;}if(t<tapEnd)steer=tapDir;}
      if(pressLeft>0&&(pressing||c.s>=pressAt)){pressing=true;steer=side;pressLeft-=DT;}
      // a person who steers: looks a little ahead, reacts late, presses or does not
      const aim=()=>{const h=hist.length>lag?hist[hist.length-1-lag]:hist[0];if(!h)return 0;const look=6+Math.abs(h.v)*.55,[tx,ty]=tour.side(h.s+look,D.lane(h.s+look));return wrap(Math.atan2(ty-h.z,tx-h.x)-h.h);};
      hist.push({x:c.x,z:c.z,h:c.h,v:c.v,s:c.s});if(hist.length>200)hist.shift();
      if(player==='late'){const a=aim();if(Math.abs(a)>.07)want=Math.sign(a);else if(Math.abs(a)<.03)want=0;steer=want;}
      if(player==='offroad'&&pressing&&pressLeft<=0){if(phase==='drive'){phase='back';phaseT=t+.3+R()*.6;}if(t>phaseT&&c.off>2.5){const a=aim();if(Math.abs(a)>.1)steer=Math.sign(a);}}
      if(player==='upagain'&&phase==='wait'){go=0;if(t>phaseT)phase='again';}
      if(player==='reverse'){if(phase==='wait'){go=0;if(t>phaseT){phase='back';phaseT=t+.7+R()*1.3;}}else if(phase==='back'){go=-1;if(t>phaseT)phase='again';}}

      const x0=c.x,z0=c.z,v0=c.v,h0=c.h+c.slip,s1=c.s;
      D.step(DT,{go,steer,assist:true});t+=DT;
      if(Math.round(t/DT)%2===0){eye.set(c.x-8,c.y+3,c.z);d.life.update(2*DT,t,eye,c,d.slots,true);if(d.life.stat.hit){c.v*=.9;d.life.stat.hit=0;}}
      // contact?
      if(c.rescue){where.push(Math.floor((c.s-s0)/10)*10);rescues++;c.rescue=0;D.put(Math.max(start-180,Math.min(c.s,s0+rn[2]-20)));hist=[];slowT=0;}
      if(c.bump===2)jumps++;if(c.v>4&&Math.cos(c.h-tour.dir(c.s))<-.5&&c.off<8)turnedBack=true;
      const hit=c.bump===1,jumped=c.bump===2,q=culprit(c.x,c.z,c.h),touching=q&&q.gap<.06&&!c.air;
      if(touching)contactT+=DT;
      slowT=go>0&&Math.abs(c.v)<2.5&&t>1.5&&(touching||(q&&q.gap<.3))?slowT+DT:0;
      const pinned=slowT>1;
      if((hit||jumped||pinned)&&(!ev||(t-ev.last>1.2&&ev.rec!=null))){
        const k=q?kind(q.q,q.m):'?',inbuilt=hit&&(!q||q.gap>.3);
        const vx=Math.cos(h0),vz=Math.sin(h0),ang=q&&!inbuilt?Math.asin(Math.min(1,Math.abs(vx*q.nx+vz*q.nz)))*180/Math.PI:null;
        ev={player,seed,t:+t.toFixed(2),t0:t,last:t,ds:+(c.s-s0).toFixed(1),x:+c.x.toFixed(1),z:+c.z.toFixed(1),v:+Math.abs(v0).toFixed(1),angle:ang==null?null:Math.round(ang),kind:inbuilt?'building (inside test)':k,part:q?(q.f>1?'nose':q.f<-1?'tail':'side'):'?',off:+(c.off||0).toFixed(1),lat:+c.lat.toFixed(1),assist:steer===0,sinceKey:+c.free.toFixed(2),jump:jumped,pinned,rec:null,hits:0,sev:hit||jumped,wall:q?[q.q[0],q.q[1],q.q[2],q.q[3]].map(v=>+v.toFixed(1)):null};
        events.push(ev);
      }
      if(ev&&(hit||jumped||pinned)){ev.last=t;if(hit)ev.hits++;if(pinned)ev.pinned=true;}
      if(ev&&ev.rec==null&&t-ev.t0>.3&&c.off<4.2&&c.v>8&&!c.air)ev.rec=+(t-ev.t0).toFixed(2);
      // the person who has been stopped tries something
      if((player==='upagain'||player==='reverse')&&ev&&(phase==='drive'||(phase==='again'&&slowT>1.5))&&Math.abs(c.v)<2&&t-ev.t0>.15&&t-ev.t0<20){phase='wait';phaseT=t+.15+R()*.35;pressLeft=0;slowT=0;}
      if(c.wet){why='sea';break;}
      if(Math.max(Math.abs(c.x-st.patch.x),Math.abs(c.z-st.patch.z))>478){why='lost';break;}
      if(st.cave&&Math.hypot(c.x-st.cave.x,c.z-st.cave.z)<7.6){why='cave';break;}
      if(c.s>=end-2&&c.off<6){done=true;why='end';break;}
    }
    let end_={};if(!done){const[X,Y]=tour.at(c.s),q=culprit(c.x,c.z,c.h),crosses=(a,b,cx,cy,q)=>{const o=(px,py,qx,qy,rx,ry)=>Math.sign((qx-px)*(ry-py)-(qy-py)*(rx-px));return o(a,b,cx,cy,q[0],q[1])!==o(a,b,cx,cy,q[2],q[3])&&o(q[0],q[1],q[2],q[3],a,b)!==o(q[0],q[1],q[2],q[3],cx,cy);};
      const wallBetween=entries().find(e=>(e[0]!==e[2]||e[1]!==e[3])&&crosses(c.x,c.z,X,Y,e));const turned=Math.cos(c.h-tour.dir(c.s))<-.3;
      end_={off:+c.off.toFixed(1),x:+c.x.toFixed(1),z:+c.z.toFixed(1),state:wallBetween?'behind a '+kind(wallBetween,false):turned?'facing backwards':q&&q.gap<.3?'against a '+kind(q.q,q.m):c.off>6?'lost off road':'slow on road'};}
    if(ev&&ev.rec==null&&done&&t-ev.t0<3)ev.rec=+(t-ev.t0).toFixed(2); // hit just before the light
    runs.push({player,seed,done,why,t:+t.toFixed(1),reached:+(c.s-s0).toFixed(1),contact:+contactT.toFixed(1),jumps,turnedBack,rescues,...end_});
  }
  for(const e of events){e.stuck=e.rec==null;delete e.t0;delete e.last;}
  st.folk.forEach((p,i)=>Object.assign(p,folk0[i]));D.put(start);
  // what happens to a truck that touches one straight wall and just holds up (or up plus a steering key)
  const probe=[];if(z===0){const[x,y]=tour.at(s0),h=tour.dir(s0);for(const deg of[90,75,60,45,30,15])for(const key of[0,1]){
    // wall through a point 3.5 m ahead, meeting the heading at deg; key steers away from the wall
    const px=x+Math.cos(h)*3.5,py=y+Math.sin(h)*3.5,w=h+deg*Math.PI/180,q=[px-Math.cos(w)*40,py-Math.sin(w)*40,px+Math.cos(w)*40,py+Math.sin(w)*40,99,0],solid={};for(let i=0;i<20;i++){const a=i/20,b=(i+1)/20,s=[q[0]+(q[2]-q[0])*a,q[1]+(q[3]-q[1])*a,q[0]+(q[2]-q[0])*b,q[1]+(q[3]-q[1])*b,99,0];(solid[Math.floor((s[0]+s[2])/32)+','+Math.floor((s[1]+s[3])/32)]??=[]).push(s);}
    for(const v0 of[0,12]){D.enter({solid,s0,map:null});D.put(s0,0);Object.assign(c,{x,z:y,h,v:v0,free:0});let free=null,t=0,top=0;for(;t<8;t+=DT){D.step(DT,{go:1,steer:key?(deg<90?1:-1):0,assist:false});top=Math.max(top,c.v);if(t>.5&&c.v>8){free=+t.toFixed(1);break;}}probe.push({deg,v0,key,freeAfter:free,v:+c.v.toFixed(1),turned:Math.round(wrap(c.h-h)*180/Math.PI)});}}
    D.enter(st);D.put(start);}
  return{z,name,probe,start:+(start-s0).toFixed(1),end:+(end-s0).toFixed(1),geo,runs,events,where};
}

// ---------------- summary ----------------
function report(all){
  const med=a=>a.length?a.slice().sort((x,y)=>x-y)[a.length>>1]:'-',top=(a,k)=>{const n={};for(const e of a)n[e[k]]=(n[e[k]]||0)+1;return Object.entries(n).sort((x,y)=>y[1]-x[1]).slice(0,3).map(([a,b])=>`${a} ${b}`).join(', ');};
  console.log('\n== BASELINE per stop and player: runs that reached the end / runs with a hard hit / hits that never recovered ==');
  console.log('stop'.padEnd(12)+PLAYERS.map(p=>p.padStart(11)).join(''));
  for(const s of all)console.log(`${s.z} ${s.name}`.padEnd(12)+PLAYERS.map(p=>{const r=s.runs.filter(q=>q.player===p),e=s.events.filter(q=>q.player===p);return `${r.filter(q=>q.done).length}/${new Set(e.filter(q=>q.sev||q.pinned).map(q=>q.seed)).size}/${e.filter(q=>q.stuck).length}`.padStart(11)}).join(''));
  const R=all.flatMap(s=>s.runs),E=all.flatMap(s=>s.events.map(e=>({...e,stop:s.z,name:s.name})));
  const fades=R.reduce((n,r)=>n+r.rescues,0),faded=R.filter(r=>r.rescues).length;console.log('\nRESCUES by fade:',fades,'in',faded,'of',R.length,'runs ('+(100*faded/R.length).toFixed(1)+'%)');{const n={};for(const s of all)for(const d of s.where){const k=s.z+':'+d;n[k]=(n[k]||0)+1;}console.log('rescued most at (stop:metres)',JSON.stringify(Object.entries(n).sort((a,b)=>b[1]-a[1]).slice(0,12)));}
  console.log('\nTOTAL',JSON.stringify({runs:R.length,finished:R.filter(r=>r.done).length,runsWithImpact:new Set(E.map(e=>e.stop+e.player+e.seed)).size,impacts:E.length,neverRecovered:E.filter(e=>e.stuck).length,pinned:E.filter(e=>e.pinned).length,medianRecoverS:med(E.filter(e=>!e.stuck).map(e=>e.rec)),ends:Object.fromEntries(['end','time','sea','lost','cave'].map(w=>[w,R.filter(r=>r.why===w).length]))}));
  console.log('by player',JSON.stringify(PLAYERS.map(p=>{const r=R.filter(q=>q.player===p),e=E.filter(q=>q.player===p);return[p,{finished:`${r.filter(q=>q.done).length}/${r.length}`,impacts:e.length,stuck:e.filter(q=>q.stuck).length,medRec:med(e.filter(q=>!q.stuck).map(q=>q.rec))}]})));
  const U=R.filter(r=>!r.done);console.log('unfinished runs, where they ended',JSON.stringify(U.reduce((n,r)=>(n[r.why==='time'?r.state:r.why]=(n[r.why==='time'?r.state:r.why]||0)+1,n),{})));
  {const n={};for(const s of all){const by=new Map(s.runs.map(r=>[r.player+r.seed,r]));for(const e of s.events){if(!e.stuck)continue;const r=by.get(e.player+e.seed),k=r.done?'run finished anyway':r.why==='time'?'run ran out of time':'run ended '+r.why;n[k]=(n[k]||0)+1;}}console.log('hits never recovered, by how the run ended',JSON.stringify(n));}
  console.log('runs that jumped a wall',R.filter(r=>r.jumps).length,'of which unfinished',U.filter(r=>r.jumps).length,'| runs driving back the wrong way',R.filter(r=>r.turnedBack).length);
  console.log('impacts with no key held (assist steering)',E.filter(e=>e.assist&&e.sinceKey===0).length,'of which off the lane by >3 m',E.filter(e=>e.assist&&e.sinceKey===0&&Math.abs(e.lat)>3).length);
  for(const s of all)if(s.probe?.length){console.log('\n== PROBE one straight wall, holding up: angle between heading and wall, start speed, steering away held -> seconds until above 8 m/s (null = not within 8 s) ==');for(const p of s.probe)console.log(`   ${p.deg} deg v0 ${p.v0} key ${p.key}: free ${p.freeAfter} speed at end ${p.v} heading turned ${p.turned}`);}
  console.log('by kind',top(E,'kind'),'| pinned by',top(E.filter(e=>e.pinned),'kind'),'| stuck by',top(E.filter(e=>e.stuck),'kind'));
  // worst places: 10 m of road
  const bins={};for(const e of E){const k=e.stop+':'+Math.floor(e.ds/10);(bins[k]??=[]).push(e);}
  const L=Object.values(bins).map(a=>({a,score:a.reduce((q,e)=>q+(e.stuck?12:Math.min(12,e.rec))+1,0)})).sort((x,y)=>y.score-x.score).slice(0,18);
  console.log('\n== WORST PLACES (10 m of road; score = sum of seconds lost, stuck counts 12) ==');
  for(const{a,score}of L){const n=a.length,m=k=>+(a.reduce((q,e)=>q+e[k],0)/n).toFixed(1),ang=a.map(e=>e.angle).filter(v=>v!=null);console.log(`${a[0].stop} ${a[0].name} ds ${Math.floor(a[0].ds/10)*10} (x ${m('x')}, z ${m('z')}) score ${score.toFixed(0)} impacts ${n} stuck ${a.filter(e=>e.stuck).length} pinned ${a.filter(e=>e.pinned).length} medRec ${med(a.filter(e=>!e.stuck).map(e=>e.rec))} v ${med(a.map(e=>e.v))} angle ${med(ang)} off ${med(a.map(e=>e.off))} lat ${med(a.map(e=>e.lat))} assist ${a.filter(e=>e.assist).length} | ${top(a,'kind')} | ${top(a,'player')}`);}
  console.log('\n== ROAD: lane blocked or under 1.2 m of spare room; corners under 14 m radius ==');
  for(const s of all){console.log(`${s.z} ${s.name} drive ds ${s.start}..${s.end} minRadius ${s.geo.minR} m, solid pieces reaching into truck's lane ${s.geo.piecesInLane} (closest ${s.geo.closestPiece} m from lane centre)`);for(const t of s.geo.tight.sort((a,b)=>b.depth-a.depth||a.room-b.room).slice(0,8))console.log(`   tight ds ${t.from}..${t.to} room ${t.room} overlap ${t.depth} lane ${t.lat} (x ${t.x}, z ${t.z}) ${Object.keys(t.kind).join('+')}`);for(const t of s.geo.sharp)console.log(`   sharp ds ${t.from}..${t.to} R ${t.r} (x ${t.x}, z ${t.z})`);}
  const up=R.filter(r=>r.player==='up'),upHits=E.filter(e=>e.player==='up').length,full=R.length===9*PLAYERS.length*SEEDS&&PLAYERS.length===7;
  const T=[['up arrow only finishes',up.filter(r=>r.done).length,up.length,up.every(r=>r.done)],['up arrow only impacts',upHits,'<= 10',upHits<=10],// these players are blind: they press keys without looking, and since the wheel really is theirs they often end up in a
  // field or the sea. What must hold is that most of them still get there and few need the fade. human.mjs is the one that looks
  ...(()=>{const B=R.filter(r=>r.player!=='taps'),d=B.filter(r=>r.done).length;return[['runs finished, random tappers aside',d,'>= '+Math.ceil(B.length*.84),d>=B.length*.84]];})(),['runs rescued by fade',faded,'<= '+Math.floor(R.length*.1),faded<=R.length*.1]];
  console.log('');for(const[n,v,w,ok]of T)console.log(ok?'PASS':'FAIL',n,v,'(target',w+')');return T.every(t=>t[3]);
}
