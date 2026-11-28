/* =====================================================================
   LOGICA – gedeeld door de 2D- en de 3D-versie (wordt door build.py in
   beide bestanden gezet). Hier staan de toestand, de stroming, het
   stappenplan, de meldingen en de simulatielus. De weergave staat in de
   template zelf en vult VALVES, PUMPS en VIEW.render() in.
   ===================================================================== */
"use strict";
const VALVES = {};   // id → {naam, type:2|3, open | pos:"vsm"|"afv"}   (gevuld door de weergave)
const PUMPS = {};    // id → {naam, on}
const VIEW = { render(){} };
const EXTRA = { tick:[], msgs:[] };
// SCHADE: gevolgen van fouten (plassen in liters, rook/spuiten als tijdstempel, defecten). Zie schade.js.
const SCHADE = window.SCHADE = { plas:{}, spuit:{}, rook:{}, cpDroog:0 };
const spuit = (k) => { SCHADE.spuit[k] = performance.now(); };
const rook = (k, sterk=1) => { SCHADE.rook[k] = Math.max(SCHADE.rook[k]||0, sterk); };
const plas = (k, l) => { SCHADE.plas[k] = (SCHADE.plas[k]||0) + l; };   // uitbreidingen (bedieningskast hoofdmotoren) haken hier in
const MOTOR_VAN = {cbb:"BB", kbb:"BB", csb:"SB", ksb:"SB"};   // welke hoofdmotor hoort bij de taak
const motorDraait = k => !!(window.HM && HM[k] && HM[k].rpm > 0);

// inhoud in liter: bekend uit GEGEVENS, anders een indicatieve waarde (alleen voor de verhoudingen)
function inh(v, indicatief) { return v>0 ? {vol:v, bekend:true} : {vol:indicatief, bekend:false}; }
const fmt = n => String(n).replace(".",",");
function peilTxt(T) { return T.bekend ? `${Math.round(T.lvl*T.vol)} L` : `${Math.round(T.lvl*100)} %`; }
let ONTVANGEN = 0;   // liter naar de vuile-olietank sinds de laatste reset
// smeerolie hoofdmotor: totale vulling = carter (tot MAX) + olie in filters/koeler
const OLIE_SYS = GEGEVENS.olie_in_systeem_l > 0 ? GEGEVENS.olie_in_systeem_l : 13;
const CARTER_MAX = (GEGEVENS.carter_hm_l || 138) - OLIE_SYS;          // liter bij het MAX-merk
const CARTER_MIN = GEGEVENS.peil_min_l > 0 ? GEGEVENS.peil_min_l : 100; // liter bij het MIN-merk
const PEIL50 = CARTER_MIN + (CARTER_MAX - CARTER_MIN)/2;                // 50% op het peilstokmerk
const DEBIET = {};   // zuigfactor per bron (bijv. vacuüm als de vuldop dicht blijft); standaard 1
const TANK = {
  CBB:{naam:"Carter HM BB",lvl:1,vol:CARTER_MAX,bekend:true},   // lvl 1 = MAX-merk (lvl > 1 = te vol)
  CSB:{naam:"Carter HM SB",lvl:1,vol:CARTER_MAX,bekend:true},
  KBB:{naam:"Keerkoppeling BB",lvl:1,...inh(GEGEVENS.keerkoppeling_l,40)},
  KSB:{naam:"Keerkoppeling SB",lvl:1,...inh(GEGEVENS.keerkoppeling_l,40)},
  CG3:{naam:"Carter GS3 (C4.4)",lvl:1,...inh(GEGEVENS.carter_gs3_l,11)},
  LEK:{naam:"Lekbak",lvl:0.6,...inh(GEGEVENS.lekbak_l,30)},
  VOT:{naam:"Vuile-olietank",lvl:0.2,...inh(GEGEVENS.vuilolietank_l,1000)},
};

/* ---------------- leidingen en routes ----------------
   Leidingnamen (stroomrichting): a* = HM BB, b* = HM SB, k1/k2 = aftap keerkoppeling BB/SB,
   c2 = verzamelleiding BB-deel, l1 = naar carterpomp, l2 = zuigeind lekbak, l3 = zuig carterpomp,
   p1 = pers naar vuile-olietank. a2/a3 en b3/b4 = voorsmeerpompen → motor. */
