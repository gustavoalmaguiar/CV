// What the three challenges share. ctx.fade, ctx.dt and the held view (ctx.after) are used when challenge.js gives them.
export const IDLE=5; // seconds without a press before someone is flown on, without comment
export const fade=(ctx,f)=>{if(ctx.fade)return ctx.fade(f);const d=document.querySelector('#fade');d.classList.add('on');setTimeout(()=>{f();setTimeout(()=>d.classList.remove('on'),90);},320);};
export const tick=S=>{const n=performance.now(),d=S.ctx.dt||(n-(S.now||n))/1000||.016;S.now=n;return Math.min(.05,d);};
// show what a challenge leaves behind while challenge.js holds the view, or put it back behind a fade if it does not
export const leave=(ctx,camera,restore)=>{if('after'in ctx){ctx.camera=camera;ctx.after=restore;}else if(ctx.leaving)restore();else fade(ctx,restore);};
