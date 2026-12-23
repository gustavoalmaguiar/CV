// Sky dome, sun and moon, ocean, and the time-of-day keyframes.
import * as THREE from 'three';import {G,ATMOS,NOISE,HEIGHT,LEAN,clamp,mix,ss} from './core.js';
export function makeSky(scene,renderer){
  const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:G,vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*1000.,1.);gl_Position=p.xyww;}',fragmentShader:ATMOS+NOISE+`varying vec3 d;
    void main(){vec3 v=normalize(d),c=skyCol(v);float s=dot(v,uSun);
      c+=uSunC*mix(26.,3.2,step(.5,uNight))*smoothstep(mix(.99990,.99978,uNight),mix(.99995,.99986,uNight),s);
      vec2 q=v.xz/(v.y+.12);float ci=vn(q*vec2(1.1,3.2)+uT*.004)*.5+vn(q*vec2(2.7,7.)+9.)*.3+vn(q*vec2(6.,17.))*.2;c=mix(c,mix(uHor,uSunC*.55+uHor*.4,.5),smoothstep(.52,.9,ci)*.5*smoothstep(.03,.3,v.y)*(1.-.8*uNight));
      float n=smoothstep(.55,1.,uNight);if(n>0.){vec3 a=abs(v);vec2 w=v.xz/(1.+v.y)*150.;vec2 i=floor(w),f=fract(w)-.5;float r=h21(i+5.);vec2 o=vec2(h21(i+1.),h21(i+13.))*.7-.35;c+=n*step(.93,r)*pow(r,14.)*2.4*smoothstep(.11,.0,length(f-o))*smoothstep(.02,.25,v.y)*mix(vec3(1.,.85,.7),vec3(.7,.85,1.2),h21(i+31.));
        float mw=exp(-pow(dot(v,normalize(vec3(.55,.35,-.6))),2.)*16.);c+=n*mw*vec3(.018,.02,.034)*(vn(q*2.)*.8+vn(q*6.)*.6);}
      gl_FragColor=vec4(max(c,0.),1.);}`});
  const sky=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),m);sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky);
  // image-based light from the same sky
  const pm=new THREE.PMREMGenerator(renderer),es=new THREE.Scene();
  // the sky is smooth, so a phone makes its light maps at a quarter of the width, a small fraction of the memory (three 0.170 has no setting)
  if(LEAN){const size=pm._setSize;pm._setSize=function(){size.call(this,64);};}const em=new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:G,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:ATMOS+'varying vec3 d;void main(){vec3 v=normalize(d);vec3 c=skyCol(v);c=v.y<0.?mix(uHor*.35,uGnd,smoothstep(0.,-.25,v.y)):c;gl_FragColor=vec4(min(c,vec3(6.)),1.);}'});es.add(new THREE.Mesh(new THREE.SphereGeometry(5,32,24),em));let keep;const maps=[];
  // One light map per place, all made while loading. In flight we only blend two of them into the texture the scene already has:
  // building one on the spot, or handing the scene a new one, stalls for a tenth of a second.
  const bs=new THREE.Scene(),bc=new THREE.Camera(),bm=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{a:{value:null},b:{value:null},f:{value:0}},vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D a,b;uniform float f;void main(){ivec2 p=ivec2(gl_FragCoord.xy);gl_FragColor=mix(texelFetch(a,p,0),texelFetch(b,p,0),f);}'});const bq=new THREE.Mesh(new THREE.PlaneGeometry(2,2),bm);bq.frustumCulled=false;bs.add(bq);
  return{make(i){const o=pm.fromScene(es,0,.1,20),like=()=>new THREE.WebGLRenderTarget(o.width,o.height,{type:o.texture.type,format:o.texture.format,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false,depthBuffer:false,colorSpace:o.texture.colorSpace});
      if(!keep){keep=like();keep.texture.mapping=THREE.CubeUVReflectionMapping;scene.environment=keep.texture;}
      // three gives each map a depth buffer it never uses again: copy the picture out and drop both
      const was=renderer.getRenderTarget();maps[i]=like();bm.uniforms.a.value=bm.uniforms.b.value=o.texture;bm.uniforms.f.value=0;renderer.setRenderTarget(maps[i]);renderer.render(bs,bc);renderer.setRenderTarget(was);o.dispose();},
    done(){pm.dispose();},
    env(p){const i=Math.min(maps.length-1,Math.floor(p)),j=Math.min(maps.length-1,i+1),was=renderer.getRenderTarget();bm.uniforms.a.value=maps[i].texture;bm.uniforms.b.value=maps[j].texture;bm.uniforms.f.value=p-i;renderer.setRenderTarget(keep);renderer.render(bs,bc);renderer.setRenderTarget(was);}};
}
export function makeOcean(scene){
  const N=[],T=[],A=220,Rr=96;for(let j=0;j<=Rr;j++)for(let i=0;i<=A;i++){const r=j/Rr,a=i/A*Math.PI*2,q=.5+Math.pow(r,4.2)*55000;N.push(Math.cos(a)*q,0,Math.sin(a)*q);if(j<Rr&&i<A){const k=j*(A+1)+i;T.push(k,k+1,k+A+1,k+1,k+A+2,k+A+1);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(N,3));g.setIndex(T);
  const m=new THREE.ShaderMaterial({uniforms:{...G},side:2,vertexShader:HEIGHT+`varying vec3 w;varying float sd;uniform float uT;uniform vec3 uEye;
    vec3 gw(vec2 p,vec2 d,float L,float a){float k=6.2832/L,f=k*(dot(d,p)-sqrt(9.8/k)*uT);return vec3(d.x*a*cos(f),a*sin(f),d.y*a*cos(f));}
    void main(){vec3 p=position+vec3(uEye.x,0.,uEye.z);float D=length(position.xz);sd=-shore(p.xz);float k=smoothstep(900.,60.,D)*smoothstep(2.,90.,sd);p+=(gw(p.xz,normalize(vec2(1.,.45)),46.,.55)+gw(p.xz,normalize(vec2(.7,1.)),27.,.32)+gw(p.xz,normalize(vec2(-.4,1.)),13.,.14))*k;w=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:ATMOS+NOISE+`varying vec3 w;varying float sd;
    float wv(vec2 p,float D){float a=vn(p*.12+uT*vec2(.16,.09))*1.5;a+=vn(p*.31-uT*vec2(.2,.28))*.65;if(D<900.){a+=vn(p*.9+uT*vec2(.5,-.3))*.22;a+=vn(p*2.6-uT*vec2(.7,.6))*.07;}return a;}
    void main(){vec2 p=w.xz;vec3 V=cameraPosition-w;float D=length(V);V/=D;float e=.12+D*.0035,k=1./(1.+D*.0011),a=wv(p,D);vec3 n=normalize(vec3(-(wv(p+vec2(e,0.),D)-a)/e*k,1.,-(wv(p+vec2(0.,e),D)-a)/e*k));
      float F=.02+.98*pow(1.-clamp(dot(n,V),0.,1.),5.);F=mix(F,min(F,.55),smoothstep(300.,5000.,D));vec3 r=reflect(-V,n);r.y=abs(r.y)+.01;r=normalize(r);vec3 s=mix(uHor,uTop,1.-exp(-r.y*5.2));
      float day=clamp(dot(uAmb,vec3(.6)),0.04,1.2);float sh=smoothstep(110.,0.,sd+vn(p*.03)*50.-25.);vec3 deep=mix(vec3(.004,.028,.055),vec3(.014,.12,.14),sh*sh)*day*1.5+uSunC*max(uSun.y,0.)*mix(vec3(.0006,.004,.007),vec3(.004,.035,.036),sh);
      vec3 c=mix(deep,s,F);float g=max(dot(r,uSun),0.);float ro=mix(700.,90.,smoothstep(100.,6000.,D));c+=uSunC*(pow(g,ro)*ro*.012+pow(g,14.)*.03);
      float nn=vn(p*.22+uT*.12),n2=vn(p*1.3-uT*.2),l=sin(sd*.34+uT*.75+nn*5.)*.5+.5;float f=smoothstep(.55,1.,l)*smoothstep(34.,3.,sd)*smoothstep(.3,.65,n2)+smoothstep(7.,-1.,sd+nn*7.-2.);f+=smoothstep(.80,.92,vn(p*.045+uT*.03)*.55+vn(p*.4+uT*.15)*.45)*.5*smoothstep(1800.,150.,D);
      c=mix(c,(uAmb*1.1+uSunC*max(uSun.y,.05)*.3)*.75,clamp(f*(.55+.6*n2),0.,1.)*.9);
      gl_FragColor=vec4(atmos(c,cameraPosition,-V,D),1.);}`});
  const o=new THREE.Mesh(g,m);o.frustumCulled=false;scene.add(o);return o;
}
// t, azimuth, elevation, sun colour, power, zenith, horizon, sky fill, fill power, ground fill, haze(1/km), night, cloud cover, cloud base, cloud top, exposure
const K=[
 [0,  97, 7.5,'#ffb070',5.6,'#3a6fb6','#ffc794','#a9c0e6',1.5,'#5e5a40',.010,.0,.31,1050,1750,1.0],
 [1,  108,22,'#ffdcb0',6.6,'#2b6cbc','#d5e2ea','#b9cfee',1.5,'#6b6b42',.026,0,.45,1050,1800,.90],
 [2,  130,38,'#fff0da',7.2,'#1f63b8','#bfdaec','#bcd4f2',1.45,'#6d7044',.024,0,.45,1050,1800,.86],
 [3,  172,50,'#fff4e4',7.4,'#1b5fb6','#b9d7ec','#c0d8f4',1.45,'#6d7044',.022,0,.48,1050,1850,.84],
 [4,  222,40,'#ffecd0',7.3,'#2062b4','#c4dae8','#bcd2f0',1.4,'#6d7044',.024,0,.47,1050,1800,.86],
 [5,  250,17,'#ffcf8c',7.2,'#2a64ad','#efd3a4','#b2c2e2',1.4,'#736a3e',.030,0,.46,1050,1750,.95],
 [6,  264,7.5,'#ffa050',6.4,'#29589f','#ffbe80','#a5b2da',1.35,'#6e5c3c',.030,.02,.66,430,850,1.02],
 [7,  288,1.4,'#ff6a3a',1.6,'#1b3b80','#e5876f','#7f8fcb',1.2,'#3b3440',.032,.62,.42,1050,1600,1.35],
 [7.45,290,-2,'#ff6a3a',0,'#10245c','#8d5f7e','#6072b4',1.0,'#26263a',.03,.85,.4,1050,1600,1.6],
 [7.46,152,30,'#9db9ff',0,'#10245c','#8d5f7e','#6072b4',1.0,'#26263a',.03,.86,.4,1050,1600,1.6],
 [8,  158,36,'#9db9ff',1.0,'#060f2c','#22345c','#4a62a8',.85,'#161c2c',.026,1,.36,1050,1600,1.85]
].map(k=>k.map(v=>typeof v==='string'?new THREE.Color(v):v));
export function daylight(p,sun,hemi,out){let i=0;p=clamp(p,0,8);while(i<K.length-2&&p>K[i+1][0])i++;const a=K[i],b=K[i+1],f=clamp((p-a[0])/(b[0]-a[0])),n=k=>mix(a[k],b[k],f),c=k=>a[k].clone().lerp(b[k],f),V=(v,q,s=1)=>v.value.set(q.r*s,q.g*s,q.b*s);
  const A=n(1)*Math.PI/180,E=n(2)*Math.PI/180;G.uSun.value.set(Math.sin(A)*Math.cos(E),Math.sin(E),-Math.cos(A)*Math.cos(E));const sc=c(3);sun.color.copy(sc);sun.intensity=n(4);V(G.uSunC,sc,n(4)/6);V(G.uTop,c(5));V(G.uHor,c(6));const am=c(7);am.lerp(new THREE.Color().setScalar((am.r+am.g+am.b)/3),.52);V(G.uAmb,am,n(8)*.85);V(G.uGnd,c(9),n(8)*.6);hemi.color.copy(am);hemi.groundColor.copy(c(9));hemi.intensity=n(8)*1.0;G.uHaze.value=n(10)/1000;G.uNight.value=n(11);out.cover=n(12);out.base=n(13);out.top=n(14);out.exposure=n(15);}
