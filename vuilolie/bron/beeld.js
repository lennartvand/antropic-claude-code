/* =====================================================================
   BEELD (alleen 3D): beeldkwaliteit en snelheid.
   - wapenShaders(): slijtage/stof/vuil in de materialen, lampen die uit zijn kosten niets
   - omgeving():     spiegelingen van de machinekamer zelf (TL-buizen, wanden, platen)
   - samenvoegen():  vaste onderdelen samenvoegen tot weinig tekenopdrachten
   - BEELD:          schaduw alleen bij verandering, contactschaduw (AO), gloed, automatische kwaliteit
   - licht:          vooraf berekend licht van de TL-armaturen (licht.b64, gemaakt met bak_licht.js)
   ===================================================================== */
const LICHT_B64 = "__LICHT__";
(function wapenShaders() {   // vóór het eerste materiaal gecompileerd wordt
  const L = THREE.ShaderLib.physical, C = THREE.ShaderChunk;
  // een puntlamp met sterkte 0 (noodlamp uit) of buiten bereik overslaan
  const pl = "getPointLightInfo( pointLight, geometry, directLight );", re = "RE_Direct( directLight, geometry, material, reflectedLight );";
  let lb = C.lights_fragment_begin; const a = lb.indexOf(pl), b = a < 0 ? -1 : lb.indexOf(re, a);
  if (b > 0) lb = lb.slice(0, b) + "if ( directLight.visible ) " + lb.slice(b);
  let f = L.fragmentShader.replace("#include <lights_fragment_begin>", lb);
  f = f.replace("#include <common>", `#include <common>
    float vh(vec3 p){ p = fract(p*0.3183099+vec3(.1,.17,.13)); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
      return mix(mix(mix(vh(i),vh(i+vec3(1,0,0)),f.x),mix(vh(i+vec3(0,1,0)),vh(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(vh(i+vec3(0,0,1)),vh(i+vec3(1,0,1)),f.x),mix(vh(i+vec3(0,1,1)),vh(i+vec3(1,1,1)),f.x),f.y),f.z); }`);
  f = f.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
    #ifndef USE_MAP
    { vec3 wp = cameraPosition - vViewPosition * mat3(viewMatrix), wn = normal * mat3(viewMatrix);
      float n = vn(wp*5.0)*0.65 + vn(wp*19.0)*0.35;
      roughnessFactor = clamp(roughnessFactor + (n-0.5)*mix(0.22,0.09,metalnessFactor), 0.05, 1.0);                       // vegen en slijtage in de glans
      float stof = smoothstep(0.55,1.0,wn.y) * smoothstep(0.2,0.9,n) * mix(0.15,0.05,metalnessFactor);                   // stof op bovenkanten
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30,0.28,0.25), stof); roughnessFactor = mix(roughnessFactor, 0.9, stof);
      diffuseColor.rgb *= mix(0.80 + 0.12*n, 1.0, smoothstep(0.0, 0.95, wp.y)); }                // onder de platen vuiler en donkerder
    #endif`);
  // vooraf berekend licht per hoekpunt: vervangt het vlakke omgevingslicht en dempt spiegelingen in donkere hoeken
  f = f.replace("getAmbientLightIrradiance( ambientLightColor )", "getAmbientLightIrradiance( ambientLightColor ) * LICHT")
       .replace("#include <common>", `#include <common>
    #ifdef GEBAKKEN
      varying vec3 vLicht;
      #define LICHT vLicht
    #else
      #define LICHT vec3(0.42)
    #endif`)
       .replace("#include <lights_fragment_maps>", C.lights_fragment_maps + `
    #ifdef GEBAKKEN
      { float dim = clamp(dot(vLicht, vec3(0.333))*2.2, 0.32, 1.0);
        #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
          radiance *= dim;
          #ifdef USE_CLEARCOAT
            clearcoatRadiance *= dim;
          #endif
        #endif
        iblIrradiance *= dim; }
    #endif`);
  L.vertexShader = L.vertexShader.replace("#include <common>", `#include <common>
    #ifdef GEBAKKEN
      attribute vec3 licht; varying vec3 vLicht;
    #endif`).replace("#include <begin_vertex>", `#include <begin_vertex>
    #ifdef GEBAKKEN
      vLicht = licht * licht * 2.0;
    #endif`);
  L.fragmentShader = f;
  // dieptebeeld en kleurbeeld moeten op de bit gelijk uitkomen
  for (const k of ["physical","basic"]) THREE.ShaderLib[k].vertexShader = "invariant gl_Position;\n" + THREE.ShaderLib[k].vertexShader;
})();

