// AssemblyScript: terrain carving and cloud noise. Built to site/world/island.wasm
@inline function cl(x:f32,a:f32,b:f32):f32{return min<f32>(b,max<f32>(a,x));}
@inline function ss(a:f32,b:f32,x:f32):f32{const t=cl((x-a)/(b-a),0,1);return t*t*(3-2*t);}
@inline function mx(a:f32,b:f32,t:f32):f32{return a+(b-a)*t;}
export function alloc(n:i32):usize{return heap.alloc(n);}
export function release(p:usize):void{heap.free(p);}
let G:usize=0,gw:i32=0,gh:i32=0,C:usize=0,cw:i32=0,ch:i32=0;const EX:f32=18432,EZ:f32=13824;
// heights are u16 in 2 cm steps and the coast is bytes, looked up in a table of metres: a third of the memory of floats
let L:usize=0;export function setMaps(h:usize,w:i32,hh:i32,c:usize,w2:i32,h2:i32,l:usize):void{G=h;gw=w;gh=hh;C=c;cw=w2;ch=h2;L=l;}
@inline function g(i:i32,j:i32):f32{return <f32>load<u16>(G+((<usize>(min(gh-1,max(0,j))*gw+min(gw-1,max(0,i))))<<1))/50;}
@inline function c1(a:f32,b:f32,c:f32,d:f32,t:f32):f32{return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));}
function land(x:f32,z:f32):f32{const u=(x+EX)/(2*EX)*<f32>gw-.5,v=(z+EZ)/(2*EZ)*<f32>gh-.5,i=<i32>Math.floor(u),j=<i32>Math.floor(v),a=u-<f32>i,b=v-<f32>j;
  return c1(c1(g(i-1,j-1),g(i,j-1),g(i+1,j-1),g(i+2,j-1),a),c1(g(i-1,j),g(i,j),g(i+1,j),g(i+2,j),a),c1(g(i-1,j+1),g(i,j+1),g(i+1,j+1),g(i+2,j+1),a),c1(g(i-1,j+2),g(i,j+2),g(i+1,j+2),g(i+2,j+2),a),b);}
