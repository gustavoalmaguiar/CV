// The page around the game: title, cards, map, score, passport, finale, side quests, and the plain CV, which works without any of it.
import {on} from './world/bus.js';
const $=s=>document.querySelector(s),B=document.body,still=matchMedia('(prefers-reduced-motion:reduce)').matches,touch=matchMedia('(pointer:coarse)').matches;
const arts=[...document.querySelectorAll('#stories article')],links=[...document.querySelectorAll('#map a')],me=$('#me'),seen=new Set();let game,hintT,used={},near=-1;
const Q={swim:['Went for a swim','It is an island. Keep going.','Sorry about the truck.'],hoop:['Still got game','Angra has basketball courts. Trucks welcome.','From downtown.'],plane:['Raced the plane','The runway at Lajes is right there.','It had more legroom.'],bull:['Honked at the bull','São Mateus. Do not honk.','Everybody was told not to.'],cave:['Prehistoric art','Algar do Carvão has a very deep hole.','A developer typing code by hand. Circa 2021.'],cows:['Stand-up meeting','Honk at the herd on Serra do Cume.','No blockers. Some grass.']};
const hint=(t,sub,ms=4200,q)=>{const h=$('#hint');h.textContent=t;if(sub){const s=document.createElement('small');s.textContent=sub;h.append(s);}h.classList.toggle('q',!!q);h.classList.add('on');clearTimeout(hintT);hintT=setTimeout(()=>h.classList.remove('on'),ms);};
const quests=()=>{const L=$('#ql');L.textContent='';let n=0;for(const[k,[name,how,did]]of Object.entries(Q)){const d=game?.quests.has(k),li=document.createElement('li'),b=document.createElement('b');b.textContent=d?name:'?';li.append(b,d?did:how);li.className=d?'done':'';n+=d?1:0;L.append(li);}$('#qs b').textContent=n+'/6';};
const gate=window.gate,cv=o=>{if(o&&!game)gate.drop();if(o===B.classList.contains('cv'))return;B.classList.toggle('cv',o);game?.pause(o);if(o){if(history.state?.cv!==1)history.pushState({cv:1},'');$('#cv').focus();}else{if(history.state?.cv===1)history.back();$('#view').focus({preventScroll:true});}};
// the browser's own Back closes the CV, as people expect
addEventListener('popstate',e=>cv(e.state?.cv===1));if(history.state?.cv===1)history.replaceState(null,'');
document.querySelectorAll('[data-cv]').forEach(b=>b.onclick=()=>cv(true));$('#back').onclick=()=>cv(false);addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('#ql').hidden)$('#qs').click();else if(!B.classList.contains('nogl'))cv(!B.classList.contains('cv'));}});
$('#qs').onclick=()=>{const o=$('#ql').hidden;$('#ql').hidden=!o;$('#qs').setAttribute('aria-expanded',o);$('#qs').blur();};
links.forEach((a,i)=>a.addEventListener('click',e=>{e.preventDefault();game?.go(i);a.blur();}));
const snd=$('#snd'),showSound=o=>snd.setAttribute('aria-pressed',o);let loud=snd.getAttribute('aria-pressed')==='true';
// pressed before the game exists: remember the choice and hand it over when it does
snd.onclick=()=>{loud=game?game.sound():!loud;showSound(loud);snd.blur();};// at the first touch, not on release: the other thumb is busy driving
$('#horn').onpointerdown=e=>{e.preventDefault();game?.horn();};$('#horn').onclick=e=>{if(!e.detail)game?.horn();};
// ---------- score, passport, stamps ----------
const MEDAL=['','Been there','Silver','Gold'],TEASE=['Porto Martins. Off the rocks.','Angra. Bring your jump shot.','Lajes. A plane thinks it is faster.','São Mateus. Do not honk. Run.','Algar. Look down.','Serra do Cume. Rush hour, with horns.','Santa Bárbara. Connect it all.','Praia. Stack carefully.','Monte Brasil. Lights on.'],fmt=n=>n.toLocaleString('en-US');
let saved={};try{saved=JSON.parse(localStorage.getItem('lap'))||{};}catch{}
const medals=Array.from({length:9},(_,i)=>Math.max(0,Math.min(3,saved.medals?.[i]|0))),slot=[...document.querySelectorAll('#pass li')];let total=(+saved.drive||0)+Array.from({length:9},(_,i)=>+saved.ch?.[i]||0).reduce((a,b)=>a+b);
const mark=i=>{const li=slot[i+1],m=medals[i];if(m){li.dataset.m=m;li.title=li.dataset.name+': '+MEDAL[m].toLowerCase();li.setAttribute('aria-label',li.title);}};medals.forEach((_,i)=>mark(i));
// text changes at most ten times a second
const want=new Map();let due=0,wrote=0;const flush=()=>{due=0;wrote=performance.now();for(const[el,t]of want)if(el.textContent!==t)el.textContent=t;want.clear();},write=(el,t)=>{want.set(el,t);due||=setTimeout(flush,Math.max(0,100-(performance.now()-wrote)));};
const sc=$('#total b'),combo=$('#combo'),cm=combo.querySelector('b'),cd=combo.querySelector('span'),cbar=combo.querySelector('i'),boost=$('#boost'),bbar=boost.querySelector('i'),pop=$('#pop');sc.textContent=fmt(total);
const say=(text,side)=>{if(B.classList.contains('story'))return;pop.textContent=text;pop.className=side<0?'l':side>0?'r':'';pop.getAnimations().forEach(a=>a.cancel());const k=(o,y)=>({opacity:o,transform:still?'none':`translateY(${y}px)`});pop.animate([k(0,10),{...k(1,0),offset:.15},{...k(1,-8),offset:.7},k(0,-22)],{duration:1100,easing:'ease-out'});};
on('score',d=>{total=d.total;write(sc,fmt(total));});
on('combo',d=>{const n=d.mult>1&&d.left>0;combo.classList.toggle('on',n||d.drift>0);combo.classList.toggle('chain',n);write(cm,n?'×'+d.mult:'');write(cd,d.drift?'+'+d.drift+' drift':'');cbar.style.transform=`scaleX(${d.left.toFixed(3)})`;bbar.style.transform=`scaleX(${d.boost.toFixed(3)})`;});
on('boost',d=>boost.classList.toggle('go',!!d.on));
on('near',d=>say(d.hair?'Por um fio':'Close',d.side));on('bloom',d=>{if(d.all)say('All ten blooms',0);});
const stampEl=$('#stamp');let stampT;const unstamp=()=>{clearTimeout(stampT);stampEl.classList.remove('on');};
on('visit',({stop})=>{medals[stop]||=1;mark(stop);});
on('stamp',({stop,medal})=>{medals[stop]=Math.max(medals[stop],medal);mark(stop);$('#hint').classList.remove('on');const li=slot[stop+1];stampEl.dataset.m=medal;stampEl.querySelector('b').textContent=li.dataset.name;stampEl.querySelector('span').textContent=MEDAL[medal];stampEl.classList.add('on');if(!still)li.animate([{transform:'scale(2.4)',opacity:0},{transform:'scale(1)',opacity:1}],{duration:420,easing:'cubic-bezier(.2,.8,.2,1)'});clearTimeout(stampT);stampT=setTimeout(unstamp,2600);});
on('story',d=>{B.classList.toggle('story',d.on);if(d.on){pop.getAnimations().forEach(a=>a.cancel());$('#hint').classList.remove('on');}});
// ---------- the song on the radio ----------
const song=$('#song');let songT;on('song',d=>{song.textContent=`${d.artist}, ${d.title}`;song.classList.add('on');clearTimeout(songT);songT=setTimeout(()=>song.classList.remove('on'),4500);});
song.onclick=()=>{ui.skip?.();song.blur();};
$('#skip').onclick=()=>{ui.skipTrial?.();$('#skip').blur();};
// ---------- finale and postcard ----------
const end=$('#end');let card=null;
const tally=()=>[3,2].map(m=>[medals.filter(x=>x===m).length,MEDAL[m].toLowerCase()]).filter(([n])=>n).map(([n,w])=>n+' '+w).join(', ');
const finale=()=>{const L=$('#marks');L.textContent='';slot.forEach((s,i)=>{const li=document.createElement('li'),d=document.createElement('i'),n=document.createElement('span');if(s.dataset.m)li.dataset.m=s.dataset.m;li.style.setProperty('--n',i);n.textContent=s.dataset.name;li.append(d,n);L.append(li);});
  $('#sum').textContent=`${fmt(total)} points.`+(tally()?` ${tally()}.`:'');$('#places').hidden=true;$('#again').setAttribute('aria-expanded',false);unstamp();$('#hint').classList.remove('on');B.classList.add('end');card=null;draw().catch(e=>console.error(e));setTimeout(()=>B.classList.contains('end')&&!B.classList.contains('cv')&&end.focus({preventScroll:true}),1600);};