const ROUTES = {           // zuigroutes naar de carterpomp
  CBB:{e:["a1","a4","a5","c2","l1","l3"], ok:()=>VALVES.v1B.pos==="afv"&&VALVES.v2B.open&&VALVES.v3B.open},
  KBB:{e:["k1","c2","l1","l3"], ok:()=>VALVES.v4B.open},
  CSB:{e:["b1","b2","b5","l1","l3"], ok:()=>VALVES.v1S.pos==="afv"},
  KSB:{e:["k2","b5","l1","l3"], ok:()=>VALVES.v4S.open},
  LEK:{e:["l2","l3"], ok:()=>true},
  CG3:{e:["g3a","l1","l3"], ok:()=>VALVES.v5.open},   // aftap carter GS3 via afsluiter 5 (aanname)
};
const RUST = {v1B:"vsm",v1S:"vsm",v2B:false,v3B:false,v4B:false,v4S:false,v5:false,pvB:true,CP:false,VB:false,VS:false};
const TAKEN = {
  cbb:{bron:"CBB",titel:"Carter hoofdmotor BB leegpompen",wat:"het carter van HM BB",set:{v1B:"afv",v2B:true,v3B:true}},
  csb:{bron:"CSB",titel:"Carter hoofdmotor SB leegpompen",wat:"het carter van HM SB",set:{v1S:"afv"}},
  kbb:{bron:"KBB",titel:"Keerkoppeling BB leegpompen",wat:"keerkoppeling BB",set:{v4B:true}},
  ksb:{bron:"KSB",titel:"Keerkoppeling SB leegpompen",wat:"keerkoppeling SB",set:{v4S:true}},
  lek:{bron:"LEK",titel:"Lekbak leegpompen",wat:"de lekbak",set:{}},
  cg3:{bron:"CG3",titel:"Carter GS3 (C4.4) leegpompen",wat:"het carter van GS3",set:{v5:true},gs3:true},
  vrij:null,
};
let scn = "cbb", paused=false, speed=10;
const POMP_BEKEND = GEGEVENS.carterpomp_l_min>0;
const RATE = (POMP_BEKEND ? GEGEVENS.carterpomp_l_min : 20)/60;   // liter per s bij 1× (20 L/min is indicatief)

function getState(id) { if (PUMPS[id]) return PUMPS[id].on; const v=VALVES[id]; return v.type===3?v.pos:v.open; }
function setState(id,val) { if (PUMPS[id]) PUMPS[id].on=val; else if (VALVES[id].type===3) VALVES[id].pos=val; else VALVES[id].open=val; }
function bedienAfsluiter(id) { const V=VALVES[id]; if (V.type===3) V.pos = V.pos==="vsm"?"afv":"vsm"; else V.open=!V.open; }
function bedienPomp(id) { if (PUMPS[id].defect && !PUMPS[id].on) return;
  if (id==="CP" && !PUMPS.CP.on && window.BOORDNET && !BOORDNET()) return;   // black-out: geen spanning op de carterpomp
  PUMPS[id].on = !PUMPS[id].on; }
function doelStand() {
  const t=TAKEN[scn]; if (!t) return null;
  if (t.stappen) { const s = STEPS[done.indexOf(false)]; const d = s && (typeof s.doel==="function" ? s.doel() : s.doel); return d ? {...huidig(), ...d} : null; }
  return {...RUST,...t.set,CP:true};
}
function huidig() { const h = {}; for (const k in RUST) h[k] = getState(k); return h; }
function isRust() { return Object.keys(RUST).every(k=>getState(k)===RUST[k]); }
function standTxt(id,val) {
  if (VALVES[id]?.type===3) return val==="afv"?"op vuile olie":"op voorsmeren";
  if (PUMPS[id]) return val?"aan":"uit";
  return val?"open":"dicht";
}
function vNaam(id) { return VALVES[id] ? VALVES[id].naam.replace(/ – .*/,"") : PUMPS[id].naam; }

