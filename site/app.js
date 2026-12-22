// The page around the game: title, cards, map, side quests, and the plain CV, which works without any of it.
const $=s=>document.querySelector(s),B=document.body,still=matchMedia('(prefers-reduced-motion:reduce)').matches,touch=matchMedia('(pointer:coarse)').matches;
const arts=[...document.querySelectorAll('#stories article')],links=[...document.querySelectorAll('#map a')],me=$('#me'),seen=new Set();let game,hintT,used={},near=-1;
const Q={swim:['Went for a swim','It is an island. Keep going.','Sorry about the truck.'],hoop:['Still got game','Angra has basketball courts. Trucks welcome.','From downtown.'],plane:['Raced the plane','The runway at Lajes is right there.','It had more legroom.'],bull:['Honked at the bull','São Mateus. Do not honk.','Everybody was told not to.'],cave:['Prehistoric art','Algar do Carvão has a very deep hole.','A developer typing code by hand. Circa 2021.'],cows:['Stand-up meeting','Honk at the herd on Serra do Cume.','No blockers. Some grass.']};
const hint=(t,sub,ms=4200,q)=>{const h=$('#hint');h.textContent=t;if(sub){const s=document.createElement('small');s.textContent=sub;h.append(s);}h.classList.toggle('q',!!q);h.classList.add('on');clearTimeout(hintT);hintT=setTimeout(()=>h.classList.remove('on'),ms);};
const quests=()=>{const L=$('#ql');L.textContent='';let n=0;for(const[k,[name,how,did]]of Object.entries(Q)){const d=game?.quests.has(k),li=document.createElement('li'),b=document.createElement('b');b.textContent=d?name:'?';li.append(b,d?did:how);li.className=d?'done':'';n+=d?1:0;L.append(li);}$('#qs b').textContent=n+'/6';};
const cv=o=>{B.classList.toggle('cv',o);game?.pause(o);if(o)$('#cv').focus();else $('#view').focus?.();};
document.querySelectorAll('[data-cv]').forEach(b=>b.onclick=()=>cv(true));$('#back').onclick=()=>cv(false);addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('#ql').hidden)$('#qs').click();else if(!B.classList.contains('nogl'))cv(!B.classList.contains('cv'));}});
$('#qs').onclick=()=>{const o=$('#ql').hidden;$('#ql').hidden=!o;$('#qs').setAttribute('aria-expanded',o);$('#qs').blur();};
links.forEach((a,i)=>a.addEventListener('click',e=>{e.preventDefault();game?.go(i);a.blur();}));
$('#snd').onclick=()=>{const o=game?.sound();$('#snd').textContent=o?'Sound on':'Sound off';$('#snd').setAttribute('aria-pressed',o);$('#snd').blur();};$('#horn').onclick=()=>game?.horn();
const names=['Porto Martins','Angra','Lajes','São Mateus','Algar do Carvão','Serra do Cume','Santa Bárbara','Praia','Monte Brasil'],goal=$('#goal'),gb=goal.querySelector('b'),gs=goal.querySelector('span');let gd=-1;
const ui={still,
  progress:f=>{if(!game)$('#drive').textContent='Loading the island, '+Math.round(f*100)+'%';},
  started(){B.classList.remove('title');document.activeElement?.blur();hint(touch?'Hold anywhere to drive':'Hold ↑ to drive',touch?'Slide sideways to steer':'The road steers for you',60000);},
  used(k){if(k==='u'&&!used.u){used.u=1;setTimeout(()=>hint('Follow the light',touch?'Slide sideways to leave the road':'← → to leave the road. Space honks.',5200),1300);}},
  zone(i){near=i;links.forEach((a,k)=>k===i?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));if(used.u)hint(names[i],null,2600);},
  goal(phase,i){gb.textContent=phase==='story'?names[i]:i<8?'Next: '+names[i+1]:'The whole island';},
  mark(x,y,d){if(x===null||x===undefined){if(gd!==null){goal.classList.remove('on');gd=null;}return;}x=Math.max(70,Math.min(innerWidth-70,x));y=Math.max(70,Math.min(innerHeight*.62,y));goal.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;const m=Math.round(d);if(m!==gd){gs.textContent=m+' m';if(gd===null)goal.classList.add('on');gd=m;}},
  card(i){const c=$('#card');if(i===null){c.classList.remove('on');return;}const a=arts[i];seen.add(i);links[i].classList.add('seen');c.textContent='';const w=document.createElement('div');w.className='w';const p=document.createElement('span');p.textContent=a.dataset.place;w.append(p);if(a.dataset.when){const b=document.createElement('b');b.textContent=a.dataset.when;w.append(b);}const h=document.createElement('h2');h.textContent=a.querySelector('h3').textContent;const t=document.createElement('p');t.textContent=a.querySelector('p').textContent;c.append(w,h,t);if(i===8){const g=document.createElement('p');g.className='go';document.querySelectorAll('#cv .line a').forEach((l,k)=>{const n=l.cloneNode(true);if(k)n.textContent=k>1?'GitHub':'LinkedIn';g.append(n);});c.append(g);}c.classList.add('on');},
  fly(i){hint('Flying to '+names[i],null,2600);},toast:t=>hint(t),
  quest(k,n){quests();setTimeout(()=>hint(Q[k][0],Q[k][2]+'  Side quest '+n+' of 6',5200,1),k==='cave'?11800:250);},
  fade(f){const d=$('#fade');d.classList.add('on');setTimeout(()=>{f();setTimeout(()=>d.classList.remove('on'),90);},320);},
  end(){this.card(null);hint('That was the lap','Pick any place on the map, or open the CV',9000);},
  frame(p,yaw){if(p)me.setAttribute('transform',`translate(${(p.x/100).toFixed(2)} ${(p.z/100).toFixed(2)}) rotate(${(-yaw*57.2958).toFixed(0)})`);}
};
quests();
try{const{start}=await import('./world/main.js');game=await start($('#view'),ui);window.__game=game;quests();$('#snd').textContent=game.soundOn()?'Sound on':'Sound off';const d=$('#drive');d.disabled=false;d.textContent='Drive';d.onclick=()=>game.begin();if(!B.classList.contains('cv'))d.focus({preventScroll:true});else game.pause(true);$('#view').classList.add('on');}
catch(e){console.error(e);$('#view').remove();B.classList.add('nogl');}
