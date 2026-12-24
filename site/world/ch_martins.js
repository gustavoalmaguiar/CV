// Porto Martins, "Off the rocks". Full speed down to a ramp of black lava, over the sea, press to flip.
// The challenge places the truck itself (ctx.puppet): a short run-up, an arc, a splash, and back onto the road.
import * as THREE from 'three';import {G,fx,rep,groundAt,roadAt,rng,clamp,mix,ss,NOISE,breathe,LEAN,keep,shoreAt} from './core.js';import {VM,merge,box,cyl,ball,paint,materials} from './kit.js';import {beast,run} from './stage.js';import {someone} from './life.js';
import {register} from './challenge.js';import {emit} from './bus.js';

// where the island gives it: a black shore 60 m from the stop with open sea beyond. [x,z] from the middle of the patch, and the heading
const SPOT=[31,-3],A=.8,UX=Math.cos(A),UZ=Math.sin(A),
LIP=8,FOOT=17,RISE=2.2,RUNUP=38,           // metres back from the water's edge: the lip, the foot of the ramp, the start (just past the road)
VH=23,VY=10.5,PULL=13,TURN=.76*1,MID=.9,   // flight; seconds a flip takes; height of the truck's middle
DROPS=900,RINGS=10,TAU=Math.PI*2,
FANS=[[10,5,0],[8.5,6.5,1],[12,7,4],[9,-6,2],[13,-7.5,7]]; // friends by the ramp: metres back, sideways, who
const O=new THREE.Object3D(),C=new THREE.Color(),V=new THREE.Vector3(),W=new THREE.Vector3();
// metres back along the run-up from the water's edge (negative is out to sea), and sideways
const spot=(S,k,side=0)=>({x:S.x-UX*k-UZ*side,z:S.z-UZ*k+UX*side});
const rampAt=k=>k>=LIP&&k<FOOT?RISE*(FOOT-k)/(FOOT-LIP):0;

// ---------- made once, shared by every visit ----------
let K;const kit=()=>K??=keep((()=>{
  const R=rng(41),rock=new THREE.IcosahedronGeometry(1,1),p=rock.attributes.position,v=new THREE.Vector3();
  // broken basalt: squared-off lumps, not crystals
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const n=1+.17*Math.sin(v.x*4.1+v.y*5.7)+.13*Math.sin(v.z*5.3+v.x*2.2)+.09*Math.sin(v.y*11.+v.z*9.);v.multiplyScalar(n/Math.max(.62,Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))*1.18));p.setXYZ(i,v.x,v.y,v.z);}rock.computeVertexNormals();paint(rock,'#ffffff');const stoneG=rock.index?rock.toNonIndexed():rock;
  const drop=new THREE.IcosahedronGeometry(1,0),ring=new THREE.RingGeometry(.82,1,40).rotateX(-Math.PI/2);
  const water=fx(new THREE.MeshBasicMaterial({color:'#e8f4f6',transparent:true,opacity:.6,depthWrite:false}));
  const foam=fx(new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  // the score cards: one picture, one window into it per judge
  const cv=document.createElement('canvas');const sz=LEAN?.5:1;cv.width=1280*sz;cv.height=256*sz;const x=cv.getContext('2d');x.scale(sz,sz);for(let i=0;i<5;i++){x.fillStyle='#f7f5ec';x.beginPath();x.roundRect(i*256+8,8,240,240,34);x.fill();x.lineWidth=12;x.strokeStyle='#0f3d5c';x.stroke();x.fillStyle=i===4?'#b3261b':'#14201c';x.font='900 150px Overpass, Arial';x.textAlign='center';x.textBaseline='middle';x.fillText(String(6+i),i*256+128,138);}
  const sheet=new THREE.CanvasTexture(cv);sheet.colorSpace=THREE.SRGBColorSpace;
  const cards=[0,1,2,3].map(()=>{const t=sheet.clone();t.repeat.set(.2,1);return fx(new THREE.MeshBasicMaterial({map:t,color:'#cfcfc8',side:2}));});
  return{rock:stoneG,drop,ring,water,foam,cards,card:new THREE.PlaneGeometry(1.15,1.15),stick:new THREE.BoxGeometry(.06,.8,.06).translate(0,-.95,0),wood:fx(new THREE.MeshStandardMaterial({color:'#6b4a2c',roughness:.9}))};
})());

