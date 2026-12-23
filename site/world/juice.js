// What makes speed and sliding visible: the body on its springs, tyre smoke and dust, skid marks, streaks in a boost.
// Everything is built here once and always drawn (empty when idle), so no shader is ever built while driving.
import * as THREE from 'three';import {G,fx,groundAt,roadAt,clamp,ss} from './core.js';
const SMOKE=180,MARKS=700,STREAKS=70;
export function makeJuice(scene,truck,cab,{still}){
  // ---------- smoke and dust: one draw of camera-facing puffs ----------
  const pos=new Float32Array(SMOKE*3),dat=new Float32Array(SMOKE*2),col=new Float32Array(SMOKE*3),vel=new Float32Array(SMOKE*3),age=new Float32Array(SMOKE).fill(9),life=new Float32Array(SMOKE).fill(1),size=new Float32Array(SMOKE),dense=new Float32Array(SMOKE);
  const sg=new THREE.InstancedBufferGeometry();{const q=new THREE.PlaneGeometry(1,1);sg.index=q.index;sg.setAttribute('position',q.attributes.position);sg.setAttribute('uv',q.attributes.uv);}
  const dyn=(a,n)=>new THREE.InstancedBufferAttribute(a,n).setUsage(THREE.DynamicDrawUsage),ap=dyn(pos,3),ad=dyn(dat,2),ac=dyn(col,3);sg.setAttribute('aP',ap);sg.setAttribute('aD',ad);sg.setAttribute('aC',ac);sg.instanceCount=SMOKE;
  const smoke=new THREE.Mesh(sg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uSunC:G.uSunC,uAmb:G.uAmb},
    vertexShader:'attribute vec3 aP,aC;attribute vec2 aD;varying vec2 u;varying vec3 c;varying float a;void main(){u=uv;c=aC;a=aD.y;vec4 q=viewMatrix*vec4(aP,1.);float t=aP.x*3.1+aP.z*1.7;q.xy+=mat2(cos(t),sin(t),-sin(t),cos(t))*position.xy*(a>0.?aD.x:0.);gl_Position=projectionMatrix*q;}',
    fragmentShader:'uniform vec3 uSunC,uAmb;varying vec2 u;varying vec3 c;varying float a;void main(){vec2 p=u-.5;float l=length(p)*2.+.16*sin(p.x*17.+c.r*40.)*sin(p.y*19.);float k=smoothstep(1.,.15,l)*a;if(k<.004)discard;gl_FragColor=vec4(c*(uAmb*.75+uSunC*.32+.02)*(1.+p.y*.5),k);}'}));
  smoke.frustumCulled=false;smoke.renderOrder=3;scene.add(smoke);let si=0;
  const puff=(x,y,z,vx,vz,rgb,s,a,t)=>{const i=si++%SMOKE;pos.set([x+(Math.random()-.5)*.3,y,z+(Math.random()-.5)*.3],i*3);vel.set([vx+(Math.random()-.5)*1.2,.5+Math.random()*.9,vz+(Math.random()-.5)*1.2],i*3);const g=.85+Math.random()*.3;col.set([rgb[0]*g,rgb[1]*g,rgb[2]*g],i*3);age[i]=0;life[i]=t*(.7+Math.random()*.6);size[i]=s;dense[i]=a;};
  // ---------- skid marks: a ring of short quads laid on the ground ----------
  const mp=new Float32Array(MARKS*12),mc=new Float32Array(MARKS*16),mg=new THREE.BufferGeometry(),ix=[];for(let i=0;i<MARKS;i++){const b=i*4;ix.push(b,b+2,b+1,b+1,b+2,b+3);}mg.setIndex(ix);
  const bp=new THREE.BufferAttribute(mp,3).setUsage(THREE.DynamicDrawUsage),bc=new THREE.BufferAttribute(mc,4).setUsage(THREE.DynamicDrawUsage);mg.setAttribute('position',bp);mg.setAttribute('color',bc);
  const marks=new THREE.Mesh(mg,fx(new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:2,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8})));marks.frustumCulled=false;marks.renderOrder=1;scene.add(marks);
  let mi=0;const last=[null,null];
  const lay=(w,x,z,a)=>{const p=last[w];if(!p){last[w]={x,z,l:null};return;}const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);if(d<.45)return;if(d>3){last[w]={x,z,l:null};return;}
    const nx=-dz/d*.14,nz=dx/d*.14,near=p.l||[p.x+nx,p.z+nz,p.x-nx,p.z-nz],far=[x+nx,z+nz,x-nx,z-nz],i=mi++%MARKS,V=[near[0],near[1],near[2],near[3],far[0],far[1],far[2],far[3]];
    for(let k=0;k<4;k++){const X=V[k*2],Z=V[k*2+1];mp.set([X,groundAt(X,Z)+.045,Z],i*12+k*3);mc.set([.012,.011,.01,a],i*16+k*4);}
    bp.addUpdateRange(i*12,12);bc.addUpdateRange(i*16,16);bp.needsUpdate=bc.needsUpdate=true;last[w]={x,z,l:far};};
  // ---------- streaks: thin lines rushing past, drawn in front of the lens ----------
  const tg=new THREE.InstancedBufferGeometry();{const q=new THREE.PlaneGeometry(1,1);tg.index=q.index;tg.setAttribute('position',q.attributes.position);}
  const as=new Float32Array(STREAKS*3);for(let i=0;i<STREAKS;i++)as.set([(i+Math.random()*.8)/STREAKS*6.283,Math.random(),Math.random()],i*3);tg.setAttribute('aS',new THREE.InstancedBufferAttribute(as,3));tg.instanceCount=STREAKS;
  const su={k:{value:0},d:{value:0}},streaks=new THREE.Mesh(tg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,side:2,blending:THREE.AdditiveBlending,uniforms:su,
    vertexShader:'uniform float k,d;attribute vec3 aS;varying float a,t;void main(){float c=cos(aS.x*13.),s=sin(aS.x*13.),r=2.6+aS.y*3.4,z=26.-mod(aS.z*24.+d,24.);vec3 p=vec3(c*r,s*r*.7,-z+(position.y)*3.2)+vec3(-s,c,0.)*position.x*.028;t=position.y+.5;a=k*(1.-smoothstep(17.,26.,z))*smoothstep(2.,6.,z);gl_Position=k>0.?projectionMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);}',
    fragmentShader:'varying float a,t;void main(){gl_FragColor=vec4(vec3(1.,.97,.9)*a*sin(t*3.14159)*.45,1.);}'}));streaks.frustumCulled=false;streaks.renderOrder=9;scene.add(streaks);
  // ---------- body on springs ----------
  const spring=(k,d)=>({x:0,v:0,step(t,dt){this.v+=((t-this.x)*k-this.v*d)*dt;this.x+=this.v*dt;return this.x;}});const roll=spring(120,10),pitch=spring(130,11),bounce=spring(190,11);
  let was=0,acc=0,carry=0,dust=0;const ROAD=[.82,.82,.84],DIRT=[.46,.33,.19];
  const paved=(x,z)=>roadAt(x,z)<.6;
  const wheel=(c,side)=>{const a=Math.cos(c.h),b=Math.sin(c.h);return[c.x-a*1.5-b*side*.78,c.z-b*1.5+a*side*.78];};
  return{
    reset(){was=0;acc=0;last[0]=last[1]=null;for(const s of[roll,pitch,bounce])s.x=s.v=0;cab.rotation.set(0,0,0);cab.position.y=.55;},
    land(k){bounce.v-=k*2.4;pitch.v+=(Math.random()-.5)*k;for(const side of[-1,1]){const[x,z]=wheel(cab.userData.c,side);for(let i=0;i<8;i++)puff(x,groundAt(x,z)+.2,z,(Math.random()-.5)*5,(Math.random()-.5)*5,paved(x,z)?ROAD:[.6,.52,.4],.7+k*.5,.34*k,.8);}},
    kick(k){bounce.v-=k*.8;roll.v+=(Math.random()-.5)*k*2;},
    // every frame on the ground: c is the truck, go the pedal
    body(dt,c){cab.userData.c=c;const h=Math.max(dt,.001),a=(c.v-was)/h;was=c.v;acc+=(clamp(a,-24,24)-acc)*(1-Math.exp(-dt*10));
      const rough=c.off>4.2&&!c.air?ss(2,18,Math.abs(c.v)):0;if(rough&&Math.random()<dt*16)bounce.v-=(Math.random()-.35)*rough*(still?.35:.9);
      let left=dt;while(left>0){const q=Math.min(left,1/120);left-=q;roll.step(clamp(-(c.yaw||0)*c.v*.0046,-.1,.1),q);pitch.step(c.air?0:clamp(acc*.0036,-.075,.06),q);bounce.step(0,q);}
      cab.rotation.set(roll.x,0,pitch.x);cab.position.y=.55+clamp(bounce.x,-.13,.1);},
    update(dt,c,driving){
      if(driving&&dt>0){const v=Math.abs(c.v),road=paved(c.x,c.z),slide=!c.air&&c.drift,boot=!c.air&&c.boost>0&&v<33,colour=road?ROAD:DIRT;
        carry+=dt*(slide?34:boot?18:0);dust+=dt*(!road&&!c.air&&v>7?v*.9:0);
        while(carry>1){carry--;for(const side of[-1,1]){const[x,z]=wheel(c,side);puff(x,groundAt(x,z)+.25,z,Math.cos(c.h)*c.v*.18,Math.sin(c.h)*c.v*.18,colour,slide?.75:.55,slide?.36+c.drift.size*.05:.22,slide?.85:.5);}}
        while(dust>1){dust--;const[x,z]=wheel(c,Math.random()<.5?-1:1);puff(x,groundAt(x,z)+.2,z,0,0,DIRT,.6,.26,.9);}
        for(const[w,side]of[[0,-1],[1,1]])if(slide){const[x,z]=wheel(c,side);lay(w,x,z,road?.55:.3);}else last[w]=null;
      }else last[0]=last[1]=null;
      for(let i=0;i<SMOKE;i++){if(age[i]>=life[i]){dat[i*2+1]=0;continue;}age[i]+=dt;const u=Math.min(1,age[i]/life[i]),drag=Math.exp(-dt*2.2);for(let a=0;a<3;a++){pos[i*3+a]+=vel[i*3+a]*dt;vel[i*3+a]*=drag;}dat[i*2]=size[i]*(.7+2.4*u);dat[i*2+1]=dense[i]*Math.min(1,u*7)*(1-u)*(1-u*.4);}
      ap.needsUpdate=ad.needsUpdate=ac.needsUpdate=true;
      const k=still||!driving?0:ss(.02,1,c.boost>0?Math.min(1,c.boost*3):0);su.k.value+=(k-su.k.value)*(1-Math.exp(-dt*9));if(su.k.value<.01)su.k.value=0;su.d.value=(su.d.value+dt*(20+Math.abs(c.v)*1.1))%2400;
    }};
}
