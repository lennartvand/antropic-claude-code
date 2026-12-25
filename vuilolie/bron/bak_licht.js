/* Berekent vooraf het licht van de TL-armaturen in de 3D-machinekamer en schrijft licht.b64.
   Nodig na elke verandering aan vaste onderdelen in 3D:
     python3 bron/build.py && node bron/bak_licht.js && python3 bron/build.py
   Per hoekpunt: rechtstreeks licht van 12 armaturen (zachte schaduw) + twee keer weerkaatsing via wanden, platen en machines. */
const {Worker, isMainThread, workerData, parentPort} = require("worker_threads"), fs = require("fs"), path = require("path"), os = require("os");
const EPS = 0.004;

function boom(P, I) {   // BVH over alle driehoeken
  const n = I.length/3, C = new Float32Array(n*3), lo = new Float32Array(n*3), hi = new Float32Array(n*3), T = new Uint32Array(n);
  for (let t=0;t<n;t++) { T[t]=t; for (let a=0;a<3;a++) { const x=P[I[3*t]*3+a], y=P[I[3*t+1]*3+a], z=P[I[3*t+2]*3+a]; lo[3*t+a]=Math.min(x,y,z); hi[3*t+a]=Math.max(x,y,z); C[3*t+a]=(lo[3*t+a]+hi[3*t+a])/2; } }
  const B = [], N = [];   // B: 6 per knoop; N: [links|start, aantal]
  const maak = (s, e) => { const k = N.length/2; N.push(0,0); const b=[1e9,1e9,1e9,-1e9,-1e9,-1e9], c=[1e9,1e9,1e9,-1e9,-1e9,-1e9];
    for (let i=s;i<e;i++) { const t=T[i]; for (let a=0;a<3;a++) { b[a]=Math.min(b[a],lo[3*t+a]); b[a+3]=Math.max(b[a+3],hi[3*t+a]); c[a]=Math.min(c[a],C[3*t+a]); c[a+3]=Math.max(c[a+3],C[3*t+a]); } }
    B.push(...b); let as=0; for (let a=1;a<3;a++) if (c[a+3]-c[a] > c[as+3]-c[as]) as=a;
    if (e-s <= 4 || c[as+3]-c[as] < 1e-6) { N[2*k]=s; N[2*k+1]=e-s; return k; }
    // SAH met 12 vakken
    const V=12, sc=V/(c[as+3]-c[as])*0.9999, cnt=new Array(V).fill(0), bb=Array.from({length:V},()=>[1e9,1e9,1e9,-1e9,-1e9,-1e9]);
    for (let i=s;i<e;i++) { const t=T[i], v=((C[3*t+as]-c[as])*sc)|0; cnt[v]++; for (let a=0;a<3;a++) { bb[v][a]=Math.min(bb[v][a],lo[3*t+a]); bb[v][a+3]=Math.max(bb[v][a+3],hi[3*t+a]); } }
    const opp=q=>{ const x=q[3]-q[0], y=q[4]-q[1], z=q[5]-q[2]; return x<0?0:x*y+y*z+z*x; }, plus=(q,r)=>{ for (let a=0;a<3;a++) { q[a]=Math.min(q[a],r[a]); q[a+3]=Math.max(q[a+3],r[a+3]); } };
    const R=[]; { const q=[1e9,1e9,1e9,-1e9,-1e9,-1e9]; let m=0; for (let v=V-1;v>0;v--) { plus(q,bb[v]); m+=cnt[v]; R[v]=opp(q)*m; } }
    let best=1e30, bv=V>>1; { const q=[1e9,1e9,1e9,-1e9,-1e9,-1e9]; let m=0; for (let v=0;v<V-1;v++) { plus(q,bb[v]); m+=cnt[v]; const k2=opp(q)*m+R[v+1]; if (m && m<e-s && k2<best) { best=k2; bv=v; } } }
    let i=s, j=e-1; while (i<=j) { if ((((C[3*T[i]+as]-c[as])*sc)|0) <= bv) i++; else { const h=T[i]; T[i]=T[j]; T[j]=h; j--; } }
    if (i===s || i===e) i=(s+e)>>1; maak(s,i); N[2*k]=maak(i,e); N[2*k+1]=0; return k; };
  maak(0,n); return {B:new Float32Array(B), N:new Uint32Array(N), T};
}
const st = new Int32Array(128); let HT=0, HU=0, HV=0, HI=-1;
function straal(S, ox,oy,oz, dx,dy,dz, max, elke) {
  const {P,I,B,N,T} = S, ix=1/dx, iy=1/dy, iz=1/dz; let sp=0, k=0; HT=max; HI=-1; st[sp++]=0;
  while (sp) { k=st[--sp]; const b=6*k;
    let a=(B[b]-ox)*ix, c=(B[b+3]-ox)*ix, t0=Math.min(a,c), t1=Math.max(a,c);
    a=(B[b+1]-oy)*iy; c=(B[b+4]-oy)*iy; t0=Math.max(t0,Math.min(a,c)); t1=Math.min(t1,Math.max(a,c));
    a=(B[b+2]-oz)*iz; c=(B[b+5]-oz)*iz; t0=Math.max(t0,Math.min(a,c)); t1=Math.min(t1,Math.max(a,c));
    if (t1 < Math.max(t0,0) || t0 > HT) continue;
    const m=N[2*k+1]; if (!m) { st[sp++]=N[2*k]; st[sp++]=k+1; continue; }
    for (let q=N[2*k], e=q+m; q<e; q++) { const t=T[q]*3, A=I[t]*3, Bq=I[t+1]*3, Cq=I[t+2]*3;
      const e1x=P[Bq]-P[A], e1y=P[Bq+1]-P[A+1], e1z=P[Bq+2]-P[A+2], e2x=P[Cq]-P[A], e2y=P[Cq+1]-P[A+1], e2z=P[Cq+2]-P[A+2];
      const px=dy*e2z-dz*e2y, py=dz*e2x-dx*e2z, pz=dx*e2y-dy*e2x, det=e1x*px+e1y*py+e1z*pz; if (det>-1e-12 && det<1e-12) continue;
      const inv=1/det, tx=ox-P[A], ty=oy-P[A+1], tz=oz-P[A+2], u=(tx*px+ty*py+tz*pz)*inv; if (u<0||u>1) continue;
      const qx=ty*e1z-tz*e1y, qy=tz*e1x-tx*e1z, qz=tx*e1y-ty*e1x, v=(dx*qx+dy*qy+dz*qz)*inv; if (v<0||u+v>1) continue;
      const d=(e2x*qx+e2y*qy+e2z*qz)*inv; if (d>1e-4 && d<HT) { HT=d; HU=u; HV=v; HI=T[q]; if (elke) return true; } } }
  return HI>=0;
}
if (!isMainThread) {
  const S = workerData.S, {P,NR,I,AL,E,UIT,lampen,platen} = S, nP = P.length/3;
  // vaste, gelijkmatig verdeelde richtingen (zelfde voor elk punt: vloeiend in plaats van korrelig)
  const RI = []; const nR = 64; for (let i=0;i<nR;i++) { const r=Math.sqrt((i+0.5)/nR), f=i*2.399963229; RI.push([r*Math.cos(f), r*Math.sin(f), Math.sqrt(1-r*r)]); }
  parentPort.on("message", ({fase, van, tot}) => {
    for (let i=van;i<tot;i++) { const nx=NR[3*i], ny=NR[3*i+1], nz=NR[3*i+2], ox=P[3*i]+nx*EPS*2, oy=P[3*i+1]+ny*EPS*2, oz=P[3*i+2]+nz*EPS*2; let r=0,g=0,b=0;
      if (fase === 0) { for (const L of lampen) for (const q of [-0.45,-0.15,0.15,0.45]) { let dx=L[0]+q-ox, dy=L[1]-oy, dz=L[2]-oz; const d2=dx*dx+dy*dy+dz*dz, d=Math.sqrt(d2); dx/=d; dy/=d; dz/=d;
          const c=dx*nx+dy*ny+dz*nz, cl=Math.max(0.06,dy); if (c<=0 || dy<=0) continue; if (straal(S,ox,oy,oz,dx,dy,dz,d-0.01,true)) continue;
          let w=c*cl/(d2+0.05); if (oy<0.98) { const t=(1-oy)/dy, x=ox+dx*t, z=oz+dz*t; if (x>platen[0]&&x<platen[1]&&Math.abs(z)<platen[2]) w*=0.62; } r+=w; g+=w; b+=w; }
        r*=0.25; g*=0.25; b*=0.25; }
      else { const s=nz<0?-1:1, a=-1/(s+nz), bb=nx*ny*a, t1=[1+s*nx*nx*a, s*bb, -s*nx], t2=[bb, s+ny*ny*a, -ny]; let binnen=0;
        for (const [u,v,w] of RI) { const dx=t1[0]*u+t2[0]*v+nx*w, dy=t1[1]*u+t2[1]*v+ny*w, dz=t1[2]*u+t2[2]*v+nz*w;
          if (!straal(S,ox,oy,oz,dx||1e-9,dy||1e-9,dz||1e-9,30,false)) continue; const t=HI*3, A=I[t], B=I[t+1], C=I[t+2], h=1-HU-HV; if (HT<0.02) binnen++;
          for (let k=0;k<3;k++) { const e=(E[3*A+k]*h+E[3*B+k]*HU+E[3*C+k]*HV)*(AL[3*A+k]*h+AL[3*B+k]*HU+AL[3*C+k]*HV); if (k===0) r+=e; else if (k===1) g+=e; else b+=e; } }
        r/=nR; g/=nR; b/=nR; }
      UIT[3*i]=r; UIT[3*i+1]=g; UIT[3*i+2]=b; }
    parentPort.postMessage(1); });
} else (async () => {
  const {chromium} = require("playwright"); const t0 = Date.now(), log = (...a) => console.log(((Date.now()-t0)/1000).toFixed(0)+"s", ...a);
  const b = await chromium.launch({args:["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"]}), p = await b.newPage({viewport:{width:200,height:150}});
  await p.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await p.goto("file://" + path.join(__dirname, "..", "vuilolie_3d.html"));
  const D = await p.evaluate(() => { const b64 = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ""; for (let i=0;i<u.length;i+=32768) s += String.fromCharCode.apply(null, u.subarray(i,i+32768)); return btoa(s); };
    const bak = samenvoegen.bak, P=[], N=[], A=[], I=[]; let o=0; const v=new THREE.Vector3(), nm=new THREE.Matrix3(); const door=[];
    scene.updateMatrixWorld(true);
    for (const {g,w,m} of bak) { const ps=g.attributes.position, no=g.attributes.normal, c=g.attributes.color; nm.getNormalMatrix(w.matrixWorld);
      for (let i=0;i<ps.count;i++) { v.fromBufferAttribute(ps,i).applyMatrix4(w.matrixWorld); P.push(v.x,v.y,v.z); v.fromBufferAttribute(no,i).applyMatrix3(nm).normalize(); N.push(v.x,v.y,v.z);
        const q = m.map ? [0.55,0.55,0.53] : c ? [c.getX(i),c.getY(i),c.getZ(i)] : [m.color.r,m.color.g,m.color.b]; const mt = 1-0.35*m.metalness; A.push(q[0]*0.85*mt,q[1]*0.85*mt,q[2]*0.85*mt); }
      if (!m.transparent) { for (const i of g.index.array) I.push(i+o); } o += ps.count; }
    return {P:b64(new Float32Array(P)), N:b64(new Float32Array(N)), A:b64(new Float32Array(A)), I:b64(new Uint32Array(I)), som:lichtSom(bak)}; });
  await b.close();
  const deel = (s, T) => { const q = Buffer.from(s,"base64"), sab = new SharedArrayBuffer(q.length); new Uint8Array(sab).set(q); return new T(sab); };
  const P = deel(D.P,Float32Array), NR = deel(D.N,Float32Array), AL = deel(D.A,Float32Array), I = deel(D.I,Uint32Array), n = P.length/3; log("punten", n, "driehoeken", I.length/3);
  const bv = boom(P,I), sh = (a,T) => { const r = new T(new SharedArrayBuffer(a.byteLength)); r.set(a); return r; };
  const E = new Float32Array(new SharedArrayBuffer(n*12)), UIT = new Float32Array(new SharedArrayBuffer(n*12)), som = new Float32Array(n*3);
  const lampen = []; for (const x of [-3.4,-0.6,2.4]) for (const z of [-3.3,-1,1,3.3]) lampen.push([x,3.2-0.13,z]);
  const S = {P,NR,I,AL,E,UIT,lampen,platen:[-4.4,3.9,3.0],B:sh(bv.B,Float32Array),N:sh(bv.N,Uint32Array),T:sh(bv.T,Uint32Array)};
  const W = Array.from({length:os.cpus().length}, () => new Worker(__filename, {workerData:{S}}));
  const ronde = fase => new Promise(klaar => { let i=0, open=0; const st=2000; const geef = w => { if (i<n) { open++; w.postMessage({fase, van:i, tot:Math.min(n,i+=st)}); } else if (!open) klaar(); };
    for (const w of W) { w.removeAllListeners("message"); w.on("message", () => { open--; geef(w); }); geef(w); } });
  for (const f of [0,1,1]) { await ronde(f); for (let i=0;i<n*3;i++) som[i]+=UIT[i]; E.set(UIT); log("ronde klaar"); }
  W.forEach(w => w.terminate());
  // schaal: het 90e percentiel op de vloer- en bovenvlakken wordt 1
  const L = []; for (let i=0;i<n;i++) if (NR[3*i+1]>0.9 && P[3*i+1]>0.9) L.push(som[3*i+1]); L.sort((a,b)=>a-b); const ref = L[(L.length*0.9)|0]; log("ref", ref);
  const uit = Buffer.alloc(8+2*n); uit.writeUInt32BE(D.som[0],0); uit.writeUInt32BE(D.som[1],4);
  for (let i=0;i<n;i++) { const w = c => Math.sqrt(Math.min(2, som[3*i+c]/ref)/2)*255, y=Math.max(4,w(1)), k = q => Math.max(0,Math.min(15,Math.round((q/y-1)/0.05)+7)); uit[8+2*i]=Math.round(y); uit[9+2*i]=(k(w(0))<<4)|k(w(2)); }
  fs.writeFileSync(path.join(__dirname,"licht.b64"), uit.toString("base64")); log("licht.b64", Math.round(uit.length*4/3/1024), "kB");
})();