// ---------- the slip: black lava with a worn concrete boat ramp poured on top ----------
let M;const mats=()=>M??=(async()=>{const wall=(await materials()).wall,wd=wall.userData.u.wd;
  // basalt, in world space so no two stones match; wet and shining where the sea reaches
  const lava=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.93,flatShading:true});lava.userData.u={wd};
  fx(lava,q=>{rep(q,'vertexShader','#include <common>','#include <common>\nvarying vec3 vQ;','#include <project_vertex>','#include <project_vertex>\n{vec4 q4=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq4=instanceMatrix*q4;\n#endif\nvQ=(modelMatrix*q4).xyz;}');
    rep(q,'fragmentShader','#include <common>','#include <common>\nvarying vec3 vQ;uniform sampler2D wd;float wetQ;'+NOISE,'#include <color_fragment>',`#include <color_fragment>
      {vec3 n=abs(normalize(cross(dFdx(vQ),dFdy(vQ))));n*=n;n/=n.x+n.y+n.z;vec3 t=texture2D(wd,vQ.zy*.55).rgb*n.x+texture2D(wd,vQ.xz*.55).rgb*n.y+texture2D(wd,vQ.xy*.55).rgb*n.z;float l=dot(t,vec3(.33));
       float pit=vn(vQ.xz*9.+vQ.y*7.),big=vn(vQ.xz*.7+vQ.y);wetQ=smoothstep(1.5,.35,vQ.y+(big-.5)*.9);
       diffuseColor.rgb*=(.45+2.4*l)*(.65+.7*big)*mix(.65,1.15,smoothstep(.2,.65,pit));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.10,.035),smoothstep(.8,.95,vn(vQ.xz*3.1+vQ.y*2.))*smoothstep(1.6,3.,vQ.y)*.22);
       diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.45+vec3(.002,.008,.004),wetQ);}`,'#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.22,wetQ);');});
  // the concrete: poured in slabs, grooved for grip, dark where tyres and the sea have been
  const W=512,H=1024,cv=document.createElement('canvas');const sz=LEAN?.75:1;cv.width=W*sz;cv.height=H*sz;const x=cv.getContext('2d'),R=rng(53);x.scale(sz,sz);x.fillStyle='#a39d90';x.fillRect(0,0,W,H);
  const blot=(n,r0,r1,c)=>{for(let i=0;i<n;i++){x.fillStyle=c(R());x.beginPath();x.ellipse(R()*W,R()*H,r0+R()*r1,(r0+R()*r1)*.7,R()*3,0,7);x.fill();}};
  blot(120,14,60,v=>v<.5?`rgba(92,86,74,${.05+v*.2})`:`rgba(222,214,196,${(v-.5)*.3})`);blot(5000,.8,2,v=>v<.6?`rgba(48,44,38,${.2+v*.4})`:'rgba(232,226,210,.5)');await breathe();
  for(const u of[W*.29,W*.71]){const g=x.createLinearGradient(u-46,0,u+46,0);g.addColorStop(0,'rgba(40,36,32,0)');g.addColorStop(.5,'rgba(40,36,32,.34)');g.addColorStop(1,'rgba(40,36,32,0)');x.fillStyle=g;x.fillRect(u-46,0,92,H);}
  for(let y=30;y<H*.62;y+=46){x.strokeStyle='rgba(52,47,40,.42)';x.lineWidth=7;x.beginPath();x.moveTo(34,y+22);x.lineTo(W/2,y);x.lineTo(W-34,y+22);x.stroke();x.strokeStyle='rgba(235,229,214,.3)';x.lineWidth=3;x.beginPath();x.moveTo(34,y+28);x.lineTo(W/2,y+6);x.lineTo(W-34,y+28);x.stroke();}
  for(const y of[H*.3,H*.66]){x.strokeStyle='rgba(40,35,30,.7)';x.lineWidth=6;x.beginPath();for(let u=0;u<=W;u+=32)x.lineTo(u,y+(R()-.5)*7);x.stroke();}
  for(let i=0;i<7;i++){let u=R()*W,y=R()*H;x.strokeStyle='rgba(45,40,34,.6)';x.lineWidth=2;x.beginPath();x.moveTo(u,y);for(let j=0;j<7;j++){u+=(R()-.5)*50;y+=(R()-.3)*45;x.lineTo(u,y);}x.stroke();}
  // the top of the picture is the lip: damp, green with weed
  {const g=x.createLinearGradient(0,0,0,H*.24);g.addColorStop(0,'rgba(30,40,24,.72)');g.addColorStop(.45,'rgba(48,56,34,.4)');g.addColorStop(1,'rgba(48,56,34,0)');x.fillStyle=g;x.fillRect(0,0,W,H*.24);for(let i=0;i<900;i++){const y=R()*R()*H*.22;x.fillStyle=`rgba(${40+R()*30|0},${62+R()*30|0},28,${.25+R()*.4})`;x.fillRect(R()*W,y,2+R()*9,2+R()*5);}}
  const map=new THREE.CanvasTexture(cv);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
  const concrete=fx(new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:.88,side:2,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}));
  return{lava,concrete};})().then(keep);
