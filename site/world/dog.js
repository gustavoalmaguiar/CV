// The truck's dog takes a jump shot. Every pose is a short list of numbers: angles in the side view of the dog (0 is
// forward, 90 straight up), so that any two can be blended and the feet put back on the floor afterwards. Only bones and
// the dog's own transform move, nothing is built, and restore() puts every one of them back.
//   makeShooter(dog,{still}) -> {ready(), shoot(), react(kind), down(), update(dt), ball(v), restore(), mode, time}
// null if the model has no such skeleton. While it holds the dog, dog.userData.busy keeps the game loop's hands off.
import * as THREE from 'three';import {clamp,mix,ss} from './core.js';
export const RELEASE=.32;               // seconds from the press to the ball leaving the paw
const Dg=Math.PI/180,X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0),Q=new THREE.Quaternion(),Qa=new THREE.Quaternion(),V=new THREE.Vector3(),Va=new THREE.Vector3();
// where he stands to shoot, in the truck: by the tailgate, his back to the cab
const AT={x:-1.52,y:.78,z:0,yaw:-Math.PI/2,size:1.02};

// spine, chest: how far the back stands up. th ca ft: the hind leg. r,l: front leg (upper, lower, paw, outward), r shoots
const FOUR={split:0,spine:0,chest:0,neck:0,head:0,turn:0,tilt:0,jaw:0,ear:0,tail:-129,curl:0,th:-85,ca:-141,ft:-105,fz:-.376,shrug:0,
  ru:-113,rf:-95,rh:-81,rx:.1,lu:-113,lf:-95,lh:-81,lx:.1,bu:0,bf:0};
const pose=(base,o)=>({...base,...o});
const both=(u,f,h,x)=>({ru:u,rf:f,rh:h,rx:x,lu:u,lf:f,lh:h,lx:x});
// upright, ball at the chest between the paws
const AIM=pose(FOUR,{spine:66,chest:8,neck:8,head:-2,tail:-168,curl:12,th:-38,ca:-132,ft:-76,fz:-.13,jaw:9,...both(-90,-14,18,.25),bu:.07,bf:.07});
// the dip: all the way down on the hocks, the ball by the belly
const DIP=pose(AIM,{spine:50,chest:4,neck:-6,head:4,ear:-12,tail:-150,th:-2,ca:-160,ft:-58,jaw:2,...both(-112,-30,8,.24),bu:.05,bf:.09});
// off the floor: one long line from toes to nose, the ball on its way past the face
const RISE=pose(AIM,{spine:84,chest:6,neck:4,head:10,ear:38,tail:-112,curl:-18,th:-80,ca:-108,ft:-96,split:8,shrug:14,jaw:12,...both(14,70,96,.2),bu:.13,bf:.03});
// the top: ball over the head on the paws
const SET=pose(RISE,{spine:86,head:14,ear:26,tail:-135,th:-52,ca:-138,ft:-104,split:20,shrug:24,jaw:6,...both(58,84,112,.17),bu:.15,bf:0});
// wrist flicked over; the other paw lets go and drops away
const FLICK=pose(SET,{head:16,neck:6,ru:54,rf:68,rh:-28,rx:.08,lu:-2,lf:38,lh:66,lx:.62,jaw:20,ear:4});
// the gooseneck, held all the way down and on the floor, the guide paw by the chest
const GOOSE=pose(FLICK,{ru:48,rf:66,rh:-42,lu:-52,lf:10,lh:-4,lx:.34,jaw:16,split:14,tail:-160,th:-44,ca:-130,ft:-82});
const LAND=pose(GOOSE,{spine:54,chest:2,neck:-4,head:12,ear:-30,tail:-128,curl:-10,split:4,th:2,ca:-156,ft:-60,ru:56,rf:72,jaw:3,lu:-30,lf:14,lx:.55});
const HOLD=pose(GOOSE,{spine:70,head:12,neck:6,split:0,jaw:14,ear:-4,th:-36,ca:-132,ft:-76,fz:-.13});
// reactions
const PROUD=pose(HOLD,{spine:78,chest:14,head:20,neck:10,jaw:26,ear:-6,tail:-190,curl:24,...both(-20,52,30,.46),ru:48,rf:66,rh:-42});
const HOWL=pose(AIM,{spine:72,chest:16,neck:30,head:58,ear:42,jaw:34,tail:-188,curl:20,...both(-92,-52,-70,.34),th:-30,ca:-136});
const CHEER=pose(AIM,{spine:82,chest:12,neck:4,head:18,ear:-8,jaw:30,tail:-196,curl:26,shrug:20,...both(40,76,70,.62)});
const SULK=pose(FOUR,{neck:-52,head:-34,turn:62,tilt:10,ear:58,tail:-103,curl:-16,th:-74,ca:-146,ft:-98,jaw:0});
const SPRING=pose(FOUR,{spine:26,neck:6,head:6,th:-40,ca:-148,ft:-80,fz:-.27,ru:-70,rf:-20,rh:-40,lu:-70,lf:-20,lh:-40,tail:-150});

