// The drive: 170-odd km of real road, resampled, with smooth look-ups at any scale.
import {get,groundAt,clamp,mix} from './core.js';
export async function loadTour(){const t=await get('tour.json'),D=4,P=t.p,L=[0];const n=P.length/2;for(let i=1;i<n;i++)L.push(L[i-1]+Math.hypot(P[i*2]-P[i*2-2],P[i*2+1]-P[i*2-1]));const LEN=L[n-1],N=Math.floor(LEN/D),X=new Float64Array(N+1),Z=new Float64Array(N+1);for(let i=0,k=0;i<=N;i++){const s=i*D;while(k<n-2&&L[k+1]<s)k++;const f=clamp((s-L[k])/(L[k+1]-L[k]||1));X[i]=mix(P[k*2],P[k*2+2],f);Z[i]=mix(P[k*2+1],P[k*2+3],f);}
  for(let r=0;r<2;r++){const a=X.slice(),b=Z.slice();for(let i=1;i<N;i++){X[i]=(a[i-1]+2*a[i]+a[i+1])/4;Z[i]=(b[i-1]+2*b[i]+b[i+1])/4;}}
  const SX=new Float64Array(N+2),SZ=new Float64Array(N+2);for(let i=0;i<=N;i++){SX[i+1]=SX[i]+X[i];SZ[i+1]=SZ[i]+Z[i];}
  const cu=(A,s)=>{const u=clamp(s/D,1,N-2.001),i=Math.floor(u),t=u-i,a=A[i-1],b=A[i],c=A[i+1],d=A[i+2];return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));};
  const at=s=>[cu(X,s),cu(Z,s)],dir=(s,w=2.5)=>{const a=at(s-w),b=at(s+w);return Math.atan2(b[1]-a[1],b[0]-a[0]);};
  const smooth=(s,w)=>{if(w<D*2)return at(s);const a=clamp((s-w)/D,0,N),b=clamp((s+w)/D,0,N),I=(A,u)=>{const i=Math.floor(u);return A[i]+(A[i+1]-A[i])*(u-i)};const d=Math.max(1e-6,b-a);return[(I(SX,b)-I(SX,a))/d,(I(SZ,b)-I(SZ,a))/d];};
  return{LEN,stops:t.s,names:t.names,at,dir,smooth,X,Z,D,N,side:(s,l)=>{const[x,z]=at(s),h=dir(s);return[x-Math.sin(h)*l,z+Math.cos(h)*l,h];}};}
