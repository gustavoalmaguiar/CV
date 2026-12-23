// Monte Brasil, "Last light". A night drive back along the crest with Angra glittering below. Twelve paper lanterns:
// each one caught rises and becomes a firework over the city. Then the show, longer and brighter for a better run.
import * as THREE from 'three';import {groundAt,rng,clamp,mix,ss,keep} from './core.js';import {merge,paint} from './kit.js';
import {register} from './challenge.js';import {emit} from './bus.js';

// metres along the road from the stop, going back; metres off the line the truck takes on its own
const LANTERNS=[[106,1.6],[82,0],[58,2.7],[36,0],[12,-2.6],[-12,0],[-38,2.7],[-64,0],[-90,-2.7],[-116,2.6],[-144,0],[-172,-2.7]],
FROM=133,N=12,REACH=2.15,SHELLS=18,SPARKS=190,HUES=[[1,.62,.2],[1,.22,.18],[.25,.75,1],[.45,1,.4],[.9,.4,1],[1,.85,.5]];
const O=new THREE.Object3D(),C=new THREE.Color();

let K;const kit=()=>K??=keep((()=>{
  const body=merge([paint(new THREE.CylinderGeometry(.34,.26,.62,12,1,true),'#ffb45a',0,0,0),paint(new THREE.SphereGeometry(.34,12,6,0,Math.PI*2,0,Math.PI/2),'#ff8a3a',0,.31,0,0,0,0,1,.55,1),paint(new THREE.CylinderGeometry(.14,.14,.09,10),'#7a1d12',0,-.34,0),paint(new THREE.CylinderGeometry(.1,.1,.08,10),'#7a1d12',0,.52,0)]);
  const paper=new THREE.MeshBasicMaterial({vertexColors:true,side:2,color:new THREE.Color(2.1,1.7,1.4)});
  const pool=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-10,vertexShader:'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 u;void main(){float r=max(0.,1.-dot(u,u));gl_FragColor=vec4(vec3(.55,.28,.07)*r*r,1.);}'});
  // every spark is worked out on the card from where and when its shell burst
  const spark=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uT:{value:0},uS:{value:2600}},
    vertexShader:'attribute vec3 aV,aC;attribute vec2 aT;uniform float uT,uS;varying vec3 c;void main(){float a=uT-aT.x,u=a/aT.y;if(a<0.||u>1.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;c=vec3(0.);return;}float d=(1.-exp(-a*1.9))/1.9;vec3 p=position+aV*d+vec3(0.,-3.2*a*a*.5,0.);vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=clamp(uS*(1.-u*.5)/-q.z,3.,14.);float tw=u>.55?step(.35,fract(sin(dot(aV,vec3(12.9,78.2,37.7)))*437.5+a*7.)):1.;c=mix(vec3(3.),aC*2.4,smoothstep(0.,.12,u))*(1.-u*u)*tw;}',
    fragmentShader:'varying vec3 c;void main(){vec2 p=gl_PointCoord-.5;float r=dot(p,p)*4.;if(r>1.)discard;gl_FragColor=vec4(c*(1.-r*r),1.);}'});
  const glitter=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uT:spark.uniforms.uT},
    vertexShader:'attribute float aR;uniform float uT;varying vec3 c;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=1.6+aR*2.2;c=mix(vec3(1.5,.85,.35),vec3(1.2,1.25,1.4),step(.82,aR))*(.65+.35*sin(uT*(1.+aR*3.)+aR*40.));}',
    fragmentShader:'varying vec3 c;void main(){vec2 p=gl_PointCoord-.5;gl_FragColor=vec4(c*max(0.,1.-dot(p,p)*4.),1.);}'});
  return{body,paper,pool,spark,glitter,disc:new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2)};
})());

