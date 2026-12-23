// The two lights at each place. The first opens the story while the truck drives on; the second starts the challenge, if there is one.
//
// A challenge is registered for a place by its name in tour.json (pmartins, angra, ...):
//   register('angra',{name,how,seconds,
//     build(stage,ctx)   optional: props for this place, made while it loads, never while playing
//     start(ctx)         the countdown is over
//     step(dt,ctx)       every frame until the clock runs out, or ctx.done()
//     press()            one new press: any drive key, Space, a tap or a pad button
//     drive:true         optional: a driving challenge. The truck is never halted for it, also not in the countdown
//     ready(ctx)         optional: the countdown has begun, set the scene
//     roll(dt,ctx)       optional: every frame of the countdown (wait is the same thing)
//     horn:true          optional: the horn works (it is off in other challenges)
//     count              optional: seconds of countdown
//     load(stage)        optional: props made inside buildStage, so they are compiled together with the place
//     cancel()           optional: skipped or left during the countdown. Without it end() is called
//     idle(dt,stage)     optional: every frame while its place is loaded, for things that move on their own
//     end()              always called once, also on Skip or a flight away. Returns {points,medal:0|2|3}
//   })
// Names and texts come from ui.words[place] in app.js (ctx.words). To keep the view while the stamp is shown, end()
// sets ctx.after: it is called behind a fade when the stamp is over, or at once if ctx.leaving.
// ctx: c (the truck), stage, ix, inp, burst, t, left, done(), say(text), drive (set true to hand the truck back),
// camera (set to (eye,look)=>{} to take the view; return true when underground), fade(f) (f runs behind a short fade),
// snap() (the chase camera takes the truck's heading at once), dt, note and tally (a line and a count for the panel).
// puppet (true: the challenge places the truck itself), words, world (what main.js lends out).
// build() may return a group (or a promise of one): its shaders are made and uploaded before it joins the place.
import {emit} from './bus.js';
export const CHALLENGES={};export const register=(place,ch)=>{CHALLENGES[place]=ch;};
const COUNT=1.5,SHOW=1.7,BORED=5;
export function makeStop({score,ui,c,tour,burst,stage,onward,warm,snap,world,blare}){
  let state=null,t=0,ix=0,ch=null,ctx=null,pressed=false,pad=true,rolling=false;const built=new WeakSet();let tail=null;
  // ?trial puts a five second button masher everywhere, which proves the wrapper
  if(new URLSearchParams(location.search).has('trial'))for(const p of tour.names){let n=0;register(p,{...ui.words.trial,seconds:5,start(){n=0;},step(){},press(){n++;},end:()=>({points:n*100,medal:n>=6?3:n>=3?2:1})});}
  const to=s=>{state=s;t=0;pressed=false;};
  // a key that was already down is not a new press, and neither is one that lands before the card can be seen
  const press=e=>{if(!state||document.body.classList.contains('cv'))return;const onControl=e.target.closest?.('button,a'),from=e.type==='keydown'?'key':e.pointerType?'pointerdown':'pad';
    if(e.type==='keydown'){if(e.repeat||e.metaKey||e.ctrlKey||e.altKey||!/^(Arrow\w+|Key[WASD]|Space|Enter|NumpadEnter)$/.test(e.code)||onControl&&/Space|Enter/.test(e.code))return;}else if(onControl)return;pressed=from;};
  addEventListener('keydown',press);addEventListener('pointerdown',press);
  const stamp=medal=>{score.stamp(ix,medal);to('stamp');};
  const drop=()=>{const q=tail;tail=null;q?.after?.();};
  const leave=()=>{const x=ctx,r=ch.end()||{};ui.trial(null);ch=ctx=null;if(x.after){tail=x;if(x.leaving)drop();}return r;};
  // a challenge without a name of its own takes its words from app.js
  const words=()=>({name:ch.name||ctx.words?.name,how:ch.how||ctx.words?.how||''});
  // left before the clock started
  const cancel=()=>{if(!ch.cancel){leave();return;}ch.cancel();ui.trial(null);ch=ctx=null;};
  // on with the lap; if the challenge still holds the view, let go of it behind a fade
  const away=()=>{const q=tail;if(!q){state=null;onward();return;}to('leave');ui.fade(()=>{if(tail!==q)return;drop();state=null;onward();});};
  // silver and gold get their moment; anything less is a quiet tick and on with the drive
  const finish=()=>{const r=leave();score.challenge(ix,r.points|0);if(r.medal>=2)stamp(r.medal);else{score.visit(ix);away();}};
  // whoever was faster than the text gets the rest of it while the challenge begins, where there is room for both
  let told=0,need=0,late=0;const tidy=()=>{clearTimeout(late);const rest=Math.min(6000,need-(performance.now()-told));if(rest<400||innerWidth<=820||innerHeight<=520)ui.card(null);else late=setTimeout(()=>ui.card(null),rest);};
  const go=i=>{ix=i;ch=CHALLENGES[tour.names[i]]||null;if(!ch){score.visit(i);state=null;onward();return;}tidy();rolling=!!ch.drive;
    ctx={c,ix,world,blare,puppet:false,stage:stage(),burst,drive:rolling,camera:null,inp:null,t:0,left:ch.seconds,over:false,touched:false,done(){this.over=true;},say:text=>ui.toast(text),
      words:ui.words[tour.names[ix]],fade:f=>ui.fade(f),snap,dt:0,note:'',tally:'',after:null,leaving:false};ch.ready?.(ctx);to('count');};
  return{
    get state(){return state;},get puppet(){return !!ctx?.puppet;},get honks(){return !!ch?.horn;},
    // the story opens as the truck lands and stays for the whole drive. The second light starts the challenge, or flies on
    story(i){clearTimeout(late);ui.card(i);told=performance.now();need=ui.readTime(i);},
    reached:go,
    // before the truck moves: hold it still, and run the clock of whatever is happening
    step(dt,inp){if(!state)return;t+=dt;if(ctx)ctx.dt=dt;if(tail)tail.dt=dt;
      const g=navigator.getGamepads?.()[0],down=!!g?.connected&&(g.buttons[0]?.pressed||g.buttons[7]?.value>.5);if(down&&!pad&&state)pressed='pad';pad=down;
      if(ctx?!ctx.drive||!rolling&&state!=='play':!(rolling&&state==='stamp')){inp.go=inp.steer=0;const v=Math.abs(c.v);if(v)c.v*=Math.max(0,v*Math.exp(-dt*1.8)-dt*3)/v;}
      if(state==='count'){ui.trial({horn:ch.horn,name:words().name,how:words().how,count:Math.max(1,Math.ceil((ch.count||COUNT)-t))});ctx.inp=inp;(ch.roll||ch.wait)?.call(ch,dt,ctx);if(t>=(ch.count||COUNT)){to('play');ch.start(ctx);}}
      else if(state==='play'){ctx.t=t;ctx.left=Math.max(0,ch.seconds-t);if(pressed){ctx.touched=true;ch.press(pressed);}if(!ctx.touched&&!ctx.drive&&t>BORED)ctx.over=true;ch.step(dt,ctx);ui.trial({horn:ch.horn,name:words().name,left:Math.ceil(ctx.left),note:ctx.note,tally:ctx.tally});if(ctx.left<=0||ctx.over)finish();}
      else if(state==='stamp'&&t>=SHOW)away();
      pressed=false;},
    camera(eye,look){if(state==='count'||state==='play')return(ctx.camera||ch.camera)?.(eye,look);return tail?.camera?.(eye,look);},
    // props go up with the place
    stages(slots,dt){for(const st of slots){if(!st)continue;const p=CHALLENGES[tour.names[st.ix]];if(!p)continue;
      if(!built.has(st)){built.add(st);Promise.resolve(p.build?.(st,{burst,c,warm,world})).then(async g=>{if(g?.isObject3D){await world.warm(g);st.g.add(g);st.data.prop=true;}}).catch(e=>console.error(e));}p.idle?.(dt,st);}},
    skip(){if(state==='count'){cancel();score.visit(ix);away();}else if(state==='play')finish();},
    // a flight away or a fresh arrival
    abort(){if(ctx){ctx.leaving=true;if(state==='count')cancel();else leave();}else drop();state=null;rolling=false;}
  };
}