// keys of a movement: [time, pose, ease into it]
const soft=u=>u*u*(3-2*u),out=u=>1-(1-u)**3,inn=u=>u*u,back=u=>{const k=2.2;u-=1;return 1+(k+1)*u*u*u+k*u*u;};
const KEYS=Object.keys(FOUR);
const blend=(a,b,u,into={})=>{for(const k of KEYS)into[k]=a[k]+(b[k]-a[k])*u;return into;};
const track=(keys,t,into)=>{let i=1;while(i<keys.length-1&&t>keys[i][0])i++;const[t0,a]=keys[i-1],[t1,b,e=soft]=keys[i];return blend(a,b,e(clamp((t-t0)/(t1-t0))),into);};
const SHOT=[[0,AIM],[.12,DIP,out],[.21,RISE,inn],[.28,SET,out],[RELEASE+.015,SET],[RELEASE+.09,FLICK,back],[.55,GOOSE],[.64,GOOSE],[.73,LAND,out],[1,HOLD,back]];
const AIR=[.17,.68];                  // off the floor between these, after the press
const UP=[[0,FOUR],[.14,SPRING,out],[.34,pose(AIM,{spine:80,ear:20,th:-60,ca:-125}),out],[.56,AIM,back]];
const MISS=[[0,HOLD],[.1,HOLD],[.36,SULK,inn],[.5,pose(SULK,{th:-66,ca:-152,neck:-62}),out],[.7,SULK]];
const SWISH=[[0,HOLD],[.06,HOLD],[.24,PROUD,back],[2,PROUD]];
const BAY=[[0,HOLD],[.06,HOLD],[.26,HOWL,back],[2,HOWL]];    // every other swish he howls instead of spinning
const MADE=[[0,HOLD],[.15,HOLD],[.4,pose(AIM,{head:14,jaw:28,tail:-190,curl:22,ear:-10,spine:74}),back],[2,AIM]];
const WIN=[[0,HOLD],[.18,pose(CHEER,DIP),out],[.38,CHEER,back],[.95,CHEER],[1.2,HOWL,back],[2.1,HOWL],[2.45,CHEER,back],[9,CHEER]];
const DOWN=[[0,AIM],[.14,pose(DIP,{fz:-.2}),out],[.3,SPRING],[.46,FOUR,out]];

