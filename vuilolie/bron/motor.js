/* =====================================================================
   BEDIENINGSKAST HOOFDMOTOREN – gedeeld door 2D en 3D.
   Een vereenvoudigde motorsimulatie (Caterpillar C32 + keerkoppeling) en
   het aanraakscherm zoals op de foto's van de kast: meters (Home), hendel,
   motordata 1 en 2, draaiuren. Alle waarden zijn een SIMULATIE en
   indicatief; ze komen niet van de motor.
   Als de motor stilstaat toont het scherm wat de echte kast dan toont:
   J1939-waarden "niet beschikbaar" (-273 / -40 / 0).
   ===================================================================== */
(function () {
const IDLE = GEGEVENS.hm_stationair_rpm > 0 ? GEGEVENS.hm_stationair_rpm : 600;
const MAXR = GEGEVENS.hm_max_rpm > 0 ? GEGEVENS.hm_max_rpm : 1800;
const RED = GEGEVENS.kk_reductie > 0 ? GEGEVENS.kk_reductie : null;
const naar = (v, doel, k) => v + (doel - v) * Math.min(1, k);   // eerste-orde benadering

function nieuweMotor(k) {
  return { kant:k, toestand:"stop", rpm:0, crank:0, hendel:0, nood:false, noodcontrol:false,
    tOlie:22, tHT:40, tUit:31, tKK:9, pOlie:0, pKK:0, pTurbo:0, pBrandstof:0, last:0, verbruik:0,
    uren:(k==="BB"?GEGEVENS.draaiuren_bb:GEGEVENS.draaiuren_sb) || 0, m3:0, melding:"", meldingT:0, alarm:"",
    defect:false, kkDefect:false, droog:0, kkDroog:0, opgebouwd:false, koelwater:1, koud:0, filterVuil:0 };
}
const HM = window.HM = { BB:nieuweMotor("BB"), SB:nieuweMotor("SB") };
const carter = k => TANK[k==="BB"?"CBB":"CSB"].lvl, kkCarter = k => TANK[k==="BB"?"KBB":"KSB"].lvl;
const hendelStand = m => Math.abs(m.hendel) < 10 ? "N" : (m.hendel > 0 ? "V" : "A");
const stand = m => m.kkDefect ? "N" : hendelStand(m);   // kapotte keerkoppeling: schakelt niet meer in
const gas = m => stand(m)==="N" ? 0 : Math.max(0, (Math.abs(m.hendel)-30)/70);
const meld = (m, t) => { m.melding = t; m.meldingT = 4; };

function start(m) {
  if (m.defect) return meld(m, "Motor DEFECT (motorschade): start niet mogelijk. Eerst schade herstellen.");
  if (m.nood) return meld(m, "Start geblokkeerd: noodstop ingedrukt.");
  if (m.toestand !== "stop") return;
  if (stand(m) !== "N") return meld(m, "Start geblokkeerd: hendel niet in neutraal.");
  m.toestand = "start"; m.crank = 0; m.alarm = ""; meld(m, "Motor start…");
}
function stop(m, reden) { if (m.toestand==="stop") return; m.toestand = "stop"; if (reden) { m.alarm = reden; meld(m, reden); } else meld(m, "Motor gestopt."); }
function noodstop(m) { m.nood = !m.nood; if (m.nood) { stop(m, "NOODSTOP ingedrukt."); } else { meld(m, "Noodstop ontgrendeld. Reset met de groene knop."); } }
function reset(m) { if (m.nood) return meld(m, "Eerst de noodstop ontgrendelen."); m.alarm = ""; meld(m, "Alarm gereset."); }

// ---------- simulatie ----------
EXTRA.tick.push((dt, dtReal) => {
  for (const k of ["BB","SB"]) { const m = HM[k];
    m.meldingT = Math.max(0, m.meldingT - dtReal);
    const loopt = m.toestand === "loopt", cr = carter(k);
    // toerental (echte tijd, zodat het natuurlijk aanvoelt)
    if (m.toestand === "start") { m.crank += dtReal; m.rpm = Math.min(180, m.rpm + 400*dtReal);
      if (m.crank > 1.8) { m.toestand = "loopt"; m.opgebouwd = false; m.droog = 0; meld(m, "Motor loopt."); } }
    else if (loopt) { const maxR = MAXR - m.filterVuil*600 - Math.max(0, ((window.VENT||{}).T||0) - 50)*20;   // vuil gasoliefilter / te warme machinekamer: haalt het volle toerental niet
      const doel = IDLE + gas(m)*(maxR-IDLE); m.rpm += Math.sign(doel-m.rpm)*Math.min(Math.abs(doel-m.rpm), 350*dtReal); }
    else m.rpm = Math.max(0, m.rpm - 500*dtReal);
    const f = loopt ? (m.rpm-IDLE)/(MAXR-IDLE) : 0;           // 0 = stationair, 1 = vol
    m.last = loopt ? (stand(m)==="N" ? 4 : Math.round(8 + 90*f*f)) : 0;
    // oliedruk: hangt af van toerental en olie in het carter; voorsmeerpomp geeft wat druk bij stilstand
    const olieFactor = cr > 0.5 ? 1 : cr > 0.15 ? (cr-0.15)/0.35 : 0;
    const vsm = PUMPS[k==="BB"?"VB":"VS"].on && VALVES[k==="BB"?"v1B":"v1S"].pos==="vsm" && cr > 0.05;
    const pDoel = (m.rpm > 100 ? (250 + 200*Math.min(1,m.rpm/MAXR)) * olieFactor : 0) + (vsm && m.rpm < 100 ? 60 : 0);
    m.pOlie = naar(m.pOlie, pDoel, dtReal*3);
    m.pTurbo = naar(m.pTurbo, loopt ? 220*f*f : 0, dtReal*2);
    m.pBrandstof = naar(m.pBrandstof, loopt ? 550 - 260*m.filterVuil*(0.3+f) : 0, dtReal*3);
    m.verbruik = loopt ? 12 + 190*f*f : 0;                       // L/h, indicatief
    m.pKK = naar(m.pKK, loopt && stand(m)!=="N" && kkCarter(k) > 0.15 ? 20 : 0, dtReal*4);   // bar, indicatief
    // temperaturen (simulatietijd)
    m.tOlie = naar(m.tOlie, loopt ? 85 + 12*f : 22, dt/240);
    const kwTekort = Math.max(0, 0.5 - m.koelwater) * 2;         // te weinig koelwater: temperatuur loopt op
    m.tHT  = naar(m.tHT,  loopt ? 82 + 6*f + kwTekort*45*(0.4+f) : 40, dt/(kwTekort > 0 ? 60 : 200));
    if (loopt && m.tHT > 104) stop(m, `Motor ${k} gestopt: KOELWATERTEMPERATUUR TE HOOG (${Math.round(m.tHT)} °C). Koelwater bijvullen.`);
    // koude motor direct zwaar belasten: waarschuwing (opwarmen)
    m.koud = loopt && m.tHT < 60 && f > 0.45 ? m.koud + dtReal : Math.max(0, m.koud - dtReal);
    m.tUit = naar(m.tUit, loopt ? 140 + 330*f : 31, dt/40);
    m.tKK  = naar(m.tKK,  loopt && stand(m)!=="N" ? 50 + 15*f : (loopt ? 35 : 9), dt/300);
    if (m.rpm > 100) { m.uren += dt/3600; m.m3 += m.verbruik*dt/3600/1000; }
    if (m.pOlie > 150) m.opgebouwd = true;
    // gestart zonder olie: geen oliedruk, lagers lopen binnen enkele seconden vast → motorschade
    if (loopt && cr < 0.15 && !m.opgebouwd) { m.droog += dtReal; m.rpm += (Math.random()-0.5)*260; rook("mot"+k, 0.6 + m.droog/3);
      if (m.droog > 3) { m.defect = true; stop(m, `MOTORSCHADE HM ${k}: gestart zonder olie, lagers vastgelopen. Motor geblokkeerd.`); rook("mot"+k, 10); } }
    // beveiliging (simulatie): oliedruk was er, valt weg → motor valt uit (geen schade)
    else if (loopt && cr < 0.15) stop(m, `Motor ${k} gestopt: lage oliedruk (carter bijna leeg).`);
    // keerkoppeling ingeschakeld zonder olie → slipt, wordt heet, gaat kapot
    if (m.toestand==="loopt" && hendelStand(m)!=="N" && kkCarter(k) < 0.15 && !m.kkDefect) { m.kkDroog += dtReal; rook("kk"+k, 0.5 + m.kkDroog/4);
      if (m.kkDroog > 5) { m.kkDefect = true; m.alarm = `KEERKOPPELING ${k} DEFECT: ingeschakeld zonder olie, platen verbrand.`; meld(m, m.alarm); rook("kk"+k, 8); } }
    else if (!m.kkDefect) m.kkDroog = Math.max(0, m.kkDroog - dtReal);
  }
});

// ---------- meldingen in het zijpaneel ----------
EXTRA.msgs.push(() => {
  const r = [];
  for (const k of ["BB","SB"]) { const m = HM[k], cr = carter(k);
    if (m.nood) r.push(["alarm", `Noodstop HM ${k} is ingedrukt.`]);
    if (m.toestand!=="stop" && FLOW.src.includes(k==="BB"?"CBB":"CSB")) r.push(["alarm", `Het carter van HM ${k} wordt leeggepompt terwijl de motor draait! Motor eerst stoppen.`]);
    if (m.toestand!=="stop" && VALVES[k==="BB"?"v1B":"v1S"].pos==="afv") r.push(["warn", `Afsluiter 1 ${k} staat op vuile olie terwijl HM ${k} draait.`]);
    if (m.toestand==="loopt" && cr < 0.5) r.push(["alarm", `Lage oliedruk HM ${k}: het carter is ${Math.round(cr*100)} % vol.`]);
    if (m.toestand!=="stop" && FLOW.src.includes(k==="BB"?"KBB":"KSB")) r.push(["alarm", `Keerkoppeling ${k} wordt leeggepompt terwijl de motor draait!`]);
    if (m.toestand==="loopt" && stand(m)!=="N" && kkCarter(k) < 0.15) r.push(["alarm", `Lage keerkoppelingsdruk ${k}: te weinig olie in de keerkoppeling.`]);
    if (m.koud > 1) r.push(["warn", `HM ${k} is nog koud (${Math.round(m.tHT)} °C) en wordt zwaar belast. Eerst stationair laten opwarmen tot ±60 °C.`]);
    if (m.koelwater < 0.5) r.push([m.tHT > 95 ? "alarm" : "warn", `HM ${k}: koelwaterniveau te laag (expansietank ${Math.round(m.koelwater*100)} %). Bijvullen.`]);
    if (m.filterVuil > 0.3 && m.toestand==="loopt") r.push(["warn", `HM ${k}: gasoliefilter vervuild, lage brandstofdruk (${Math.round(m.pBrandstof)} kPa). Filter wisselen.`]);
    if (m.alarm && !m.nood) r.push(["warn", `HM ${k}: ${m.alarm}`]);
  }
  return r;
});

// ---------- scherm (SVG, 800 × 480) ----------
const f0 = v => Math.round(v), fx = (v,n=2) => v.toFixed(n);
function meter(cx, cy, r, val, min, max, labels, zones, eenheid, digitaal, icoon="") {
  const a0 = 225, sweep = 270, ang = v => (a0 - sweep*Math.max(0,Math.min(1,(v-min)/(max-min)))) * Math.PI/180;
  const P = (v, rr) => [cx + Math.cos(ang(v))*rr, cy - Math.sin(ang(v))*rr];
  let s = `<circle cx="${cx}" cy="${cy}" r="${r+10}" fill="url(#rand)" stroke="#8d93b8" stroke-width="2"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#wijzerplaat)" stroke="#55597a" stroke-width="1.5"/>`;
  for (const z of zones) { const [x1,y1]=P(z[0],r*0.82), [x2,y2]=P(z[1],r*0.82); const groot = (z[1]-z[0])/(max-min)*sweep > 180 ? 1 : 0;
    s += `<path d="M${x1},${y1} A${r*0.82},${r*0.82} 0 ${groot} 1 ${x2},${y2}" stroke="${z[2]}" stroke-width="${r*0.09}" fill="none"/>`; }
  const n = (labels.length-1)*5;
  for (let i=0;i<=n;i++) { const v = min + (max-min)*i/n, lang = i%5===0, [x1,y1]=P(v,r*0.88), [x2,y2]=P(v,r*(lang?0.72:0.8));
    s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#222" stroke-width="${lang?2:1}"/>`; }
  labels.forEach((l,i)=>{ const v = min + (max-min)*i/(labels.length-1), [x,y]=P(v,r*0.6);
    s += `<text x="${x}" y="${y+4}" font-size="${Math.min(r*0.17, labels.length>7 ? 13 : 99)}" text-anchor="middle" fill="#222">${l}</text>`; });
  const an = ang(val), [nx,ny] = [cx + Math.cos(an)*r*0.78, cy - Math.sin(an)*r*0.78], [bx,by] = [cx - Math.cos(an)*r*0.16, cy + Math.sin(an)*r*0.16];   // naald door het midden, staartje er recht tegenover
  s += `<line x1="${bx}" y1="${by}" x2="${nx}" y2="${ny}" stroke="#d01818" stroke-width="${r*0.045}" stroke-linecap="round"/>
    <circle cx="${cx}" cy="${cy}" r="${r*0.13}" fill="#222"/>
    <text x="${cx-r*0.45}" y="${cy+r*0.42}" font-size="${r*0.17}" fill="#333">${eenheid}</text>
    <text x="${cx}" y="${cy+r*0.72}" font-size="${r*0.27}" font-weight="bold" text-anchor="middle" fill="#222">${digitaal}</text>
    <text x="${cx+r*0.45}" y="${cy+r*0.42}" font-size="${r*0.2}" text-anchor="middle" fill="#333">${icoon}</text>`;
  return s;
}
const vak = (x, y, w, v, label, l2="") => `<rect x="${x}" y="${y}" width="${w}" height="28" fill="#e4e6ee" stroke="#9aa0b8"/>
  <text x="${x+w/2}" y="${y+21}" font-size="18" text-anchor="middle" fill="#333">${v}</text>
  <text x="${x+w/2}" y="${y+46}" font-size="14" text-anchor="middle" fill="#f2f2f2">${label}</text>${l2?`<text x="${x+w/2}" y="${y+62}" font-size="14" text-anchor="middle" fill="#f2f2f2">${l2}</text>`:""}`;
const lbl = (x, y, t, s=19, a="middle") => `<text x="${x}" y="${y}" font-size="${s}" text-anchor="${a}" fill="#f2f2f2">${t}</text>`;
const nBol = (x, y, m) => `<circle cx="${x}" cy="${y}" r="36" fill="${stand(m)==="N"?"#2f7fd8":stand(m)==="V"?"#2e9e45":"#d07a12"}"/><text x="${x}" y="${y+14}" font-size="40" text-anchor="middle" fill="#123">${stand(m)}</text>`;
const balk = (x, y, w, frac) => `<rect x="${x}" y="${y}" width="${w}" height="30" fill="#e4e6ee" stroke="#9aa0b8"/><rect x="${x+1}" y="${y+1}" width="${(w-2)*Math.max(0,Math.min(1,frac))}" height="28" fill="#3fd0d8"/>`;

function schroefRpm(m) { return RED && stand(m)!=="N" && m.toestand==="loopt" ? f0(m.rpm/RED) : (stand(m)==="N"||m.rpm===0 ? 0 : "–"); }
function j(m, v, nb) { return m.rpm > 0 || m.toestand==="start" ? v : nb; }   // J1939: niet beschikbaar bij stilstand
const PAGINAS = [
  m => { // Home: meters (indeling zoals de foto)
    return meter(205, 100, 62, m.tUit, 0, 650, [0,130,260,390,520,650], [[560,650,"#f08a1c"]], "°C", f0(m.tUit))
      + lbl(72, 160, "UITLAAT") + lbl(72, 200, "SCHROEF") + lbl(72, 220, "RPM") + lbl(140, 212, schroefRpm(m), 24)
      + meter(205, 262, 62, m.pOlie, 0, 1000, [0,200,400,600,800,1000], [[0,100,"#f08a1c"]], "kPa", f0(m.pOlie), "🛢")
      + lbl(72, 262, "MOTOR OLIE") + lbl(72, 282, "DRUK")
      + meter(400, 165, 118, m.rpm, 0, 2500, [0,250,500,750,1000,1250,1500,1750,2000,2250,2500], [[2000,2150,"#f08a1c"],[2150,2500,"#d01818"]], "", f0(m.rpm))
      + `<text x="400" y="218" font-size="15" text-anchor="middle" fill="#555">RPM</text>` + lbl(400, 318, "MOTOR TOEREN", 19)
      + meter(595, 100, 62, j(m, m.tOlie, -273), 0, 125, [0,25,50,75,100,125], [[110,125,"#f08a1c"]], "°C", f0(j(m, m.tOlie, -273)), "🛢")
      + lbl(730, 150, "MOTOR OLIE") + lbl(730, 170, "TEMP") + nBol(730, 218, m)
      + meter(595, 262, 62, m.tHT, 0, 125, [0,25,50,75,100,125], [[105,125,"#f08a1c"]], "°C", f0(m.tHT), "🌡")
      + lbl(730, 284, "KOELWATER") + lbl(730, 304, "HT TEMP")
      + vak(40, 330, 76, f0(j(m,m.pTurbo,0)), "TURBO DRUK", "J1939") + vak(160, 330, 76, f0(m.tKK), "KEERKOPP TEMP")
      + vak(280, 330, 76, f0(m.pKK), "KEERKOPP DRUK") + vak(400, 330, 76, f0(m.last), "BELASTING")
      + vak(520, 330, 76, f0(j(m,m.pBrandstof,0)), "BRANSTOF DRUK", "J1939") + vak(640, 330, 76, f0(m.verbruik), "BRANDSTOF", "VERBRUIK");
  },
  m => { // Hendel
    const ruw = Math.round(12141 + m.hendel*110), pwm = Math.round(7 + gas(m)*86);
    return lbl(560, 80, `${f0(m.rpm)}  RPM`, 32, "start") + lbl(560, 116, `${schroefRpm(m)}  RPM`, 32, "start")
      + `<text x="560" y="50" font-size="13" fill="#bbb">motor / schroef</text>`
      + vak(560, 165, 80, f0(m.pKK), "") + lbl(655, 186, "KK DRUK", 22, "start")
      + vak(560, 210, 80, f0(m.tKK), "") + lbl(655, 231, "KK TEMP", 22, "start")
      + nBol(110, 290, m)
      + lbl(250, 286, "HENDEL", 22, "end") + vak(260, 265, 90, ruw, "") + balk(365, 265, 400, ruw/24282)
      + lbl(250, 328, "PWM %", 22, "end") + vak(260, 307, 90, pwm, "") + balk(365, 307, 400, pwm/100)
      + vak(180, 350, 80, 1, "") + lbl(275, 372, "SELECTED LEVER", 22, "start") + vak(500, 350, 80, 1, "") + lbl(595, 372, "NEW LEVER", 22, "start")
      + (m.noodcontrol ? lbl(300, 80, "NOODBEDIENING ACTIEF", 22) : "");
  },
  m => { // Motordata 1
    return lbl(400, 50, "MOTORDATA", 34)
      + vak(60, 75, 90, j(m,"24.4",0), "ECM", "VOLTAGE") + vak(60, 160, 90, f0(m.last), "BELASTING")
      + vak(210, 160, 90, f0(gas(m)*100), "% PRIM", "TROTTLE") + vak(360, 160, 90, 0, "% SEC", "TROTTLE")
      + vak(60, 245, 90, f0(j(m,m.rpm,0)), "TOERENTAL", "J1939") + vak(210, 245, 90, f0(m.toestand==="loopt" ? IDLE+gas(m)*(MAXR-IDLE) : 0), "DESIRED", "TOERENTAL")
      + vak(60, 325, 90, f0(m.rpm), "TOERENTAL")
      + vak(510, 75, 90, f0(j(m, ((window.VENT||{}).T||24)+8+8*m.last/100, -40)), "LUCHTINLAAT", "TEMP J1939") + vak(660, 75, 90, f0(j(m, m.tUit+40, -273)), "TEMP VOOR", "TURBO L")
      + vak(510, 160, 90, f0(j(m,m.pTurbo,0)), "TURBO DRUK", "J1939") + vak(660, 160, 90, f0(j(m, m.tUit+35, -273)), "TEMP VOOR", "TURBO R");
  },
  m => { // Motordata 2
    return lbl(400, 50, "MOTORDATA", 34)
      + vak(170, 85, 90, f0(j(m,m.pOlie,0)), "OLIE DRUK", "J1939") + vak(420, 85, 90, f0(j(m,m.tOlie,-273)), "OLIE TEMP", "J1939")
      + vak(290, 185, 90, f0(j(m,m.pBrandstof,0)), "BRANDSTOF", "DRUK J1939") + vak(420, 185, 90, f0(j(m,38,-40)), "BRANDSTOF", "TEMP J1939")
      + vak(420, 280, 90, f0(j(m,m.tHT,-40)), "HT TEMP J1939");
  },
  m => { // Draaiuren
    const r = (y, t, v, e) => lbl(80, y, t, 22, "start") + lbl(640, y, v, 22, "end") + lbl(660, y, e, 22, "start");
    return r(120, "TOTAAL DRAAIUREN incl. stationair", Math.floor(m.uren), "H") + r(165, "TOTAAL DRAAIUREN stationair", 0, "H")
      + r(210, "TOTAAL BRANDSTOF VERBRUIK incl stationair", fx(m.m3), "M3") + r(255, "TOTAAL BRANDSTOF VERBRUIK stationair", "0.00", "M3");
  },
];
const KNOPPEN = [["EM-STOP","em"],["Start","start"],["<<","terug"],["Home","home"],[">>","verder"],["Stop","stop"]];

// ---------- kast (venster) ----------
const css = document.createElement("style");
css.textContent = `
#hmiBg { position:fixed; inset:0; background:rgba(10,12,16,.55); display:none; align-items:center; justify-content:center; z-index:50; padding:12px; }
#hmiBg.open { display:flex; }
#hmiKast { background:linear-gradient(160deg,#2a2c30,#15161a); border-radius:10px; padding:18px 22px 20px; box-shadow:0 20px 60px rgba(0,0,0,.6); width:min(940px,100%); max-height:100%; overflow:auto; color:#eee; font-family:"Times New Roman",Times,serif; position:relative; }
#hmiKast .bord { position:absolute; right:22px; top:14px; background:#f4f4f4; color:#222; font:13px Arial,sans-serif; padding:3px 10px; border-radius:2px; }
#hmiKast .waarsch { width:54px; height:48px; margin:0 auto 8px; }
#hmiScherm { background:#000; border-radius:10px; padding:16px; border:3px solid #333; }
#hmiScherm svg { display:block; width:100%; height:auto; border-radius:3px; }
#hmiFysiek { display:flex; align-items:center; justify-content:center; gap:40px; margin-top:16px; font:13px Arial,sans-serif; color:#ccc; flex-wrap:wrap; }
.fknop { width:46px; height:46px; border-radius:50%; border:4px solid #444; cursor:pointer; padding:0; }
.fknop.groen { background:radial-gradient(circle at 40% 35%,#9effb5,#1c9e3f 60%,#0d5a22); box-shadow:0 0 16px #36e36a; }
.fknop.groen.uit { background:radial-gradient(circle at 40% 35%,#6a8a72,#24432c); box-shadow:none; }
.fknop.groen.knip { animation: hmiknip .7s steps(2) infinite; }
@keyframes hmiknip { 50% { background:#24432c; box-shadow:none; } }
.noodwrap { background:#f2c200; border-radius:50%; padding:8px; display:inline-block; }
.fknop.rood { width:56px; height:56px; background:radial-gradient(circle at 40% 35%,#ff7a7a,#d41414 60%,#7a0909); border-color:#222; }
.fknop.rood.in { transform:scale(.9); box-shadow:inset 0 0 12px #000; }
#hmiHendel { display:flex; align-items:center; gap:10px; margin-top:14px; font:14px Arial,sans-serif; color:#ddd; flex-wrap:wrap; justify-content:center; }
#hmiHendel input { width:min(420px,70vw); }
#hmiHendel button, #hmiSluit { font:14px Arial,sans-serif; padding:6px 10px; border-radius:6px; border:1px solid #666; background:#333; color:#eee; cursor:pointer; }
#hmiSluit { position:absolute; left:16px; top:12px; }
#hmiNoot { font:12px Arial,sans-serif; color:#aaa; text-align:center; margin-top:10px; }
`;
document.head.appendChild(css);
const bg = document.createElement("div"); bg.id = "hmiBg";
bg.innerHTML = `<div id="hmiKast" role="dialog" aria-label="Bedieningskast">
  <button id="hmiSluit">✕ Sluiten</button><div class="bord" id="hmiBord"></div>
  <svg class="waarsch" viewBox="0 0 100 90"><path d="M50 5 L95 85 L5 85 Z" fill="#f2c200" stroke="#111" stroke-width="6" stroke-linejoin="round"/><path d="M55 25 L38 55 L52 55 L44 78 L64 45 L50 45 Z" fill="#111"/></svg>
  <div id="hmiScherm"><svg viewBox="0 0 800 480" font-family="Times New Roman, Times, serif">
    <defs><radialGradient id="wijzerplaat" cx="45%" cy="40%"><stop offset="0" stop-color="#fff"/><stop offset=".8" stop-color="#e6e6ef"/><stop offset="1" stop-color="#c9cad8"/></radialGradient>
      <radialGradient id="rand"><stop offset=".85" stop-color="#cfd2ec"/><stop offset="1" stop-color="#6c70a0"/></radialGradient>
      <linearGradient id="schermbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4f5c"/><stop offset="1" stop-color="#3a3e48"/></linearGradient>
      <linearGradient id="knopbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9dbe8"/><stop offset="1" stop-color="#8c90a8"/></linearGradient></defs>
    <rect width="800" height="480" fill="url(#schermbg)"/>
    <g id="hmiDyn"></g>
    <text id="hmiMeld" x="400" y="24" font-size="17" text-anchor="middle" fill="#ffd34d"></text>
    <g id="hmiKnoppen"></g>
  </svg></div>
  <div id="hmiFysiek">
    <div style="text-align:center"><button class="fknop groen" id="hmiGroen" title="Gereed / reset"></button><div>gereed / reset</div></div>
    <div style="text-align:center"><span class="noodwrap"><button class="fknop rood" id="hmiNood" title="Noodstop (klik = indrukken / ontgrendelen)"></button></span><div>noodstop</div></div>
  </div>
  <div id="hmiHendel"><span id="hmiHendelLbl">Hendel brug</span> <b>A</b> <input type="range" id="hmiHendelIn" min="-100" max="100" step="1" value="0"> <b>V</b> <button id="hmiN">N</button> <span id="hmiHendelTxt"></span></div>
  <div id="hmiNoot">Simulatie. De waarden zijn indicatief en komen niet van de motor.</div>
</div>`;
document.body.appendChild(bg);
const knoppenG = bg.querySelector("#hmiKnoppen");
knoppenG.innerHTML = KNOPPEN.map(([t,a],i)=>`<g data-a="${a}" style="cursor:pointer"><rect x="${22+i*105}" y="404" width="92" height="60" rx="9" fill="url(#knopbg)" stroke="#3d7bff" stroke-width="3"/><text x="${68+i*105}" y="441" font-size="19" text-anchor="middle" fill="#fff" stroke="#2b2d3a" stroke-width="3" paint-order="stroke">${t}</text></g>`).join("")
  + `<g data-a="nood" style="cursor:pointer"><rect x="690" y="404" width="92" height="60" rx="9" fill="url(#knopbg)" stroke="#3d7bff" stroke-width="3"/><text x="736" y="430" font-size="17" text-anchor="middle" fill="#fff" stroke="#2b2d3a" stroke-width="3" paint-order="stroke">NOOD</text><text x="736" y="452" font-size="17" text-anchor="middle" fill="#fff" stroke="#2b2d3a" stroke-width="3" paint-order="stroke">CONTROL</text></g>`;
let open = null, pagina = 0;
function openKast(k) { open = k; pagina = 0; bg.classList.add("open"); bg.querySelector("#hmiBord").textContent = `Bedieningskast ${k} hoofdmotor`; bg.querySelector("#hmiHendelIn").value = HM[k].hendel; tekenScherm(); }
window.openKast = openKast;
bg.addEventListener("click", e => { if (e.target === bg) { open = null; bg.classList.remove("open"); } });
bg.querySelector("#hmiSluit").onclick = () => { open = null; bg.classList.remove("open"); };
knoppenG.addEventListener("click", e => { const g = e.target.closest("[data-a]"); if (!g || !open) return; const m = HM[open], a = g.dataset.a;
  if (a==="em") { if (!m.nood) noodstop(m); } else if (a==="start") start(m); else if (a==="stop") stop(m);
  else if (a==="home") pagina = 0; else if (a==="terug") pagina = (pagina+PAGINAS.length-1)%PAGINAS.length; else if (a==="verder") pagina = (pagina+1)%PAGINAS.length;
  else if (a==="nood") { m.noodcontrol = !m.noodcontrol; meld(m, m.noodcontrol ? "Noodbediening actief: de hendel hieronder bedient de motor lokaal." : "Noodbediening uit."); }
  tekenScherm(); });
bg.querySelector("#hmiNood").onclick = () => { if (open) { noodstop(HM[open]); tekenScherm(); } };
bg.querySelector("#hmiGroen").onclick = () => { if (open) { reset(HM[open]); tekenScherm(); } };
bg.querySelector("#hmiHendelIn").oninput = e => { if (open) HM[open].hendel = +e.target.value; };
bg.querySelector("#hmiN").onclick = () => { if (open) { HM[open].hendel = 0; bg.querySelector("#hmiHendelIn").value = 0; } };
document.addEventListener("keydown", e => { if (e.key==="Escape" && open) { open = null; bg.classList.remove("open"); } });
document.querySelectorAll("[data-kast]").forEach(b => b.onclick = () => openKast(b.dataset.kast));

function tekenScherm() {
  if (!open) return; const m = HM[open];
  bg.querySelector("#hmiDyn").innerHTML = PAGINAS[pagina](m);
  bg.querySelector("#hmiMeld").textContent = m.meldingT > 0 ? m.melding : (m.alarm || "");
  bg.querySelector("#hmiMeld").setAttribute("fill", m.alarm || m.nood ? "#ff6b6b" : "#ffd34d");
  const gr = bg.querySelector("#hmiGroen"); gr.classList.toggle("knip", !!(m.alarm || m.nood));
  bg.querySelector("#hmiNood").classList.toggle("in", m.nood);
  bg.querySelector("#hmiHendelLbl").textContent = m.noodcontrol ? "Noodbediening (lokaal)" : "Hendel brug";
  bg.querySelector("#hmiHendelTxt").textContent = `${stand(m)} ${stand(m)==="N"?"":Math.round(gas(m)*100)+" %"}`;
}
let tSch = 0;
EXTRA.tick.push((dt, dtReal) => {
  tSch += dtReal; if (tSch > 0.2) { tSch = 0; tekenScherm();
    const st = document.getElementById("hmStatus");
    if (st) st.innerHTML = ["BB","SB"].map(k => { const m = HM[k]; return `HM ${k}: <b>${m.nood?"NOODSTOP":m.toestand==="loopt"?f0(m.rpm)+" rpm, "+stand(m):m.toestand==="start"?"start…":"stop"}</b>`; }).join(" · ") + (window.VENT ? ` · MK: <b style="color:${VENT.T>=55?"#c0392b":VENT.T>=45?"#b7791f":"inherit"}">${VENT.T.toFixed(0)} °C</b>` : "");
  }
});
HM.api = { start, stop, noodstop, reset, stand, gas, IDLE, MAXR };
HM.api.herstel = () => { for (const k of ["BB","SB"]) Object.assign(HM[k], {defect:false, kkDefect:false, droog:0, kkDroog:0, alarm:""}); };
})();
