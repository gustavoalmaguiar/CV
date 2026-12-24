// People and the truck. Nobody is drawn lower than the ground allows, one contact throws once, everyone is on their feet
// again within 8 s, nobody jumps between frames, six dives at once at most, and only those who were touched get cross.
// usage: people.mjs          the scenes, at Angra
//        people.mjs arrow 0 1 2   the up arrow alone never hits a loose thing
import {open,jump} from './lib.mjs';
const arrow=process.argv[2]==='arrow',zones=arrow?process.argv.slice(3).map(Number):[1],{g,wait,done}=await open({w:640,h:360,limit:110,init:()=>{window.keepPictures=true;}});let bad=0;
if(arrow){for(const z of zones.length?zones:[0,1,3]){await jump(g,z);await wait(600);const r=await g.evaluate(z=>{__game.lock=1;const d=__game.dbg,D=d.D,c=d.c,st=d.slots[d.find(z)],eye=d.cam.position.clone(),L=d.life.loose.stat;const[a,,b]=[-120,0,z===4?86:z===6?-14:135];
    D.put(Math.max(st.s0+a,14));L.hits=0;let t=0,nearest=99;while(c.s<st.s0+b&&t<90){D.step(1/60,{go:1,steer:0,assist:true});t+=1/60;eye.set(c.x-8,c.y+3,c.z);d.life.update(1/60,t,eye,c,d.slots,true);for(const o of d.life.loose.sets[st.slot]?.list||[])nearest=Math.min(nearest,Math.hypot(o.home.x-c.x,o.home.z-c.z));}
    __game.lock=0;return{placed:d.life.loose.sets[st.slot]?.list.length||0,hits:L.hits,nearest:+nearest.toFixed(2),seconds:+t.toFixed(1)};},z);
  const ok=r.hits===0&&r.placed>8;if(!ok)bad=1;console.log(ok?'PASS':'FAIL','zone',z,JSON.stringify(r));}}