/* ---------------- stroming ---------------- */
let FLOW = {active:new Set(), src:[], lube:[], msgs:[]};
function solve() {
  const act = new Set(), msgs = [], src = [], lube = [];
  const cp = PUMPS.CP.on;
  if (cp) {
    for (const k in ROUTES) if (ROUTES[k].ok()) {
      if (k==="LEK" && TANK.LEK.lvl<=0.001) continue;
      if (TANK[k].lvl>0.001) { src.push(k); ROUTES[k].e.forEach(e=>act.add(e)); }
    }
    const votVol = TANK.VOT.lvl>=0.999;
    if (votVol && src.length) msgs.push(["alarm","Vuile-olietank is VOL en LOOPT OVER via de ontluchting! Carterpomp direct stoppen."]);
    if (src.length) act.add("p1");
    if (!votVol && !src.length) msgs.push(["alarm","Carterpomp draait zonder aanvoer (droog). Staan de juiste afsluiters open? Is de bron al leeg?"]);
    if (!votVol && TANK.LEK.lvl<=0.001 && src.length) msgs.push(["info","Lekbak is leeg. De zuigleiding staat daar open: de pomp kan lucht trekken en minder goed uit de andere leidingen zuigen (aan boord controleren)."]);
    if (VALVES.v1B.pos==="afv" && !(VALVES.v2B.open&&VALVES.v3B.open)) msgs.push(["warn","1 BB staat op vuile olie, maar "+(!VALVES.v2B.open&&!VALVES.v3B.open?"2 en 3":!VALVES.v2B.open?"2":"3")+" BB is dicht: er komt niets uit carter BB."]);
    if (src.length>1) msgs.push(["info","De pomp zuigt uit meerdere plekken tegelijk ("+src.map(s=>TANK[s].naam).join(", ")+")."]);
  }
  // voorsmeerpompen
  for (const [p,v,c,edges,pers] of [["VB","v1B","CBB",["a1","a2","a3"],"pvB"],["VS","v1S","CSB",["b1","b3","b4"],null]]) {
    if (!PUMPS[p].on) continue;
    const n = PUMPS[p].naam;
    if (VALVES[v].pos==="afv") msgs.push(["alarm",`${n} draait droog: afsluiter 1 ${p==="VB"?"BB":"SB"} staat op vuile olie.`]);
    else if (pers && !VALVES[pers].open) msgs.push(["alarm",`${n} draait tegen de dichte persafsluiter.`]);
    else if (TANK[c].lvl<0.05) msgs.push(["alarm",`${n} draait droog: het carter is leeg.`]);
    else { edges.forEach(e=>act.add(e)); lube.push(p); }
  }
  FLOW = {active:act, src, lube, msgs};
}

