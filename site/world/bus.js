// How the parts of the game talk without importing each other. emit() is cheap and synchronous; keep listeners short.
// drift {on,t,size}      size 0..3 when it ends: how big a boost it earned        (drive.js)
// air   {on,t}           t = seconds in the air, on landing                       (drive.js)
// boost {on,why}         why: drift, air, combo, ring                             (drive.js)
// bump  {k,kind,v}       k 0..1 how hard; kind: wall, car, person, animal, prop   (drive.js, main.js)
// near  {hair,kind,side} passed close without touching. side -1 left, 1 right     (score.js)
// bloom {n,all}          picked up the n-th bloom of this place                   (score.js)
// score {why,points,mult,total}  combo {mult,left}  left 0..1 of the timer        (score.js)
// visit {stop}           been to this place: a quiet tick                         (score.js)
// stamp {stop,medal}     medal 2 silver, 3 gold                                   (score.js)
// story {on,stop}        a story card is open: stay quiet                         (main.js)
// finale {on}                                                                     (main.js)
// splash {k}            something big hit the water                               (challenges)
// catch {n}  boom {}    the n-th gate or lantern; a firework bursts               (challenges)
// song  {artist,title}                                                            (radio.js)
const L={};
export const on=(type,f)=>{(L[type]??=[]).push(f);return()=>{L[type]=L[type].filter(g=>g!==f);};};
export const emit=(type,d)=>{const l=L[type];if(l)for(const f of l)f(d);};
