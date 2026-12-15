/* =====================================================================
   GS3 LOKAAL BEDIENINGSPANEEL – DEIF-generatorregelaar in een zwarte kast
   boven de fluisterkist (naar de foto's). Gedeeld door 2D en 3D.
   Werkend: 3 schermpagina's (pijltjes), START/STOP (in MAN), AUTO/MAN,
   POWER ON/OFF, NOODSTOP, ALARM RESET. Gekoppeld aan GS3 in het EMS.
   Waarden zijn een simulatie (stilstandwaarden van de foto's).
   Bevestigd: draaikolkje = AUTOMAAT (groen ledje), ⇄ = handbediening (MAN), POWER OFF stopt GS3. Aanname: in AUTO ("REMOTE") wordt GS3 vanuit het EMS bediend, in MAN
   met de knoppen op het paneel; het sleutelschakelaartje is het slot
   van de kast (bevestigd).
   ===================================================================== */
(function () {
const D = window.GS3D = { power:true, auto:true, nood:false, latch:false, pagina:0, rpm:0, pOil:0, tCool:46, tFuel:41, tIn:45, boost:0, fuel:0,
  trip:69.227, uren:11484, last:0, melding:"", meldT:0, stil:true };
D.blok = () => TANK.CG3.lvl < 0.15 ? "carter GS3 leeg, eerst vullen (11 L)" : !D.power ? "POWER OFF" : D.nood ? "NOODSTOP ingedrukt" : D.latch ? "noodstop nog niet gereset (ALARM RESET)" : "";
const API = () => window.GS3API;
const meld = t => { D.melding = t; D.meldT = 4; };
const naar = (v, d, k) => v + (d - v) * Math.min(1, k);

EXTRA.tick.push((dt, dtReal) => {
  const a = API(); if (!a) return;
  D.meldT = Math.max(0, D.meldT - dtReal);
  if ((D.nood || !D.power) && a.aan()) { a.stop(); a.note(D.nood ? "GS3 gestopt door NOODSTOP op het lokale paneel." : "GS3 gestopt: POWER OFF op het lokale paneel."); }
  if (a.alive() && TANK.CG3.lvl < 0.15) { a.stop(); a.note("GS3 uitgevallen: LAGE OLIEDRUK (carter GS3 bijna leeg)."); meld("SHUTDOWN: LOW OIL PRESSURE"); }
  const loopt = a.alive();
  D.rpm = naar(D.rpm, loopt ? 1500 : 0, dtReal*1.5);
  const f = D.rpm / 1500;
  D.last = loopt ? 35 : 0;                                      // % belasting, indicatief
  D.pOil = naar(D.pOil, 4.2*f, dtReal*2);
  D.tCool = naar(D.tCool, loopt ? 82 : 46, dt/300);
  D.tFuel = naar(D.tFuel, loopt ? 45 : 41, dt/600);
  D.tIn = naar(D.tIn, loopt ? 52 : 45, dt/200);
  D.boost = naar(D.boost, loopt ? 0.25 + D.last/100*1.2 : 0, dtReal*2);
  D.fuel = loopt ? 3.5 + D.last/100*14 : 0;
  if (D.rpm > 300) { D.uren += dt/3600; D.trip += D.fuel*dt/3600/1000; }
});
EXTRA.msgs.push(() => {
  const r = [];
  if (API() && API().aan() && FLOW.src.includes("CG3")) r.push(["alarm", "Het carter van GS3 wordt leeggepompt terwijl GS3 draait! GS3 eerst stoppen."]);
  if (TANK.CG3.lvl < 0.15) r.push(["warn", "Carter GS3 is (bijna) leeg: GS3 kan niet starten. Vullen met 11 L (knop 'Carter GS3 vullen')."]);
  if (D.nood) r.push(["alarm", "Noodstop GS3 (lokaal paneel) is ingedrukt."]);
  else if (D.latch) r.push(["warn", "GS3: noodstop ontgrendeld, nog resetten met ALARM RESET."]);
  if (!D.power) r.push(["warn", "GS3: regelaar staat uit (POWER OFF)."]);
  if (D.power && !D.auto) r.push(["info", "GS3 staat op MAN (lokaal): het EMS kan GS3 niet automatisch starten."]);
  return r;
});

// ---------- venster ----------
const css = document.createElement("style");
css.textContent = `#g3Bg { position:fixed; inset:0; background:rgba(10,12,16,.55); display:none; align-items:center; justify-content:center; z-index:52; padding:12px; }
#g3Bg.open { display:flex; }
#g3Kast { position:relative; background:radial-gradient(circle at 30% 20%, #2a2c30, #0d0e10); border-radius:8px; width:min(620px,100%); max-height:100%; overflow:auto; padding:26px 26px 22px; box-shadow:0 20px 60px rgba(0,0,0,.6); font-family:Arial,sans-serif; }
#g3Sluit { position:absolute; right:8px; top:6px; font:13px Arial; padding:4px 9px; border-radius:6px; border:1px solid #777; background:#fff; cursor:pointer; }
#g3Kast svg { display:block; width:100%; height:auto; }
#g3Kast svg [data-k] { cursor:pointer; }
#g3Noot { color:#aaa; font-size:11px; text-align:center; margin-top:8px; }`;
document.head.appendChild(css);
const bg = document.createElement("div"); bg.id = "g3Bg";
bg.innerHTML = `<div id="g3Kast" role="dialog" aria-label="GS3 lokaal paneel"><button id="g3Sluit">✕ Sluiten</button><svg viewBox="0 0 560 620" id="g3Svg"></svg>
  <div id="g3Noot">Simulatie van het lokale DEIF-paneel van GS3 (Caterpillar C4.4). Waarden indicatief.</div></div>`;
document.body.appendChild(bg);
let open = false;
window.openGS3 = () => { open = true; bg.classList.add("open"); teken(); };
const sluit = () => { open = false; bg.classList.remove("open"); };
bg.querySelector("#g3Sluit").onclick = sluit;
bg.addEventListener("click", e => { if (e.target === bg) return sluit();
  const g = e.target.closest("[data-k]"); if (!g) return; actie(g.dataset.k); teken(); });
document.addEventListener("keydown", e => { if (e.key==="Escape" && open) sluit(); });
document.querySelectorAll("[data-gs3]").forEach(b => b.onclick = () => openGS3());

function actie(k) {
  const a = API();
  if (k==="power") { D.power = !D.power; meld(D.power ? "Regelaar aan." : "Regelaar uit."); return; }
  if (k==="nood") { D.nood = !D.nood; if (D.nood) { D.latch = true; meld("NOODSTOP"); } else meld("Noodstop ontgrendeld. Reset met ALARM RESET."); return; }
  if (k==="reset") { if (D.nood) return meld("Eerst de noodstop ontgrendelen."); D.latch = false; meld("Alarm gereset."); return; }
  if (!D.power) return;
  if (k==="up") D.pagina = (D.pagina+2)%3; else if (k==="down" || k==="ok") D.pagina = (D.pagina+1)%3;
  else if (k==="auto") { D.auto = true; meld("Modus AUTO: bediening op afstand (EMS)."); }
  else if (k==="man") { D.auto = !D.auto; meld(D.auto ? "Modus AUTO: bediening op afstand (EMS)." : "Modus MAN: bediening met de knoppen op dit paneel."); }
  else if (k==="start") { if (D.auto) return meld("AUTO: starten via het EMS. Zet eerst op MAN."); if (D.blok()) return meld("Start geblokkeerd: "+D.blok()+".");
    a.start(); a.note("GS3 lokaal gestart (DEIF-paneel)."); meld("Start…"); }
  else if (k==="stop") { if (D.auto) return meld("AUTO: stoppen via het EMS. Zet eerst op MAN."); a.stop(); a.note("GS3 lokaal gestopt (DEIF-paneel)."); meld("Stop."); }
  else if (k==="stil") { D.stil = !D.stil; meld(D.stil ? "Toeter stil." : "Toeter aan."); }
  else if (k==="sleutel") meld("Slot van de kast: hiermee maak je het kastje open (geen bedieningsfunctie).");
}
const f2 = v => v.toFixed(2), f1 = v => v.toFixed(1);
function regels(a) {
  const loopt = a.alive(), st = D.nood || D.latch ? "EMERGENCY STOP" : a.fault() ? "ENGINE ALARM" : loopt ? "ENGINE RUNNING" : a.aan() ? "ENGINE STARTING" : "ENGINE READY";
  const kop = `${st} ${D.auto ? "REMOTE" : "MANUAL"}`;
  const n = new Date(Date.now() + (window.SIMTIJD||0)*1000), p2 = x => String(x).padStart(2,"0");
  const r = (l, v) => [l, v];
  if (D.pagina===0) return [kop, r("U-Supply", f1(26.2 + (loopt?1.8:0))+"V"), r("Speed", Math.round(D.rpm)+"rpm"), r("Run absolute", Math.floor(D.uren)+"hrs"), ["",""],
    [`${n.getFullYear()}-${p2(n.getMonth()+1)}-${p2(n.getDate())}  ${p2(n.getHours())}:${p2(n.getMinutes())}:${p2(n.getSeconds())}`, ""], "1/3"];
  if (D.pagina===1) return [kop, r("P. Oil", f2(D.pOil)+"bar"), r("T. Coolant", f1(D.tCool)+"deg"), r("T. Fuel", f1(D.tFuel)+"deg"), r("LoadSpeed", Math.round(D.last)+"%"), ["",""], "2/3"];
  return [kop, r("T Intake Man", f1(D.tIn)+"deg"), r("P. Boost", f2(D.boost)+"bar"), r("Fuel Rate", f1(D.fuel)+"L/h"), r("Trip fuel", D.trip.toFixed(3)+"kL"), ["",""], "3/3"];
}
const knopC = (x, y, k, inner, r=20) => `<g data-k="${k}"><circle cx="${x}" cy="${y}" r="${r}" fill="#3a3d42" stroke="#c9ccd1" stroke-width="2"/>${inner}</g>`;
function teken() {
  if (!open) return; const a = API(); if (!a) return;
  const on = D.power, R = regels(a), loopt = a.alive(), gbGesloten = loopt && a.fed();
  const lcd = on ? R.slice(0,6).map((rg,i) => i===0 ? `<text x="150" y="${112}" font-size="13" fill="#2b3a8f" font-family="monospace" letter-spacing="1">${rg}</text>`
      : `<text x="150" y="${112+i*19}" font-size="13" fill="#2b3a8f" font-family="monospace">${rg[0]}</text><text x="378" y="${112+i*19}" font-size="13" fill="#2b3a8f" font-family="monospace" text-anchor="end">${rg[1]}</text>`).join("")
      + `<text x="380" y="222" font-size="9" fill="#2b3a8f" text-anchor="end">${R[6]}</text>` : "";
  const led = (x, y, aan, kl="#38e05a") => `<circle cx="${x}" cy="${y}" r="4" fill="${aan ? kl : "#555"}" ${aan ? `style="filter:drop-shadow(0 0 3px ${kl})"` : ""}/>`;
  bg.querySelector("#g3Svg").innerHTML = `
    <rect x="80" y="70" width="410" height="300" rx="4" fill="#5b5f66"/><rect x="88" y="78" width="394" height="284" rx="3" fill="#7d8188"/>
    <rect x="88" y="200" width="394" height="162" fill="#3f4247"/>
    <rect x="98" y="84" width="42" height="18" rx="3" fill="#ddd"/><text x="119" y="97" font-size="11" font-weight="bold" font-style="italic" fill="#555" text-anchor="middle">DEIF</text>
    <rect x="140" y="92" width="250" height="138" rx="3" fill="#3a3d42"/>
    <rect x="146" y="96" width="238" height="130" fill="${on ? "#e9ecf6" : "#6f7663"}"/>${lcd}
    ${led(112,150,on)}<text x="124" y="154" font-size="10" fill="#ccc">⏻</text>
    ${knopC(436,112,"up",`<path d="M428,116 L436,107 L444,116" stroke="#ddd" stroke-width="2.5" fill="none"/>`,15)}
    ${knopC(410,140,"up",`<path d="M414,132 L406,140 L414,148" stroke="#ddd" stroke-width="2.5" fill="none"/>`,15)}
    ${knopC(436,140,"ok",`<text x="436" y="144" font-size="10" fill="#ddd" text-anchor="middle" font-weight="bold">OK</text>`,15)}
    ${knopC(462,140,"down",`<path d="M458,132 L466,140 L458,148" stroke="#ddd" stroke-width="2.5" fill="none"/>`,15)}
    ${knopC(436,168,"down",`<path d="M428,164 L436,173 L444,164" stroke="#ddd" stroke-width="2.5" fill="none"/>`,15)}
    ${knopC(452,196,"up",`<path d="M445,196 h12 M445,196 l4,-4 M445,196 l4,4" stroke="#ddd" stroke-width="2" fill="none"/>`,12)}
    <g data-k="start"><circle cx="122" cy="245" r="17" fill="#2c2f33" stroke="${on ? "#3fe05f" : "#264"}" stroke-width="4"/><line x1="122" y1="236" x2="122" y2="254" stroke="${on ? "#3fe05f" : "#264"}" stroke-width="4"/></g>
    <g data-k="stop"><circle cx="122" cy="292" r="17" fill="#2c2f33" stroke="${on ? "#ff4a3a" : "#622"}" stroke-width="4"/><circle cx="122" cy="292" r="7" fill="none" stroke="${on ? "#ff4a3a" : "#622"}" stroke-width="4"/></g>
    <rect x="152" y="258" width="34" height="26" rx="2" fill="#4a3434" stroke="${on ? (gbGesloten ? "#3fe05f" : "#ff3030") : "#633"}" stroke-width="3"><title>Generatorschakelaar: ${gbGesloten ? "gesloten" : "open"}</title></rect>
    ${led(400,236,on && D.auto)}${knopC(420,252,"auto",`<text x="420" y="257" font-size="16" fill="#ddd" text-anchor="middle">@</text>`,16)}
    ${led(447,226,on && !D.stil,"#ffb020")}<text x="444" y="222" font-size="11" fill="#ddd">⚠</text>${knopC(460,252,"stil",`<text x="460" y="257" font-size="13" fill="#ddd" text-anchor="middle">🔇</text>`,16)}
    ${led(400,282,on && !D.auto,"#eee")}${knopC(420,298,"man",`<text x="420" y="303" font-size="15" fill="#ddd" text-anchor="middle">⇄</text>`,16)}
    ${knopC(460,298,"man",`<text x="460" y="303" font-size="13" fill="#ddd" text-anchor="middle">≡</text>`,16)}
    <text x="300" y="352" font-size="10" fill="#aaa" text-anchor="middle">${D.meldT>0 ? D.melding : (D.auto ? "AUTO · bediening via EMS" : "MAN · lokale bediening")}</text>
    <g data-k="sleutel"><rect x="22" y="218" width="40" height="64" rx="10" fill="#1a1a1a" stroke="#444"/><circle cx="42" cy="245" r="10" fill="#9a9a9a"/><rect x="40" y="236" width="4" height="18" fill="#444"/>
      <text x="42" y="274" font-size="6" fill="#bbb" text-anchor="middle">Schneider</text></g>
    <g data-k="power"><circle cx="150" cy="450" r="34" fill="#222"/><circle cx="150" cy="450" r="26" fill="${on ? "#3fe05f" : "#1f5a2a"}" stroke="#ccc" stroke-width="3" ${on ? `style="filter:drop-shadow(0 0 8px #3fe05f)"` : ""}/>
      <text x="150" y="447" font-size="9" fill="#e8fff0" text-anchor="middle">POWER</text><text x="150" y="458" font-size="9" fill="#e8fff0" text-anchor="middle">ON/OFF</text></g>
    <g data-k="nood"><circle cx="280" cy="455" r="44" fill="#f2c200"/><circle cx="280" cy="455" r="${D.nood ? 26 : 30}" fill="#d41414" stroke="#7a0909" stroke-width="3"/>
      <path d="M270,446 a12,12 0 1,0 20,0" stroke="#7a0909" stroke-width="3" fill="none"/><path d="M290,446 l-1,-6 l-5,3" stroke="#7a0909" stroke-width="2" fill="none"/></g>
    <g data-k="reset"><circle cx="410" cy="450" r="30" fill="#222"/><circle cx="410" cy="450" r="23" fill="${D.latch && !D.nood ? "#3fe05f" : "#1e7a33"}" stroke="#ccc" stroke-width="3" ${D.latch && !D.nood ? `style="filter:drop-shadow(0 0 6px #3fe05f)"` : ""}/>
      <text x="410" y="447" font-size="9" fill="#e8fff0" text-anchor="middle">ALARM</text><text x="410" y="458" font-size="9" fill="#e8fff0" text-anchor="middle">RESET</text></g>
    <rect x="40" y="520" width="190" height="86" fill="#f4f4f4"/><rect x="40" y="520" width="190" height="3" fill="#d9a514"/>
    <text x="48" y="536" font-size="7" fill="#777">Equipment :</text><text x="52" y="546" font-size="8" fill="#222">MTS Sumatra</text>
    <text x="48" y="558" font-size="7" fill="#777">Component :</text><text x="52" y="568" font-size="8" fill="#222">Engine - Diesel Generator MKA</text>
    <text x="48" y="580" font-size="7" fill="#777">Lubricant :</text><text x="52" y="590" font-size="8" fill="#222">Rimula R4 L 15W-40 (CK-4)</text>
    <rect x="190" y="560" width="32" height="32" fill="#fff" stroke="#222"/>${[0,1,2,3].map(i=>`<rect x="${193+(i%2)*15}" y="${563+Math.floor(i/2)*15}" width="10" height="10" fill="#222"/>`).join("")}`;
}
let tt = 0;
EXTRA.tick.push((dt, dtReal) => { tt += dtReal; if (tt > 0.25) { tt = 0; teken(); } });
})();
