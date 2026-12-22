"""The words of the site. Edit here, then run: python3 tools/page.py
Writes site/index.html, cv.md, resume.json and llms.txt together. The map drawing and distances come from
tools/page-data.json, which tools/map_data.py refreshes after a new bake."""
import json,html,os
H=os.path.dirname(os.path.abspath(__file__));O=os.path.join(H,'..','site');E=html.escape
d=json.load(open(os.path.join(H,'page-data.json')));pth,route,pts,KM,LAP,U=d['coast'],d['route'],d['stops'],d['commute_km'],d['lap_km'],d['urls']
ST=[
('pmartins','Porto Martins','','Raised right here','This is my parish: a church, an Império, ocean pools in the lava. I grew up here, among cows, hydrangeas and open pickups like this one.'),
('angra','Angra do Heroísmo','','Everything happened in Angra',f'School, basketball, all of it was {KM} kilometres of road away. So I learned early that the good stuff is worth the drive.'),
('lajes','Lajes','2019','One way to Lisbon','I left to study computer science at Instituto Superior Técnico and finished with 17 out of 20. This was prehistoric times. People still typed their own code.'),
('smateus','São Mateus da Calheta','2022 to 2025','Learning to run','First Manta, an IBM company. Then Odoo projects at much. Consulting. An ERP go-live is a tourada à corda: the whole street comes out, somebody is holding the rope, and you learn to run.'),
('algar','Algar do Carvão','','I like to see what is underneath','This is a volcano you can walk into. I have always been like that with software too: open it up, climb in, find out how it works. Careful near the edge.'),
('cume','Serra do Cume','July 2025','Engineering manager','Senior in March, manager by July. From up here you stop looking at one field and start seeing how they all fit. Good walls, happy cows, no bulls on the loose.'),
('barbara','Serra de Santa Bárbara','May 2026','The one I built alone','I moved to Products and Platforms and built this by myself: one web app, on the Claude Agent SDK, connected to all our internal tools and to every internal and customer instance. The whole company uses it every day.'),
('porto','Praia da Vitória','Now','Shoovels, still digging','A container port, four kilometres from home. Shoovels hosts Odoo, and it is growing into a place where a company can set up its whole ERP by itself. It is a work in progress, hence the digger.'),
('brasil','Monte Brasil','Next','Somewhere new','These days I lead development, R&D and agentic engineering in Products and Platforms. The rest of the time I travel, because everywhere new makes me feel brand new. Exploring, side quests and building things are what make me love life. Got a side quest? Take me along.')]
MAIL,LI,GH='me@gustavoaaguiar.com','https://www.linkedin.com/in/gustavoaaguiar','https://github.com/gustavoalmaguiar'
ROLE='Engineering Manager, Products and Platforms'
ABOUT='Engineering manager from the Azores, living in Lisbon. I lead development, R&D and agentic engineering in Products and Platforms at much. Consulting, where I built the internal AI platform the whole company works with every day. I like building practical software, travelling and side quests.'
# employer, place, from, to, [(role, from, to, [points])]
XP=[('much. Consulting','Lisbon, Portugal','2023','Present',[
 (ROLE,'May 2026','Present',['Built the internal AI platform alone: a web app on the Claude Agent SDK that connects all internal tools and every internal and customer instance. Used daily by the entire company.','Building Shoovels, an Odoo hosting platform growing into a self-service, AI-first ERP implementation platform (work in progress).','Leading development, R&D and agentic engineering for the department.']),
 ('Engineering Manager','Jul 2025','May 2026',['Managed engineering on the delivery side, on billable client projects.']),
 ('Senior Software Engineer','Mar 2025','Jul 2025',['Initiated AI-based workflows and internal workshops, boosting engineering productivity.','Refined engineering workflows, improving team efficiency and code quality standards.','Led complex Odoo ERP projects for key clients and mentored junior engineers.']),
 ('Software Engineer','2023','Mar 2025',['Developed, customized and delivered Odoo solutions, achieving top-tier deliverability rates.'])]),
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
mapp=f'''<svg viewBox="-160 -108 322 214"><path d="{pth}" class="land"/><path d="{route}" class="way"/>'''+''.join(f'<a href="#{s[0]}" data-i="{n}" role="button" aria-label="Go to {E(s[1])}"><circle class="hit" cx="{p[0]:.1f}" cy="{p[1]:.1f}" r="15"/><circle class="dot" cx="{p[0]:.1f}" cy="{p[1]:.1f}" r="5"/></a>' for n,(s,p) in enumerate(zip(ST,pts)))+'<path id="me" d="M8 0L-6 5.5L-3 0L-6 -5.5Z"/></svg>'
# everything the first screen needs, announced up front so it downloads together instead of one file revealing the next
T3='https://cdn.jsdelivr.net/npm/three@0.170.0/'
MODS=[T3+'build/three.module.min.js']+[T3+'examples/jsm/'+m for m in('utils/BufferGeometryUtils.js','loaders/GLTFLoader.js','libs/meshopt_decoder.module.js','utils/SkeletonUtils.js')]+['world/'+m for m in sorted(os.listdir(O+'/world')) if m.endswith('.js') and m!='worker.js']
DATA=['height.png','coast.png','cover.png','ground.jpg','tour.json','buildings.bin','truck.glb','far.json','stage_pmartins.json','people/clips.json','veg_d.webp','veg_n.webp','people/Male_Adult_02.glb','people/Female_Adult_07.glb','people/Male_Adult_14.glb','people/Dog_GermanShepard_01.glb']+['cars/'+c for c in sorted(os.listdir(O+'/assets/cars'))]
PRE=''.join(f'<link rel="modulepreload" href="{m}"{" crossorigin" if m.startswith("http") else ""}>' for m in MODS)+'<link rel="preload" href="world/island.wasm" as="fetch" crossorigin>'+''.join(f'<link rel="preload" href="assets/{m}" as="fetch" crossorigin>' for m in DATA)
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
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Overpass:wght@400;600;800;900&display=swap">
<script type="application/ld+json">{ld}</script>
<link rel="stylesheet" href="style.css">
<script type="importmap">{{"imports":{{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"}}}}</script>
{PRE}
</head>
<body class="title">
<canvas id="view" aria-label="A red pickup on Terceira. Arrow keys drive."></canvas>
<header id="hero"><h1>Gustavo Aguiar</h1><p>I grew up on this island. Take the truck and have a look around.</p>
<button id="drive" disabled>Loading the island</button><button class="plain" data-cv>Just the CV</button>
<p class="keys"><kbd>↑</kbd> drives, and the road steers for you. <kbd>←</kbd> <kbd>→</kbd> to wander off it.</p><p class="touch">Hold anywhere to drive. Slide sideways to steer.</p></header>
<nav id="top"><button id="snd" aria-pressed="true">Sound on</button><button data-cv>CV</button></nav>
<div id="goal" aria-hidden="true"><b></b><span></span></div>
<aside id="card" aria-live="polite"></aside>
<p id="hint" role="status"></p>
<button id="horn">Honk</button>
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
<footer><p>The island is real: actual roads, actual hills and 27,548 actual buildings. Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. Ground from modified Copernicus Sentinel data 2025 and 2026. Land cover © ESA WorldCover 2021. Elevation from <a href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles</a>. People and animals from <a href="https://github.com/microsoft/Microsoft-Rocketbox">Microsoft Rocketbox</a>. Materials and plants from <a href="https://polyhaven.com">Poly Haven</a>. Models under CC BY 4.0: {'; '.join(f'<a href="{U.get(k,"https://sketchfab.com/DanielZhabotinsky")}">{E(a)}</a> by {E(b)}' for a,b,k in CR)}, all adapted. Aircraft livery is a fan drawing, not affiliated with Azores Airlines. Shop names from OpenStreetMap and <a href="https://overturemaps.org">Overture Maps</a>. This CV for machines: <a href="cv.md">Markdown</a>, <a href="resume.json">JSON Resume</a>, <a href="llms.txt">llms.txt</a>.</p></footer>
</main>
<script type="module" src="app.js"></script>
</body>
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
