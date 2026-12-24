// The poses nobody recorded: startled, knocked over, in the air, on the ground and getting up again. They are written as
// the direction each limb should point and played onto the skeleton once, when a person is baked.
// Directions are [x, y, z]: x the person's own left, y up, z the way they face. t tips the whole body before the limbs
// are placed, lay turns the finished pose over (both about x, positive is face down).
import * as THREE from 'three';
const H=Math.PI/2;
// arm: [upper, fore]. leg: [thigh, shin]. A side that is not given mirrors the other
const sit={t:-.3,s:[0,1,-.28],h:[0,1,.05],l:[.14,.04,1],c:[.04,-.55,.83],a:[.34,-.85,-.42],f:[.12,-1,-.15]};
const sprawlB={s:[0,1,0],h:[0,1,0],a:[.9,.3,0],f:[.55,.8,0],l:[.26,-1,0],c:[.18,-1,0],rl:[-.2,-1,.28],rc:[-.14,-1,-.18]};
const sprawlF={s:[0,1,0],h:[.1,1,-.3],a:[.75,.65,0],f:[.15,1,-.05],ra:[-.95,.1,0],rf:[-.4,.9,0],l:[.2,-1,0],c:[.14,-1,0],rl:[-.3,-1,0],rc:[-.1,-1,-.12]};
const dust=(x,y)=>({s:[y*.12,.86,.5],h:[0,.8,.6],a:[.24,-1,.16+x*.16],f:[-.12,-.82,.42+x*.45],ra:[-.24,-1,.16-x*.16],rf:[.12,-.82,.42-x*.45],l:[.07,-1,.08],c:[.03,-1,-.1]});
const brush=x=>({s:[x*.14,1,.12],h:[x*.35,1,.25],a:[.38,-1,-.2],f:[-.2,-.9,-.3+x*.3],ra:[-.38,-1,-.2],rf:[.2,-.9,-.3-x*.3]});
export const SEQ={
  // three ways of being surprised
  startle:[{s:[0,1,-.2],h:[0,1,-.05],a:[.85,.25,.25],f:[.15,1,.4],l:[.14,-1,.22],c:[.05,-1,-.22]},
    {s:[0,1,.34],h:[0,1,.1],a:[.25,-.35,1],f:[-.35,1,.15],l:[.1,-1,.5],c:[.02,-1,-.45]},
    {s:[.14,1,-.24],h:[-.05,1,.05],a:[.18,.02,1],f:[.05,.3,1],ra:[-.8,-.5,-.35],rf:[-.5,-.5,.4],l:[.06,-1,.34],c:[.02,-1,-.08],rl:[-.06,-1,-.32],rc:[-.03,-1,-.5]}],
  // shoved: two steps back, the knees give, and down on the backside
  stumble:[{s:[0,1,-.3],h:[0,1,.1],a:[.5,0,.85],f:[.2,.35,.9],l:[.08,-1,.2],c:[.02,-1,0],rl:[-.08,-1,-.4],rc:[-.03,-1,-.45]},
    {s:[.08,1,-.38],h:[0,1,0],a:[.85,.45,.3],f:[.5,.85,.2],ra:[-.7,.1,.7],rf:[-.3,.7,.6],l:[.1,-1,-.3],c:[.03,-.8,-.6],rl:[-.08,-1,.3],rc:[-.03,-1,0]},
    {s:[-.06,1,-.18],h:[0,1,.1],a:[.75,.15,.6],f:[.35,.6,.7],l:[.12,-.85,.55],c:[.04,-1,-.3],rl:[-.1,-1,-.15],rc:[-.03,-.75,-.66]},
    {s:[0,1,.15],h:[0,1,.1],a:[.6,.1,.8],f:[.25,.4,.9],l:[.14,-.5,.85],c:[.04,-1,-.1]},
    {t:-.2,s:[0,1,-.1],h:[0,1,.15],a:[.6,-.5,-.45],f:[.35,-.85,-.2],l:[.16,-.05,1],c:[.05,-.85,.45]},
    {t:-.55,s:[0,.85,-.55],h:[0,1,.1],a:[.6,-.6,-.6],f:[.3,-1,-.25],l:[.2,.45,.9],c:[.08,-.35,1],rl:[-.18,.25,1],rc:[-.06,-.6,.8]},
    {t:-.4,s:[0,.92,-.4],h:[0,1,.15],a:[.45,-.8,-.5],f:[.15,-1,-.2],l:[.16,.25,1],c:[.05,-.7,.7]},sit],
  // jumping clear: push off, a long stride through the air with the arms coming round, hands out to land on
  dive:[{t:.3,s:[0,.95,.3],h:[0,1,-.05],a:[.45,-.3,.85],f:[.1,.35,.95],l:[.1,-.75,.65],c:[.04,-.95,-.3],rl:[-.1,-.95,-.3],rc:[-.05,-.6,-.8]},
    {t:.25,s:[.08,1,.25],h:[0,1,-.2],a:[.5,.25,.85],f:[.05,.55,.85],ra:[-.45,-.05,.9],rf:[-.05,.4,.9],l:[.12,-.55,.83],c:[.05,-.95,-.25],rl:[-.12,-.95,-.25],rc:[-.06,-.35,-.93]},
    {s:[0,1,.12],h:[0,1,-.35],a:[.35,.55,.75],f:[-.1,.75,.65],ra:[-.45,.35,.82],rf:[0,.7,.72],l:[.14,-.85,.5],c:[.06,-.55,-.83],rl:[-.16,-1,.1],rc:[-.08,-.6,-.8]}],
  // spread out flat, standing: the spin of a fall lays these down
  sprawl:[sprawlB,sprawlF],
  // arms in, to roll out of the way
  tuck:[{s:[0,1,0],h:[0,1,0],a:[.22,-1,.25],f:[-.75,.3,.45],l:[.07,-1,0],c:[.04,-1,0]}],
  // on the ground to sitting or kneeling: the first is the sprawl itself, laid down
  upB:[{...sprawlB,lay:-H},{t:-1,s:[0,.55,-.84],h:[0,1,-.1],a:[.45,-.8,-.3],f:[.15,-.35,.95],l:[.2,.02,1],c:[.1,-.12,1],rl:[-.16,.4,.9],rc:[-.08,-.55,.8]},sit],
  upF:[{...sprawlF,lay:H},{t:1.15,s:[0,.4,.92],h:[0,.9,.45],a:[.3,-1,.05],f:[.05,-1,.15],l:[.12,-.3,-1],c:[.08,-.02,-1]},{s:[0,1,.28],h:[0,1,.05],a:[.25,-1,.35],f:[.1,-1,.5],l:[.1,-1,.2],c:[.05,-.02,-1]}],
  rise:[sit,{s:[0,.75,.66],h:[0,.95,.3],a:[.22,-.45,.9],f:[0,-.2,1],l:[.16,.55,.83],c:[.05,-1,-.15]},
    {s:[0,.72,.7],h:[0,1,.25],a:[.3,-.7,.65],f:[.05,-.6,.8],l:[.13,-.1,1],c:[.02,-1,-.55]},
    {s:[0,.9,.45],h:[0,1,.15],a:[.22,-1,.35],f:[.05,-.85,.55],l:[.09,-.75,.65],c:[.02,-1,-.4]},{}],
  // from the knees: one foot forward, push
  knee:[{s:[0,.93,.36],h:[0,1,.1],a:[.2,-.7,.7],f:[-.1,-.75,.65],l:[.12,-.05,1],c:[.03,-1,0],rl:[-.09,-1,-.05],rc:[-.05,-.08,-1]}],
  dust:[dust(1,0),dust(-1,0),brush(1),brush(-1)],
  // holding the phone up
  film:[{s:[0,1,.04],h:[0,1,.05],a:[.24,-.55,.8],f:[-.45,.65,.6]}],
  laugh:[{s:[0,1,-.2],h:[0,1,-.35],a:[.32,-1,.15],f:[-.75,-.15,.65],ra:[-.3,-1,.1],rf:[-.1,-.8,.5]},{s:[0,1,.28],h:[0,1,.2],a:[.4,-1,.25],f:[-.8,-.25,.55],ra:[-.35,-.85,.35],rf:[-.1,-.4,.9]}]};