// a sheet of quads from rows of points, each [x,y,z,u,v,shade], lit from above whichever way the rows ran and smoothly:
// a low sun makes a saw of every faceted slope
function sheet(rows){const P=[],U=[],C=[],I=[],w=rows[0].length;for(const r of rows)for(const q of r){P.push(q[0],q[1],q[2]);U.push(q[3],q[4]);C.push(q[5],q[5],q[5]);}
  for(let i=0;i+1<rows.length;i++)for(let j=0;j+1<w;j++){const a=i*w+j,c=a+w;I.push(a,a+1,c,c,a+1,c+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);g.computeVertexNormals();
  const n=g.attributes.normal;let up=0;for(let i=0;i<n.count;i++)up+=n.getY(i);if(up<0){for(let i=0;i<I.length;i+=3){const t=I[i+1];I[i+1]=I[i+2];I[i+2]=t;}g.setIndex(I);g.computeVertexNormals();}return g;}
// the top of the slip is the surface the truck drives: the hill plus the rise, never under either
const surface=(S,k,side=0)=>{const c=spot(S,k),q=spot(S,k,side);return Math.max(groundAt(c.x,c.z)+(k>=LIP&&k<=FOOT?RISE*(FOOT-k)/(FOOT-LIP):0),groundAt(q.x,q.z))+.05;};
function deck(S){const L=FOOT-LIP;
  // the top and each face of the kerbs are sheets of their own, so the top shades smoothly and the arrises stay sharp
  const part=across=>{const at=(k,[side,dy,c],v,drop=0)=>{const q=spot(S,k,side);return[q.x,surface(S,k,side)+dy-drop,q.z,(side+2.85)/5.7,v,c];},rows=[];for(let i=0;i<=24;i++){const k=FOOT-L*i/24;rows.push(across.map(a=>at(k,a,i/24)));}return sheet(rows);};
  const top=part([-2.5,-2.3,-1.2,0,1.2,2.3,2.5].map((s,i)=>[s,0,i===0||i===6?.7:1])),out=[top];
  for(const e of[-1,1]){out.push(part([[e*2.85,-.5,.8],[e*2.85,.13,.8]]),part([[e*2.85,.13,1.15],[e*2.5,.13,1.15]]),part([[e*2.5,.13,.7],[e*2.5,0,.7]]));}
  // the end of the slab under the lip
  const end=[-2.85,-1.2,0,1.2,2.85];out.push(sheet([0,-.55].map((dy,i)=>end.map(side=>{const q=spot(S,LIP-.01,side);return[q.x,surface(S,LIP,side)+dy,q.z,(side+2.85)/5.7,.97-i*.02,.55];}))));
  return merge(out);}
// a rusty edge at the lip, an old white rail down one side, two mooring rings
function iron(S){const parts=[],P=(k,side,dy)=>{const q=spot(S,k,side);return new THREE.Vector3(q.x,surface(S,k,side)+dy,q.z);},bar=(a,b,w,c)=>{const d=b.clone().sub(a),g=paint(new THREE.BoxGeometry(w,w,d.length()+w*.5),c);g.lookAt(d.clone().normalize());g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);return g;};
  parts.push(bar(P(LIP+.03,-2.85,.08),P(LIP+.03,2.85,.08),.11,'#6e3b22'));
  const posts=[FOOT-1.6,FOOT-4.3,LIP+.5];posts.forEach((k,i)=>{const a=P(k,-2.68,.1),b=P(k,-2.68,1.05);parts.push(bar(a,b,.07,'#d9d6c8'));if(i)parts.push(bar(P(posts[i-1],-2.68,1),b,.055,'#d9d6c8'));});
  for(const k of[FOOT-3,LIP+1.2]){const v=P(k,2.68,.17);parts.push(paint(new THREE.TorusGeometry(.14,.032,6,14),'#5d3420',v.x,v.y,v.z,Math.PI/2.2,0,.2));}
  return merge(parts);}
// the tongue of lava under it, falling away into the sea on three sides
async function tongue(S){const R=rng(23),rows=[],sides=[-6,-5.1,-4.3,-3.7,-3.05,-2.7,-1.8,-.9,0,.9,1.8,2.7,3.05,3.7,4.3,5.1,6];
  for(let k=FOOT+.4;k>-3.6;k-=.8,await breathe()){rows.push(sides.map(side=>{const e=Math.abs(side),jk=k+(R()-.5)*.5,js=side+(R()-.5)*(e>2.9?.6:.15),q=spot(S,jk,js),g=groundAt(q.x,q.z),sea=Math.min(g,.4)-.8;
      const run=jk>=LIP?surface(S,clamp(jk,LIP,FOOT))-.3:mix(sea,surface(S,LIP)-.8,ss(-3.2,LIP,jk)),fall=ss(3.7,5.8,e),jag=jk<LIP-.3?(R()-.55)*1.5:e>2.9?(R()-.4)*.6:-R()*.15;
      return[q.x,mix(run+jag,Math.min(g,run)-.45,fall),q.z,0,0,.012+R()*R()*.028];}));}
  const geo=sheet(rows),col=geo.attributes.color;for(let i=0;i<col.count;i++){const c=col.getX(i);col.setXYZ(i,c*.9,c*.95,c);}
  return geo;}
