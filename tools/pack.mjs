// Makes the copy of site/ that gets uploaded. usage: node tools/pack.mjs <empty folder>
// Browsers and Cloudflare keep scripts and styles for hours, but always ask for the page again. So every script address gets
// ?v=<hash of all code>: a new page can never run with old scripts. The files in the repo stay as they are.
import fs from 'fs';import path from 'path';import {createHash} from 'crypto';
const SRC=path.join(import.meta.dirname,'..','site'),OUT=process.argv[2];
if(!OUT||!fs.existsSync(OUT)||fs.readdirSync(OUT).length){console.log('give an empty folder');process.exit(1)}
const code=[...['app.js','style.css'],...fs.readdirSync(path.join(SRC,'world')).filter(f=>/\.(js|wasm)$/.test(f)).sort().map(f=>'world/'+f)];
const h=createHash('sha256');for(const f of code)h.update(f).update(fs.readFileSync(path.join(SRC,f)));const v=h.digest('hex').slice(0,10);
fs.cpSync(SRC,OUT,{recursive:true,preserveTimestamps:true,filter:f=>path.basename(f)!=='.DS_Store'});
let n=0;const known=new Set(code),stamp=(file,re,at)=>{const p=path.join(OUT,file),s=fs.readFileSync(p,'utf8');
  fs.writeFileSync(p,s.replace(re,(all,a,ref,b)=>{const to=path.posix.join(at,ref);if(!known.has(to)){console.log(`${file} points at ${to}, which does not exist`);process.exit(1)}n++;return`${a}${ref}?v=${v}${b}`}));};
for(const f of code)if(f.endsWith('.js'))stamp(f,/(['"`])(\.\/[\w./-]+\.(?:js|wasm))(['"`])/g,path.posix.dirname(f));
stamp('index.html',/((?:href|src)=")((?:app\.js|style\.css|world\/[\w-]+\.(?:js|wasm)))(")/g,'.');
const left=code.filter(f=>f.endsWith('.js')).concat('index.html').filter(f=>/['"`](?:\.\/|world\/)[\w./-]+\.(?:js|wasm)['"`]|"(?:app\.js|style\.css)"/.test(fs.readFileSync(path.join(OUT,f),'utf8')));
if(left.length){console.log('unstamped address left in',left.join(', '));process.exit(1)}
console.log(`version ${v}: ${n} addresses in ${code.length} files`);
