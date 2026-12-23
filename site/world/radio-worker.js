// The truck radio off the main thread: fetches a song and unscrambles it (see tools/radio.py). Keys never leave here.
const DIR=new URL('../assets/radio/',self.location.href);let list;
const grab=async f=>{const r=await fetch(new URL(f,DIR));if(!r.ok)throw Error(r.status);return r;};
onmessage=async({data:{id,i}})=>{try{
    list??=await(await grab('radio.json')).json();
    if(i===undefined){postMessage({id,v:{artist:list.artist,titles:list.tracks.map(t=>t.t)}});return;}
    const t=list.tracks[i],b=new Uint8Array(await(await grab(t.f)).arrayBuffer());let k=t.k;for(let n=0;n<b.length;n++){k=(Math.imul(k,1664525)+1013904223)>>>0;b[n]^=k>>>24;}
    postMessage({id,v:new Blob([b],{type:'audio/mp4'})});
  }catch{postMessage({id,v:null});}};