@inline function cd(i:i32,j:i32):f32{return load<f32>(L+((<usize>load<u8>(C+<usize>(min(ch-1,max(0,j))*cw+min(cw-1,max(0,i)))))<<2));}
export function shore(x:f32,z:f32):f32{const u=(x+EX)/(2*EX)*<f32>cw-.5,v=(z+EZ)/(2*EZ)*<f32>ch-.5,i=<i32>Math.floor(u),j=<i32>Math.floor(v),a=u-<f32>i,b=v-<f32>j;return mx(mx(cd(i,j),cd(i+1,j),a),mx(cd(i,j+1),cd(i+1,j+1),a),b);}
export function height(x:f32,z:f32):f32{const d=shore(x,z),h=land(x,z);return d>-3?mx(-2.2,max<f32>(h,1.5),ss(-3,9,d)):max<f32>(-14,-2.2+(d+3)*.12);}
@inline function h2(x:i32,y:i32):f32{let n=x*374761393+y*668265263;n=(n^(n>>>13))*1274126177;return <f32>((n^(n>>>16))&0xffff)/65535;}
function vn(x:f32,y:f32):f32{const i=<i32>Math.floor(x),j=<i32>Math.floor(y);let a=x-<f32>i,b=y-<f32>j;a=a*a*(3-2*a);b=b*b*(3-2*b);return mx(mx(h2(i,j),h2(i+1,j),a),mx(h2(i,j+1),h2(i+1,j+1),a),b);}
// n x n heights at 1 m; segs: x0 z0 x1 z1 halfwidth kind; aux: RGBA8 road, paved, dist, noise
export function patch(cx:f32,cz:f32,n:i32,out:usize,tmp:usize,best:usize,segs:usize,ns:i32,aux:usize):void{
  const o=<f32>n*.5;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=cx-o+<f32>i,z=cz-o+<f32>j,k=<usize>(j*n+i)<<2;const d=shore(x,z);let h=height(x,z);h+=(vn(x*.07,z*.07)-.5)*.7*ss(4,20,d)+(vn(x*.31,z*.31)-.5)*.16*ss(2,8,d);if(d<14&&d>-4)h+=(vn(x*.22,z*.22)-.5)*2.2*ss(-4,1,d)*ss(14,5,d);store<f32>(out+k,h);store<f32>(best+k,1e6);}
  // separable box blur, twice
  const r=6;for(let p=0;p<2;p++){const a=p==0?out:tmp;for(let j=0;j<n;j++){let s:f32=0;for(let i=-r;i<=r;i++)s+=load<f32>(a+(<usize>(j*n+max(0,i))<<2));for(let i=0;i<n;i++){store<f32>(aux+(<usize>(j*n+i)<<2),s/13);s+=load<f32>(a+(<usize>(j*n+min(n-1,i+r+1))<<2))-load<f32>(a+(<usize>(j*n+max(0,i-r))<<2));}}
    for(let i=0;i<n;i++){let s:f32=0;for(let j=-r;j<=r;j++)s+=load<f32>(aux+(<usize>(max(0,j)*n+i)<<2));for(let j=0;j<n;j++){store<f32>(tmp+(<usize>(j*n+i)<<2),s/13);s+=load<f32>(aux+(<usize>(min(n-1,j+r+1)*n+i)<<2))-load<f32>(aux+(<usize>(max(0,j-r)*n+i)<<2));}}}
  // roads: heights are a weighted mean of every road within reach, so junctions meet without a step.
  // fld: signed distance to the edge of asphalt, paving, track and main road, 1/32 m per step
  const sh=heap.alloc(<usize>(n*n)<<2),sw=heap.alloc(<usize>(n*n)<<2);memory.fill(sh,0,<usize>(n*n)<<2);memory.fill(sw,0,<usize>(n*n)<<2);
  const N2:usize=<usize>(n*n);for(let k:usize=0;k<N2;k++)store<u32>(aux+(k<<2),0xffffffff);
  for(let s=0;s<ns;s++){const q=segs+<usize>s*24;const x0=load<f32>(q)-cx+o,z0=load<f32>(q+4)-cz+o,x1=load<f32>(q+8)-cx+o,z1=load<f32>(q+12)-cz+o,w=load<f32>(q+16),kind=<i32>load<f32>(q+20);const R:f32=w+8;
    const i0=max(0,<i32>(min<f32>(x0,x1)-R)),i1=min(n-1,<i32>(max<f32>(x0,x1)+R)+1),j0=max(0,<i32>(min<f32>(z0,z1)-R)),j1=min(n-1,<i32>(max<f32>(z0,z1)+R)+1);const ex=x1-x0,ez=z1-z0,ll=max<f32>(ex*ex+ez*ez,1e-4);
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const px=<f32>i-x0,pz=<f32>j-z0,t=cl((px*ex+pz*ez)/ll,0,1),dx=px-ex*t,dz=pz-ez*t;const d=<f32>Math.sqrt(dx*dx+dz*dz)-w,k=<usize>(j*n+i);if(d>8)continue;
      if(d<load<f32>(best+(k<<2)))store<f32>(best+(k<<2),d);
      const e=<u32>cl(d*32+128,0,255),p=aux+(k<<2);const ch:usize=kind==1||kind==4?0:kind==2?1:kind==3?2:9;if(ch<3&&e < <u32>load<u8>(p+ch))store<u8>(p+ch,<u8>e);if(kind==4&&e < <u32>load<u8>(p+3))store<u8>(p+3,<u8>e);
      if(kind==3&&load<u8>(p)<150)continue;
      const u=cl(x0+ex*t,0,<f32>(n-2)),v=cl(z0+ez*t,0,<f32>(n-2)),a=<i32>u,b=<i32>v,fu=u-<f32>a,fv=v-<f32>b,m=<usize>(b*n+a);const hh=mx(mx(load<f32>(tmp+(m<<2)),load<f32>(tmp+((m+1)<<2)),fu),mx(load<f32>(tmp+((m+n)<<2)),load<f32>(tmp+((m+n+1)<<2)),fu),fv);
      const dd=max<f32>(d,0),wt=ss(8,4,dd)/(.12+dd*dd);store<f32>(sh+(k<<2),load<f32>(sh+(k<<2))+hh*wt);store<f32>(sw+(k<<2),load<f32>(sw+(k<<2))+wt);}}
  for(let k:usize=0;k<N2;k++){const d=load<f32>(best+(k<<2)),w=load<f32>(sw+(k<<2));if(w>0&&d<7){store<f32>(out+(k<<2),mx(load<f32>(sh+(k<<2))/w,load<f32>(out+(k<<2)),ss(1.6,6.8,d)));}}
  heap.free(sh);heap.free(sw);
}
@inline function h3(x:i32,y:i32,z:i32,s:i32):f32{let n=x*374761393+y*668265263+z*1440662683+s*974634777;n=(n^(n>>>13))*1274126177;return <f32>((n^(n>>>16))&0xffff)/65535;}
function worley(x:f32,y:f32,z:f32,p:i32):f32{x*=<f32>p;y*=<f32>p;z*=<f32>p;const i=<i32>x,j=<i32>y,k=<i32>z;let m:f32=9;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let c=-1;c<2;c++){const X=(i+a+p)%p,Y=(j+b+p)%p,Z=(k+c+p)%p,dx=<f32>(i+a)+h3(X,Y,Z,1)-x,dy=<f32>(j+b)+h3(X,Y,Z,2)-y,dz=<f32>(k+c)+h3(X,Y,Z,3)-z,d=dx*dx+dy*dy+dz*dz;if(d<m)m=d;}return 1-cl(<f32>Math.sqrt(m),0,1);}
function pv(x:f32,y:f32,z:f32,p:i32):f32{x*=<f32>p;y*=<f32>p;z*=<f32>p;const i=<i32>x,j=<i32>y,k=<i32>z;let a=x-<f32>i,b=y-<f32>j,c=z-<f32>k;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);const I=(i+1)%p,J=(j+1)%p,K=(k+1)%p;return mx(mx(mx(h3(i,j,k,7),h3(I,j,k,7),a),mx(h3(i,J,k,7),h3(I,J,k,7),a),b),mx(mx(h3(i,j,K,7),h3(I,j,K,7),a),mx(h3(i,J,K,7),h3(I,J,K,7),a),b),c);}
export function clouds(n:i32,out:usize):void{for(let k=0;k<n;k++)for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=(<f32>i+.5)/<f32>n,y=(<f32>j+.5)/<f32>n,z=(<f32>k+.5)/<f32>n;const p=pv(x,y,z,4)*.55+pv(x,y,z,8)*.28+pv(x,y,z,16)*.17,w=worley(x,y,z,4)*.6+worley(x,y,z,9)*.4,e=worley(x,y,z,10)*.55+worley(x,y,z,20)*.45;const q=out+<usize>(((k*n+j)*n+i)*2);store<u8>(q,<u8>(cl((p-.25)*1.1*.55+w*.62,0,1)*255));store<u8>(q+1,<u8>(e*255));}}
