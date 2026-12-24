"""The words of the site. Edit here, then run: python3 tools/page.py
Writes site/index.html, cv.md, resume.json and llms.txt together. The map drawing and distances come from
tools/page-data.json, which tools/map_data.py refreshes after a new bake."""
import json,html,os
from urllib.parse import quote
H=os.path.dirname(os.path.abspath(__file__));O=os.path.join(H,'..','site');E=html.escape
d=json.load(open(os.path.join(H,'page-data.json')));pth,route,pts,KM,LAP,U=d['coast'],d['route'],d['stops'],d['commute_km'],d['lap_km'],d['urls']
ST=[
('pmartins','Porto Martins','','Raised right here','My home parish: a church, ocean pools in the lava, and an Império, the little painted chapel of our festas. I grew up here, among cows and hydrangeas.'),
('angra','Angra do Heroísmo','','Everything happened in Angra',f'School, basketball, everything was {KM} kilometres down the road. I learned early that the good stuff is worth the drive.'),
('lajes','Lajes','2019','One way to Lisbon','I left to study computer science at Instituto Superior Técnico in Lisbon, and finished with 17 out of 20.'),
('smateus','São Mateus da Calheta','2022 to 2025','Learning to run','First Manta, an IBM company. Then Odoo projects at much. Consulting. Launching an ERP is like a tourada à corda: the whole street comes out, somebody holds the rope, and you learn to run.'),
('algar','Algar do Carvão','','I like to see what is underneath','This is a volcano you can walk into. I have always been like that with software too: open it up, climb in, find out how it works. Careful near the edge.'),
('cume','Serra do Cume','July 2025','Engineering manager','Senior in March, manager by July. From up here you stop looking at one field and start seeing how they all fit. Good walls, happy cows, no loose bulls.'),
('barbara','Serra de Santa Bárbara','May 2026','The one I built alone','I built our internal AI platform alone: one web app on the Claude Agent SDK, connected to all our tools and every internal and customer instance. The whole company uses it daily.'),
('porto','Praia da Vitória','Now','Shoovels, still digging','A container port, four kilometres from home. Shoovels hosts Odoo, and is growing into a place where a company can set up its whole ERP by itself. Work in progress, hence the digger.'),
('brasil','Monte Brasil','Next','Somewhere new','I lead development, R&D and agentic engineering. Outside work I travel, because everywhere new makes me feel brand new. Exploring, building things and side quests make me love life. Got one? Take me along.')]
MAIL,LI,GH='me@gustavoaaguiar.com','https://www.linkedin.com/in/gustavoaaguiar','https://github.com/gustavoalmaguiar'
ROLE='Engineering Manager, Products and Platforms'
ABOUT='Engineering manager from the Azores, living in Lisbon. I lead development, R&D and agentic engineering in Products and Platforms at much. Consulting, where I built the internal AI platform the whole company works with every day. I like building practical software, travelling and side quests.'
# employer, place, from, to, [(role, from, to, [points])]
XP=[('much. Consulting','Lisbon, Portugal','2023','Present',[
 (ROLE,'May 2026','Present',['Built the internal AI platform alone: a web app on the Claude Agent SDK that connects all internal tools and every internal and customer instance. Used daily by the entire company.','Building Shoovels, an Odoo hosting platform growing into a self-service, AI-first ERP implementation platform (work in progress).','Leading development, R&D and agentic engineering for the department.']),
 ('Engineering Manager','Jul 2025','May 2026',['Managed engineering on the delivery side, on billable client projects.']),
 ('Senior Software Engineer','Mar 2025','Jul 2025',['Initiated AI-based workflows and internal workshops, boosting engineering productivity.','Refined engineering workflows, improving team efficiency and code quality standards.','Led complex Odoo ERP projects for key clients and mentored junior engineers.']),
 ('Software Engineer','2023','Mar 2025',['Developed, customized and delivered Odoo solutions, achieving top billable rates.'])]),
('Manta, an IBM Company','Lisbon, Portugal','2022','2023',[
 ('Junior Software Engineer','2022','2023',['Developed complex SQL parsers (ANTLR) and entity resolution algorithms for the core data lineage system.','Integrated advanced analytics features for predictive data movement insights.'])])]