// the track poured from the road down to the foot of the ramp, lying on the ground
function apron(S){const rows=[];let end=FOOT+1;while(end<RUNUP){const q=spot(S,end+.6);if(roadAt(q.x,q.z)<.4)break;end+=.6;}
  for(let k=end,i=0;;k-=.55,i++){const kk=Math.max(k,FOOT),w=2.35+.5*ss(FOOT+7,FOOT,kk),ragged=Math.sin(i*2.7)*.04+Math.sin(i*1.3)*.03,v=.5-Math.abs(((end-kk)/14)%1-.5);
    rows.push([-w-.3+ragged,-w,-1.7,-.85,0,.85,1.7,w,w+.3+ragged].map((s,j)=>{const q=spot(S,kk,s),edge=j===0||j===8;return[q.x,surface(S,kk,s)+(edge?-.11:.04),q.z,(s+2.85)/5.7,v,edge?.4:j===1||j===7?.55:.68];}));if(k<=FOOT)break;}
  return sheet(rows);}

// ---------- the props of one visit ----------
let S=null;
// solid things join the place's own grid, so the truck cannot be driven through them later
const solid=(stage,x0,z0,x1,z1,h,r)=>(stage.solid[Math.floor((x0+x1)/32)+','+Math.floor((z0+z1)/32)]??=[]).push([x0,z0,x1,z1,h,r]);
async function build(stage,{world}){
  const k=kit(),g=new THREE.Group(),R=rng(7),X=stage.patch.x+SPOT[0],Z=stage.patch.z+SPOT[1],P=S={stage,x:X,z:Z,g,t:0,judges:[],fans:[],swim:[],drip:0};
  // black rock along the water, clear of the run-up, and an islet out in the bay for the judges
  const{lava,concrete}=await mats();await breathe();
  const rocks=new THREE.InstancedMesh(k.rock,lava,750);let n=0;const clear=FANS.map(([k,s])=>spot(S,k,s)),stone=(x,y,z,sx,sy,sz)=>{if(n>=750||clear.some(q=>Math.hypot(x-q.x,z-q.z)<sx+.55))return;
    // anything that sticks out above the downhill side of where it lies is a thing to hit
    if(y+sy+.25*sx-Math.min(groundAt(x-sx,z),groundAt(x+sx,z),groundAt(x,z-sz),groundAt(x,z+sz))>.55&&shoreAt(x,z)>-4)solid(stage,x,z,x,z,99,(sx+sz)*.5);O.position.set(x,y,z);O.rotation.set(R()*.5,R()*6.3,R()*.5);O.scale.set(sx,sy,sz);O.updateMatrix();rocks.setMatrixAt(n,O.matrix);const c=.014+R()*R()*.03;rocks.setColorAt(n++,C.setRGB(c*.9,c*.95,c));};
  for(let i=0;i<2000&&n<360;i++){const a=R()*TAU,r=Math.sqrt(R())*40,x=X+Math.cos(a)*r,z=Z+Math.sin(a)*r,rx=x-X,rz=z-Z,back=-(rx*UX+rz*UZ),side=-rx*UZ+rz*UX,y=groundAt(x,z);
    if(back>13&&Math.abs(side)<5.2)continue;if(back>-4&&back<=13&&Math.abs(side)<5)continue;const shore=y<6.5;if(!shore&&R()<.85||!stage.map.free(x,z,1.5))continue;const s=(shore?.45:.25)+R()*R()*(shore?1.6:.6);stone(x,y-s*.25,z,s*(1+R()*.6),s*(.45+R()*.45),s);}
  const isle=spot(S,-38,8.5);P.isle=isle;solid(stage,isle.x,isle.z,isle.x,isle.z,99,4.2);for(let i=0;i<90;i++){const a=R()*TAU,r=Math.sqrt(R())*3.6,s=.55+R()*.85;stone(isle.x+Math.cos(a)*r,-.6+R()*.6*(1-r/4),isle.z+Math.sin(a)*r,s,s*.75,s);}
  // boulders banked against both flanks and tumbled off the end
  for(let i=0;i<230;i++){const k0=-3+R()*19,side=(i%2?1:-1)*(3.35+R()*R()*2.6),q=spot(S,k0,side),y=groundAt(q.x,q.z),h=k0>LIP?mix(0,RISE,(FOOT-k0)/(FOOT-LIP))*clamp(1-(Math.abs(side)-3.3)/1.6):0,s=.2+R()*R()*.6;stone(q.x,Math.max(y,-.2)+h*(.2+R()*.65)-s*.1,q.z,s*(1+R()*.5),s*(.55+R()*.4),s);}
  // and columns of it down the face under the lip, to the water
  for(let i=0;i<110;i++){const u=R(),k0=mix(LIP-.8,-3.5,u),side=(R()-.5)*7.4,q=spot(S,k0,side),top=mix(Math.min(groundAt(q.x,q.z),.4)-.8,surface(S,LIP)-.8,ss(-3.2,LIP,k0)),s=.35+R()*R()*.8;stone(q.x,top-s*.5,q.z,s,s*(.8+R()*.9),s);}
  rocks.count=n;rocks.receiveShadow=rocks.castShadow=true;rocks.computeBoundingSphere();g.add(rocks);
  // the slip stands proud of the hill: nobody drives into its side, or up it except by taking the jump
  {const A=[[1,-4.6],[FOOT-1,-4.6],[FOOT-1,4.6],[1,4.6]].map(([k,s])=>spot(S,k,s));A.forEach((a,i)=>{const b=A[(i+1)%4];for(let j=0;j<3;j++)solid(stage,mix(a.x,b.x,j/3),mix(a.z,b.z,j/3),mix(a.x,b.x,(j+1)/3),mix(a.z,b.z,(j+1)/3),99,.2);});}
  const ramp=new THREE.Mesh(deck(S),concrete);ramp.receiveShadow=true;g.add(ramp);
  const bits=new THREE.Mesh(iron(S),VM);bits.castShadow=true;g.add(bits);await breathe();
  const rock=new THREE.Mesh(await tongue(S),lava);rock.castShadow=rock.receiveShadow=true;g.add(rock);const track=new THREE.Mesh(apron(S),concrete);track.name='paving';track.receiveShadow=true;g.add(track);
  // no grass through the concrete
  {const mid=spot(S,16);G.uPad.value.set(mid.x,mid.z,UX,UZ);}
  for(const side of[-3.2,3.2]){const a=spot(S,FOOT,side),b=spot(S,-1,side);solid(stage,a.x,a.z,b.x,b.z,99,.2);}
  // spray and rings
  const spray=P.spray=new THREE.InstancedMesh(k.drop,k.water,DROPS);spray.frustumCulled=false;P.p=new Float32Array(DROPS*3);P.v=new Float32Array(DROPS*3);P.life=new Float32Array(DROPS);P.size=new Float32Array(DROPS);P.di=0;P.wet=0;
  O.rotation.set(0,0,0);O.scale.setScalar(0);O.updateMatrix();for(let i=0;i<DROPS;i++){spray.setMatrixAt(i,O.matrix);}spray.visible=false;g.add(spray);
  const rings=P.rings=new THREE.InstancedMesh(k.ring,k.foam,RINGS);rings.frustumCulled=false;for(let i=0;i<RINGS;i++){rings.setMatrixAt(i,O.matrix);rings.setColorAt(i,C.set('#000'));}rings.visible=false;P.ring=Array.from({length:RINGS},()=>({x:0,z:0,age:9,size:1}));P.ri=0;g.add(rings);
  // people: judges on the islet, friends by the ramp, swimmers in the bay
  const folk=(x,z,y,h,c,o={})=>{const q=someone(R,{c,x,z,hx:x,hz:z,h,hh:h,clip:'idle',s:1,...o});q.y=y-groundAt(x,z);stage.folk.push(q);return q;};
  const sea=Math.atan2(-UZ,-UX);
  [[-2.8,.3,1],[-.9,-.5,3],[1,-.1,5],[2.9,.7,6]].forEach(([a,b,c],i)=>{// shoulder to shoulder as the camera sees them from where the truck comes down
    const fx0=-.64*UX+.77*UZ,fz0=-.64*UZ-.77*UX,x=isle.x+fz0*a+fx0*b,z=isle.z-fx0*a+fz0*b,j=folk(x,z,.75,Math.atan2(fz0,fx0),c,{s:1.15});P.judges.push(j);const card=new THREE.Mesh(k.card,k.cards[i]),stick=new THREE.Mesh(k.stick,k.wood);card.visible=stick.visible=false;g.add(card,stick);j.card=card;j.stick=stick;});
  for(const[back,side,c]of FANS){const q=spot(S,back,side);P.fans.push(folk(q.x,q.z,Math.max(groundAt(q.x,q.z),0),A+(side<0?.4:-.4),c));}
  for(const[out,side,c]of[[-30,-9,3],[-48,-6,1],[-58,6,4],[-22,11,2]]){const q=spot(S,out,side),j=folk(q.x,q.z,-1.3,sea+(R()-.5),c,{clip:R()<.5?'talk':'idle'});P.swim.push(j);solid(stage,j.x,j.z,j.x,j.z,99,1);}
  // the dog gets a double for the jump, in the same coat
  await world.crew;const own=world.dog();if(own){const d=await beast('Dog_GermanShepard_01',0),mats=[],to=[];own.traverse(o=>o.isMesh&&mats.push(o.material));d.traverse(o=>o.isMesh&&to.push(o));to.forEach((o,i)=>{o.material=mats[i]||mats[0];o.frustumCulled=false;o.castShadow=false;});d.scale.setScalar(.82);d.visible=false;g.add(d);P.dog=d;}
  return g;
}