export function makeShooter(dog,{still=false}={}){
  // the skeleton as it stands: rest of every bone in the dog's own frame, and the pose to give back
  dog.updateWorldMatrix(true,true);
  const bones=[],by={},inv=dog.matrixWorld.clone().invert(),m=new THREE.Matrix4(),pos=new THREE.Vector3(),sc=new THREE.Vector3();
  dog.traverse(b=>{if(!b.isBone)return;const name=b.name.replace(/^dog_/,''),e={b,name,q:b.quaternion.clone(),p:b.position.clone(),P:new THREE.Vector3(),G:new THREE.Quaternion(),P0:new THREE.Vector3(),R:new THREE.Quaternion(),D:new THREE.Quaternion(),set:false};
    m.multiplyMatrices(inv,b.matrixWorld).decompose(e.P0,e.R,sc);e.up=b.parent.isBone?by[b.parent.name.replace(/^dog_/,'')]:null;bones.push(e);by[name]=e;});
  if(!by.Head||!by.L_Toe0)return null;
  const root=bones[0],above=new THREE.Matrix4().multiplyMatrices(inv,root.b.parent.matrixWorld),aboveQ=new THREE.Quaternion();above.decompose(pos,aboveQ,sc);const toRoot=above.clone().invert();
  for(const e of bones)if(e.up)e.off=e.P0.clone().sub(e.up.P0).applyQuaternion(Q.copy(e.up.R).invert());
  // the rest was tilted a little by whatever the dog was doing with its head: the poses start from the model's own
  const child={L_UpperArm:'L_Forearm',L_Forearm:'L_Hand',L_Hand:'L_Finger0',R_UpperArm:'R_Forearm',R_Forearm:'R_Hand',R_Hand:'R_Finger0',L_Thigh:'L_Calf',L_Calf:'L_Foot',L_Foot:'L_Toe0',R_Thigh:'R_Calf',R_Calf:'R_Foot',R_Foot:'R_Toe0',Tail:'Tail1'};
  for(const n in child){const e=by[n];e.d=by[child[n]].P0.clone().sub(e.P0).normalize();e.a=Math.atan2(e.d.y,e.d.z);if(e.a>.5)e.a-=Math.PI*2;}
  const toe=by.L_Toe0.P0.y,paw=by.L_Finger0.P0.y;
  const home={p:dog.position.clone(),q:dog.quaternion.clone(),s:dog.scale.clone()};

  // ---- one pose onto the skeleton ----
  const turn=(n,q)=>{const e=by[n];if(!e)return;e.D.copy(q);e.set=true;};
  const pitch=(n,deg)=>turn(n,Qa.setFromAxisAngle(X,-deg*Dg));
  // a segment of a leg, pointing at an angle in the side view
  const aim=(n,deg,x)=>{const e=by[n];const a=deg*Dg;Qa.setFromAxisAngle(X,-(a-e.a));
    if(x!==undefined){V.set(x,Math.sin(a),Math.cos(a)).normalize();Va.copy(e.d).applyQuaternion(Qa);Qa.premultiply(Q.setFromUnitVectors(Va,V));}turn(n,Qa);};
  const head=new THREE.Quaternion(),ex=new THREE.Quaternion();
  function apply(p,jump,w,ears,wag){
    for(const e of bones)e.set=false;
    pitch('Pelvis',p.spine*.8);pitch('Spine',p.spine*.9);pitch('Spine1',p.spine);pitch('Spine2',p.spine+p.chest);
    pitch('Neck',p.neck*.6);pitch('Neck1',p.neck);pitch('Neck2',p.neck*.7+p.head*.4);
    head.setFromAxisAngle(Y,p.turn*Dg).multiply(Q.setFromAxisAngle(X,-p.head*Dg)).multiply(Q.setFromAxisAngle(V.set(0,0,1),p.tilt*Dg));turn('Head',head);
    for(const[n,s]of[['Ear_L',1],['Ear_R',-1]])turn(n,ex.copy(head).multiply(Qa.setFromAxisAngle(X,-(p.ear+ears)*Dg)).multiply(Q.setFromAxisAngle(V.set(0,0,1),-s*Math.max(0,p.ear+ears)*.45*Dg)));
    turn('Xtra_Mouth',ex.copy(head).multiply(Qa.setFromAxisAngle(X,p.jaw*Dg)));
    for(const s of['L','R']){const k=s==='L'?'l':'r',side=s==='L'?1:-1;aim(s+'_Thigh',p.th+p.split*side);aim(s+'_Calf',p.ca+p.split*side*.4);aim(s+'_Foot',p.ft);
      pitch(s+'_Clavicle',p.spine*.9+p.shrug);aim(s+'_UpperArm',p[k+'u'],side*p[k+'x']);aim(s+'_Forearm',p[k+'f'],side*(p[k+'x']*.6-.04));aim(s+'_Hand',p[k+'h'],side*p[k+'x']*.2);}
    // toes stay flat on the floor while he is on them, and point when he leaves it
    const air=clamp(jump/.2);for(const s of['L','R']){const e=by[s+'_Toe0'];turn(e.name,Qa.setFromAxisAngle(X,air*55*Dg));}
    const u=clamp(p.spine/60);
    aim('Tail',p.tail);for(const[n,k]of[['Tail',1],['Tail1',1],['Tail2',.8],['Tail3',.6]]){const e=by[n];if(n!=='Tail')turn(n,Qa.copy(by.Tail.D).premultiply(Q.setFromAxisAngle(X,-p.curl*Dg*k*+n.slice(4))));e.D.premultiply(Q.setFromAxisAngle(Y,wag(n==='Tail'?0:+n.slice(4))*(.6+.4*u)));}
    // down the skeleton
    for(const e of bones){const up=e.up,PG=up?up.G:aboveQ;if(e.set)e.G.copy(e.D).multiply(e.R);else e.G.copy(PG).multiply(e.q);
      if(up)e.P.copy(e.off).applyQuaternion(up.G).add(up.P);else e.P.copy(e.P0);
      e.b.quaternion.copy(PG).invert().multiply(e.G);if(w<1)e.b.quaternion.slerp(e.q,1-w);}
    // whatever is lowest stands on the floor
    const low=Math.min(by.L_Toe0.P.y-toe,by.R_Toe0.P.y-toe,by.L_Finger0.P.y-paw,by.R_Finger0.P.y-paw),dy=jump-low,dz=p.fz-(by.L_Toe0.P.z+by.R_Toe0.P.z)/2;
    root.b.position.copy(V.copy(root.P0).add(Va.set(0,dy,dz)).applyMatrix4(toRoot)).lerp(root.p,1-w);
  }

  // ---- what he is doing ----
  const from={...FOUR},now={...FOUR},target={...FOUR};
  let keys=UP,t=0,mode='up',fade=.001,w=0,age=0,jump=0,vj=0,ear=0,vear=0,sq=0,vsq=0,spin=0,ended=false,n=0;
  const go=(k,m,f=.1)=>{Object.assign(from,now);keys=k;mode=m;t=0;fade=f;};
  const hop=(u,h)=>u>0&&u<1?h*4*u*(1-u):0;
  function frame(dt){
    age+=dt;t+=dt;
    track(keys,t,target);
    // the first instants of a new movement grow out of wherever he was
    if(t<fade)blend(from,target,soft(t/fade),now);else Object.assign(now,target);
    let j=0,yawK=1,size=1,grow=1;spin=0;
    if(mode==='rise')j=hop((t-.1)/.28,.09);
    else if(mode==='up'){yawK=soft(clamp((t-.1)/.3));grow=yawK;j=hop((t-.12)/.3,.16);}
    else if(mode==='shot'&&!still)j=hop((t-AIR[0])/(AIR[1]-AIR[0]),.66);
    else if(mode==='swish'&&!still){const u=clamp((t-.12)/.42);j=hop(u,.3);if(n&1)spin=soft(u)*Math.PI*2;else j=0;}
    else if(mode==='win'&&!still){j=hop((t-.2)/.45,.42)+hop((t-.7)/.3,.18)+hop((t-2.2)/.4,.3);spin=soft(clamp((t-.22)/.5))*Math.PI*2+soft(clamp((t-2.2)/.45))*Math.PI*2;}
    else if(mode==='down'){yawK=1-soft(clamp((t-.04)/.34));grow=yawK;j=hop((t-.1)/.28,.13);}
    if(still){
      // no jumping about: stand, lift the ball, let it go, and sit back down
      if(mode==='shot'){if(t<=RELEASE)blend(AIM,SET,ss(0,RELEASE,t),now);else blend(SET,GOOSE,ss(RELEASE,RELEASE+.25,t),now);}
      else if(mode!=='up'&&mode!=='rise'&&mode!=='down'&&mode!=='aim')blend(from,mode==='miss'?pose(AIM,{ear:40,head:-20,neck:-20,jaw:0}):HOLD,ss(0,.35,t),now);
    }else{
      // breathing, the ready bob and a howl that shakes
      if(mode==='aim'||(mode==='up'||mode==='rise')&&t>.56){const s=Math.sin((age-.56)*7.6),b=Math.max(0,s)*ss(0,.2,mode==='aim'?t:t-.56);now.th+=b*9;now.ca-=b*8;now.ft+=b*4;now.ru-=b*7;now.lu-=b*7;now.rf-=b*5;now.lf-=b*5;now.head+=Math.sin((age-.56)*3.8)*3;now.jaw+=Math.sin(age*22)*3;}
      if(mode==='shot'&&t>.95){now.head+=Math.sin(t*4.2)*3;now.turn+=Math.sin(t*2.3)*4;}
      if(keys===BAY&&t>.26||keys===WIN&&t>1.2&&t<2.1){now.head+=Math.sin(t*34)*2.2;now.jaw+=Math.sin(t*34)*4;}
    }
    // ears and body come along a beat late
    const v=dt>0?(j-jump)/dt:0,acc=dt>0?clamp((v-vj)/dt,-60,60):0;jump=j;
    if(!still&&dt>0){for(let left=dt;left>1e-4;left-=1/120){const h=Math.min(left,1/120);vear+=(-260*ear-13*vear-acc*26)*h;ear+=vear*h;vsq+=(-420*sq-19*vsq)*h;sq+=vsq*h;}
      if(v===0&&vj<-.8)vsq-=clamp(-vj*.55,0,1.9);if(v>1.5&&vj<=0)vsq+=1.5;}
    vj=v;
    const happy=mode==='swish'||mode==='win'||mode==='made',amp=still?0:happy?.62:mode==='miss'?0:mode==='shot'?.08:.16,rate=happy?19:8,lag=clamp(-v*.07,-.3,.3);
    w=ended?Math.max(0,w-dt/.16):Math.min(1,w+dt/.16);
    apply(now,j/(AT.size),w,clamp(ear,-30,44),k=>Math.sin(age*rate-k*.8)*amp+Math.sin(k*.9)*lag);
    // the dog's own place: he turns about, walks back to the tailgate and draws himself up to his full size
    const k=w*grow,s=clamp(sq,-.16,.12);size=mix(home.s.x,AT.size,k);
    dog.position.set(mix(home.p.x,AT.x,k),mix(home.p.y,AT.y,k),mix(home.p.z,AT.z,k));
    dog.quaternion.setFromAxisAngle(Y,AT.yaw+spin).slerp(home.q,1-yawK*w);
    dog.scale.set(size*(1-s*.5*w),size*(1+s*w),size*(1-s*.5*w));
    if(mode==='down'&&t>.5)ended=true;
  }
  const local=(e,out)=>e.b.getWorldPosition(out);
  const api={
    // ready for the next ball: up again if he is down, otherwise just back into the stance
    ready(){if(mode==='miss')go(UP,'rise',.12);else if(mode!=='up')go([[0,AIM],[1,AIM]],'aim',.22);},
    shoot(){go(SHOT,'shot',.07);},
    // 'swish', 'made', 'miss' or 'win'
    react(kind){if(kind==='swish')n++;go(kind==='win'?WIN:kind==='miss'?MISS:kind==='swish'?(n&1?SWISH:BAY):MADE,kind,.12);},
    // back to being a dog
    down(){if(mode!=='down')go(DOWN,'down',.14);},
    update:frame,
    // where the ball is, in the world: between the paws, and on the shooting one as it goes over
    ball(out){dog.updateWorldMatrix(true,true);const a=local(by.R_Finger0,out),b=local(by.L_Finger0,Va),loose=mode==='shot'?ss(RELEASE-.04,RELEASE,t):0;
      a.lerp(b,.5*(1-loose*.4));V.set(0,0,now.bf).applyQuaternion(dog.getWorldQuaternion(Qa));a.add(V);a.y+=now.bu;return out;},
    get mode(){return mode;},get time(){return t;},
    restore(){for(const e of bones){e.b.quaternion.copy(e.q);e.b.position.copy(e.p);}dog.position.copy(home.p);dog.quaternion.copy(home.q);dog.scale.copy(home.s);dog.userData.busy=false;}
  };
  dog.userData.busy=true;return api;
}
