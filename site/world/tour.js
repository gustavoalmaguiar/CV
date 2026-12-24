// The drive: 170-odd km of real road, resampled, with smooth look-ups at any scale.
import {get,groundAt,clamp,mix} from './core.js';
// Where the real road turns tighter than a truck can, or runs into a mapped house, the driven line is redrawn here:
// from and to are metres along the road from the stop, p is the new line in metres (x,z), ends matching the old one.
// Distances along the road stay those of the real road, so every stop keeps its place. The stage paves the new line,
// and the one house it still needed room from is in TRIM in buildings.js.
export const BENDS=[
  // São Mateus, the first left: swung wide through the junction, about 12 m instead of 7
  {stop:'smateus',from:-84,to:-4,p:[-5235.26,7085.92,-5236.69,7087.29,-5238.11,7088.67,-5239.52,7090.06,-5240.93,7091.45,-5242.33,7092.85,-5243.73,7094.25,-5245.12,7095.66,-5246.51,7097.07,-5247.91,7098.48,-5249.3,7099.89,-5250.69,7101.29,-5252.09,7102.7,-5253.49,7104.1,-5254.74,7105.63,-5255.73,7107.34,-5256.42,7109.2,-5256.8,7111.14,-5256.85,7113.12,-5256.58,7115.08,-5255.99,7116.97,-5255.09,7118.73,-5253.92,7120.32,-5252.51,7121.7,-5250.92,7122.89,-5249.34,7124.08,-5247.78,7125.31,-5246.26,7126.57,-5244.76,7127.86,-5243.29,7129.19,-5241.85,7130.55,-5240.44,7131.95,-5239.07,7133.37,-5237.73,7134.84,-5236.43,7136.33,-5235.17,7137.86,-5233.95,7139.42,-5232.77,7141.01,-5231.64,7142.64,-5230.56,7144.3]},
  // and the corner down by the sea, where the far side is open
  {stop:'smateus',from:84,to:148,p:[-5204.9,7227.6,-5204.6,7229.6,-5204.3,7231.6,-5204.1,7233.5,-5203.8,7235.5,-5203.5,7237.5,-5203.3,7239.5,-5203.1,7241.5,-5202.9,7243.5,-5202.7,7245.5,-5202.3,7247.4,-5201.5,7249.3,-5200.5,7251,-5199.3,7252.6,-5197.8,7253.9,-5196.2,7255,-5194.3,7255.9,-5192.4,7256.4,-5190.4,7256.7,-5188.4,7256.6,-5186.5,7256.4,-5184.5,7256.1,-5182.5,7255.9,-5180.5,7255.7,-5178.5,7255.5,-5176.5,7255.2,-5174.5,7255,-5172.6,7254.8,-5170.6,7254.5,-5168.6,7254.3]}];
const bend=(X,Z,D,s0,{from,to,p})=>{const L=[0];for(let i=2;i<p.length;i+=2)L.push(L.at(-1)+Math.hypot(p[i]-p[i-2],p[i+1]-p[i-1]));
  for(let i=Math.ceil((s0+from)/D),k=0;i*D<s0+to;i++){const u=(i*D-s0-from)/(to-from)*L.at(-1);while(k<L.length-2&&L[k+1]<u)k++;const f=(u-L[k])/(L[k+1]-L[k]||1);X[i]=mix(p[k*2],p[k*2+2],f);Z[i]=mix(p[k*2+1],p[k*2+3],f);}};
export async function loadTour(){const t=await get('tour.json'),D=4,P=t.p,L=[0];const n=P.length/2;for(let i=1;i<n;i++)L.push(L[i-1]+Math.hypot(P[i*2]-P[i*2-2],P[i*2+1]-P[i*2-1]));const LEN=L[n-1],N=Math.floor(LEN/D),X=new Float64Array(N+1),Z=new Float64Array(N+1);for(let i=0,k=0;i<=N;i++){const s=i*D;while(k<n-2&&L[k+1]<s)k++;const f=clamp((s-L[k])/(L[k+1]-L[k]||1));X[i]=mix(P[k*2],P[k*2+2],f);Z[i]=mix(P[k*2+1],P[k*2+3],f);}
  for(let r=0;r<2;r++){const a=X.slice(),b=Z.slice();for(let i=1;i<N;i++){X[i]=(a[i-1]+2*a[i]+a[i+1])/4;Z[i]=(b[i-1]+2*b[i]+b[i+1])/4;}}
  for(const b of BENDS)bend(X,Z,D,t.s[t.names.indexOf(b.stop)],b);
  const SX=new Float64Array(N+2),SZ=new Float64Array(N+2);for(let i=0;i<=N;i++){SX[i+1]=SX[i]+X[i];SZ[i+1]=SZ[i]+Z[i];}
  const cu=(A,s)=>{const u=clamp(s/D,1,N-2.001),i=Math.floor(u),t=u-i,a=A[i-1],b=A[i],c=A[i+1],d=A[i+2];return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));};
  const at=s=>[cu(X,s),cu(Z,s)],dir=(s,w=2.5)=>{const a=at(s-w),b=at(s+w);return Math.atan2(b[1]-a[1],b[0]-a[0]);};
  const smooth=(s,w)=>{if(w<D*2)return at(s);const a=clamp((s-w)/D,0,N),b=clamp((s+w)/D,0,N),I=(A,u)=>{const i=Math.floor(u);return A[i]+(A[i+1]-A[i])*(u-i)};const d=Math.max(1e-6,b-a);return[(I(SX,b)-I(SX,a))/d,(I(SZ,b)-I(SZ,a))/d];};
  return{LEN,stops:t.s,names:t.names,at,dir,smooth,X,Z,D,N,side:(s,l)=>{const[x,z]=at(s),h=dir(s);return[x-Math.sin(h)*l,z+Math.cos(h)*l,h];}};}
