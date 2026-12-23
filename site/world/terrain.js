// Geometry clipmap: one grid, nested at doubling scales around the camera, heights sampled on the GPU.
import * as THREE from 'three';import {G,fx,rep,HEIGHT,NOISE,tex} from './core.js';
export async function makeTerrain(scene,N=192){
  const[ad,an,cd,gd,gn,rd,rn]=await Promise.all([tex('tex/asphalt_d.webp',{srgb:1}),tex('tex/asphalt_n.webp'),tex('tex/cobble_d.webp',{srgb:1}),tex('tex/grass_d.webp',{srgb:1}),tex('tex/grass_n.webp'),tex('tex/rock_d.webp',{srgb:1}),tex('tex/rock_n.webp')]);
  const h=N/2,grid=hole=>{const v=[],ix={},t=[];const id=(i,j)=>{const k=i*4096+j;return ix[k]??=(v.push(i,0,j),v.length/3-1)};const q=h/2-1;for(let j=-h;j<h;j++)for(let i=-h;i<h;i++){if(hole&&i>=-q&&i<q&&j>=-q&&j<q)continue;const a=id(i,j),b=id(i+1,j),c=id(i,j+1),d=id(i+1,j+1);((i+j)&1)?t.push(a,c,b,b,c,d):t.push(a,c,d,a,d,b);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(v.map((_,i)=>i%3===1?1:0),3));g.setIndex(t);return g;};
  const m=new THREE.MeshStandardMaterial({roughness:.97,metalness:0});m.userData.u={ad:{value:ad},an:{value:an},cd:{value:cd},gd:{value:gd},gn:{value:gn},rd:{value:rd},rn:{value:rn}};
  const vert=`float c=modelMatrix[0][0];vec2 g=position.xz,o=modelMatrix[3].xz,w0=o+g*c;float e=max(abs(w0.x-uEye.x),abs(w0.y-uEye.z))/(c*${h.toFixed(1)});g-=fract(g*.5)*2.*smoothstep(.72,.92,e);vec2 w=o+g*c;vec3 transformed=vec3(g.x,ground(w),g.y);`;
  fx(m,s=>{rep(s,'vertexShader','#include <common>','#include <common>\nuniform vec3 uEye;varying vec3 vW;'+HEIGHT,'#include <begin_vertex>',vert+'vW=vec3(w.x,transformed.y,w.y);');
    rep(s,'fragmentShader','#include <common>','#include <common>\nvarying vec3 vW;uniform sampler2D uGround,uGN,uCoast,uPN0,uPN1,uPR0,uPR1,ad,an,cd,gd,gn,rd,rn;uniform vec4 uPC,uHole;vec3 nW;float rgh;'+NOISE,
    '#include <map_fragment>',`
      if(distance(vW.xz,uHole.xz)<uHole.w)discard;
      vec2 p=vW.xz,gu=(p+vec2(18432.,13824.))/vec2(36864.,27648.);float D=distance(vW,cameraPosition);vec4 g=texture2D(uGN,gu);nW=vec3(g.x*2.-1.,0.,g.y*2.-1.);float road=0.,verge=0.;
      vec2 a=(p-uPC.xy+512.5)/1024.,b=(p-uPC.zw+512.5)/1024.;vec4 q,rf=vec4(1.);float ed=0.;
      if(all(greaterThan(a,vec2(.004)))&&all(lessThan(a,vec2(.996)))){q=texture2D(uPN0,a);rf=texture2D(uPR0,a);ed=1.;}else if(all(greaterThan(b,vec2(.004)))&&all(lessThan(b,vec2(.996)))){q=texture2D(uPN1,b);rf=texture2D(uPR1,b);ed=1.;}
      vec4 rs=(rf*255.-128.)/32.;if(ed>0.){nW.xz=q.xy*2.-1.;verge=q.w;}
      nW.y=sqrt(max(.02,1.-dot(nW.xz,nW.xz)));
      float e=(texture2D(uCoast,gu).r*255.-128.)/127.,sd=sign(e)*e*e*400.;if(sd<-90.)discard;
      vec3 sat=texture2D(uGround,gu).rgb;float lum=dot(sat,vec3(.3,.6,.1));float foam=smoothstep(.16,.34,lum)*smoothstep(70.,20.,sd)*(1.-g.w);sat=mix(sat,vec3(.07,.075,.05),foam);lum=mix(lum,.07,foam);
      vec2 pc=p+vec2(vW.y*.83,-vW.y*.61);float n1=vn(p*.011),n2=vn(pc*.09),n3=vn(pc*.7);
      float near=exp(-D/140.),mid=exp(-D/900.);
      vec3 t1=texture2D(gd,p*.37).rgb,t2=texture2D(gd,p*.083+3.7).rgb,t3=texture2D(gd,p*.017).rgb;
      float dt=mix(1.,dot(t1,vec3(1.1)),near*.9)*mix(1.,dot(t2,vec3(1.25)),mid*.8)*mix(.92,1.08,n1);
      // satellite colour carries the fields; push autumn browns toward pasture close up
      vec3 lush=mix(vec3(.050,.105,.018),vec3(.115,.175,.032),n2*.6+n3*.4)*(.65+1.3*clamp(lum*5.,0.,1.));
      float green=smoothstep(.0,.05,sat.g-max(sat.r,sat.b)*.92);
      vec3 col=mix(sat*vec3(.98,1.06,.9),lush,mid*(.35+.5*green)*(1.-g.w*.7))*dt;
      float wood=g.z;col=mix(col,t1*vec3(.30,.27,.12)*(.6+.8*n3),wood*mid*.8);
      col=mix(col,col*vec3(1.2,1.05,.8)*.9,verge*.5*near);
      float slope=1.-nW.y;float cliff=smoothstep(.26,.44,slope+(n3-.5)*.12+(n2-.5)*.14)*smoothstep(260.,60.,sd)+smoothstep(.42,.6,slope+(n3-.5)*.1);
      cliff=max(cliff,smoothstep(9.,1.,sd+n2*6.-3.)*smoothstep(.0,.03,lum>.35?0.:1.));
      vec2 ru=abs(nW.x)>abs(nW.z)?vW.zy:vW.xy;ru=mix(p,ru,step(.3,slope));vec3 rk=texture2D(rd,ru*.11).rgb*2.2*texture2D(rd,ru*.031+.3).rgb*9.;rk*=vec3(1.05,.98,.92);
      float px=fwidth(p.x)+fwidth(p.y);road=ed*(1.-smoothstep(-.5*px-.03,.5*px+.03,min(rs.x,rs.y)));cliff=clamp(cliff,0.,1.)*(1.-road);col=mix(col,rk+.012,cliff);
      if(vW.y<.9){float w=smoothstep(.9,.1,vW.y);col*=1.-.55*w;}
      float bu=smoothstep(.58,.92,g.w+(n2-.5)*.55+(n1-.5)*.35)*mid*(1.-clamp(cliff,0.,1.));vec3 pav=mix(vec3(.13,.127,.12),vec3(.23,.215,.19),n2*.7+n3*.3)*(.6+.7*dot(t1,vec3(.6)));
      // between the houses it is not all one sheet of bare ground: garden patches, beaten earth, weeds
      float yard=vn(p*.085+9.)*.65+vn(p*.31+3.)*.35;pav=mix(pav,vec3(.115,.085,.052)*(.75+.5*n3),smoothstep(.40,.52,yard));pav=mix(pav,mix(vec3(.040,.078,.016),vec3(.085,.125,.030),n3)*(.55+.9*t1.g),smoothstep(.52,.60,yard+(n3-.5)*.18));
      col=mix(col,pav,bu*.82);rgh=mix(.97,.72,cliff);
      if(ed>0.){float aa=px*.6+.02,town=smoothstep(.34,.6,g.w);float as=1.-smoothstep(-aa,aa,rs.x),pv=1.-smoothstep(-aa,aa,rs.y),tk=1.-smoothstep(-.5,.35,rs.z+(n3-.5)*.7);
        col=mix(col,mix(vec3(.17,.12,.075),vec3(.25,.20,.135),n3)*(.7+.5*n2),tk*(1.-as)*.85);
        // pavement and kerb where the island is built up
        float side=town*smoothstep(1.75+aa,1.75-aa,rs.x)*(1.-as);vec3 cb=texture2D(cd,p*.55).rgb;float wa=smoothstep(-.12,.12,sin(p.x*2.1+sin(p.y*1.5)*1.7)*.5+sin(p.y*2.1)*.5);vec3 cal=mix(dot(cb,vec3(.45))*vec3(1.9,1.84,1.72),dot(cb,vec3(.45))*vec3(1.05,1.02,.98),wa*.6*exp(-D/90.)+.2);
        col=mix(col,cal,max(side,pv*(1.-as)));col=mix(col,vec3(.235,.23,.22),town*(1.-as)*smoothstep(.17+aa,.17-aa,rs.x));
        vec3 ac=texture2D(ad,p*.42).rgb*texture2D(ad,p*.09).rgb*2.3;ac=mix(vec3(dot(ac,vec3(.33))),ac,.3)*vec3(1.30,1.27,1.22)*mix(.80,1.05,n2);float pat=smoothstep(.70,.72,vn(p*.10+5.))*(1.-smoothstep(.78,.80,vn(p*.27+1.)));ac=mix(ac,ac*.68,pat);ac*=1.-.10*smoothstep(.6,0.,abs(abs(rs.x+1.75)-.75));ac=mix(ac,ac*vec3(.62,.6,.52),smoothstep(-.55,0.,rs.x+(n3-.5)*.5)*(1.-town*.6));
        float wear=smoothstep(.16,.52,n3*.62+n2*.42);float ln=smoothstep(.045+aa*.7,.045,abs(rs.w+.24))*(1.-smoothstep(150.,420.,D))*smoothstep(.30,.12,rs.w-rs.x);ac=mix(ac,vec3(.50,.49,.455),ln*wear*.85);
        col=mix(col,ac,as);rgh=mix(rgh,.86,as);nW=normalize(mix(nW,nW+vec3((texture2D(an,p*.42).xy*2.-1.)*exp(-D/35.)*.5,0.).xzy*vec3(1.,1.,-1.),as));}
      diffuseColor.rgb=col;
      vec3 dn=(texture2D(gn,p*.37).xyz*2.-1.)*near*(1.-cliff)*.8+(texture2D(rn,ru*.11).xyz*2.-1.)*cliff*mid*1.3;nW=normalize(nW+vec3(dn.x,0.,-dn.y));`,
    '#include <roughnessmap_fragment>','float roughnessFactor=rgh;','#include <normal_fragment_begin>','vec3 normal=normalize((viewMatrix*vec4(nW,0.)).xyz);vec3 nonPerturbedNormal=normal;');});
  const g0=grid(0),g1=grid(1),L=[],D=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});D.onBeforeCompile=s=>{Object.assign(s.uniforms,G);rep(s,'vertexShader','#include <common>','#include <common>\nuniform vec3 uEye;'+HEIGHT,'#include <begin_vertex>',vert);};
  for(let i=0;i<9;i++){const x=new THREE.Mesh(i?g1:g0,m);x.frustumCulled=false;x.receiveShadow=true;x.castShadow=false;x.customDepthMaterial=D;x.matrixAutoUpdate=false;scene.add(x);L.push(x);}
  return{update(e,alt){const b=Math.max(-1,Math.floor(Math.log2(Math.max(alt,1)/110)));L.forEach((x,i)=>{const c=2**(b+i),s=2*c;x.matrix.makeScale(c,1,c);x.matrix.setPosition(Math.round(e.x/s)*s,0,Math.round(e.z/s)*s);x.matrixWorldNeedsUpdate=true;x.visible=c<=512;});},material:m};
}