function omgeving(renderer) {   // eenmalig bij het laden; kost per beeld niets
  const s = new THREE.Scene(), bak = (w,h,d,x,y,z,mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat); m.position.set(x,y,z); s.add(m); return m; };
  const kl = (c, r=0.8) => new THREE.MeshStandardMaterial({color:c, roughness:r, metalness:0});
  const kamer = bak(9.4,3.2,9,0,0.4,0, kl(0x77787a)); kamer.material.side = THREE.BackSide;
  bak(9.4,0.05,9,0,-1.15,0, kl(0x54585b));
  for (const z of [-2.5,2.5]) bak(3.2,1.3,1.1,0.8,-0.5,z, kl(0x4a3505,0.5));
  bak(2.4,1.7,0.5,0.6,-0.2,0, kl(0x55585b));
  const tl = new THREE.MeshBasicMaterial({color:0xffffff}); tl.color.setRGB(15,14.4,13.2);
  for (const x of [-3.2,-0.3,2.7]) for (const z of [-3.3,-1,1,3.3]) bak(1.2,0.04,0.14,x,1.92,z, tl);
  const p = new THREE.PointLight(0xfff6ea, 0.9, 0, 1); p.position.set(0,1.3,0); s.add(p);
  s.add(new THREE.AmbientLight(0xffffff, 0.16));
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, 0.012, 0.05, 30).texture; pm.dispose(); return t;
}

/* Grote driehoeken opdelen, zodat het berekende licht er vloeiend over kan verlopen. Een rand wordt altijd in het midden
   gedeeld, dus buren sluiten zonder kieren aan. */
function verfijn(g, mw, max) {
  const A = {}, namen = Object.keys(g.attributes); for (const k of namen) A[k] = Array.from(g.attributes[k].array);
  let idx = Array.from(g.index.array), e = mw.elements;
  const W = []; const wp = i => { const x=A.position[3*i], y=A.position[3*i+1], z=A.position[3*i+2]; W[3*i]=e[0]*x+e[4]*y+e[8]*z; W[3*i+1]=e[1]*x+e[5]*y+e[9]*z; W[3*i+2]=e[2]*x+e[6]*y+e[10]*z; };
  let n = A.position.length/3; for (let i=0;i<n;i++) wp(i);
  for (let ronde=0; ronde<7; ronde++) { const mid = new Map(), uit = []; let iets = false;
    const m = (a,b) => { const dx=W[3*a]-W[3*b], dy=W[3*a+1]-W[3*b+1], dz=W[3*a+2]-W[3*b+2]; if (dx*dx+dy*dy+dz*dz <= max*max) return -1;
      const k = a<b ? a*4194304+b : b*4194304+a; let v = mid.get(k); if (v !== undefined) return v;
      v = n++; for (const q of namen) { const s = g.attributes[q].itemSize, S = A[q]; for (let c=0;c<s;c++) S[v*s+c] = (S[a*s+c]+S[b*s+c])/2; } wp(v); mid.set(k,v); iets = true; return v; };
    for (let t=0;t<idx.length;t+=3) { let a=idx[t], b=idx[t+1], c=idx[t+2]; const ab=m(a,b), bc=m(b,c), ca=m(c,a), k=(ab>=0)+(bc>=0)+(ca>=0);
      if (!k) uit.push(a,b,c);
      else if (k===3) uit.push(a,ab,ca, ab,b,bc, ca,bc,c, ab,bc,ca);
      else if (k===1) { if (ab>=0) uit.push(a,ab,c, ab,b,c); else if (bc>=0) uit.push(a,b,bc, a,bc,c); else uit.push(a,b,ca, ca,b,c); }
      else { if (ab<0) uit.push(a,b,bc, a,bc,ca, ca,bc,c); else if (bc<0) uit.push(b,c,ca, b,ca,ab, ab,ca,a); else uit.push(c,a,ab, c,ab,bc, bc,ab,b); } }
    idx = uit; if (!iets) break; }
  const r = new THREE.BufferGeometry(); for (const k of namen) r.setAttribute(k, new THREE.BufferAttribute(new Float32Array(A[k]), g.attributes[k].itemSize)); r.setIndex(idx); return r;
}

