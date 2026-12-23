// Opens the packed island data. No imports: tools/pack_buildings.mjs runs the same code to check its work.
export const gunzip=async b=>{const u=new Uint8Array(b);return u[0]===31&&u[1]===139?new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():b;};
// Heights in 2 cm steps, each stored as its difference from a flat plane through three neighbours: high bytes, then low bytes.
export function unpackHeights(buf,w,h){const b=new Uint8Array(buf),n=w*h,v=new Uint16Array(n);for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k++){const z=b[k]<<8|b[n+k];v[k]=((z>>>1)^-(z&1))+(i?v[k-1]:0)+(j?v[k-w]:0)-(i&&j?v[k-w-1]:0);}return v;}
// A roof corner usually sits a set distance out from the house corner under it, so only the miss is stored.
// Math.sqrt only: it rounds the same everywhere, so the writer and every browser agree to the centimetre.
export function eave(f,n,i,K,o){const a=(i+n-1)%n*2,b=(i+1)%n*2,c=i*2,d=K===2?12:K===3?15:38;let ex=f[c]-f[a],ez=f[c+1]-f[a+1],gx=f[b]-f[c],gz=f[b+1]-f[c+1];const l=Math.sqrt(ex*ex+ez*ez)||1,m=Math.sqrt(gx*gx+gz*gz)||1,x=ez/l+gz/m,z=-ex/l-gx/m,q=Math.max(.5,(x*x+z*z)/2);o[0]=Math.round(f[c]+x/q*d);o[1]=Math.round(f[c+1]+z/q*d);return o;}
// Columns back to one record per house (see tools/roofs.mjs): cx cz kind height nf nr nt ng, corners, roof points, triangles.
// ids are the houses' places in the full list, which decide their colours.
export function unpackBuildings(buf){
  const u=new Uint8Array(buf),N=new DataView(buf).getUint32(0,true);let p=4;
  const bytes=n=>u.subarray(p,p+=n),words=n=>{const lo=bytes(n),hi=bytes(n),a=new Int16Array(n);for(let i=0;i<n;i++){const z=lo[i]|hi[i]<<8;a[i]=(z>>>1)^-(z&1);}return a;};
  const di=words(N),dx=words(N),dz=words(N),K=bytes(N),H=bytes(N),nf=bytes(N),nr=bytes(N),nt=bytes(N),ng=bytes(N);let F=0,V=0,T=0;for(let i=0;i<N;i++){F+=nf[i];V+=nr[i];T+=nt[i];}
  const fx=words(F),fz=words(F),vx=words(V),vz=words(V),vy=words(V),tri=bytes(T*3);
  const out=new ArrayBuffer(N*10+F*4+V*6+T*3),D=new DataView(out),o8=new Uint8Array(out),ids=new Uint16Array(N),f=new Int16Array(512),e=[0,0];let k=0,a=0,b=0,c=0,id=0,cx=0,cz=0;
  for(let i=0;i<N;i++){ids[i]=id+=di[i]&65535;cx+=dx[i];cz+=dz[i];D.setInt16(k,cx,true);D.setInt16(k+2,cz,true);o8.set([K[i],H[i],nf[i],nr[i],nt[i],ng[i]],k+4);k+=10;
    for(let j=0,x=0,z=0;j<nf[i];j++,a++,k+=4){D.setInt16(k,f[j*2]=x+=fx[a],true);D.setInt16(k+2,f[j*2+1]=z+=fz[a],true);}
    for(let j=0,x=0,z=0;j<nr[i];j++,b++,k+=6){if(j<nf[i]){eave(f,nf[i],j,K[i],e);x=e[0]+vx[b];z=e[1]+vz[b];}else{x+=vx[b];z+=vz[b];}D.setInt16(k,x,true);D.setInt16(k+2,z,true);D.setUint16(k+4,vy[b]&65535,true);}
    o8.set(tri.subarray(c,c+=nt[i]*3),k);k+=nt[i]*3;}
  return{buf:out,ids};
}
