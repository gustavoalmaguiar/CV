// Background thread: runs island.wasm so carving terrain never blocks a frame.
let X,mem;const own=(p,a)=>{new a.constructor(mem.buffer,p,a.length).set(a);a.buffer.transfer?.(0);};const f32=(p,n)=>new Float32Array(mem.buffer,p,n);
const ready=async b=>{const m=await WebAssembly.instantiate(b,{env:{abort(){throw Error('wasm abort')}}});X=m.instance.exports;mem=X.memory;};
onmessage=async({data:d})=>{try{
  if(d.op==='init'){await ready(d.wasm);const a=X.alloc(d.h.byteLength),b=X.alloc(d.c.byteLength),s=X.alloc(d.shore.byteLength);own(a,d.h);own(b,d.c);own(s,d.shore);X.setMaps(a,d.hw,d.hh,b,d.cw,d.ch,s);postMessage({id:d.id});}
  if(d.op==='clouds'){const n=d.n,p=X.alloc(n*n*n*2);X.clouds(n,p);const o=new Uint8Array(mem.buffer,p,n*n*n*2).slice();X.release(p);postMessage({id:d.id,o},[o.buffer]);}
  if(d.op==='skin'){const{p,o,si,sw,mats,n,fr}=d,B=mats,out=new Int16Array(d.len),nb=mats.length/fr;let lo=1e9;for(let f=0;f<fr;f++){const m=f*nb;let w=f*n*4;for(let i=0;i<n;i++,w+=4){const x=p[i*3],y=p[i*3+1],z=p[i*3+2],a=o[i*3],b=o[i*3+1],c=o[i*3+2];let X=0,Y=0,Z=0,A=0,E=0,C=0;for(let h=i*4;h<i*4+4;h++){const s=sw[h];if(s<.004)continue;const e=m+si[h];X+=s*(B[e]*x+B[e+4]*y+B[e+8]*z+B[e+12]);Y+=s*(B[e+1]*x+B[e+5]*y+B[e+9]*z+B[e+13]);Z+=s*(B[e+2]*x+B[e+6]*y+B[e+10]*z+B[e+14]);A+=s*(B[e]*a+B[e+4]*b+B[e+8]*c);E+=s*(B[e+1]*a+B[e+5]*b+B[e+9]*c);C+=s*(B[e+2]*a+B[e+6]*b+B[e+10]*c);}
    const l=Math.abs(A)+Math.abs(E)+Math.abs(C)||1;let u=A/l,v=C/l;if(E<0){const u2=(1-Math.abs(v))*(u<0?-1:1);v=(1-Math.abs(u))*(v<0?-1:1);u=u2;}out[w]=X*8000;out[w+1]=Y*8000;out[w+2]=Z*8000;out[w+3]=((u*127.5+127.5)&255)|(((v*127.5+127.5)&255)<<8);if(f<8&&out[w+1]<lo)lo=out[w+1];}}postMessage({id:d.id,d:out,lo},[out.buffer]);}
  if(d.op==='patch'){const n=d.n,q=n*n*4,p=[X.alloc(q),X.alloc(q),X.alloc(q),X.alloc(d.segs.byteLength+24),X.alloc(q)];f32(p[3],d.segs.length).set(d.segs);X.patch(d.cx,d.cz,n,p[0],p[1],p[2],p[3],d.segs.length/6,p[4]);const h=f32(p[0],n*n).slice(),a=new Uint8Array(mem.buffer,p[4],q).slice(),far=f32(p[2],n*n),r=new Int16Array(n*n);for(let k=0;k<n*n;k++)r[k]=Math.min(32767,Math.round(far[k]*256)); // the distance to a road, in 4 mm steps

    // slope, road and verge masks
    const nm=new Uint8Array(q);for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){const k=j*n+i,u=h[k+1]-h[k-1],v=h[k+n]-h[k-n],l=1/Math.sqrt(u*u+4+v*v),e=Math.min(a[k*4],a[k*4+1],a[k*4+2]);nm[k*4]=(-u*l*.5+.5)*255;nm[k*4+1]=(-v*l*.5+.5)*255;nm[k*4+2]=e<128?255:Math.max(0,255-(e-128)*16);nm[k*4+3]=Math.max(0,255-Math.max(0,far[k])*52);}
    p.forEach(x=>X.release(x));postMessage({id:d.id,h,a,r,nm},[h.buffer,a.buffer,r.buffer,nm.buffer]);}
}catch(e){postMessage({id:d.id,err:String(e)});}};