on('finale',d=>{if(!d.on)B.classList.remove('end');});
async function draw(){await Promise.all([900,800,600].map(w=>document.fonts.load(w+' 40px Overpass'))).catch(()=>{});const v=document.createElement('canvas');v.width=1080;v.height=1350;const x=v.getContext('2d'),F=(w,s)=>x.font=`${w} ${s}px Overpass, Arial, sans-serif`,T=(t,px,py,c='#fff')=>{x.fillStyle=c;x.fillText(t,px,py);},ring=['#b3261b','#4a9cc4','#cfd8de','#ffb02e'];
  const g=x.createLinearGradient(0,0,0,1350);g.addColorStop(0,'#154a6e');g.addColorStop(1,'#0b2234');x.fillStyle=g;x.fillRect(0,0,1080,1350);x.textAlign='center';x.textBaseline='alphabetic';
  F(900,88);T('A lap of Terceira',540,138);F(600,34);T('Gustavo Aguiar’s island, in a red pickup',540,190,'#cfe0ea');
  // the island and the road round it, from the map on the page
  x.save();x.translate(540,492);x.scale(2.85,2.85);const land=new Path2D($('#map .land').getAttribute('d'));x.fillStyle='#fdfdf81f';x.fill(land);x.lineWidth=1.2;x.strokeStyle='#fff';x.lineJoin='round';x.stroke(land);x.strokeStyle='#ffb02e';x.lineWidth=1.1;x.stroke(new Path2D($('#map .way').getAttribute('d')));
  document.querySelectorAll('#map .dot').forEach((d,i)=>{x.beginPath();x.arc(+d.getAttribute('cx'),+d.getAttribute('cy'),4.4,0,7);x.fillStyle=medals[i]?ring[medals[i]]:'#0f3d5c';x.fill();x.lineWidth=1.4;x.strokeStyle='#fff';x.stroke();});x.restore();
  F(900,122);T(fmt(total),540,908,'#ffb02e');F(600,32);T(tally()?'points. '+tally()+'.':'points',540,950);
  slot.forEach((s,i)=>{const px=140+(i%5)*200,py=1048+(i/5|0)*150,m=s.dataset.m;x.beginPath();x.arc(px,py,42,0,7);if(m){const c=ring[m==='k'?0:+m];x.fillStyle=c;x.fill();x.lineWidth=3;x.strokeStyle='#0b2234';x.beginPath();x.arc(px,py,33,0,7);x.stroke();x.strokeStyle=+m>1?'#14201c':'#fff';x.lineWidth=8;x.lineCap='round';x.beginPath();x.moveTo(px-16,py+1);x.lineTo(px-4,py+13);x.lineTo(px+17,py-12);x.stroke();}else{x.setLineDash([9,9]);x.lineWidth=3;x.strokeStyle='#ffffff80';x.stroke();x.setLineDash([]);}F(800,23);T(s.dataset.name,px,py+72,m?'#fff':'#ffffff99');});
  F(800,40);T('gustavoaaguiar.com',540,1318);card=await new Promise(r=>v.toBlob(r,'image/png'));return card;}
