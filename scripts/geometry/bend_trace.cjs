// bend.py's tracer, each line of the drawing in one go along the streets.
// BEND_GRAPH=graph.bin node bend_trace.cjs in.json out.json : [{H,polys:[[x,y]..]}] -> [[path|null]..]
const fs=require("fs"),{Worker,isMainThread,workerData,parentPort}=require("worker_threads");
const LAG=+(process.env.LAG||70);const TURN=+(process.env.TURN_M||38),HW=+(process.env.HW||0.85),SK=+(process.env.SIGK||0.013),LEN=+(process.env.LEN_W||0.35);
function load(){const b=fs.readFileSync(process.env.BEND_GRAPH);const N=b.readInt32LE(0),M=b.readInt32LE(4);let o=8;const ab=b.buffer.slice(b.byteOffset,b.byteOffset+b.length);
 const X=new Float64Array(ab.slice(o,o+=8*N)),Y=new Float64Array(ab.slice(o,o+=8*N)),ptr=new Int32Array(ab.slice(o,o+=4*(N+1))),dst=new Int32Array(ab.slice(o,o+=4*M)),gi=new Uint8Array(ab.slice(o,o+=N));return{N,X,Y,ptr,dst,gi}}
if(isMainThread){(async()=>{const jobs=JSON.parse(fs.readFileSync(process.argv[2]));const T=+(process.env.THREADS||8);const out=new Array(jobs.length).fill(null);let next=0;
 await Promise.all([...Array(Math.min(T,jobs.length))].map(()=>new Promise((res,rej)=>{const w=new Worker(__filename,{workerData:0,resourceLimits:{maxOldGenerationSizeMb:3000}});const go=()=>{if(next>=jobs.length){w.terminate();return res()}const i=next++;w.postMessage({i,j:jobs[i]})};w.on("message",m=>{if(m.ready)return go();out[m.i]=m.r;go()});w.on("error",rej)})));
 fs.writeFileSync(process.argv[3],JSON.stringify(out))})()}