let S=null,J=null,token=0;
function build(stage,{world}){
  const k=kit(),g=new THREE.Group(),R=rng(61),P=S={stage,g,t:0,list:[],shell:0};
  // the two old cannons are skinned models, and the shader for their shadows would be built at first sight, mid-drive
  stage.g.traverse(o=>{if(o.isSkinnedMesh&&o.material.side===2)o.castShadow=false;});
  const{tour}=world,[ax,az]=tour.at(tour.stops[1]);P.angra={x:ax,z:az,y:Math.max(groundAt(ax,az),10)};
  const body=P.body=new THREE.InstancedMesh(k.body,k.paper,N),pool=P.pool=new THREE.InstancedMesh(k.disc,k.pool,N);body.frustumCulled=pool.frustumCulled=false;g.add(body,pool);
  LANTERNS.forEach(([ds,off],i)=>{const s=stage.s0+ds,lat=clamp(-stage.map.lat(ds)*.9+off,-3,3),[x,z]=tour.side(s,lat);P.list.push({s,lat,x,z,y:groundAt(x,z),state:0,up:0});});
  stage.data.targets=P.list;body.visible=pool.visible=false;for(let i=0;i<N;i++){body.setMatrixAt(i,O.matrix);pool.setMatrixAt(i,O.matrix);}
  // the sparks, all in one set of points
  const n=SHELLS*SPARKS,geo=new THREE.BufferGeometry(),attr=(name,s)=>{const a=new THREE.BufferAttribute(new Float32Array(n*s),s).setUsage(THREE.DynamicDrawUsage);geo.setAttribute(name,a);return a;};
  P.pos=attr('position',3);P.vel=attr('aV',3);P.col=attr('aC',3);P.tim=attr('aT',2);for(let i=0;i<n;i++){P.tim.array[i*2]=-99;P.tim.array[i*2+1]=1;}
  const sparks=P.sparks=new THREE.Points(geo,k.spark);sparks.frustumCulled=false;g.add(sparks);
  // a sphere of directions, made once
  P.dirs=new Float32Array(SPARKS*3);for(let i=0;i<SPARKS;i++){const y=1-2*(i+.5)/SPARKS,r=Math.sqrt(1-y*y),a=i*2.39996,v=.82+R()*.3;P.dirs.set([Math.cos(a)*r*v,y*v,Math.sin(a)*r*v],i*3);}
  // Angra's lights, on the houses that are really there
  const near=world.list.filter(b=>Math.hypot(b[0]-ax,b[1]-az)<620),lp=[],lr=[],step=Math.max(1,near.length/1100);for(let i=0;i<near.length;i+=step){const b=near[i|0];lp.push(b[0]+(R()-.5)*6,groundAt(b[0],b[1])+3+R()*5,b[1]+(R()-.5)*6);lr.push(R());}
  const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.Float32BufferAttribute(lp,3));gg.setAttribute('aR',new THREE.Float32BufferAttribute(lr,1));const lights=new THREE.Points(gg,k.glitter);lights.frustumCulled=false;g.add(lights);
  return g;
}
// one shell bursts at (x,y,z); size is how fast its sparks leave
function burstAt(x,y,z,hue,size,life=2.1,delay=0){
  const P=S,k=P.shell++%SHELLS,from=k*SPARKS,c=HUES[hue%HUES.length];
  for(let i=0;i<SPARKS;i++){const j=from+i,a=j*3;P.pos.array[a]=x;P.pos.array[a+1]=y;P.pos.array[a+2]=z;P.vel.array[a]=P.dirs[i*3]*size;P.vel.array[a+1]=P.dirs[i*3+1]*size;P.vel.array[a+2]=P.dirs[i*3+2]*size;const w=i%7===0;P.col.array[a]=w?1:c[0];P.col.array[a+1]=w?.95:c[1];P.col.array[a+2]=w?.8:c[2];P.tim.array[j*2]=P.t+delay;P.tim.array[j*2+1]=life*(.75+(i%11)*.045);}
  for(const q of[P.pos,P.vel,P.col,P.tim]){q.addUpdateRange(from*q.itemSize,SPARKS*q.itemSize);q.needsUpdate=true;}
}
const hide=()=>{if(S){S.body.visible=S.pool.visible=false;for(let i=0;i<S.tim.count;i++)S.tim.array[i*2]=-99;S.tim.clearUpdateRanges();S.tim.needsUpdate=true;for(const q of S.list){q.state=0;q.up=0;}}};
function draw(){
  const P=S;for(let i=0;i<N;i++){const q=P.list[i],gone=q.state===2||q.state===1&&q.up>=1,u=q.up,y=q.y+1.55+Math.sin(P.t*2+i*1.7)*.12+u*u*22;
    O.position.set(q.x,y,q.z);O.rotation.set(0,P.t*.5+i,Math.sin(P.t*1.6+i)*.07);O.scale.setScalar(gone?0:(i===J?.i?1.3+.12*Math.sin(P.t*7):1.15)*(1-u*.3));O.updateMatrix();P.body.setMatrixAt(i,O.matrix);
    O.position.set(q.x,groundAt(q.x,q.z)+.07,q.z);O.rotation.set(0,0,0);O.scale.setScalar(gone||q.state===1?0:4.2);O.updateMatrix();P.pool.setMatrixAt(i,O.matrix);}
  P.body.instanceMatrix.needsUpdate=P.pool.instanceMatrix.needsUpdate=true;
}
function idle(dt,stage){
  const P=S;if(!P||P.stage!==stage)return;P.t+=dt;kit().spark.uniforms.uT.value=P.t;
  if(!P.body.visible)return;
  for(let i=0;i<N;i++){const q=P.list[i];if(q.state===1&&q.up<1){q.up+=dt*1.25;if(q.up>=1)over(i);}}
  draw();
}
// a lantern has risen far enough: it goes off in the sky toward Angra, held inside what the camera can see
const eye=new THREE.Vector3(),look=new THREE.Vector3(),F=new THREE.Vector3();
function over(i){
  if(!J)return;const P=S,cam=J.ctx.world.cam,e=cam.position;cam.getWorldDirection(F);const fwd=Math.atan2(F.z,F.x),to=Math.atan2(P.angra.z-e.z,P.angra.x-e.x),half=Math.atan(Math.tan(cam.fov*Math.PI/360)*cam.aspect)*.55,
    a=fwd+clamp(Math.atan2(Math.sin(to-fwd),Math.cos(to-fwd)),-half,half),d=240,pitch=Math.atan2(F.y,Math.hypot(F.x,F.z)),up=Math.tan(pitch+cam.fov*Math.PI/360*.4);
  burstAt(e.x+Math.cos(a)*d,e.y+d*up+((i*7)%3-1)*9,e.z+Math.sin(a)*d,i,40+((i*5)%4)*5);emit('boom',{});
}
// ---------- the show at the end ----------
function finale(){
  const n=4+Math.round(J.got*.7)+(J.medal===3?5:0);J.shells=n;J.fired=0;J.next=.5;J.out=0;
  J.ctx.say(J.ctx.words[J.medal===3?'gold':J.medal===2?'silver':'none']);J.points+=J.got===N?800:0;
}
// over the city itself now, one after another, on the loud moments of the song when there is one
function fire(){
  const P=S,e=J.ctx.world.cam.position,i=J.fired++,to=Math.atan2(P.angra.z-e.z,P.angra.x-e.x),d=430,side=(((i*37)%11)/10-.5)*(J.ctx.world.cam.aspect<1?.3:.75),y=e.y+30+((i*53)%9)*11,big=J.medal===3&&J.fired>J.shells-3;
  burstAt(e.x+Math.cos(to+side)*d,big?e.y+95:y,e.z+Math.sin(to+side)*d,big?0:i+1,big?125:62+((i*3)%4)*9,big?3.2:2.3);if(big&&J.fired===J.shells){burstAt(e.x+Math.cos(to)*d,e.y+110,e.z+Math.sin(to)*d,5,150,3.4,.25);burstAt(e.x+Math.cos(to)*d,e.y+110,e.z+Math.sin(to)*d,1,80,3,.45);}emit('boom',{});
}
function camera(e,l){
  if(!J||!J.placed||!S)return;const c=J.ctx.c,A=S.angra,to=Math.atan2(A.z-c.z,A.x-c.x),u=J.out<0?0:ss(0,2,J.out);
  // while driving: lift the eyes a little and lean toward the city, not so far that the wheel feels wrong
  const at=Math.atan2(l.z-e.z,l.x-e.x),turn=clamp(Math.atan2(Math.sin(to-at),Math.cos(to-at)),-.34,.34)*(1-u),co=Math.cos(turn),si=Math.sin(turn),dx=e.x-c.x,dz=e.z-c.z,lx=l.x-c.x,lz=l.z-c.z;
  J.lean=mix(J.lean,1,.03);const k=J.lean*(1-u);e.x=mix(e.x,c.x+dx*co-dz*si,k);e.z=mix(e.z,c.z+dx*si+dz*co,k);l.x=mix(l.x,c.x+lx*co-lz*si,k);l.z=mix(l.z,c.z+lx*si+lz*co,k);l.y+=(J.ctx.world.cam.aspect<1?4.4:1.7)*k;
  // then up over the trees to watch
  if(u>0){const lift=23+J.out*.8;eye.set(c.x-Math.cos(to)*17,c.y+lift,c.z-Math.sin(to)*17);eye.y=Math.max(eye.y,groundAt(eye.x,eye.z)+8);look.set(c.x+Math.cos(to)*120,c.y+lift+13,c.z+Math.sin(to)*120);e.lerp(eye,u);l.lerp(look,u);}
}
// the road is ours for the evening: whoever was driving on it has pulled over
function clear(on){const P=S;if(!P)return;if(on&&!P.held)P.held=P.stage.traffic.splice(0);else if(!on&&P.held){P.stage.traffic.push(...P.held);P.held=null;}}
function turnRound(ctx){
  clear(true);ctx.world.D.put(ctx.stage.s0+FROM,undefined,true);ctx.c.v=13;J.placed=true;S.body.visible=S.pool.visible=true;draw();
}
function step(dt,ctx){
  if(!J||!S||!J.placed)return;const c=ctx.c;
  if(J.out<0){
    const q=S.list[J.i];
    if(c.s<=q.s+.5){if(Math.abs(c.lat-q.lat)<REACH&&Math.hypot(c.x-q.x,c.z-q.z)<9){q.state=1;J.got++;J.points+=150;emit('catch',{n:Math.min(10,J.got)});}else q.state=2;J.i++;}
    J.still=Math.abs(c.v)<1?J.still+dt:0;
    if(J.i===N||J.still>6||ctx.left<8){J.medal=J.got===N?3:J.got>=8?2:0;finale();}
  }else{
    J.out+=dt;const inp=ctx.inp;if(c.v>2){inp.go=0;c.v*=Math.exp(-dt*.75);}else inp.go=0;
    J.next-=dt;if(J.fired<J.shells&&J.next<.12&&(ctx.world.radio.beat()||J.next<-.18)){fire();J.next=J.fired>J.shells-4?.22:.3;}
    if(J.fired>=J.shells&&J.out>4&&J.next<-1.6)ctx.done();
  }
}
register('brasil',{name:'Last light',how:'Catch the paper lanterns.',seconds:30,drive:true,build,idle,
  ready(ctx){hide();J={i:0,got:0,points:0,medal:0,out:-1,still:0,placed:false,ctx,lean:0};const mine=++token;ctx.world.fade(()=>{if(mine===token&&J&&S)turnRound(ctx);});ctx.camera=camera;},
  start(ctx){if(!J.placed&&S){token++;turnRound(ctx);}},
  step,press(){},
  cancel(){token++;if(J?.placed){const{ctx}=J;ctx.world.D.put(ctx.stage.s0+135,undefined,false);}J=null;hide();clear(false);},
  end(){token++;if(!J)return{points:0,medal:0};const r={points:J.points,medal:J.medal};if(J.out<0){hide();clear(false);}J=null;return r;}});
