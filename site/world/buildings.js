// 27,548 real footprints with straight-skeleton roofs. Facades are drawn in the fragment shader.
import * as THREE from 'three';import {G,fx,rep,get,tex,freeze,groundAt,NOISE,rng,breathe} from './core.js';import {gunzip,unpackBuildings} from './unpack.js';import {upload} from './stage.js';
const SHADOW=THREE.BackSide; // front faces would stripe themselves in low sun
// The houses come in two files: what can be seen from the first stop, then the rest of the island while you play.
const S=768;
const read=n=>n.then(gunzip).then(unpackBuildings);
// Houses that stand in the road as mapped, cut back to its edge. By the house's centre ("x,z"): the direction [x,z] its
// near wall is pushed, and how far in metres. Walls, roof and footprint shrink together, so what is seen is what is solid.
export const TRIM={
  '-5249,7113':[.722,.692,2]}; // São Mateus, the corner house on the first left: the street ran 0.6 m from its wall
const trim=([ux,uz,k],F,V)=>{const t=F.map(p=>p[0]*ux+p[1]*uz),lo=Math.min(...t),hi=Math.max(...t);for(const p of[...F,...V]){const d=k*(hi-(p[0]*ux+p[1]*uz))/(hi-lo);p[0]+=ux*d;p[1]+=uz*d;}};
// one mesh's worth per square of the island, written straight into arrays of the right size: no copy to stall a frame
async function shape({buf,ids},colour,list){
  const D=new DataView(buf),ch={},H=[];
  for(let k=0,i=0;k<buf.byteLength;i++){const cx=D.getInt16(k,true),cz=D.getInt16(k+2,true),K=D.getUint8(k+4),nf=D.getUint8(k+6),nr=D.getUint8(k+7),nt=D.getUint8(k+8),b=colour[ids[i]*2+1],key=Math.floor(cx/S)+','+Math.floor(cz/S),c=ch[key]??={x:Math.floor(cx/S)*S,z:Math.floor(cz/S)*S,v:0,i:0};H.push([k,c]);c.v+=nf*6+nt*3+(K===0&&b>95&&nr>nf?90:0);k+=10+nf*4+nr*6+nt*3;}
  for(const c of Object.values(ch)){c.p=new Float32Array(c.v*3);c.n=new Int8Array(c.v*4);c.u=new Float32Array(c.v*4);c.k=new Uint8Array(c.v*4);await breathe();}
  const at=(c,x,y,z,nx,ny,nz,u,v,L,Hh,K,a,b,pt)=>{const i=c.i++,p=c.p,n=c.n,U=c.u,q=c.k,j=i*3,l=i*4;p[j]=x;p[j+1]=y;p[j+2]=z;n[l]=nx*127;n[l+1]=ny*127;n[l+2]=nz*127;U[l]=u;U[l+1]=v;U[l+2]=L;U[l+3]=Hh;q[l]=K;q[l+1]=a;q[l+2]=b;q[l+3]=pt;};
  for(let seed=0;seed<H.length;seed++){let[k,c]=H[seed];const cx=D.getInt16(k,true),cz=D.getInt16(k+2,true),K=D.getUint8(k+4),h=D.getUint8(k+5)/10,nf=D.getUint8(k+6),nr=D.getUint8(k+7),nt=D.getUint8(k+8),ng=D.getUint8(k+9);k+=10;const F=[],V=[];for(let i=0;i<nf;i++,k+=4)F.push([D.getInt16(k,true)/100,D.getInt16(k+2,true)/100]);for(let i=0;i<nr;i++,k+=6)V.push([D.getInt16(k,true)/100,D.getInt16(k+2,true)/100,D.getUint16(k+4,true)/100]);
    const cut=TRIM[cx+','+cz];if(cut)trim(cut,F,V);
    const a=colour[ids[seed]*2],b=colour[ids[seed]*2+1];
    let lo=1e9,hi=-1e9;for(const f of F){const g=groundAt(cx+f[0],cz+f[1]);lo=Math.min(lo,g);hi=Math.max(hi,g);}const y=lo+(hi-lo)*.6,X=cx-c.x,Z=cz-c.z,base=lo-2;list.push([cx,cz,Math.sqrt(nf*8),K,y+h,F]);
    for(let i=0;i<nf;i++){const p=F[i],q=F[(i+1)%nf],dx=q[0]-p[0],dz=q[1]-p[1],L=Math.hypot(dx,dz)||1,nx=dz/L,nz=-dx/L;const w=[[p,base,0],[p,y+h,0],[q,y+h,L],[p,base,0],[q,y+h,L],[q,base,L]];for(const[e,yy,u]of w)at(c,X+e[0],yy,Z+e[1],nx,0,nz,u,yy-y,L,h,K,a,b,0);}
    for(let i=0;i<nt;i++,k+=3){const t=[0,1,2].map(j=>V[D.getUint8(k+j)]);const e1=[t[1][0]-t[0][0],t[1][2]-t[0][2],t[1][1]-t[0][1]],e2=[t[2][0]-t[0][0],t[2][2]-t[0][2],t[2][1]-t[0][1]];let nx=e1[1]*e2[2]-e1[2]*e2[1],ny=e1[2]*e2[0]-e1[0]*e2[2],nz=e1[0]*e2[1]-e1[1]*e2[0],l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;const gb=i<ng;let o=[0,1,2];if(ny<0&&!gb){nx=-nx;ny=-ny;nz=-nz;o=[0,2,1];}if(gb){const mx=(t[0][0]+t[1][0]+t[2][0])/3,mz=(t[0][1]+t[1][1]+t[2][1])/3;if(nx*mx+nz*mz<0){nx=-nx;nz=-nz;o=[0,2,1];}}
      const hx=Math.hypot(nx,nz)||1,ux=-nz/hx,uz=nx/hx;for(const j of o){const q=t[j];const u=q[0]*ux+q[1]*uz;at(c,X+q[0],y+h+q[2]-.02,Z+q[1],nx,ny,nz,u,gb?h+q[2]:q[2]/Math.max(.15,hx),0,h,K,a,b,gb?80:160);}}
    // eaves fascia
    // chimney, the wide double-topped kind
    if(K===0&&b>95&&V.length>nf){const m=V.reduce((q,v)=>v[2]>q[2]?v:q),w=.42,d=.95,yy=y+h+m[2];for(const[ox,sx,y0,y1]of[[0,w,yy-1.2,yy+1.1],[-.13,.1,yy+1.1,yy+1.6],[.13,.1,yy+1.1,yy+1.6]]){const x0=X+m[0]+ox-sx/2,x1=x0+sx,z0=Z+m[1]-d/2,z1=z0+d;const Q=(a1,b1,c1,d1,n)=>{for(const v of[a1,b1,c1,a1,c1,d1])at(c,...v,...n,0,1,0,3,K,a,b,240)};Q([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1]);Q([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1]);Q([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0]);Q([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0]);Q([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0]);}}
    if(seed%32===31)await breathe();}
  return Object.values(ch);
}
function mesh(c,m){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(c.p,3));g.setAttribute('normal',new THREE.BufferAttribute(c.n,4,true));g.setAttribute('aU',new THREE.BufferAttribute(c.u,4));g.setAttribute('aK',new THREE.BufferAttribute(c.k,4,true));const o=new THREE.Mesh(g,m);o.position.set(c.x,0,c.z);o.castShadow=o.receiveShadow=true;o.updateMatrix();o.matrixAutoUpdate=false;g.computeBoundingSphere();freeze(o);o.bs=g.boundingSphere.clone();o.bs.center.add(o.position);c.p=c.n=c.u=c.k=null;return o;}
export async function makeBuildings(scene,renderer){
  const[first,rf,rn,pl,pn]=await Promise.all([read(get('buildings0.bin','arrayBuffer')),tex('tex/roof_d.webp',{srgb:1}),tex('tex/roof_n.webp'),tex('tex/plaster_d.webp',{srgb:1}),tex('tex/plaster_n.webp')]);
  const t0=performance.now(),list=[],R=rng(77),colour=new Uint8Array(65536*2);for(let i=0;i<colour.length;i++)colour[i]=R()*255|0; // a house keeps its colours whichever file it is in
  const near=await shape(first,colour,list);
  const m=new THREE.MeshStandardMaterial({roughness:.9,side:2,shadowSide:SHADOW});m.userData.u={rf:{value:rf},rn:{value:rn},pl:{value:pl},pn:{value:pn}};
  fx(m,s=>{rep(s,'vertexShader','#include <common>','#include <common>\nattribute vec4 aU,aK;varying vec4 vU,vK;varying vec3 vN2,vQ;','#include <begin_vertex>','#include <begin_vertex>\nvU=aU;vK=floor(aK*255.+.5);vN2=normal;vQ=(modelMatrix*vec4(position,1.)).xyz;');
    rep(s,'fragmentShader','#include <common>','#include <common>\nvarying vec4 vU,vK;varying vec3 vN2,vQ;uniform sampler2D rf,rn,pl,pn;float rgh,litw,glass;vec3 nadd,refl;'+NOISE+`
      vec3 pick(float r){if(r<.66)return mix(vec3(.70,.685,.65),vec3(.77,.755,.71),r*1.5);if(r<.75)return vec3(.66,.53,.31);if(r<.84)return vec3(.70,.65,.53);if(r<.90)return vec3(.60,.42,.35);if(r<.94)return vec3(.47,.53,.57);if(r<.97)return vec3(.57,.60,.51);return vec3(.63,.56,.50);}
      vec3 trimc(float r){if(r<.50)return mix(vec3(.17,.165,.16),vec3(.30,.29,.275),r*2.);if(r<.62)return vec3(.48,.33,.13);if(r<.72)return vec3(.13,.20,.32);if(r<.81)return vec3(.11,.20,.14);if(r<.89)return vec3(.31,.10,.075);return vec3(.50,.48,.45);}
      float bx(vec2 p,vec2 c,vec2 h,float e){vec2 d=abs(p-c)-h;return (1.-smoothstep(-e,e,d.x))*(1.-smoothstep(-e,e,d.y));}`,
    '#include <map_fragment>',`
      float D=distance(vQ,cameraPosition),r1=vK.y/255.,r2=vK.z/255.;vec3 col;rgh=.93;litw=0.;glass=0.;refl=vec3(0.);nadd=vec3(0.);float nr=exp(-D/70.);
      if(vK.w>120.&&vK.w<200.){vec2 u=vec2(vU.x,vU.y)*.42;float g=vn(vQ.xz*.6),g2=vn(vQ.xz*.05);vec3 t=texture2D(rf,u).rgb;float l=mix(1.,dot(t,vec3(1.35)),exp(-D/260.));vec3 b=mix(vec3(.42,.135,.055),vec3(.30,.125,.07),r2);bool shed=vK.x==3.&&vU.w<11.5;b=mix(b,vec3(.20,.16,.12),smoothstep(.45,.95,g*.6+r1*.5)*.55);if(shed&&r1<.7)b=mix(vec3(.38,.39,.40),vec3(.30,.32,.30),r2);col=b*l*(.85+.3*g);nadd=(texture2D(rn,u).xyz*2.-1.)*exp(-D/120.)*.8;rgh=.86;}
      else{float church=step(.5,vK.x)*step(vK.x,1.5),imp=step(1.5,vK.x)*step(vK.x,2.5),ind=step(2.5,vK.x);
        // taller than three floors and not a church: the school and its like, a whitewashed front with regular windows, not a shed
        float civic=ind*step(11.5,vU.w);ind-=civic;
        col=pick(mix(r1,.2,church));vec3 tr=trimc(mix(r2,.1,church));if(imp>0.){col=mix(vec3(.82,.30,.32),vec3(.30,.55,.70),step(.5,r1));tr=vec3(.86,.82,.70);}if(ind>0.)col=mix(vec3(.66,.66,.63),vec3(.55,.56,.55),r1);if(civic>0.){col=vec3(.74,.725,.68);tr=vec3(.46,.29,.11);}
        float st=vn(vQ.xz*.8+vQ.y*.35)*.5+vn(vec2(vQ.x+vQ.z,vQ.y*.25)*2.2)*.5;col*=.80+.26*st;col*=mix(1.,.72,smoothstep(1.4,0.,vU.y)*(.35+.65*st));col*=mix(1.,dot(texture2D(pl,vec2(vU.x,vU.y)*.45).rgb,vec3(.82)),nr*.8);nadd=(texture2D(pn,vec2(vU.x,vU.y)*.45).xyz*2.-1.)*nr*.35;
        if(vK.w<120.&&vU.z>0.){float L=vU.z,H=vU.w,e=max(fwidth(vU.y),fwidth(vU.x))*.7+.004;float far=smoothstep(.10,.45,e);
          float ed=min(vU.x,L-vU.x);float q=smoothstep(.24+e,.24-e,ed)*step(2.5,L)+smoothstep(.55+e,.55-e,vU.y)+smoothstep(H-.22-e,H-.22+e,vU.y)*.9;q*=1.-ind;
          q+=civic*smoothstep(.11+e,.11-e,abs(vU.y-floor(vU.y/2.95+.5)*2.95))*step(1.,vU.y);q=clamp(q,0.,1.);
          float fl=church>0.?H*.92:2.95,fi=floor(vU.y/fl),nf=floor(H/fl+.05);float n=max(1.,floor(L/(church>0.?3.4:ind>0.?4.6:civic>0.?2.7:2.55)));float cw=L/n,ci=floor(vU.x/cw);vec2 p=vec2(vU.x-(ci+.5)*cw,vU.y-fi*fl);float rr=h21(vec2(ci+vK.y,fi+vK.z*3.));
          float ok=step(2.2,L)*step(fi,nf-.5)*step(0.,vU.y)*step(civic>0.?0.:ind>0.?.45:.12,rr);bool door=church<.5&&fi<.5&&(civic>0.?mod(ci,9.)==4.:ci==floor(n*r1)||r2<.25&&rr>.55||ind>0.&&mod(ci,3.)==1.);vec2 hs=door?(ind>0.?vec2(min(1.5,cw*.38),1.45):vec2(.52,1.08)):church>0.?vec2(.42,1.35):civic>0.?vec2(.56,.9):vec2(.48,.72);vec2 cc=door?vec2(0.,hs.y):church>0.?vec2(0.,4.1):vec2(0.,1.62);
          // look into the wall: openings sit back, so they shift against their frames as you pass
          vec3 V=normalize(vQ-cameraPosition),tg=vec3(-vN2.z,0.,vN2.x);vec2 sl=vec2(dot(V,tg),V.y)/max(.16,abs(dot(V,vN2)));float dep=(door?.20:church>0.?.34:.15)*smoothstep(110.,60.,D);vec2 pp=p+sl*dep;
          float fr=bx(p,cc,hs+.15,e)*ok,op=bx(p,cc,hs,e)*ok,ins=bx(pp,cc,hs,e)*op;q=max(q,fr*(1.-ind*.7));
          float wear2=smoothstep(.50,.78,vn(vec2(vU.x*2.3+vK.y,vU.y*2.1))*.6+vn(vU.xy*7.)*.45);tr=mix(tr,mix(tr,vec3(.42,.40,.37),.6),wear2*.55)*(.82+.32*st);
          // shade under the eaves, rain streaks under the sills, bare render where the lime has gone
          float ea=smoothstep(H-1.1,H-.1,vU.y)*(1.-ind*.5);col*=1.-.34*ea;float below=cc.y-hs.y-p.y;float sk=vn(vec2(p.x*11.+ci*7.,p.y*.7+fi))*vn(vec2(p.x*27.,2.+fi));col*=1.-.42*ok*(door?0.:1.-.7*civic)*smoothstep(1.25,.05,below)*step(0.,below)*step(abs(p.x),hs.x+.16)*smoothstep(.12,.45,sk);
          float bare=smoothstep(.70,.76,vn(vU.xy*vec2(.9,1.2)+vK.yz)*.62+vn(vU.xy*4.3)*.25+.26*smoothstep(1.5,.0,vU.y));col=mix(col,vec3(.36,.335,.30)*(.75+.5*st),bare*.75*nr*(1.-church)*(1.-civic));
          col=mix(col,tr,q*mix(1.,.8,far));
          // and a tall front stands on a plinth of grey basalt, however far down the slope takes it
          col=mix(col,vec3(.17,.165,.16)*(.6+.8*st),civic*smoothstep(.55+e,.55-e,vU.y));
          {float cy=floor(vU.y/.42),bx=vU.x/.95+.5*mod(cy,2.);vec2 bk=vec2(fract(bx),fract(vU.y/.42));col*=1.+civic*smoothstep(.55+e,.55-e,vU.y)*exp(-D/70.)*((h21(vec2(floor(bx),cy))-.5)*.45-.35*max(step(bk.x,.025),step(bk.y,.06)));}
          // a shed is block and sheet: a dark footing and ribbed walls, never a blank box
          col=mix(col,vec3(.15,.145,.14)*(.6+.8*st),ind*smoothstep(.62+e,.62-e,vU.y));col*=1.-ind*.16*smoothstep(.28,.5,abs(fract(vU.x/.75)-.5))*exp(-D/90.);
          // stone sill
          if(!door){float si=bx(p,vec2(0.,cc.y-hs.y-.055),vec2(hs.x+.20,.055),e)*ok;col=mix(col,vec3(.40,.385,.36)*(.8+.4*st),si*(1.-ind));col*=1.-.45*ok*bx(p,vec2(0.,cc.y-hs.y-.16),vec2(hs.x+.20,.05),.03)*(1.-ind);}
          vec2 w=(pp-cc)/hs;float r3=h21(vec2(ci*7.+vK.z,fi*3.+vK.y+1.)),r4=h21(vec2(ci*5.+vK.y,fi*11.+vK.z));vec3 g;
          if(door){vec3 dc=r4<.35?vec3(.085,.135,.10):r4<.6?vec3(.17,.065,.045):r4<.8?vec3(.15,.095,.05):vec3(.09,.13,.19);vec2 k=vec2(abs(abs(w.x)-.5),fract(w.y*1.5+.5)-.5);float pn=smoothstep(.36,.33,k.x)*smoothstep(.40,.36,abs(k.y));float rim=smoothstep(.36,.33,k.x-.02)*smoothstep(.40,.36,abs(k.y)-.02)-pn;g=dc*(.8+.35*st)*(1.-.55*rim)*(1.-.75*smoothstep(.02,.005,abs(w.x)));}
          else if(r3<.17&&ind<.5&&church<.5&&civic<.5){vec3 sc=r4<.5?vec3(.60,.585,.55):r4<.8?vec3(.10,.17,.13):vec3(.30,.20,.12);g=sc*(.55+.45*smoothstep(-.4,.7,sin(pp.y*88.)))*(1.-.6*smoothstep(.03,.01,abs(w.x)));}
          else{g=vec3(.020,.024,.028)*(1.+.8*smoothstep(1.,-1.,w.y));float cu=r3>.42?1.:0.;float fold=.62+.38*sin(pp.x*46.+sin(pp.y*3.+ci)*1.5);float open=r4<.4?smoothstep(.34,.42,abs(w.x)):r4<.75?smoothstep(.12,.02,w.y):1.;g=mix(g,vec3(.44,.43,.40)*fold,cu*open*(1.-ind)*.72);
            float mu=max(smoothstep(.075,.035,abs(w.x)),max(smoothstep(.06,.03,abs(w.y)),max(smoothstep(.88,.93,abs(w.x)),smoothstep(.92,.955,abs(w.y)))));mu=max(mu,smoothstep(.045,.02,abs(abs(w.y)-.5))*.9);g=mix(g,vec3(.62,.61,.58)*(.8+.25*st),mu*(1.-far)*.95);glass=ins*(1.-mu)*(1.-far*.5);
            vec3 rn=normalize(vN2+vec3(vn(vQ.xy*3.+ci)-.5,vn(vQ.yz*3.)-.5,vn(vQ.zx*3.)-.5)*.035),rv=reflect(V,rn);float fz=.05+.95*pow(1.-clamp(abs(dot(V,vN2)),0.,1.),4.);refl=mix((uAmb*.10+uSunC*.05),skyCol(normalize(vec3(rv.x,max(rv.y,.02),rv.z))),smoothstep(.02,.30,rv.y+.12*vn(vQ.xz*.7)))*fz*glass;}
          // the sides of the opening: lit sill, dark lintel
          vec3 rev=mix(tr,col,.35)*(pp.y>cc.y+hs.y?.30:pp.y<cc.y-hs.y?.85:.52);g=mix(rev,g*(1.-.5*smoothstep(hs.y-.30,hs.y,(pp-cc).y)),clamp(ins/max(op,.001),0.,1.));
          col=mix(col,g,op*mix(1.,.8,far));litw=glass*step(.52,h21(vec2(ci*3.+vK.z,fi+vK.y)));rgh=mix(rgh,.10,glass);}}
      diffuseColor.rgb=col;`,
    '#include <roughnessmap_fragment>','float roughnessFactor=rgh;','#include <normal_fragment_maps>','{vec3 T=normalize(vec3(-vN2.z,0.,vN2.x)+1e-4),Bt=cross(vN2,T);normal=normalize(normal+(viewMatrix*vec4((T*nadd.x+Bt*nadd.y)*(gl_FrontFacing?1.:-1.),0.)).xyz);}',
    '#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=refl+litw*smoothstep(.35,.8,uNight)*mix(vec3(1.7,.82,.28),vec3(1.5,1.1,.62),r1)*(.5+r2)*2.2;');});
  const grp=new THREE.Group();for(const c of near)grp.add(mesh(c,m));
  scene.add(grp);
  // the rest: asked for once, handed to the card one square at a time, then added; a stage waits here if it needs them
  let more;const rest=()=>more??=(async()=>{for(const c of await shape(await read(get('buildings1.bin','arrayBuffer')),colour,list)){const o=mesh(c,m);await upload(renderer,o);grp.add(o);await breathe();}})().catch(e=>{more=null;throw e;});
  return{grp,list,rest,need:ix=>ix?rest():Promise.resolve(),ms:performance.now()-t0};
}