else{const {N,X,Y,ptr,dst,gi}=load();const CS=100;const grid=new Map();const key=(i,j)=>i*100003+j;
 for(let n=0;n<N;n++)if(gi[n]){const k=key(Math.floor(X[n]/CS),Math.floor(Y[n]/CS));let a=grid.get(k);if(!a)grid.set(k,a=[]);a.push(n)}
 function near(x,y,r){const o=[];const c=Math.ceil(r/CS),a=Math.floor(x/CS),b=Math.floor(y/CS);for(let i=a-c;i<=a+c;i++)for(let j=b-c;j<=b+c;j++){const g=grid.get(key(i,j));if(g)for(const n of g){const d=Math.hypot(X[n]-x,Y[n]-y);if(d<=r)o.push([n,d])}}return o}
 const nn=(p,k)=>near(p[0],p[1],320).sort((a,b)=>a[1]-b[1]).slice(0,k);
 class Heap{constructor(){this.k=[];this.v=[]}push(k,v){const K=this.k,V=this.v;let i=K.length;K.push(k);V.push(v);while(i){const p=(i-1)>>1;if(K[p]<=k)break;K[i]=K[p];V[i]=V[p];i=p}K[i]=k;V[i]=v}
  pop(){const K=this.k,V=this.v,r=V[0];this.top=K[0];const k=K.pop(),v=V.pop(),n=K.length;if(n){let i=0;for(;;){let c=2*i+1;if(c>=n)break;if(c+1<n&&K[c+1]<K[c])c++;if(K[c]>=k)break;K[i]=K[c];V[i]=V[c];i=c}K[i]=k;V[i]=v}return r}get size(){return this.k.length}}
 function trace(poly,H){const step=20;const Px=[poly[0][0]],Py=[poly[0][1]];for(let i=1;i<poly.length;i++){const[a,b]=poly[i-1],[c,d]=poly[i],L=Math.hypot(c-a,d-b),n=Math.max(1,Math.ceil(L/step));if(L<1e-6)continue;for(let k=1;k<=n;k++){Px.push(a+(c-a)*k/n);Py.push(b+(d-b)*k/n)}}
  const n=Px.length,sig=Math.max(26,SK*H),rad=Math.max(+(process.env.RAD||420),7*sig),closed=Math.hypot(Px[0]-Px[n-1],Py[0]-Py[n-1])<1.5*step;
  const seg=(k0,k1,x,y)=>{if(k1>n)k1=n;let bi=k0,bd=1e18;for(let k=k0;k<k1;k++){const d=(Px[k]-x)**2+(Py[k]-y)**2;if(d<bd){bd=d;bi=k}}return[bi,bd]};
  function run(srcs,goal,limit){const h=new Heap(),U=[],Q=[],K=[],G=[],PR=[],ids=new Map(),done=[];const id=(u,p,k)=>{const s=(u*16+Math.max(0,p))*4096+k;let i=ids.get(s);if(i===undefined){i=U.length;ids.set(s,i);U.push(u);Q.push(p);K.push(k);G.push(1e18);PR.push(-1);done.push(0)}return i};
   // p = index (1..deg) of the edge slot in u leading back, 0 = none
   for(const[u,d]of srcs){const i=id(u,0,0);G[i]=1.2*d;h.push(G[i]+HW*n*step,i)}
   let cnt=0,mk=0;while(h.size){const i=h.pop();if(h.top>limit)return null;if(done[i])continue;done[i]=1;if(++cnt>3000000)return null;const u=U[i],p=Q[i],k=K[i],g=G[i];if(k>mk)mk=k;if(k<mk-LAG)continue;
    if((n-1-k)*step<140&&k>n*0.6&&p>0&&goal.has(u)){const path=[];let j=i;while(j>=0){path.push(U[j]);j=PR[j]}return[g,path.reverse()]}
    const pn=p>0?dst[ptr[u]+p-1]:-1;let hx=0,hy=0,hn=1;if(pn>=0){hx=X[u]-X[pn];hy=Y[u]-Y[pn];hn=Math.hypot(hx,hy)||1}
    for(let e=ptr[u];e<ptr[u+1];e++){const v=dst[e];const dx=X[v]-X[u],dy=Y[v]-Y[u],L=Math.hypot(dx,dy);if(L<=0)continue;
     const[k2,d2]=seg(k,k+Math.floor((1.7*L+70)/step)+2,X[v],Y[v]);if(d2>rad*rad)continue;let dm=0;const ms=Math.max(1,Math.round(L/60));for(let q=1;q<=ms;q++)dm+=seg(k,k2+1,X[u]+dx*(q-.5)/ms,Y[u]+dy*(q-.5)/ms)[1];dm/=ms;
     const skip=Math.max(0,(k2-k)*step-1.25*L-20);let w=L*(LEN+(d2+2*dm)/3/(sig*sig))+2.2*skip;if(pn>=0)w+=TURN*(1-(hx*dx+hy*dy)/(L*hn));
     let s=1;for(let f=ptr[v];f<ptr[v+1];f++){if(dst[f]===u)break;s++}
     const j=id(v,s,k2),ng=g+w;if(ng<G[j]&&!done[j]){G[j]=ng;PR[j]=i;h.push(ng+HW*(n-1-k2)*step,j)}}}if(process.env.DBG)console.log("stuck",mk,"of",n,"sig",sig|0,"states",cnt,"goal",goal.size,"xy",Px[mk]|0,Py[mk]|0);return null}
  let best=null;if(closed){for(const[u,d]of nn([Px[0],Py[0]],6)){const r=run([[u,d]],new Set([u]),best?best[0]:1e18);if(r&&(!best||r[0]<best[0]))best=r}}
  else best=run(nn([Px[0],Py[0]],5),new Set(nn([Px[n-1],Py[n-1]],7).map(a=>a[0])),1e18);
  return best&&best[1]}
 parentPort.on("message",({i,j})=>{const r=[];for(const p of j.polys){const t=trace(p,j.H);if(!t){parentPort.postMessage({i,r:null});return}r.push(t)}parentPort.postMessage({i,r})});parentPort.postMessage({ready:1})}