/* Vaste onderdelen samenvoegen. Per "bewegend deel" (motor, deur, handwiel, filter…) blijft er een eigen groep.
   Klikbare onderdelen blijven bestaan op laag 1: wel aan te klikken, niet getekend. */
function samenvoegen({scene, wortels, los, vasteMat, pick}) {
  scene.updateMatrixWorld(true);
  const W = new Set(wortels), LOS = new Set(los), VM = new Set(vasteMat), P = new Set(pick), groepen = new Map(), klaar = [];
  const inv = new Map(), hex = c => c ? c.getHexString() : "";
  const teken = m => [m.type, m.roughness, m.metalness, m.clearcoat, m.clearcoatRoughness, m.bumpScale, m.side, m.opacity, m.transparent, m.depthWrite, m.polygonOffset, m.emissiveIntensity, hex(m.emissive),
    ...["map","roughnessMap","bumpMap","emissiveMap","normalMap","alphaMap"].map(k => m[k] ? m[k].uuid : "")].join("|");
  scene.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || LOS.has(o) || W.has(o) || !o.material || !o.material.visible || !o.visible || o.renderOrder) return;
    const m = o.material; if (!m.isMeshStandardMaterial && !m.isMeshBasicMaterial) return;
    if (m.transparent && !VM.has(m)) return;                      // doorzichtig: volgorde telt, alleen de opgegeven materialen
    if (!o.geometry.attributes.uv || !o.geometry.attributes.normal) return;
    let w = scene; for (let p = o.parent; p; p = p.parent) { if (LOS.has(p)) return; if (W.has(p)) { w = p; break; } }
    if (!inv.has(w)) inv.set(w, new THREE.Matrix4().copy(w.matrixWorld).invert());
    let g = o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!["position","normal","uv"].includes(k)) g.deleteAttribute(k);
    if (!g.index) g = THREE.BufferGeometryUtils.mergeVertices(g, 1e-4);
    g.morphAttributes = {}; g.clearGroups(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv.get(w), o.matrixWorld));
    if (m.isMeshStandardMaterial) { g.computeBoundingSphere(); g.computeBoundingBox(); const af = g.boundingBox.getSize(new THREE.Vector3()).toArray().sort((a,b) => b-a);   // dun spul en buizen: grover, dat zie je niet
      if (g.boundingSphere.radius > 0.3) g = verfijn(g, w.matrixWorld, af[1] < 0.15 ? 0.9 : m.transparent ? 0.65 : m.map ? (w === window.KAMER ? 0.2 : 0.3) : m.transparent ? 0.3 : 0.4); }
    const eigen = VM.has(m), key = w.uuid + (o.castShadow?"s":"") + (eigen ? m.uuid : teken(m));
    if (!eigen) { const n = g.attributes.position.count, c = new Float32Array(n*3); for (let i=0;i<n;i++) { c[3*i]=m.color.r; c[3*i+1]=m.color.g; c[3*i+2]=m.color.b; } g.setAttribute("color", new THREE.BufferAttribute(c,3)); }
    if (!groepen.has(key)) groepen.set(key, {w, m, eigen, cast:o.castShadow, geos:[]});
    groepen.get(key).geos.push(g); klaar.push(o);
  });
  for (const o of klaar) { if (P.has(o) || o.children.length) o.layers.set(1); else o.parent.remove(o); }
  // eerst alleen de diepte tekenen (één opdracht per bewegend deel): daarna wordt elke pixel maar één keer doorgerekend
  const diepte = new Map(), dm = new THREE.MeshBasicMaterial({colorWrite:false});
  for (const {w,m,eigen,geos} of groepen.values()) { if (eigen || m.transparent || m.side !== THREE.FrontSide || m.polygonOffset) continue;
    if (!diepte.has(w)) diepte.set(w, []);
    for (const g of geos) { const d = new THREE.BufferGeometry(); d.setIndex(g.index); d.setAttribute("position", g.attributes.position); diepte.get(w).push(d); } }
  for (const [w, geos] of diepte) { if (!geos.length) continue; const o = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(geos), dm);
    o.renderOrder = -10; w.add(o); }
  for (const {w,m,eigen,cast,geos} of groepen.values()) {
    let mat = m; if (!eigen) { mat = m.clone(); mat.color.setRGB(1,1,1); mat.vertexColors = true; }
    const g = THREE.BufferGeometryUtils.mergeBufferGeometries(geos);
    if (m.isMeshStandardMaterial && m !== window.TLMAT) { mat.defines = Object.assign({}, mat.defines, {GEBAKKEN:""}); (samenvoegen.bak = samenvoegen.bak || []).push({g, w, m, mat}); }
    const o = new THREE.Mesh(g, mat); o.castShadow = cast; o.receiveShadow = true; w.add(o);
    if (eigen && !m.transparent && m.isMeshPhysicalMaterial) { const d = new THREE.Mesh(g, dm); d.renderOrder = -10; w.add(d); (samenvoegen.wissel = samenvoegen.wissel || []).push([d, m]); } }   // motoren kunnen doorzichtig worden
  scene.traverse(o => { if (o.isMesh && !LOS.has(o) && !W.has(o) && o.layers.mask === 2) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
}

/* Vooraf berekend licht op de samengevoegde onderdelen zetten: per hoekpunt 2 bytes (sterkte + kleurzweem).
   Past het bestand niet meer bij de vorm (iets veranderd zonder opnieuw te bakken), dan komt er gelijkmatig licht. */
function lichtSom(bak) { let n = 0, s = 0; for (const {g} of bak) { const p = g.attributes.position.array; n += p.length/3; for (let i=0;i<p.length;i+=97) s = (s*31 + Math.round(p[i]*500)) | 0; } return [n, s>>>0]; }
function zetLicht() {
  const bak = samenvoegen.bak || [], [n, som] = lichtSom(bak); let B = null;
  if (LICHT_B64.length > 100) { const t = atob(LICHT_B64); B = new Uint8Array(t.length); for (let i=0;i<t.length;i++) B[i] = t.charCodeAt(i);
    const kop = new DataView(B.buffer); if (kop.getUint32(0) !== n || kop.getUint32(4) !== som) { B = null; console.warn("licht.b64 past niet bij het model: draai bron/bak_licht.js"); } }
  let k = 8; for (const {g} of bak) { const c = g.attributes.position.count, L = new Uint8Array(c*3);
    for (let i=0;i<c;i++) { let y = 117, r = 7, b = 7; if (B) { y = B[k++]; r = B[k]>>4; b = B[k++]&15; }
      L[3*i] = Math.min(255, y*(1+(r-7)*0.05)); L[3*i+1] = y; L[3*i+2] = Math.min(255, y*(1+(b-7)*0.05)); }
    g.setAttribute("licht", new THREE.BufferAttribute(L, 3, true)); }
  return !!B;
}

/* Tekenen. Niveau 3 = alles op volle scherpte … 0 = snelst. Automatisch: zakt het beeldtempo, dan gaat eerst de scherpte
   en dan het effect omlaag, zodat het vloeiend blijft. */
function maakBeeld(renderer, scene, camera, schaduwStand) {
  const gl2 = renderer.capabilities.isWebGL2, dpr = Math.min(2, window.devicePixelRatio||1);
  const NIV = [{pr:0.75,ao:0,ms:0},{pr:1,ao:0,ms:4},{pr:Math.min(1.25,dpr),ao:1,ms:4},{pr:dpr,ao:1,ms:4}];
  if (dpr <= 1) NIV[2] = {pr:0.85,ao:1,ms:4};
  let niv = 3, plafond = 3, keuze = "auto", W = 2, H = 2, rt = null, aoA, aoB, glA, glB;
  const smp = gl2 ? Math.min(4, renderer.capabilities.maxSamples || 4) : 0;
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  const qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1,1,1,-1,0,1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2,2)); quad.frustumCulled = false; qs.add(quad);
  const vs = "varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy,0.0,1.0); }";
  const sh = (uniforms, fragmentShader) => new THREE.ShaderMaterial({uniforms, vertexShader:vs, fragmentShader, depthTest:false, depthWrite:false, toneMapped:false});
  const U = v => ({value:v});
  const diep = `uniform sampler2D tD; uniform vec2 nf; float Z(vec2 p){ float d = texture2D(tD,p).x; return nf.x*nf.y/(nf.y - d*(nf.y-nf.x)); }`;
  const mAO = sh({tD:U(null), nf:U(new THREE.Vector2()), pj:U(new THREE.Vector2()), px:U(new THREE.Vector2())}, `varying vec2 u; uniform vec2 pj, px; ${diep}
    vec3 P(vec2 p){ float z = Z(p); return vec3((p*2.0-1.0)*pj*z, -z); }
    void main(){ vec3 p = P(u); if (-p.z > 60.0) { gl_FragColor = vec4(1.0); return; }
      vec3 r = P(u+vec2(px.x,0.0))-p, l = p-P(u-vec2(px.x,0.0)), t = P(u+vec2(0.0,px.y))-p, b = p-P(u-vec2(0.0,px.y));
      vec3 n = normalize(cross(abs(r.z)<abs(l.z)?r:l, abs(t.z)<abs(b.z)?t:b));
      float draai = 6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056,0.00583715))));
      float R = 0.30, som = 0.0; vec2 sr = clamp(R/(pj*-p.z)*0.5, px*2.0, vec2(0.12));
      for (int i=0;i<8;i++) { float f = (float(i)+0.5)/8.0, a = draai + float(i)*2.3999632; 
        vec3 v = P(u + vec2(cos(a),sin(a))*sr*sqrt(f)) - p; float d2 = dot(v,v), c = dot(v,n)/sqrt(d2+1e-5);
        som += max(0.0, c-0.12) * clamp(1.0 - d2/(R*R), 0.0, 1.0); }
      gl_FragColor = vec4(vec3(clamp(1.0 - som/8.0*2.6, 0.0, 1.0)), 1.0); }`);
  const mBl = sh({tA:U(null), tD:U(null), nf:U(new THREE.Vector2()), st:U(new THREE.Vector2())}, `varying vec2 u; uniform sampler2D tA; uniform vec2 st; ${diep}
    void main(){ float z = Z(u), s = 0.0, w = 0.0; for (int i=-2;i<=2;i++) { vec2 q = u + st*float(i); float g = exp(-abs(Z(q)-z)/(0.02*z)) * (1.0-abs(float(i))*0.2); s += texture2D(tA,q).r*g; w += g; }
      gl_FragColor = vec4(vec3(s/w),1.0); }`);
  const mGl = sh({tC:U(null), st:U(new THREE.Vector2()), dr:U(0)}, `varying vec2 u; uniform sampler2D tC; uniform vec2 st; uniform float dr;
    void main(){ vec3 s = vec3(0.0); float w = 0.0; for (int i=-3;i<=3;i++) { float g = exp(-float(i*i)/4.5); vec3 c = texture2D(tC,u+st*float(i)).rgb; if (dr>0.0) c *= smoothstep(dr,1.0,max(c.r,max(c.g,c.b))); s += c*g; w += g; }
      gl_FragColor = vec4(s/w,1.0); }`);
  const mUit = sh({tC:U(null), tA:U(null), tG:U(null), ao:U(1), gloed:U(0), licht:U(1)}, `varying vec2 u; uniform sampler2D tC,tA,tG; uniform float ao,gloed,licht;
    float h(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056,0.00583715)))); }
    void main(){ vec3 c = texture2D(tC,u).rgb;
      if (ao > 0.0) { float a = mix(1.0, texture2D(tA,u).r, ao); c *= mix(vec3(a), vec3(1.0), 0.12*(1.0-a)); c += texture2D(tG,u).rgb*gloed; }
      float g = dot(c, vec3(0.2126,0.7152,0.0722)); c = max(mix(vec3(g), c, 1.07), vec3(0.0)); c = mix(c, c*c*(3.0-2.0*c), 0.22*licht) * (1.0 + 0.6*(1.0-licht));
      vec2 q = u-0.5; c *= 1.0 - 0.22*dot(q,q);
      c = mix(c*12.92, 1.055*pow(max(c,vec3(0.0)),vec3(1.0/2.4))-0.055, step(0.0031308,c));
      gl_FragColor = vec4(c + (h(gl_FragCoord.xy)-0.5)/255.0, 1.0); }`);
  const doel = (w,h) => new THREE.WebGLRenderTarget(Math.max(1,w|0), Math.max(1,h|0), {depthBuffer:false});
  function maat() {
    const n = NIV[niv]; renderer.setPixelRatio(n.pr); renderer.setSize(W, H, false); if (!gl2) return;
    const w = Math.max(1,Math.floor(W*n.pr)), h = Math.max(1,Math.floor(H*n.pr));
    for (const t of [rt,aoA,aoB,glA,glB]) if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); }
    rt = new THREE.WebGLRenderTarget(w, h, {samples:Math.min(smp,n.ms), encoding:THREE.sRGBEncoding});
    rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    aoA = aoB = glA = glB = null; if (n.ao) { aoA = doel(w/2.5,h/2.5); aoB = doel(w/2.5,h/2.5); glA = doel(w/4,h/4); glB = doel(w/4,h/4); }
  }
  const pas = (mat, naar) => { quad.material = mat; renderer.setRenderTarget(naar); renderer.render(qs, qc); };
  let oudS = "";
  function teken() {
    for (const [d, m] of samenvoegen.wissel || []) d.visible = !m.transparent;
    const s = schaduwStand(); if (s !== oudS) { oudS = s; renderer.shadowMap.needsUpdate = true; }
    if (!gl2) { renderer.render(scene, camera); return; }
    renderer.setRenderTarget(rt); renderer.render(scene, camera);
    if (aoA) { const D = rt.depthTexture, nf = [camera.near, camera.far], ty = Math.tan(camera.fov*Math.PI/360);
      mAO.uniforms.tD.value = D; mAO.uniforms.nf.value.set(...nf); mAO.uniforms.pj.value.set(ty*camera.aspect, ty); mAO.uniforms.px.value.set(1/rt.width, 1/rt.height); pas(mAO, aoA);
      mBl.uniforms.tD.value = D; mBl.uniforms.nf.value.set(...nf);
      mBl.uniforms.tA.value = aoA.texture; mBl.uniforms.st.value.set(1/aoA.width,0); pas(mBl, aoB);
      mBl.uniforms.tA.value = aoB.texture; mBl.uniforms.st.value.set(0,1/aoA.height); pas(mBl, aoA);
      mGl.uniforms.tC.value = rt.texture; mGl.uniforms.dr.value = 0.9; mGl.uniforms.st.value.set(2.2/glA.width,0); pas(mGl, glA);
      mGl.uniforms.tC.value = glA.texture; mGl.uniforms.dr.value = 0; mGl.uniforms.st.value.set(0,2.2/glA.height); pas(mGl, glB);
      mUit.uniforms.tA.value = aoA.texture; mUit.uniforms.tG.value = glB.texture; }
    mUit.uniforms.ao.value = aoA ? 0.85 : 0; mUit.uniforms.gloed.value = 0.10 + 0.5*API.donker; mUit.uniforms.licht.value = 1 - API.donker; mUit.uniforms.tC.value = rt.texture; pas(mUit, null);
  }
  // automatische kwaliteit: mediaan van de beeldtijd over blokken van 40 beelden
  let vorig = 0, T = [], goed = 0, wacht = performance.now() + 4000;
  let proefM = 0, proefNiv = 3, zinloos = 0, rust = 0, proef = Infinity, tussen = 7500;
  let weg = false; document.addEventListener("visibilitychange", () => { weg = true; });   // tabblad niet in beeld: niet meetellen
  function meet() {
    const nu = performance.now(), d = nu - vorig; vorig = nu; if (keuze !== "auto" || nu < wacht || weg) { T.length = 0; weg = false; return; }
    T.push(d); if (T.length < 40 && !(T.length >= 4 && d > 100)) return;
    const m = T.sort((a,b)=>a-b)[T.length>>1]; T = [];
    API.fps = Math.round(1000/m);
    if (nu > proef) { plafond = 3; }                                       // na een poos hoger proberen, met steeds langere tussenpozen
    if (m > 21 && niv > 0 && nu > rust) {
      if (proefM && m > proefM*0.93) { if (++zinloos >= 2) {               // lager helpt niet (vast beeldtempo of trage processor): terug naar mooi
        niv = proefNiv; plafond = niv; zinloos = 0; proefM = 0; rust = nu + 60000; wacht = nu + 700; maat(); return; } }
      else { zinloos = 0; proefNiv = niv; }
      proefM = m; plafond = --niv; goed = 0; tussen = Math.min(960000, tussen*2); proef = nu + tussen; wacht = nu + 700; maat(); }
    else if (m < 18) { proefM = 0; zinloos = 0; if (niv < plafond && ++goed > 8) { goed = 0; niv++; wacht = nu + 700; maat(); } } else goed = 0;
  }
  const API = { donker:0, fps:0, teken() { meet(); teken(); }, get niveau() { return niv; },
    zetMaat(w,h) { W = Math.max(2,w); H = Math.max(2,h); maat(); },
    kies(k) { keuze = k; niv = k === "snel" ? 1 : 3; plafond = 3; goed = 0; T = []; proefM = 0; zinloos = 0; rust = 0; proef = Infinity; tussen = 7500; wacht = performance.now() + 1500; maat(); } };
  return API;
}