// ---------- water ----------
function drop(x,y,z,vx,vy,vz,size,life){const i=S.di++%DROPS;S.p[i*3]=x;S.p[i*3+1]=y;S.p[i*3+2]=z;S.v[i*3]=vx;S.v[i*3+1]=vy;S.v[i*3+2]=vz;S.size[i]=size;S.life[i]=life;S.wet=Math.max(S.wet,life);}
function splash(x,z,k,n){for(let i=0;i<n;i++){const a=Math.random()*TAU,r=Math.random(),out=(2+r*7)*k,up=(4+Math.random()*9*(1-r*.5))*k;drop(x+Math.cos(a)*r*1.6,.1,z+Math.sin(a)*r*1.6,Math.cos(a)*out,up,Math.sin(a)*out,(.03+Math.random()*Math.random()*.15)*k,.9+Math.random()*1.3);}
  for(let j=0;j<3;j++){const q=S.ring[S.ri++%RINGS];q.x=x;q.z=z;q.age=-j*.22;q.size=(7+j*3)*k;}}
function idle(dt,stage){
  const P=S;if(!P?.ring||P.stage!==stage)return;P.t+=dt;
  if(P.wet>0){P.wet-=dt;P.spray.visible=true;for(let i=0;i<DROPS;i++){const k=i*3;if(P.life[i]<=0){continue;}P.life[i]-=dt;P.v[k+1]-=11*dt;P.p[k]+=P.v[k]*dt;P.p[k+1]+=P.v[k+1]*dt;P.p[k+2]+=P.v[k+2]*dt;if(P.p[k+1]<0&&P.v[k+1]<0)P.life[i]=0;
      O.position.set(P.p[k],P.p[k+1],P.p[k+2]);O.rotation.set(i,i*2,0);const w=P.life[i]>0?P.size[i]*Math.min(1,P.life[i]*2.5):0;O.scale.set(w,w*(1+Math.min(1.6,Math.abs(P.v[k+1])*.18)),w);O.updateMatrix();P.spray.setMatrixAt(i,O.matrix);}P.spray.instanceMatrix.needsUpdate=true;if(P.wet<=0)P.spray.visible=false;}
  let any=false;for(let i=0;i<RINGS;i++){const q=P.ring[i];if(q.age>2.2)continue;q.age+=dt;const u=clamp(q.age/2.2);any=true;O.position.set(q.x,.18,q.z);O.rotation.set(0,0,0);const s=q.age<0?0:.6+q.size*Math.sqrt(u);O.scale.set(s,1,s);O.updateMatrix();P.rings.setMatrixAt(i,O.matrix);const b=q.age<0?0:(1-u)*(1-u)*.5;P.rings.setColorAt(i,C.setRGB(b,b,b));}
  if(any){P.rings.visible=true;P.rings.instanceMatrix.needsUpdate=P.rings.instanceColor.needsUpdate=true;}else P.rings.visible=false;
  // dripping: it has just been in the sea
  if(P.drip>0){P.drip-=dt;const c=P.truck;for(let i=0;i<3;i++){const u=(Math.random()-.5)*4,v=(Math.random()<.5?-1:1)*(.85+Math.random()*.1);drop(c.x+Math.cos(c.h)*u-Math.sin(c.h)*v,c.y+.6+Math.random()*.9,c.z+Math.sin(c.h)*u+Math.cos(c.h)*v,Math.cos(c.h)*c.v,0,Math.sin(c.h)*c.v,.02+Math.random()*.03,.5);}}
  // swimmers bob
  for(let i=0;i<P.swim.length;i++){const q=P.swim[i];q.y=-groundAt(q.x,q.z)-1.3+Math.sin(P.t*2.1+i*2)*.08;}
}