const keep=b=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='a-lap-of-terceira.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);};
$('#share').onclick=async()=>{const b=card||await draw(),data={files:[new File([b],'a-lap-of-terceira.png',{type:'image/png'})],text:`I scored ${fmt(total)} on a lap of Terceira. https://gustavoaaguiar.com/?beat=${total}`};
  if(navigator.canShare?.(data)){try{await navigator.share(data);}catch(e){if(e.name!=='AbortError')keep(b);}}else keep(b);};
$('#again').onclick=()=>{const L=$('#places'),o=L.hidden;L.hidden=!o;$('#again').setAttribute('aria-expanded',o);if(o){L.textContent='';slot.slice(1).forEach((s,i)=>{const li=document.createElement('li'),b=document.createElement('button');b.textContent=s.dataset.name;b.onclick=()=>game?.go(i);li.append(b);L.append(li);});}};
{const n=parseInt(new URLSearchParams(location.search).get('beat'),10);if(n>0&&n<1e8){$('#beat').textContent=`A friend scored ${fmt(n)}.`;$('#beat').hidden=false;}}
const nearEl=$('#near');let nearN='',goalW=0;const names=['Porto Martins','Angra','Lajes','São Mateus','Algar do Carvão','Serra do Cume','Santa Bárbara','Praia','Monte Brasil'],goal=$('#goal'),gb=goal.querySelector('b'),gs=goal.querySelector('span');let gd=-1;
const ui={still,words:{trial:{name:'Trial run',how:'Press as often as you like.'},
    angra:{swish:'Swish.',rim:'Off the rim, and in.',glass:'Off the glass. It counts.',short:'Short.',long:'Long.',out:'Rim. No.',air:'Air. The dog looked away.',clock:'Shot clock.',gold:'Five from five. The dog is speechless.'},
    algar:{hit:'Got one.',early:'Too soon. That was a wet rock.',late:'Too late.',gone:'That one stays in the dark.',art:'Somebody got here first.',gold:'All eight. Good eyes.'},
    porto:{good:'Stacked.',flush:'Flush.',edge:'Stacked. Do not breathe on it.',miss:'Off it goes.',sea:'The harbour has it now.',gold:'Six high. Still digging.'},
    smateus:{name:'Tourada à corda',how:'Stay just ahead of the bull. Closer pays more.',close:'Closer!',rope:'End of the rope. He takes it personally.',shove:'A shove and some dust. Nobody is hurt.',gold:'The whole street is on its feet.',silver:'Good run. The balconies approve.',miss:'He has seen quicker pickups. No hard feelings.'},
    cume:{name:'Rush hour',how:touch?'Tap or Honk to move them. Touch none.':'H or Space to honk. Touch none.',shove:'She was here first.',sit:'She has sat down about it.',gold:'Not one. Thirty cows see you off.',silver:'Through, with a word or two exchanged.',miss:'Through. The cows are writing a letter.',auto:'Through. The horn did the talking.',late:'Rush hour wins. It usually does.',count:(n,t)=>`${n} of 30 behind you${t?', '+t+(t>1?' touches':' touch'):', none touched'}`},
    lajes:{name:'Beat the plane',how:'Take the rings. Be first to the line.',gold:'It took off behind you. Show-off.',silver:'You beat an aeroplane. Keep that one.',miss:'It had wings. That is hard to argue with.',lead:(m,n)=>`Rings ${n} of 3  ·  ${m} m to the line`,time:s=>s>0?`Ahead by ${s.toFixed(1)} s`:`Behind by ${(-s).toFixed(1)} s`},
  pmartins:{name:'Off the rocks',how:'Press in the air to flip.',now:'Now! Press to flip',flips:['','One flip','Two flips','Three. Ambitious'],gold:'Tens all round. The dog is telling everyone.',silver:'Clean in. The judges are pleased.',flop:'A belly landing. The sea has forgiven you.',none:'A very sensible jump. The judges wanted a flip.'},
  barbara:{name:'Connect everything',how:'Drive through the eight gates of light.',boost:'The gold one gives a boost.',gold:'Eight out of eight. The whole hill is online.',silver:'Connected. A few spots with one bar.',none:'Patchy coverage. The sunset did not mind.'},
  brasil:{name:'Last light',how:'Catch the paper lanterns.',gold:'All twelve. Angra will be talking about this one.',silver:'A good evening. Angra was looking.',none:'The other lanterns had an early night.'}},
  started(){B.classList.remove('title');document.activeElement?.blur();hint(touch?'Hold anywhere to drive':'Hold ↑ to drive',touch?'Slide sideways to steer':'The road steers until you do',60000);},
  used(k){if(k==='u'&&!used.u){used.u=1;setTimeout(()=>hint('Follow the light',touch?'A second finger drifts. Let go for a boost.':'Turn and hold Space to drift. Let go for a boost.',5200),1300);}},
  zone(i){near=i;links.forEach((a,k)=>k===i?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));},
  goal(phase,i){goalW=0;gb.textContent=phase==='story'?names[i]:i<8?'Next: '+names[i+1]:'The whole island';},
  // the "?" over a side quest that is close and not found yet
  near(x,y,d){if(x===null){nearEl.classList.remove('on');return;}x=Math.max(30,Math.min(innerWidth-30,x));y=Math.max(innerWidth<=820?292:120,Math.min(innerHeight*.6,y));nearEl.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;const n=Math.round(d/5)*5+' m';if(n!==nearN)nearEl.lastChild.textContent=nearN=n;nearEl.classList.add('on');},
  mark(x,y,d){if(x===null||x===undefined){if(gd!==null){goal.classList.remove('on');gd=null;}return;}const half=(goalW||=goal.offsetWidth/2+10);x=Math.max(half,Math.min(innerWidth-half,x));y=Math.max(innerWidth<=820?(innerHeight>innerWidth?312:150):x<340?170:x>innerWidth-190?110:70,Math.min(innerHeight*.62,y));goal.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;const m=Math.round(d);if(m!==gd){gs.textContent=m+' m';if(gd===null)goal.classList.add('on');gd=m;}},
  // 200 words a minute, and a second to find the card
  readTime:i=>1500+arts[i].textContent.split(/\s+/).length*300,
  card(i){const c=$('#card');if(i===null){c.classList.remove('on');return;}const a=arts[i];seen.add(i);links[i].classList.add('seen');c.textContent='';const w=document.createElement('div');w.className='w';const p=document.createElement('span');p.textContent=a.dataset.place;w.append(p);if(a.dataset.when){const b=document.createElement('b');b.textContent=a.dataset.when;w.append(b);}const h=document.createElement('h2');h.textContent=a.querySelector('h3').textContent;const t=document.createElement('p');t.textContent=a.querySelector('p').textContent;c.append(w,h,t);if(i===8){const g=document.createElement('p');g.className='go';document.querySelectorAll('#cv .line a').forEach((l,k)=>{const n=l.cloneNode(true);if(k)n.textContent=k>1?'GitHub':'LinkedIn';g.append(n);});c.append(g);}c.classList.add('on');},
  // the challenge panel: name and how, then the countdown, then the clock
  trial(o){const p=$('#trial');B.classList.toggle('playing',!!o);B.classList.toggle('honk',!!o?.horn);if(!o){p.classList.remove('on');return;}write(p.querySelector('h2'),o.tally?o.name+'\u2002'+o.tally:o.name);write(p.querySelector('p'),o.how||o.note||'');write(p.querySelector('strong'),String(o.count??o.left));p.classList.toggle('count',o.count!==undefined);if(!p.classList.contains('on'))$('#hint').classList.remove('on');p.classList.add('on');},
  fly(i){unstamp();hint(TEASE[i],null,3200);},toast:t=>hint(t),
  quest(k,n){quests();setTimeout(()=>hint(Q[k][0],Q[k][2]+'  Side quest '+n+' of 6',5200,1),k==='cave'?11800:250);},
  fade(f){const d=$('#fade');d.classList.add('on');setTimeout(()=>{f();setTimeout(()=>d.classList.remove('on'),90);},320);},
  end(){this.card(null);this.trial(null);finale();},
  frame(p,yaw){if(p)me.setAttribute('transform',`translate(${(p.x/100).toFixed(2)} ${(p.z/100).toFixed(2)}) rotate(${(-yaw*57.2958).toFixed(0)})`);}
};
quests();
// a line this slow, or a server that never answers: say so, and point at the part that is already here
setTimeout(()=>{if(gate.ready||B.classList.contains('nogl'))return;const w=$('#wait');w.textContent='Slow connection. The CV is ready now.';w.className='slow';},20000);
try{const{start}=await import('./world/main.js');game=await start($('#view'),ui);window.__game=game;quests();if(game.soundOn()!==loud)game.sound();showSound(game.soundOn());
  const d=$('#drive'),{pressed,held}=gate;gate.ready=true;d.classList.remove('go');d.classList.add('ready');d.removeAttribute('aria-busy');d.removeAttribute('aria-describedby');$('#wait').className='sr';$('#wait').textContent='The island is ready';d.onclick=()=>game.begin();$('#view').classList.add('on');
  // Drive was asked for while loading: go now, and keep going if the arrow is still down
  if(B.classList.contains('cv'))game.pause(true);else if(pressed){game.begin();if(held)dispatchEvent(new KeyboardEvent('keydown',{code:held}));}else if(document.activeElement===B)d.focus({preventScroll:true});}
catch(e){console.error(e);$('#view').remove();B.classList.add('nogl');}
// the graphics memory was taken away, as phones do in the background: start over once, and if it happens again show the plain CV
$('#view')?.addEventListener('webglcontextlost',e=>{e.preventDefault();game?.pause(true);let last=0;try{last=+sessionStorage.getItem('lost')||0;sessionStorage.setItem('lost',Date.now());}catch{last=Date.now();}
  if(Date.now()-last<90000){$('#view').remove();B.classList.remove('title','end','playing');B.classList.add('nogl');return;}
  const again=()=>location.reload();if(document.hidden)addEventListener('visibilitychange',again,{once:true});else again();});