/* ---------------- stappenplan ---------------- */
let STEPS = [], done = [];
function buildSteps() {
  STEPS = []; done = [];
  const t = TAKEN[scn];
  if (!t) { renderSteps(); return; }
  if (t.stappen) { STEPS = t.stappen(); done = STEPS.map(()=>false); renderSteps(); return; }
  const doel = doelStand();
  const mk = MOTOR_VAN[scn];
  STEPS.push({txt:mk ? `Ruststand controleren. Hoofdmotor ${mk} gestopt, voorsmeerpompen uit.` : "Ruststand controleren. Voorsmeerpompen uit.",
              ok:()=>!PUMPS.VB.on&&!PUMPS.VS.on&&!(mk&&motorDraait(mk)), prep:1});
  if (t.gs3) STEPS.push({txt:"GS3 stoppen. Let op: GS3 voedt in de haven het boordnet. Zet eerst een andere bron bij (EMS, GENERATOREN: GS1 of GS2 starten + microgrid), anders black-out en geen spanning op de carterpomp.",
    ok:()=>!!window.GS3API && !GS3API.alive() && BOORDNET(), prep:1});
  const carter = t.bron==="CBB" || t.bron==="CSB", dop = () => window.ONDH ? ONDH[mk].vuldop : true;
  if (carter) STEPS.push({txt:`Haal de smeerolievuldop van HM ${mk} eraf (anders ontstaat vacuüm en zuigt de pomp nauwelijks).`, ok:()=>!dop(), prep:1});
  const order = ["v1B","v2B","v3B","v1S","v4B","v4S","v5"].filter(k=>doel[k]!==RUST[k]);
  for (const k of order) STEPS.push({txt:`${vNaam(k)} ${standTxt(k,doel[k])}.`, ok:()=>getState(k)===doel[k], prep:1});
  const rest = Object.keys(RUST).filter(k=>!PUMPS[k] && doel[k]===RUST[k]);
  STEPS.push({txt:"Overige afsluiters in ruststand ("+rest.map(k=>vNaam(k)+" "+standTxt(k,RUST[k])).join(", ")+").", ok:()=>rest.every(k=>getState(k)===RUST[k]), prep:1});
  STEPS.push({txt:"Carterpomp starten.", ok:()=>PUMPS.CP.on, start:1});
  STEPS.push({txt:`Bewaken tot ${t.wat} leeg is. Let op het peil in de vuile-olietank.`, ok:()=>TANK[t.bron].lvl<=0.01});
  STEPS.push({txt:"Carterpomp stoppen.", ok:()=>!PUMPS.CP.on, stop:1});
  STEPS.push({txt:"Alles terug in ruststand"+(order.length?" ("+order.map(k=>vNaam(k)+" "+standTxt(k,RUST[k])).join(", ")+")":"")+".", ok:isRust});
  if (carter) STEPS.push({txt:`Vuldop HM ${mk} er weer op.`, ok:()=>dop()});
  done = STEPS.map(()=>false);
  renderSteps();
}
function renderSteps() {
  const ol = document.getElementById("steps"); ol.innerHTML="";
  if (!STEPS.length) { ol.innerHTML='<li style="padding-left:10px">Vrij oefenen: geen stappenplan. Alle meldingen werken wel.</li>'; return; }
  STEPS.forEach((s,i)=>{
    if (s.kop) { const h=document.createElement("li"); h.className="kop"; h.textContent=s.kop; ol.appendChild(h); }
    const li=document.createElement("li"); li.textContent=s.txt; ol.appendChild(li); s.li=li;
    if (s.hand) { li.classList.add("hand"); li.title="Klik om af te vinken als je dit gedaan hebt"; li.onclick=()=>{ if (i===done.indexOf(false)) s.vink=true; }; }
  });
}
function updateSteps() {
  if (!STEPS.length) return;
  const startIdx = STEPS.findIndex(s=>s.start);
  const started = done[startIdx];
  for (let i=0;i<STEPS.length;i++) {
    const s=STEPS[i], prevOk = i===0 || done[i-1];
    if (s.prep && !started) done[i] = prevOk && s.ok();           // live tot de pomp draait
    else if (!done[i] && prevOk && s.ok()) done[i]=true;
  }
  const cur = done.indexOf(false);
  STEPS.forEach((s,i)=>{ s.li.className = (done[i]?"ok":(i===cur?"cur":"")) + (s.hand?" hand":""); });
}

/* ---------------- hints: wat moet er nog veranderen? ---------------- */
function hintTarget() {
  const t = TAKEN[scn]; if (!t) return null;
  if (t.stappen) return doelStand();
  const doel = doelStand(), si = STEPS.findIndex(s=>s.stop);
  if (done[si-1]) return {...RUST};                      // na het leegpompen: terug naar rust
  const prepOk = STEPS.every((s,i)=>!s.prep||done[i]);
  const d = {...doel}; if (!prepOk) d.CP = PUMPS.CP.on;  // eerst klaarzetten, dan pas starten
  return d;
}
function hints() {   // id → true als dit onderdeel nog anders moet
  const show = document.getElementById("showTarget").checked, tgt = hintTarget(), h = {};
  for (const id in RUST) h[id] = !!(show && tgt && getState(id)!==tgt[id]);
  return h;
}