// ---------- the jump ----------
let J=null,token=0;
const air=()=>J.phase==='air';
const DOG={x:0,y:0,z:0,vx:0,vy:0,vz:0,state:0};
function place(ctx,x,y,z,pitch,v){const c=ctx.c,s=Math.sin(pitch),co=Math.cos(pitch);c.x=x+MID*s*UX;c.z=z+MID*s*UZ;c.y=y-MID*co;c.h=A;c.pitch=pitch;c.roll=0;c.v=v;c.slip=0;c.yaw=0;c.off=0;c.wet=false;c.drift=null;c.boost=0;c.steer=0;c.vy=0;c.land=0;c.bump=0;}
function begin(ctx){
  J={phase:'wait',k:LIP+RUNUP,v:13,t:0,ta:0,n:0,theta:0,pressed:0,buffer:0,x:0,y:0,z:0,vy:0,pitch:0,flips:0,clean:false,points:0,medal:0,said:0,ctx};DOG.state=0;
}
function sim(dt,ctx){
  if(!J||!S)return;const P=S,c=ctx.c,w=ctx.words,still=ctx.world.still;
  if(J.phase==='run'){J.v=Math.min(29,J.v+6.5*dt);J.k-=J.v*dt;const q=spot(P,J.k),g=groundAt(q.x,q.z),y=g+rampAt(J.k),f=spot(P,J.k-1.4),b=spot(P,J.k+1.4),pitch=Math.atan2(groundAt(f.x,f.z)+rampAt(J.k-1.4)-groundAt(b.x,b.z)-rampAt(J.k+1.4),2.8);
    J.pitch=mix(J.pitch,pitch,1-Math.exp(-dt*14));c.air=0;place(ctx,q.x,y+MID,q.z,J.pitch,J.v);J.buffer-=dt;
    if(J.k<=LIP){J.phase='air';J.x=q.x;J.y=y+MID;J.z=q.z;J.vy=VY;J.ta=0;J.launch=J.pitch;c.air=1;ctx.say(w.now);emit('air',{on:true,t:0});if(J.buffer>0)flip(ctx);}
  }else if(J.phase==='air'){
    // slow at the top, where the choice is
    const slow=still?1:1-.62*(1-ss(2.5,6.5,Math.abs(J.vy-.5))),d=dt*slow;J.ta+=d;J.vy-=PULL*d;J.y+=J.vy*d;J.x+=UX*VH*d;J.z+=UZ*VH*d;
    const left=timeLeft(),goal=J.n*TAU;if(J.theta<goal)J.theta=Math.min(goal,J.theta+TAU/TURN*d);
    const nose=ss(0,1,1-(left-.05)/.55),pitch=J.launch*(1-ss(0,.35,J.ta))+J.theta-nose*1.15;J.pitch=pitch;c.air=1;place(ctx,J.x,J.y,J.z,pitch,VH);
    if(DOG.state===0&&P.dog&&J.vy<1){DOG.state=1;Object.assign(DOG,{x:J.x-UX,y:J.y+.6,z:J.z-UZ,vx:UX*VH*.82-UZ*2.8,vy:3.5,vz:UZ*VH*.82+UX*2.8});ctx.world.dog().visible=false;P.dog.visible=true;}
    if(J.y<1.05&&J.vy<0)enter(ctx);
  }else if(J.phase==='water'){
    J.t+=dt;J.y=mix(J.y,.05+Math.sin(J.t*3.1)*.09,1-Math.exp(-dt*3.2));J.x+=UX*VH*.12*Math.exp(-J.t*2.4)*dt*4;J.z+=UZ*VH*.12*Math.exp(-J.t*2.4)*dt*4;
    // back over, nose out of the water, by the short way round
    const flat=Math.round(J.pitch/TAU)*TAU;J.pitch=mix(J.pitch,J.pitch<flat-2?flat-TAU:flat,1-Math.exp(-dt*(J.t<.5?.6:3.5)));c.air=0;place(ctx,J.x,J.y,J.z,J.pitch,0);
    if(J.t>.55&&!J.said){J.said=1;show(J.medal);ctx.say(J.medal===3?w.gold:J.medal===2?w.silver:J.flips===0&&J.n===0?w.none:w.flop);}
    if(J.medal===3&&J.said===1&&J.t>1.4){J.said=2;splash(P.isle.x-4,P.isle.z-3,.8,260);splash(J.x+UZ*5,J.z-UX*5,1.1,320);emit('splash',{k:1});}
    if(J.t>5.8&&J.said<9){J.said=9;const mine=token;ctx.world.fade(()=>{if(mine!==token||!J)return;home(ctx);J.t=0;});}
  }else if(J.phase==='home'){J.t+=dt;if(J.t>.45)ctx.done();}
  dog(dt);cards();
}
// seconds of flight still to come
const timeLeft=()=>(J.vy+Math.sqrt(Math.max(0,J.vy*J.vy+2*PULL*(J.y-1.05))))/PULL;
function flip(ctx){
  if(J.n>=3||timeLeft()<.3)return;J.n++;ctx.say(ctx.words.flips[J.n]);emit('catch',{n:J.n*3});
}
function press(){if(!J)return;if(air())flip(J.ctx);else if(J.phase==='run'&&J.k<LIP+9)J.buffer=.4;}
function enter(ctx){
  const flips=Math.min(3,Math.floor(J.theta/TAU+.18)),spinning=J.n*TAU-J.theta>.9;J.flips=flips;J.clean=!spinning;J.phase='water';J.t=0;ctx.c.air=0;
  J.medal=flips>=2&&J.clean?3:flips>=1?2:0;const size=J.clean?.95:1.35;
  J.points=flips*600+(flips>=2?200:0)+(J.clean?500:0)+Math.round(size*300);
  splash(J.x,J.z,size,J.clean?520:760);emit('splash',{k:1});emit('air',{on:false,t:0});
}
function home(ctx){
  const st=ctx.stage,D=ctx.world.D;D.put(st.s0+run('pmartins')[2]);ctx.c.v=10;J.phase='home';S.truck=ctx.c;S.drip=4;restore(ctx.world);
}
function restore(world){const own=world.dog();if(own)own.visible=true;if(S){if(S.dog)S.dog.visible=false;for(const q of S.judges){q.card.visible=q.stick.visible=false;q.up=false;q.clip='idle';}for(const q of S.fans)q.clip='idle';}DOG.state=0;}
// cards up, everybody waves
function show(medal){
  const marks=medal===3?[10,10,10,10]:medal===2?[8,9,8,9]:[7,6,7,6];S.judges.forEach((q,i)=>{q.card.material.map.offset.x=(marks[i]-6)*.2;q.up=true;});for(const q of S.fans)q.clip='wave';for(let i=0;i<2;i++)S.swim[i].clip='wave';
}
function cards(){
  for(let i=0;i<S.judges.length;i++){const q=S.judges[i];if(!q.up)continue;const up=ss(0,.25,J.phase==='water'?J.t-.8-i*.62:1);if(up<=0)continue;
    if(!q.card.visible){q.card.visible=q.stick.visible=true;q.clip='wave';emit('catch',{n:i+5});}
    const y=.75+2.45*up+Math.sin(S.t*5+q.x)*.04;q.card.position.set(q.x,y,q.z);q.card.lookAt(G.uEye.value.x,y,G.uEye.value.z);q.stick.position.copy(q.card.position);}
}
function dog(dt){
  const P=S,d=P.dog;if(!d||!DOG.state)return;
  if(DOG.state===1){DOG.vy-=PULL*dt*.9;DOG.x+=DOG.vx*dt;DOG.y+=DOG.vy*dt;DOG.z+=DOG.vz*dt;d.position.set(DOG.x,DOG.y,DOG.z);d.rotation.set(0,Math.atan2(UX,UZ),0);d.rotateX(clamp(-DOG.vy*.07,-.6,.9));if(DOG.y<-.3){DOG.state=2;DOG.a=0;splash(DOG.x,DOG.z,.45,100);}}
  else{DOG.a+=dt;const h=Math.atan2(J.z-DOG.z,J.x-DOG.x),far=Math.hypot(J.x-DOG.x,J.z-DOG.z),go=far>4?1.6:.3;DOG.x+=Math.cos(h)*go*dt;DOG.z+=Math.sin(h)*go*dt;d.position.set(DOG.x,-.22+Math.sin(DOG.a*7)*.06,DOG.z);d.rotation.set(0,Math.atan2(Math.cos(h),Math.sin(h)),0);d.rotateX(-.18);d.userData.tick(P.t*4);}
}