EDU=('B.Eng. Computer Science','Instituto Superior Técnico, Lisbon, Portugal','2019','2022','GPA: 17/20')
PRJ=[('A lap of Terceira','https://github.com/gustavoalmaguiar/CV','This CV as a driving game on the real island (three.js, WebAssembly, open map and satellite data).')]
SK=[('Languages','Java, Python, JavaScript, TypeScript, C++, C#, C'),('AI','Claude Agent SDK, internal agent platforms and tooling'),('Web','React, Next.js, Vue.js, Spring Boot, REST APIs, HTML, CSS'),('Frameworks and databases','Odoo, ANTLR, SQL, PostgreSQL, H2, BigQuery, Redshift, Snowflake'),('Tools and DevOps','Git, Docker, Kubernetes, Openshift, AWS, Maven, Cypress, JMeter')]
pname=lambda n,u:f'<a href="{u}">{E(n)}</a>' if u else f'<b>{E(n)}</b>'
show=lambda u:u.replace('https://www.','').replace('https://','')
CR=[('Hatchback, Punto, compact, van and two sedans','Daniel Zhabotinsky','cars'),("Pickup, “Lightbody Pickup ’85”",'Daniel Zhabotinsky','67beae18'),('Airbus A320','TonyWony','09d40879'),('Dash 8 Q400','TonyWony','140a2d76'),('Radio tower','Gunnar Correa','b179114c'),('Excavator','RhymOne','84cd8adb')]
ld=json.dumps({"@context":"https://schema.org","@type":"ProfilePage","mainEntity":{"@type":"Person","name":"Gustavo Aguiar","url":"https://gustavoaaguiar.com","email":MAIL,"sameAs":[LI,GH],"homeLocation":{"@type":"Place","name":"Lisbon, Portugal"},"jobTitle":ROLE,"worksFor":{"@type":"Organization","name":"much. Consulting"},"alumniOf":{"@type":"CollegeOrUniversity","name":"Instituto Superior Técnico"},"knowsAbout":["AI agents","Claude Agent SDK","Odoo ERP","platform engineering","engineering management"],"description":"Raised in Porto Martins, Terceira, Azores. Builder of internal platforms and Shoovels."}},ensure_ascii=False)
stories=''.join(f'''<article id="s-{i}" data-place="{E(pl)}"{f' data-when="{E(y)}"' if y else ''}><h3>{E(h)}</h3><p>{E(b)}</p></article>''' for i,pl,y,h,b in ST)
# as large as the thumb likes, but never over the neighbour
HIT=[min(15,min(((p[0]-q[0])**2+(p[1]-q[1])**2)**.5 for q in pts if q is not p)/2) for p in pts]
mapp=f'''<svg viewBox="-160 -108 322 214"><path d="{pth}" class="land"/><path d="{route}" class="way"/>'''+''.join(f'<a href="#{s[0]}" data-i="{n}" role="button" aria-label="Go to {E(s[1])}"><circle class="hit" cx="{p[0]:.1f}" cy="{p[1]:.1f}" r="{HIT[n]:.1f}"/><circle class="dot" cx="{p[0]:.1f}" cy="{p[1]:.1f}" r="5"/></a>' for n,(s,p) in enumerate(zip(ST,pts)))+'<path id="me" d="M8 0L-6 5.5L-3 0L-6 -5.5Z"/></svg>'
# everything the first screen needs, announced up front so it downloads together instead of one file revealing the next
T3='https://cdn.jsdelivr.net/npm/three@0.170.0/'
MODS=[T3+'build/three.module.min.js']+[T3+'examples/jsm/'+m for m in('utils/BufferGeometryUtils.js','loaders/GLTFLoader.js','libs/meshopt_decoder.module.js','utils/SkeletonUtils.js')]+['world/'+m for m in sorted(os.listdir(O+'/world')) if m.endswith('.js') and m not in('worker.js','radio-worker.js')]+['app.js'] # unannounced, app.js queued behind the data and nothing started until it was all in
# only what the island itself is made of: main.js asks for the rest once this is in, so the first of the work can start while they arrive
DATA=['height.bin','coast.webp','cover.webp','ground.webp','tour.json','buildings0.bin','far.json','stage_pmartins.json']
PRE=''.join(f'<link rel="modulepreload" href="{m}"{" crossorigin" if m.startswith("http") else ""}>' for m in MODS)+'<link rel="preload" href="world/island.wasm" as="fetch" crossorigin>'+''.join(f'<link rel="preload" href="assets/{m}" as="fetch" crossorigin>' for m in DATA)
# what a first visit downloads before the game starts, unpacked, in bytes. npm run loading says when it has changed
WEIGHT=13390000
# Runs as the title screen is parsed, long before the game's modules arrive: a press on Drive is kept and app.js
# acts on it when the island is ready. Until then these keys and canvas touches must not reach the half-built game.
GATE='''(()=>{const B=document.body,ring=document.querySelector('.spin'),num=ring.lastChild,d=document.getElementById('drive'),say=document.getElementById('wait'),off=()=>B.classList.contains('cv')||B.classList.contains('nogl');
const g=window.gate={ready:false,pressed:false,held:null,
press(){if(g.pressed||off())return;g.pressed=true;d.classList.add('go');d.setAttribute('aria-busy','true');say.textContent='Loading the island. The drive starts when it is ready.';},
drop(){g.pressed=false;g.held=null;d.classList.remove('go');d.removeAttribute('aria-busy');say.textContent='Loading the island';}};
d.onclick=g.press;
// How far the loading is: 88 points are the bytes that are in, the last 12 are main.js building the first place.
// The figure eases towards that and never steps back. It says 99 until the game really can be driven.
const files=new Map();let sum=0,built=0,shown=0,was=-1;
g.got=(url,n)=>{const o=files.get(url)||0;if(n>o){files.set(url,n);sum+=n-o;}};g.built=k=>built=Math.max(built,k);
try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!/fonts/.test(e.name))g.got(e.name,e.decodedBodySize||0);}).observe({type:'resource',buffered:true});}catch{}
let then=performance.now();const step=now=>{if(g.ready)return;const to=88*Math.min(1,sum/WEIGHT)+12*built;shown+=(to-shown)*(1-Math.exp(-(now-then)/140));then=now;
const n=Math.min(99,Math.round(shown));if(n!==was){was=n;num.textContent=n+'%';ring.style.setProperty('--p',n);}requestAnimationFrame(step);};requestAnimationFrame(step);
addEventListener('keydown',e=>{if(g.ready||!/^(Arrow(Up|Down|Left|Right)|Key[WASDR]|Space|Enter|NumpadEnter)$/.test(e.code))return;e.stopImmediatePropagation();if(e.metaKey||e.ctrlKey||e.altKey||off())return;
const up=e.code==='ArrowUp'||e.code==='KeyW';if(up||/Space|Enter/.test(e.code)&&!e.target.closest('button,a')){e.preventDefault();g.press();if(up)g.held=e.code;}},true);
addEventListener('keyup',e=>{if(e.code===g.held)g.held=null;},true);addEventListener('blur',()=>g.held=null);
addEventListener('pointerdown',e=>{if(g.ready||e.target.id!=='view')return;e.stopImmediatePropagation();if(e.pointerType!=='mouse')g.press();},true);
try{if(localStorage.getItem('sound')==='off')document.getElementById('snd').setAttribute('aria-pressed','false');}catch{}})();'''.replace('WEIGHT',str(WEIGHT))
# the speaker, with waves while sound is on and a cross while it is off
SPK='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="box" d="M11 4.5 6.2 8.8H3v6.4h3.2L11 19.5z"/><path class="on" d="M15 9a4.2 4.2 0 0 1 0 6M17.8 6.2a8.2 8.2 0 0 1 0 11.6"/><path class="off" d="m15 9.3 5.4 5.4m0-5.4L15 14.7"/></svg>'
# the passport: ten slots, the first stamped before you start
PASS=''.join(f'<li data-name="{E(n)}"{" data-m=k" if not i else ""} aria-label="{E(n)}" title="{E(n)}"></li>' for i,n in enumerate(['Got the keys']+['Porto Martins','Angra','Lajes','São Mateus','Algar','Serra do Cume','Santa Bárbara','Praia','Monte Brasil']))
WRITE=f'mailto:{MAIL}?subject='+quote('I did the lap. Hello!')
page=f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Gustavo Aguiar, a lap of Terceira</title>
<meta name="claude:search" content="Gustavo Aguiar's CV as a small driving game on the real island of Terceira, in the Azores. You drive a red pickup with a dog in the back between nine places that tell his story, hop stone walls, honk at a bull, find side quests, or open the plain CV at any time. Real roads, terrain and buildings. Also: interactive resume, 3D portfolio, browser driving game.">
<meta name="description" content="Gustavo Aguiar is an engineering manager in Products and Platforms at much. Consulting, leading development, R&amp;D and agentic engineering. Raised in Porto Martins, Terceira. This CV is a small driving game; the plain version is on the same page.">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="canonical" href="https://gustavoaaguiar.com/"><meta property="og:type" content="profile"><meta property="og:url" content="https://gustavoaaguiar.com/"><meta property="og:title" content="Gustavo Aguiar, a lap of Terceira"><meta property="og:description" content="A CV you can drive: the real island of Terceira, a red pickup and a dog in the back."><meta property="og:image" content="https://gustavoaaguiar.com/share.jpg"><meta name="twitter:card" content="summary_large_image">
<link rel="alternate" type="text/markdown" href="cv.md" title="CV in Markdown"><link rel="alternate" type="application/json" href="resume.json" title="JSON Resume">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="icon" href="icon.svg" type="image/svg+xml"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Overpass:wght@400;600;800;900&display=swap">
<script type="application/ld+json">{ld}</script>
<link rel="stylesheet" href="style.css">
<script type="importmap">{{"imports":{{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"}}}}</script>
{PRE}
</head>
<body class="title"><!--email_off-->
<canvas id="view" tabindex="-1" aria-label="A red pickup on Terceira. Arrow keys drive."></canvas>
<header id="hero"><h1>Gustavo Aguiar</h1><p>Engineering manager, building AI platforms in Lisbon. I grew up on this island. Take the truck and have a look around.</p>
<button id="drive" aria-describedby="wait"><span class="lbl">Drive</span><span class="spin" aria-hidden="true"><i></i><b>0%</b></span></button><button class="plain" data-cv>Just the CV</button><span id="wait" class="sr" role="status">Loading the island</span>
<p id="beat" hidden></p>
<p class="keys"><kbd>↑</kbd> drives, and the road steers until you do. <kbd>←</kbd> <kbd>→</kbd> take the wheel.</p><p class="touch">Hold anywhere to drive. Slide sideways to steer.</p></header>
<nav id="top"><button data-cv>CV</button><button id="snd" aria-pressed="true" aria-label="Sound">{SPK}</button></nav>
<script>{GATE}</script>
<div id="goal" aria-hidden="true"><b></b><span></span></div><div id="near" aria-hidden="true"><b>?</b><span></span></div>
<aside id="card" aria-live="polite"></aside>
<p id="hint" role="status"></p>
<button id="horn">Honk</button>
<div id="hud"><ol id="pass" aria-label="Passport">{PASS}</ol><p id="total"><b>0</b> points</p><p id="boost">Boost<span><i></i></span></p><p id="combo"><b></b><span></span><i></i></p></div>
<p id="pop" aria-hidden="true"></p>
<div id="stamp" role="status"><b></b><span></span></div>
<div id="trial"><h2></h2><p></p><strong></strong><button id="skip">Skip</button></div>
<button id="song" title="Next song"></button>
<div id="fw" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
<section id="end" aria-labelledby="endh" tabindex="-1"><h2 id="endh">That was the lap</h2><ol id="marks"></ol><p id="sum"></p>
<a id="write" href="{WRITE}">Write to me</a><p class="me"><b>Gustavo Aguiar</b> <span>{MAIL}</span></p>
<div class="more"><button id="share">Share postcard</button><button id="again" aria-expanded="false">Play a place again</button><button data-cv>CV</button></div><ul id="places" hidden></ul></section>
<nav id="map" aria-label="Places on the island">{mapp}<button id="qs" aria-expanded="false">Side quests <b>0/6</b></button><ul id="ql" hidden></ul></nav>
<div id="fade"></div>
<div id="stories" hidden>{stories}</div>
<main id="cv" tabindex="-1" aria-label="CV"><div class="bar"><a href="cv.pdf" download="Gustavo-Aguiar-CV.pdf">Download PDF</a><button id="back">Back to the island</button></div>
<article class="sheet"><header><h2>Gustavo Aguiar</h2><p class="role">{E(ROLE)}</p><p class="line"><a href="mailto:{MAIL}">{MAIL}</a><a href="{LI}">{show(LI)}</a><a href="{GH}">{show(GH)}</a></p></header>
<section><h3>About</h3><p>{E(ABOUT)}</p></section>
<section><h3>Experience</h3>{''.join(f'<div class="job"><h4>{E(n)} <span>{E(pl)}</span><time>{a} – {b}</time></h4>'+''.join(f'<h5>{E(r)}<time>{x} – {y}</time></h5>'+('<ul>'+''.join(f'<li>{E(p)}</li>' for p in P)+'</ul>' if P else '') for r,x,y,P in R)+'</div>' for n,pl,a,b,R in XP)}</section>
<section><h3>Education</h3><div class="job"><h4>{EDU[0]} <span>{EDU[1]}</span><time>{EDU[2]} – {EDU[3]}</time></h4><ul><li>{EDU[4]}</li></ul></div></section>
<section><h3>Projects</h3><ul>{''.join(f'<li>{pname(n,u)}: {E(t)}</li>' for n,u,t in PRJ)}</ul></section>
<section><h3>Skills</h3><ul>{''.join(f'<li><b>{E(a)}</b>: {E(b)}</li>' for a,b in SK)}</ul></section></article>
<footer><p>The island is real: actual roads, actual hills and 27,548 actual buildings. Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. Ground from modified Copernicus Sentinel data 2025 and 2026. Land cover © ESA WorldCover 2021. Elevation from <a href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles</a>. People and animals from <a href="https://github.com/microsoft/Microsoft-Rocketbox">Microsoft Rocketbox</a>. Materials and plants from <a href="https://polyhaven.com">Poly Haven</a>. Models under CC BY 4.0: {'; '.join(f'<a href="{U.get(k,"https://sketchfab.com/DanielZhabotinsky")}">{E(a)}</a> by {E(b)}' for a,b,k in CR)}, all adapted. Music by <a href="https://www.youtube.com/channel/UC_LRf3JGHIJryYTxsnPeszw">Vtype</a>, used with permission. Aircraft livery is a fan drawing, not affiliated with Azores Airlines. Shop names from OpenStreetMap and <a href="https://overturemaps.org">Overture Maps</a>. This CV for machines: <a href="cv.md">Markdown</a>, <a href="resume.json">JSON Resume</a>, <a href="llms.txt">llms.txt</a>.</p></footer>
</main>
<script type="module" src="app.js" onerror="document.body.classList.add('nogl')"></script>
<!--/email_off--></body>
</html>
'''
open(O+'/index.html','w').write(page)
span=lambda a,b:f'{a} – {b}'
md=f'# Gustavo Aguiar\n\n**{ROLE}**\n\n{MAIL} | {show(LI)} | {show(GH)}\n\n## About\n\n{ABOUT}\n\n## Experience\n\n'+'\n'.join(f'### {n} ({pl}), {span(a,b)}\n\n'+''.join(f'**{r}** ({span(x,y)})\n\n'+(''.join(f'- {p}\n' for p in P)+'\n' if P else '') for r,x,y,P in R) for n,pl,a,b,R in XP)+f'\n## Education\n\n**{EDU[0]}**, {EDU[1]} ({span(EDU[2],EDU[3])}). {EDU[4]}\n\n## Projects\n\n'+''.join((f'- [{n}]({u}): {t}\n' if u else f'- **{n}**: {t}\n') for n,u,t in PRJ)+'\n## Skills\n\n'+''.join(f'- **{a}**: {b}\n' for a,b in SK)
open(O+'/cv.md','w').write(md)
open(O+'/story.md','w').write('# One lap of Terceira\n\nThe story told along the drive.\n\n'+''.join(f'## {pl}{" ("+y+")" if y else ""}: {h}\n\n{b}\n\n' for i,pl,y,h,b in ST))
M={m:f'{i+1:02d}' for i,m in enumerate('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split())}
iso=lambda t:t if ' ' not in t else t.split()[1]+'-'+M[t.split()[0]]
work=[{"name":n,"position":r,"location":pl,"startDate":iso(x),**({} if y=='Present' else {"endDate":iso(y)}),**({"highlights":P} if P else {})} for n,pl,a,b,R in XP for r,x,y,P in R]
json.dump({"$schema":"https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json","basics":{"name":"Gustavo Aguiar","label":ROLE,"email":MAIL,"summary":ABOUT,"location":{"city":"Lisbon","countryCode":"PT"},"profiles":[{"network":"LinkedIn","url":LI},{"network":"GitHub","url":GH}]},"work":work,"education":[{"institution":"Instituto Superior Técnico","area":"Computer Science","studyType":"B.Eng.","startDate":EDU[2],"endDate":EDU[3],"score":"17/20"}],"projects":[{"name":n,**({"url":u} if u else {}),"description":t} for n,u,t in PRJ],"skills":[{"name":a,"keywords":b.split(', ')} for a,b in SK]},open(O+'/resume.json','w'),indent=1,ensure_ascii=False)
open(O+'/llms.txt','w').write(f'# Gustavo Aguiar\n\n> {ABOUT} Raised in Porto Martins, Terceira, Azores.\n\nThe page is a small driving game on the real island of Terceira. All of its text is in the HTML.\n\n## CV\n\n- [CV in Markdown](cv.md): the full CV\n- [CV as PDF](cv.pdf)\n- [JSON Resume](resume.json): structured data\n- [The story](story.md): what the drive tells\n\n## Contact\n\n- {MAIL}\n- {LI}\n- {GH}\n')
print('wrote index.html, cv.md, story.md, resume.json and llms.txt. Now: npm run pdf')