/* ---------------- zijpaneel: meldingen en peilen ---------------- */
function renderPaneel() {
  const msgs = [...FLOW.msgs];
  for (const f of EXTRA.msgs) msgs.push(...f());
  const t = TAKEN[scn];
  if (PUMPS.CP.on && t && done[STEPS.findIndex(s=>s.start)]===false) msgs.unshift(["warn","Pomp gestart terwijl nog niet alles klaarstaat. Eerst alles klaarzetten, dan pas de pomp starten."]);
  if (TANK.VOT.lvl>=0.9 && TANK.VOT.lvl<0.999) msgs.push(["warn","Vuile-olietank bijna vol ("+Math.round(TANK.VOT.lvl*100)+" %)."]);
  if (t && TANK[t.bron].lvl<=0.01 && PUMPS.CP.on) msgs.push(["info",TANK[t.bron].naam+" is leeg. Pomp stoppen. Er is "+Math.round(ONTVANGEN)+" L naar de vuile-olietank gegaan."]);
  if (t && STEPS.length && done.every(Boolean)) msgs.push(["info","Taak klaar: "+t.titel+(t.stappen?".":". Alles staat weer in de ruststand.")]);
  if (!msgs.length) msgs.push(["info", isRust()?"Alles in ruststand.":"Geen meldingen."]);
  const mh = msgs.map(m=>`<li class="${m[0]}">${m[1]}</li>`).join("");
  const me = document.getElementById("msgs"); if (me.innerHTML!==mh) me.innerHTML = mh;
  const ph = Object.keys(TANK).map(k=>{ const T=TANK[k], l=T.lvl;
    const inhTxt = T.bekend ? `${Math.round(l*T.vol)} / ${T.vol} L` : `${Math.round(l*100)} % <span class="leeg" title="inhoud nog niet bekend">(inhoud ?)</span>`;
    return `<tr><td>${T.naam}</td><td><div class="bar"><i style="width:${Math.min(1,l)*100}%"></i></div></td><td style="text-align:right">${inhTxt}</td></tr>`; }).join("")
    + `<tr><td colspan="2">Naar vuile-olietank gepompt</td><td style="text-align:right"><b>${Math.round(ONTVANGEN)} L</b></td></tr>`
    + `<tr><td colspan="2">Carterpomp</td><td style="text-align:right">${POMP_BEKEND ? fmt(GEGEVENS.carterpomp_l_min)+" L/min" : '<span class="leeg">≈ 20 L/min (?)</span>'}</td></tr>`;
  const pe = document.getElementById("peilTab"); if (pe.innerHTML!==ph) pe.innerHTML = ph;
}

/* ---------------- lus ---------------- */
let last = performance.now();
function tick(now) {
  const dtReal = Math.min(0.25,(now-last)/1000), dt = dtReal*speed; last=now;
  solve();
  if (!paused && FLOW.src.length) {
    const per = RATE*dt/FLOW.src.length; let moved=0;
    for (const s of FLOW.src) { const T=TANK[s], dv=Math.min(per*(DEBIET[s]??1), T.lvl*T.vol); T.lvl=Math.max(0,T.lvl-dv/T.vol); moved+=dv; }
    const nv = TANK.VOT.lvl + moved/TANK.VOT.vol; if (nv > 1) { plas("VOT", (nv-1)*TANK.VOT.vol); spuit("VOT"); }
    TANK.VOT.lvl = Math.min(1, nv); ONTVANGEN += moved;
  }
  for (const f of EXTRA.tick) f(paused?0:dt, dtReal);
  updateSteps();
  VIEW.render(hints(), dtReal);
  renderPaneel();
  requestAnimationFrame(tick);
}

/* ---------------- situatie en knoppen ---------------- */
function applyState(s) { for (const k in s) setState(k,s[k]); }
function setScenario(k) {
  scn = k;
  document.querySelectorAll("#scnBtns button").forEach(b=>b.classList.toggle("on",b.dataset.scn===k));
  applyState(RUST);
  const t = TAKEN[k];
  if (t) { TANK[t.bron].lvl = 1; if (TANK.VOT.lvl>0.6) TANK.VOT.lvl=0.2; if (t.init) t.init(); }
  if (window.ONDH && MOTOR_VAN[k]) ONDH[MOTOR_VAN[k]].vuldop = true;
  ONTVANGEN = 0;
  document.getElementById("taak").innerHTML = t
    ? (t.uitleg ? t.uitleg() : `<b>Taak:</b> ${t.titel}.<br>Begint in de ruststand. Vuile olie gaat via de carterpomp naar de vuile-olietank.`)
    : "<b>Vrij oefenen:</b> bedien alles zelf. De meldingen laten zien wat er misgaat.";
  buildSteps();
}
function start() {
  document.querySelectorAll("#scnBtns button").forEach(b=>b.onclick=()=>setScenario(b.dataset.scn));
  document.getElementById("btnTarget").onclick=()=>{ const d=doelStand(); if (d) applyState(d); };
  document.getElementById("btnRust").onclick=()=>applyState(RUST);
  document.getElementById("lvFull").onclick=()=>{ for (const k of ["CBB","CSB","KBB","KSB","CG3"]) TANK[k].lvl=1; TANK.LEK.lvl=0.6; };
  document.getElementById("lvVot").onclick=()=>{ TANK.VOT.lvl=0.2; ONTVANGEN=0; };
  document.getElementById("btnPause").onclick=e=>{ paused=!paused; e.target.textContent=paused?"▶ Verder":"⏸ Pauze"; };
  document.getElementById("speed").onchange=e=>{ speed=+e.target.value; };
  setScenario("cbb");
  requestAnimationFrame(tick);
}