// poses one model. Returns a function that puts the skeleton into a spec, starting every time from how it stands now
export function poser(m){
  const bone=n=>m.getObjectByName('Bip01_'+n),root=m.getObjectByName('Bip01'),all=[];m.traverse(b=>{if(b.isBone||b===root)all.push([b,b.quaternion.clone(),b.position.clone()]);});
  m.updateMatrixWorld(true);const v=new THREE.Vector3(),w=new THREE.Vector3(),d=new THREE.Vector3(),q=new THREE.Quaternion(),p=new THREE.Quaternion(),r=new THREE.Quaternion(),X=new THREE.Vector3(1,0,0),C=new THREE.Vector3(0,.95,0),side=Math.sign(bone('L_UpperArm').getWorldPosition(v).x)||1;
  const aim=(a,b,dir)=>{const A=bone(a),B=bone(b);A.getWorldPosition(v);B.getWorldPosition(w);q.setFromUnitVectors(w.sub(v).normalize(),d.set(dir[0]*side,dir[1],dir[2]).normalize());A.getWorldQuaternion(r);q.multiply(r);A.parent.getWorldQuaternion(p).invert();A.quaternion.copy(p.multiply(q));A.updateMatrixWorld(true);};
  // the whole body, turned about the hips the shader turns it about
  const tip=angle=>{if(!angle)return;q.setFromAxisAngle(X,angle);root.getWorldPosition(v).sub(C).applyQuaternion(q).add(C);root.getWorldQuaternion(r);root.parent.worldToLocal(v);root.position.copy(v);root.parent.getWorldQuaternion(p).invert();root.quaternion.copy(p.multiply(q).multiply(r));root.updateMatrixWorld(true);};
  const flip=a=>a&&[-a[0],a[1],a[2]];
  return S=>{for(const[b,bq,bp]of all){b.quaternion.copy(bq);b.position.copy(bp);}m.updateMatrixWorld(true);tip(S.t);
    if(S.s){aim('Spine','Neck',S.s);}if(S.h)aim('Neck','Head',S.h);
    for(const[k,a,f]of[['L',S.a,S.f],['R',S.ra||flip(S.a),S.rf||flip(S.f)]]){if(a)aim(k+'_UpperArm',k+'_Forearm',a);if(f)aim(k+'_Forearm',k+'_Hand',f);}
    for(const[k,a,f]of[['L',S.l,S.c],['R',S.rl||flip(S.l),S.rc||flip(S.c)]]){if(a)aim(k+'_Thigh',k+'_Calf',a);if(f)aim(k+'_Calf',k+'_Foot',f);}
    tip(S.lay);};
}
