// Fast static checks: syntax, JSON, and that every file the page asks for exists.
import fs from 'fs';import path from 'path';import {execFileSync} from 'child_process';import {ROOT} from './lib.mjs';let bad=0;const fail=m=>{bad++;console.log('FAIL',m)};const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);const F=walk(ROOT);
for(const f of F){if(f.endsWith('.js'))try{execFileSync(process.execPath,['--check',f],{stdio:'pipe'})}catch(e){fail(f+' '+e.stderr.toString().split('\n').slice(0,4).join(' '))}if(f.endsWith('.json'))try{JSON.parse(fs.readFileSync(f))}catch(e){fail(f+' '+e.message)}}
const js=F.filter(f=>f.endsWith('.js')).map(f=>fs.readFileSync(f,'utf8')).join('\n');for(const m of js.matchAll(/(?:get|tex|model|pixels)\('([\w./-]+\.\w+)'/g))if(!fs.existsSync(path.join(ROOT,'assets',m[1])))fail('missing asset '+m[1]);
const page=fs.readFileSync(path.join(ROOT,'index.html'),'utf8'),line=(page.match(/<p class="line">(.*?)<\/p>/s)||[])[1]||'';if((line.match(/<a /g)||[]).length!==3)fail('contact line should hold email, LinkedIn and GitHub; the last card copies it');
// a merge can leave the same thing twice, and the later one wins without a word
const twice=(what,L)=>{const n={};for(const x of L)n[x]=(n[x]||0)+1;for(const[x,k]of Object.entries(n))if(k>1)fail(`${what} is there ${k} times: ${x.slice(0,70)}`);};
twice('app.js method',[...fs.readFileSync(path.join(ROOT,'app.js'),'utf8').matchAll(/^  ([a-z]\w*)\(.*?\)\{/gm)].map(m=>m[1]).filter(x=>!/^(if|for|while|switch)$/.test(x)));
twice('style.css line',fs.readFileSync(path.join(ROOT,'style.css'),'utf8').split('\n').map(l=>l.trim()).filter(l=>l.length>40).map(l=>l.slice(0,60)));
const mb=F.reduce((a,f)=>a+fs.statSync(f).size,0)/1e6;console.log(bad?`${bad} problems`:`ok: ${F.length} files, ${mb.toFixed(1)} MB`);process.exit(bad?1:0);