// ---------- the view ----------
const eye=new THREE.Vector3(),look=new THREE.Vector3();
function camera(e,l){
  if(!J||J.phase==='wait'||J.phase==='home')return;const cam=S&&J.ctx.world.cam,tall=cam.aspect<1?1.45:1,c=J.ctx.c;
  if(J.phase==='run'){const d=8*tall;eye.set(c.x-UX*d-UZ*2.2,c.y+3.1*tall,c.z-UZ*d+UX*2.2);look.set(c.x+UX*7,c.y+1.2,c.z+UZ*7);}
  else if(J.phase==='air'){const lip=spot(S,LIP),u=ss(0,.9,J.ta);
    // from beside the flight, low over the water, so the sea and the sky are behind the somersault
    const along=J.x-lip.x,alongZ=J.z-lip.z;eye.set(lip.x+along*.55-UX*7*(1-u)-UZ*(9+4*u)*tall,mix(c.y+3,7.5,u),lip.z+alongZ*.55-UZ*7*(1-u)+UX*(9+4*u)*tall);look.set(J.x,J.y,J.z);}
  else{const thin=cam.aspect<1,d=thin?32:13,side=thin?-4:-6,m=.62;eye.set(J.x-UX*d-UZ*side,thin?9:4.6,J.z-UZ*d+UX*side);look.set(mix(J.x,S.isle.x,m),thin?4.6:3.1,mix(J.z,S.isle.z,m));}
    if(J.phase==='water'&&J.t<.35){look.set(J.x,J.y+1,J.z);}
  // the eye never goes under the hill
  eye.y=Math.max(eye.y,groundAt(eye.x,eye.z)+1.2,1.6);
  if(J.seen!==true){V.copy(eye);W.copy(look);J.seen=true;}
  const dt=J.dt||.016,f=J.ctx.world.still||J.phase==='run'?1:1-Math.exp(-dt*6);V.lerp(eye,f);W.lerp(look,J.phase==='air'?1:f);
  e.copy(V);l.copy(W);
}

register('pmartins',{name:'Off the rocks',how:'Press in the air to flip.',seconds:15,drive:true,build,idle,
  ready(ctx){begin(ctx);const mine=++token;ctx.world.fade(()=>{if(mine!==token||!J||!S)return;J.phase='run';ctx.puppet=true;sim(0,ctx);});},
  roll(dt,ctx){J.dt=dt;sim(dt,ctx);if(J.phase==='run')ctx.camera=camera;},
  start(ctx){J.ctx=ctx;if(J.phase==='wait'&&S){J.phase='run';ctx.puppet=true;}},
  step(dt,ctx){J.dt=dt;sim(dt,ctx);if(J.phase!=='home')ctx.camera=camera;else ctx.camera=null;},
  press,
  cancel(){token++;if(J){const ctx=J.ctx;if(ctx.puppet)home(ctx);J=null;}},
  end(){token++;if(!J)return{points:0,medal:0};const ctx=J.ctx,r={points:J.points,medal:J.medal};if(J.phase!=='home'&&ctx.puppet){emit('air',{on:false,t:0});home(ctx);}ctx.puppet=false;J=null;return r;}});