else{await jump(g,1);await wait(3000);await g.waitForFunction(()=>__game.dbg.life.men.filter(Boolean).length>=7,{timeout:30000});
  const out=await g.evaluate(async()=>{const core=await import('/world/core.js'),life=await import('/world/life.js'),d=__game.dbg;__game.lock=1;window.requestAnimationFrame=()=>0;await new Promise(r=>setTimeout(r,200));
    const st=d.slots[d.find(1)],eye=d.cam.position.clone(),stat=d.life.stat;
    let best=null;for(let u=-200;u<200;u+=4){let free=0;const[,,h0]=st.P(u,0);for(let a=-10;a<=45;a+=3){const[,,h]=st.P(u+a,0);free-=Math.abs(Math.atan2(Math.sin(h-h0),Math.cos(h-h0)))*8;for(let l=-5;l<=5;l+=1.25)if(st.map.free(...st.P(u+a,l),.3))free++;}if(!best||free>best.free)best={free,u};}
    st.traffic.length=0;st.parked.length=0;const[x0,z0,h0]=st.P(best.u,0),at=(a,l)=>[x0+Math.cos(h0)*a-Math.sin(h0)*l,z0+Math.sin(h0)*a+Math.cos(h0)*l];
    const meshes=()=>d.life.men.filter(Boolean).flatMap(B=>B.meshes).filter(w=>w.visible);
    // the shader's sum, on the processor: the deepest any drawn vertex goes under the ground beneath it
    const depth=()=>{let worst=0,who='';for(const w of meshes()){const q=w.geometry,U=w.material.userData.u,D=U.vat.value.image.data,n=U.vn0.value,A=q.attributes.iA.array,P=q.attributes.iP.array,R=q.attributes.iR.array;
      for(let k=0;k<q.instanceCount;k++){const f0=A[k*4],f1=A[k*4+1],t=A[k*4+2],s=A[k*4+3],px=P[k*4],py=P[k*4+1],pz=P[k*4+2],yaw=P[k*4+3],pc=Math.cos(R[k*3]),ps=Math.sin(R[k*3]),hip=R[k*3+1],tc=Math.cos(R[k*3+2]),ts=Math.sin(R[k*3+2]),yc=Math.cos(yaw),ys=Math.sin(yaw);
        for(let i=0;i<n;i+=3){const a=(f0*n+i)*4,b=(f1*n+i)*4;let x=(D[a]*(1-t)+D[b]*t)/8000,y=(D[a+1]*(1-t)+D[b+1]*t)/8000-U.lo.value-.95,z=(D[a+2]*(1-t)+D[b+2]*t)/8000;
          [x,z]=[x*tc+z*ts,z*tc-x*ts];[y,z]=[y*pc-z*ps,y*ps+z*pc];const h=py+(y+hip)*s;if(h-py>.3)continue;const wx=px+(x*yc+z*ys)*s,wz=pz+(z*yc-x*ys)*s,deep=core.groundAt(wx,wz)-h;if(deep>worst){worst=deep;const m=st.folk.find(q=>Math.abs(q.x-px)<.001&&Math.abs(q.z-pz)<.001);who=(m?m.st+' '+(m.face2||'')+' t'+m.el.toFixed(2)+' lie'+(m.lie||0).toFixed(2):'?')+' f'+f0+'/'+f1+' w'+t.toFixed(2)+' pitch'+R[k*3].toFixed(2)+' h'+(h-py).toFixed(2)+' g'+(core.groundAt(wx,wz)-py).toFixed(2)+' flag'+(px-wx).toFixed(1);}}}}
      // and whoever is falling in their own skin, skinned the same way
      for(const B of d.life.men.filter(Boolean))for(const w of B.rag.meshes){if(!w.visible)continue;w.updateMatrixWorld(true);const v=w.position.clone(),P=w.geometry.attributes.position;
        for(let i=0;i<P.count;i+=3){w.applyBoneTransform(i,v.fromBufferAttribute(P,i)).applyMatrix4(w.matrixWorld);const deep=core.groundAt(v.x,v.z)-v.y;if(deep>worst){worst=deep;who='ragdoll';}}}
      return[worst,who];};
    const STANDING=/^(calm|watch|mad|dust|notice|flee)$/,out=[];
    const scene=(name,{V,people,angle=0,lane=0,sec=12,from=-30,stop,weave})=>{let seed=11;const R=()=>(seed=seed*16807%2147483647)/2147483647;st.folk.length=0;
      for(const[a,l,hd,wit]of people){const[x,z]=at(a,l),p=life.someone(R,{c:R()*7|0,x,z,hx:x,hz:z,h:h0+hd,hh:h0+hd,wit});st.folk.push(p);}
      const M=st.folk.map(p=>({p,px:p.x,pz:p.z,down:0,longest:0,fly:0,flew:0,touched:false}));const o={name,n:M.length,deep:0,jump:0,thrown:0,most:0,dives:0,cross:0,angry:0,crossUntouched:0,up:0,hits:stat.hits,closest:9,apart:9,unfinished:0,popped:0,states:new Set()};
      stat.closest=9;const h=h0+angle;let[cx,cz]=at(from,lane);cx-=Math.cos(h-h0)*0;
      for(let i=0;i<sec*60;i++){const t=i/60,v=stop&&t>stop?Math.max(0,V-(t-stop)*12):V,hh=h+(weave?Math.sin(t*2)*.25:0);cx+=Math.cos(hh)*v/60;cz+=Math.sin(hh)*v/60;const c={x:cx,y:core.groundAt(cx,cz),z:cz,h:hh,v,air:0};
        const[mx,mz]=at(10,0);eye.set(mx-Math.cos(h0)*14,core.groundAt(mx,mz)+4,mz-Math.sin(h0)*14);core.state.fx=Math.cos(h0);core.state.fz=Math.sin(h0);d.life.update(1/60,t,eye,c,d.slots,true);
        let dives=0,mad=0;for(const m of M){const p=m.p,j=Math.hypot(p.x-m.px,p.z-m.pz);
          // on foot nobody covers more than 25 cm in a frame. Someone thrown may go as fast as what threw them, never faster
          o.jump=Math.max(o.jump,j-(p.st==='rag'||m.was==='rag'?Math.max(0,V*1.25/60-.25):0));m.px=p.x;m.pz=p.z;o.states.add(p.st);if(/^(air|down|roll|rag)$/.test(m.was)&&/^(calm|watch|notice|flee|mad)$/.test(p.st))o.popped++;m.was=p.st;
          if(/^(stagger|stumble|rag)$/.test(p.st)||p.st==='air'&&!p.dive||p.brush)m.touched=true;if(!STANDING.test(p.st))m.down+=1/60;else m.down=0;m.longest=Math.max(m.longest,m.down);
          m.fly=p.st==='air'||p.st==='rag'&&p.rag&&p.rag.out[1]-core.groundAt(p.x,p.z)>1.3?m.fly+1/60:0;m.flew=Math.max(m.flew,m.fly);
          if(p.dive&&/^(air|down|up|roll)$/.test(p.st))dives++;if(p.st==='mad'){mad++;if(!m.touched)o.crossUntouched++;}}
        o.most=Math.max(o.most,dives);o.angry=Math.max(o.angry,mad);
        for(let a=0;a<M.length;a++)for(let b=a+1;b<M.length;b++){const p=M[a].p,q=M[b].p;if(p.st==='flee'&&p.v>1&&q.st==='flee'&&q.v>1)o.apart=Math.min(o.apart,Math.hypot(p.x-q.x,p.z-q.z));}
        if(i%3===0){const[dp,who]=depth();if(dp>o.deep){o.deep=dp;o.where=who;}}}
      for(const m of M){o.thrown=Math.max(o.thrown,m.p.launched||0);o.up=Math.max(o.up,m.longest);o.air=Math.max(o.air||0,m.flew);if(!STANDING.test(m.p.st))o.unfinished++;if(m.touched)o.cross++;}
      o.touched=o.cross;delete o.cross;o.hits=stat.hits-o.hits;o.dives=o.most;delete o.most;o.closest=+stat.closest.toFixed(2);for(const k of['deep','jump','up','apart','air'])o[k]=+o[k].toFixed(2);o.states=[...o.states].join(' ');out.push(o);};
    const one=(wit,hd=Math.PI)=>[[10,0,hd,wit]],crowd=n=>[...Array(n)].map((_,i)=>[9+(i%6)*.95+(i*7%3)*.1,-2.2+((i/6)|0)*.95,(i*2.4)%6.28,(i*.37)%1]);
    // the truck appears close by, so there is no time to get away: that is the hit. From far off, the dodge
    for(const V of[1.5,3,5,8,15,25]){scene('hit '+V,{V,people:one(.9),from:10-1.85-Math.max(.3,V*.12),sec:11});scene('angle '+V,{V,people:one(.3,0),from:10-Math.max(3,V*.45),angle:.35,lane:-Math.max(3,V*.45)*.34,sec:11});}
    for(const V of[3,8,15,25])scene('seen '+V,{V,people:one(.5),from:-35,sec:12});
    for(const V of[3,8,15,25])scene('crowd '+V,{V,people:crowd(30),from:-28,sec:V<5?20:13});
    scene('crowd close 15',{V:15,people:crowd(30),from:3,sec:13});scene('crowd weaving 10',{V:10,people:crowd(30),from:-15,weave:1,sec:13});
    scene('stops beside 8',{V:8,people:one(.9),from:5,stop:.35,sec:11});for(const s of[.2,.35,.5])for(const a of[0,.35])scene(`parks on them ${s} ${a}`,{V:15,people:one(.3,a?0:Math.PI),from:2,angle:a,lane:-8*a*.34,stop:s,sec:11});
    scene('far aside',{V:20,people:[...Array(12)].map((_,i)=>[5+i*2.5,4.5+(i%2),(i*2.4)%6.28,(i*.37)%1]),from:-30,sec:8});
    return out;});
  for(const o of out){const why=[o.deep>.1&&'under the ground',o.jump>.25&&'jumped',o.thrown>1&&'thrown twice',o.air>2&&'hung in the air',o.popped&&'sprang up from the ground',(o.up>8||o.unfinished)&&'not up again',o.dives>6&&'too many dives',o.angry>4&&'too many cross',o.crossUntouched&&'cross but untouched',o.name.startsWith('hit')&&!o.touched&&'never touched',o.name==='far aside'&&(o.hits||o.closest<1)&&'touched from afar'].filter(Boolean);if(why.length)bad=1;console.log(why.length?'FAIL':'PASS',JSON.stringify(o),why.join(', '));}}
console.log(bad?'FAIL':'PASS people');await done();
