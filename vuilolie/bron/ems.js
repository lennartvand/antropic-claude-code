/* =====================================================================
   EMS-SCHERM (Weintek) – gedeeld door 2D en 3D. Naar de foto's van het
   EMS-scherm aan boord. Werkend: carterpomp START/STOP (Machinekamer AS 4-5),
   vuiloliepomp (aanname: afgifte uit de vuile-olietank), alarmpagina met de
   alarmen uit de simulatie en RESET ALARM, dekverlichting (aan/uit).
   Overige pagina's en waarden zijn een weergave (voorbeeldwaarden van de
   foto's), geen simulatie.
   ===================================================================== */
(function () {
const W = 800, H = 480;
let pagina = "info", mkas = 1, open = false, vuilPomp = false, ackT = 0;
const log = [];                       // {t, tekst, actief}
const licht = {};
const klok0 = Date.now();
const nu = () => new Date(klok0 + (window.SIMTIJD||0)*1000);
const d2 = n => String(n).padStart(2,"0");
const datum = (d, sep="-") => `${d2(d.getDate())}${sep}${d2(d.getMonth()+1)}${sep}${d.getFullYear()}`;
const tijd = d => `${d2(d.getHours())}:${d2(d.getMinutes())}:${d2(d.getSeconds())}`;
EXTRA.tick.push(dt => { window.SIMTIJD = (window.SIMTIJD||0) + dt;
  if (vuilPomp) { const T = TANK.VOT, dv = Math.min(T.lvl*T.vol, 40/60*dt); T.lvl -= dv/T.vol; if (T.lvl <= 0.001) vuilPomp = false; } });

/* ---------- ventilatie machinekamer achter (EMS Machinekamer AS 5-5) ----------
   Ventilator ACHTER blaast via de inlaat boven GS3 (3 aftakkingen: BB, SB, voor). Ventilator VOOR: plaats nog onbekend.
   Temperatuurmodel is indicatief (aanname): warmte van draaiende motoren en GS3, afvoer via luchtstroom. */
const VENT = window.VENT = { T:24, buiten:18,
  voor:{on:true, rpm:600, set:600, auto:false, open:1, dicht:false}, achter:{on:true, rpm:600, set:600, auto:false, open:1, dicht:false},
  od:{on:true, rpm:1500, set:1500, heater:false} };
function ventKlik(a) { const [, k, c] = a.split(":"), f = VENT[k], max = k==="od" ? 2000 : 1000;
  if (c==="start") { if (!fed()) return; f.on = true; if (k!=="od") systems.vent = true; }
  else if (c==="stop") { f.on = false; if (k!=="od" && !VENT.voor.on && !VENT.achter.on) { ventStopped = true; systems.vent = false; } }
  else if (c==="plus") { f.auto = false; f.set = Math.min(max, f.set + 100); }
  else if (c==="min") { f.auto = false; f.set = Math.max(k==="od" ? 500 : 200, f.set - 100); }
  else if (c==="auto") f.auto = !f.auto;
  else if (c==="hAan") f.heater = true; else if (c==="hUit") f.heater = false; }
window.ventSeizoen = v => { VENT.buiten = +v; };
EXTRA.tick.push((dt, dtReal) => { const V = VENT, spanning = fed();
  for (const k of ["voor","achter","od"]) { const f = V[k];
    if (!spanning) f.on = false;                                    // drives vallen af bij black-out en starten niet vanzelf
    if (f.auto && f.on) f.set = Math.round(Math.max(300, Math.min(1000, 300 + (V.T - 28)*60))/10)*10;   // aanname: regelt op MK-temperatuur
    f.rpm += Math.sign((f.on ? f.set : 0) - f.rpm) * Math.min(Math.abs((f.on ? f.set : 0) - f.rpm), (f.on ? 120 : 80)*dtReal);
    if (k !== "od") { f.dicht = !f.on; f.open = Math.max(0, Math.min(1, f.open + (f.on ? 1 : -1)*dt/20)); } }   // luchtrooster: ±20 s open/dicht
  const g = window.GENSTAT ? GENSTAT() : {};
  let q = 3 + (g.g3 ? 12 : 0);
  for (const k of ["BB","SB"]) { const m = HM[k]; if (m.toestand === "loopt") q += 15 + 0.6*m.last; else q += Math.max(0, m.tHT - 40)*0.08; }
  const lucht = (V.voor.rpm/1000)*Math.min(1, V.voor.open*1.5) + (V.achter.rpm/1000)*Math.min(1, V.achter.open*1.5);
  const k = 0.5 + 4.5*lucht;
  V.T += (q - k*(V.T - V.buiten)) * dt / 600; });
EXTRA.msgs.push(() => { const V = VENT, r = [], hm = ["BB","SB"].filter(k=>HM[k].toestand==="loopt");
  if (V.T >= 55) r.push(["alarm", `Machinekamer temperatuur hoog: ${V.T.toFixed(0)} °C`]);
  else if (V.T >= 45) r.push(["warn", `Machinekamer wordt warm (${V.T.toFixed(0)} °C). Ventilatie bijzetten of toeren omhoog (EMS Machinekamer AS 5-5).`]);
  if (hm.length && V.voor.rpm < 50 && V.achter.rpm < 50) r.push(["warn", "Hoofdmotor draait zonder ventilatie: luchttekort en onderdruk in de machinekamer. Ventilatoren starten (EMS Machinekamer AS 5-5)."]);
  return r; });

// ---------- tekenhulpjes (EMS-stijl) ----------
const t = (x, y, s, sz=13, a="middle", kl="#fff", w="bold") => `<text x="${x}" y="${y}" font-size="${sz}" text-anchor="${a}" fill="${kl}" font-weight="${w}">${s}</text>`;
const regels = (x, y, s, sz, kl="#fff", lh) => s.split("|").map((r,i,a)=>t(x, y + (i-(a.length-1)/2)*(lh||sz*1.15) + sz*0.35, r, sz, "middle", kl)).join("");
const vak = (x, y, w, h, s, sz=11, kl="#123", bg="url(#emsLicht)") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${bg}" stroke="#2b6fd8" stroke-width="1.5"/>${regels(x+w/2, y+h/2, s, sz, kl)}`;
const knop = (x, y, w, h, s, a, sz=13, actief=false) => `<g data-a="${a}" style="cursor:pointer"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="url(#emsKnop)" stroke="${actief?"#cfe3ff":"#3a6cf0"}" stroke-width="${actief?3:2}"/>${regels(x+w/2, y+h/2, s, sz)}</g>`;
const status = (x, y, w, s, kleur) => `<rect x="${x}" y="${y}" width="${w}" height="20" rx="3" fill="${kleur||"url(#emsLicht)"}" stroke="#2b6fd8"/>${t(x+w/2, y+14, s, 10, "middle", kleur?"#fff":"#1a3a6a")}`;
function pomp(x, y, aan) { const c = aan ? "#7be04a" : "#5aa0ff";
  return `<g transform="translate(${x},${y})"><rect x="-26" y="-34" width="52" height="5" fill="#2f6ae0"/><circle r="28" fill="#2457d6"/><circle r="22" fill="#3d7cf0"/>
    ${[0,1,2,3,4,5].map(i=>`<path d="M0,0 Q${10*Math.cos(i*1.05+0.5)},${10*Math.sin(i*1.05+0.5)} ${18*Math.cos(i*1.05)},${18*Math.sin(i*1.05)}" stroke="${c}" stroke-width="5" fill="none"/>`).join("")}
    <circle r="5" fill="#1b3fa8"/><path d="M-20,22 L-30,40 L30,40 L20,22 Z" fill="#2457d6"/></g>`; }

/* ---------- GENERATOREN: black-outmodel, overgenomen uit "EMS_SCHERP_scenarios_Lennart.html"
   (Lennart van Dijkum). Bron van dat model: SI Blackout gecorrigeerd v2.pdf, revisie 1, 03-10-2026.
   Instructiemodel, geen gevalideerde PLC-logica; stappen zijn geen seconden. ---------- */
const GSN = {g1:"GS1", g2:"GS2", g3:"GS3", shaft:"Asgenerator"};
let S, exercise = null, stepIndex = 0, exLog = [], hadOutage = false, systems = {}, ventStopped = false,
    rotations = {sb:0, bb:0}, redGroups = true, redResetStage = 0, gpsOut = false, checks = {}, genMode = "vaart", infoTekst = "";
const SCEN = [
 {id:"haven",title:"Haven • stilliggend op GS3 (aanname, niet uit de instructie)",mode:"haven",page:"–",route:"Stilliggend: GS3 voedt het boordnet direct, hoofdmotoren mogen uit. Startsituatie van deze simulator; geen scenario uit SI Blackout.",steps:[]},
 {id:"vaart",title:"Vaart • normaal op asgenerator",mode:"vaart",page:"p.1",route:"Asgenerator voedt het boordnet via microgrid. Controle vóór vertrek: synchronisatie en overname AAN.",steps:[]},
 {id:"vblack",title:"Vaart • black-out → GS3 automatisch",mode:"vaart",page:"p.2",route:"Black-out → GS3 start automatisch en neemt het boordnet over.",steps:["outage","auto3"]},
 {id:"vmanual",title:"Vaart • automatische GS3-start lukt niet",mode:"vaart",page:"p.2",route:"Automatische GS3-start werkt niet → GS3 handmatig starten. Indien nodig GS1 of GS2 via microgrid.",steps:["outage","failAuto3"]},
 {id:"v3fault",title:"Vaart • GS3 storing → GS1 automatisch",mode:"vaart",page:"p.3",route:"GS3-storing rood → GS1 automatisch → boordnet via microgrid. Volledig automatische route volgens instructie.",steps:["outage","fault3","auto1","autoMicro"]},
 {id:"v13fault",title:"Vaart • GS1 en GS3 storing → GS2 handmatig",mode:"vaart",page:"p.3",route:"GS1 en GS3 in storing → GS2 handmatig starten → boordnet via microgrid. Instructie specificeert hier niet expliciet of microgrid automatisch start; in deze test apart handmatig bedienen.",steps:["outage","fault13"]},
 {id:"laden",title:"Laden • normaal op GS3",mode:"laden",page:"p.5",route:"Tijdens laden draait GS3. Rode groepen actief. De groepen zijn geen afzonderlijke boordnetbron.",steps:[]},
 {id:"lblack",title:"Laden • GS3 uitval → GS1 of GS2 + microgrid",mode:"laden",page:"p.5–6",route:"GS3 uitval → GS1 of GS2 starten + microgrid. P.5 vermeldt niet expliciet automatisch/handmatig; deze oefening volgt de handmatige herstelactie op p.6.",steps:["outage"]},
 {id:"lossen1",title:"Lossen • normaal op GS1",mode:"lossen1",page:"p.5",route:"Tijdens lossen draait GS1 of GS2. Boordnetvoeding via microgrid (p.1).",steps:[]},
 {id:"u1black",title:"Lossen • GS1 uitval → GS3 automatisch",mode:"lossen1",page:"p.5–6",route:"GS1 uitval → GS3 automatisch voor boordnet. Voor wissel van losgroep: GS2 zelf starten, vervolgens microgrid herstarten (p.5). GS3-boordnetherstel betekent niet dat ladingpompen zijn hersteld.",steps:["outage","auto3"]},
 {id:"lossen2",title:"Lossen • normaal op GS2",mode:"lossen2",page:"p.5",route:"Tijdens lossen draait GS2. Boordnetvoeding via microgrid (p.1).",steps:[]},
 {id:"u2black",title:"Lossen • GS2 uitval → andere groep handmatig",mode:"lossen2",page:"p.5–6",route:"P.5: andere groep (GS1) zelf starten, daarna microgrid herstarten. P.6 noemt daarentegen GS2 starten. Deze oefening volgt p.5; verschil blijft een open instructiepunt.",steps:["outage"]},
];
const hmBB = () => !!(window.HM && HM.BB && HM.BB.toestand === "loopt");   // asgenerator zit op de BB-hoofdmotor
const alive = g => !!S[g] && !S.fault[g] && (g !== "shaft" || hmBB());
const fed = () => alive("g3") || S.micro && (alive("g1") || alive("g2") || alive("shaft"));
function note(tx) { exLog.push(tx); infoTekst = ""; }
function loadScen(id) {
  exercise = SCEN.find(x => x.id === id) || SCEN[0]; genMode = exercise.mode;
  S = {sync:true, auto:true, micro:genMode!=="laden" && genMode!=="haven", g1:genMode==="lossen1", g2:genMode==="lossen2", g3:genMode==="laden" || genMode==="haven", shaft:genMode==="vaart", fault:{g1:false,g2:false,g3:false,shaft:false}};
  stepIndex = 0; exLog = []; checks = {}; hadOutage = false; ventStopped = false; rotations = {sb:0,bb:0}; redGroups = true; redResetStage = 0; gpsOut = false;
  systems = {vent:true,pressure:true,separator:true,trim:true,chargers:true,water:true,tresco:true,conning:true,cameras:true};
  note(exercise.route);
  if (genMode==="vaart" && window.HM && HM.BB.toestand !== "loopt" && !HM.BB.nood) {   // varen: HM BB draait (asgenerator)
    HM.BB.toestand = "loopt"; HM.BB.rpm = HM.api.IDLE; HM.BB.alarm = "";
    note(exercise.route + " · HM BB is gestart (asgenerator zit op de BB-hoofdmotor).");
  }
}
function outage() {
  hadOutage = true; gpsOut = genMode!=="vaart" && redGroups; S.micro = false;
  const running = genMode==="vaart" ? "shaft" : genMode==="laden" ? "g3" : genMode==="lossen1" ? "g1" : "g2"; S[running] = false;
  systems = {vent:false,pressure:false,separator:false,trim:false,chargers:false,water:false,tresco:false,conning:false,cameras:false};
  ventStopped = false; rotations = {sb:0,bb:0}; redResetStage = 0;
  note("Black-out: "+GSN[running]+" uitgevallen. Verwachte alarmen: ladingpompen, gasolieseparator, ventilatie, overdruk (p.2). Overige bronnen niet stilzwijgend gestopt.");
}
function volgendeStap() {
  if (!exercise) return;
  if (stepIndex >= exercise.steps.length) return note("Scenario-stappen doorlopen. Bedien de aangegeven handmatige starts en herstelacties; dit is geen installatiegoedkeuring.");
  const a = exercise.steps[stepIndex++];
  if (a==="outage") outage();
  if (a==="fault3") { S.fault.g3 = true; S.g3 = false; note("GS3 in storing: icoon rood (p.3)."); }
  if (a==="fault13") { S.fault.g3 = S.fault.g1 = true; S.g3 = S.g1 = false; note("GS1 en GS3 in storing. Bedien START GS2; voeding via microgrid (p.3)."); }
  if (a==="auto3") { if (!S.auto||!S.sync) note("Automatische aanvraag niet uitgevoerd: vertrekvoorwaarden AAN ontbreken (modelaanname; p.1 geeft controle, geen volledige interlocklogica).");
    else if (S.fault.g3) note("GS3-start geblokkeerd door storing; vervolgroute niet gespecificeerd voor deze bedrijfsmodus.");
    else { S.g3 = true; note("GS3 automatisch gestart; neemt boordnet over (p.2 of p.5–6)."); } }
  if (a==="failAuto3") note("Automatische GS3-start mislukt (oefensituatie). GS3 is niet als blijvende storing gemarkeerd; START GS3 handmatig (p.2).");
  if (a==="auto1") { if (S.auto&&S.sync&&!S.fault.g1) { S.g1 = true; note("GS1 automatisch gestart (p.3). Microgrid-overname volgt in volgende stap; stappen zijn geen seconden."); } else note("Automatische GS1-start niet uitgevoerd; voorwaarden/storing controleren."); }
  if (a==="autoMicro") { if (S.auto&&S.sync&&alive("g1")) { S.micro = true; note("Microgrid automatisch bijgenomen; GS1 voedt boordnet (p.3)."); } else note("Microgrid-overname niet uitgevoerd; GS1 niet beschikbaar of vertrekvoorwaarden ontbreken."); }
}
function genStart(g) { if (g==="g3" && window.GS3D && GS3D.blok()) { infoTekst = "GS3: start geblokkeerd op het lokale DEIF-paneel ("+GS3D.blok()+")."; return; }
 if (g==="shaft" && !hmBB()) { infoTekst = "Asgenerator: start niet mogelijk, HM BB draait niet (asgenerator zit op de BB-hoofdmotor)."; return; }
  if (S.fault[g]) { infoTekst = GSN[g]+": start geblokkeerd, gesimuleerde storing. Herstel via ‘Storingen’."; return; }
  S[g] = true; note(GSN[g]+" handmatig gestart. "+(g==="g3" ? "Directe boordnetbron (p.1)." : "Voor boordnetvoeding is microgrid nodig (p.1).")); }
function genStop(g) { S[g] = false; note(GSN[g]+" gestopt (oefenbediening)."); }
function microStart() { if (!["g1","g2","shaft"].some(alive)) { infoTekst = "Microgrid: geen beschikbare bron GS1, GS2 of asgenerator. Microgrid is geen zelfstandige energiebron (p.1)."; return; }
  S.micro = true; note("Microgrid handmatig gestart/herstart."); }
function repair(k) {
  if (!fed() && k!=="gps" && k!=="ventStop") return note("Herstelactie niet geregistreerd: eerst boordnetvoeding herstellen (modelvoorwaarde, geen gevalideerde beveiliging).");
  if (k==="ventStop") { ventStopped = true; systems.vent = false; VENT.voor.on = VENT.achter.on = false; note("Ventilatie STOP geregistreerd (p.6)."); }
  else if (k==="vent") { if (!ventStopped) return note("Ventilatie eerst stoppen en dan starten: kleppen sluiten bij black-out (p.6)."); systems.vent = true; VENT.voor.on = VENT.achter.on = true; note("Ventilatie START / automaat geregistreerd (p.4,6)."); }
  else if (k==="redOff") { redGroups = false; redResetStage = 1; note("Rode groepen UIT. P.6: laden uit/in, lossen in/uit; eindstand bij lossen is onduidelijk."); }
  else if (k==="redOn") { redGroups = true; redResetStage = 2; note("Rode groepen ACTIEF (p.5). Niet automatisch gelijkgesteld aan herstel ladingpompen."); }
  else if (k==="gps") { checks.gps = true; note("GPS-kompascontrole geregistreerd. Exacte herstartbediening niet beschreven; GPS-uitval wordt niet fictief gewist."); }
  else if (k==="sb"||k==="bb") { rotations[k] = Math.min(3, rotations[k]+1); note("Camera "+k.toUpperCase()+" rotatie "+rotations[k]+"/3 (p.4)."); }
  else { systems[k] = true; note("Herstelactie geregistreerd: "+k+(k==="chargers" ? " • beide noodaccu-laders gelijktijdig (p.4)." : ".")); }
}
function herstelRijen() {
  const r = [["Ventilatie eerst STOP","ventStop",ventStopped],["Ventilatie START / automaat","vent",systems.vent],["Overdruk handmatig AAN","pressure",systems.pressure],["Gasolieseparator AUTOMAAT","separator",systems.separator],["Trimpomp voorschip AUTOMAAT","trim",systems.trim],["Beide noodaccu-laders gelijktijdig bijzetten","chargers",systems.chargers]];
  if (genMode!=="vaart") r.push(["Rode groepen UIT (p.6)","redOff",redResetStage>0],["Rode groepen ACTIEF (p.5; eindstand lossen p.6 onduidelijk)","redOn",redGroups&&redResetStage===2],["GPS-kompas controleren; herstartactie ontbreekt","gps",checks.gps]);
  r.push(["Camera SB rotatie "+rotations.sb+"/3 (alleen indien gedraaid)","sb",rotations.sb===3],["Camera BB rotatie "+rotations.bb+"/3 (alleen indien gedraaid)","bb",rotations.bb===3]);
  return r;
}
EXTRA.tick.push(() => { if (S && hadOutage && fed()) { systems.water = systems.cameras = systems.tresco = true; } });
EXTRA.msgs.push(() => { if (!S) return []; const r = [];
  if (!fed()) r.push(["alarm", "Black-out: geen boordnetbron (EMS, generatoren)."]);
  for (const g of ["g1","g2","g3"]) if (S.fault[g]) r.push(["alarm", "Storing "+GSN[g]+" (EMS, generatoren)."]);
  return r; });
loadScen("haven");
window.BOORDNET = () => !S || fed();   // false = black-out: alleen noodverlichting; carterpomp en vuiloliepomp zonder spanning
EXTRA.tick.push(() => { if (!S || fed()) return;
  if (PUMPS.CP.on) { PUMPS.CP.on = false; note("Black-out: carterpomp valt uit (geen spanning)."); }
  if (vuilPomp) { vuilPomp = false; note("Black-out: vuiloliepomp valt uit (geen spanning)."); } });
EXTRA.msgs.push(() => (!S || fed()) ? [] : [["warn", "Black-out: alleen noodverlichting. Op de accu's werken nog: EMS-paneel, bedieningskasten hoofdmotoren, voorsmeerpompen. Carterpomp en vuiloliepomp hebben geen spanning."]]);
window.GS3API = { start:()=>genStart("g3"), stop:()=>genStop("g3"), alive:()=>alive("g3"), fault:()=>!!S.fault.g3, aan:()=>!!S.g3, fed:()=>fed(), note };
window.GENSTAT = () => ({g3: alive("g3"), storing3: !!S.fault.g3});   // voor de 3D-weergave van GS3
// HM BB stopt terwijl de asgenerator het boordnet voedt → black-out, daarna automatische GS3-overname (p.2)
let shaftWas = false;
EXTRA.tick.push(() => { if (!S) return; const nu = !!S.shaft && !S.fault.shaft && S.micro && hmBB();
  if (shaftWas && !nu && S.shaft && !hmBB()) {
    const zonder = !(alive("g3") || S.micro && (alive("g1") || alive("g2")));
    if (zonder) { hadOutage = true; systems = {vent:false,pressure:false,separator:false,trim:false,chargers:false,water:false,tresco:false,conning:false,cameras:false}; ventStopped = false;
      note("HM BB gestopt: asgenerator valt weg → black-out (p.2).");
      if (S.auto && S.sync && !S.fault.g3) { S.g3 = true; note("GS3 automatisch gestart; neemt boordnet over (p.2)."); } } }
  shaftWas = nu; });
const GROEN = "#6be04a", ZWART = "#0b0f16";
function genPagina() {
  const col = i => 8 + i*79, W2 = 72, cx = i => col(i) + W2/2;
  const lijn = (d, aan) => `<path d="${d}" stroke="${aan ? GROEN : ZWART}" stroke-width="4" fill="none"/>`;
  const brk = (i, dicht) => { const x = cx(i); return `<path d="M${x},62 V80 ${dicht ? `V100` : `M${x-9},84 L${x},100`} V108" stroke="${dicht ? GROEN : "#9fb3d9"}" stroke-width="4" fill="none"/>`
    + `<path d="M${x-8},80 H${x+8}" stroke="${dicht ? GROEN : "#9fb3d9"}" stroke-width="3"/>`; };
  const st = (i, y, s, kl) => status(col(i), y, W2, s, kl);
  const bad = "#d93030", ok = "#4cb82f";
  let s = lijn(`M${cx(0)},62 H${cx(5)}`, fed() && S.sync) + lijn(`M${cx(6)},62 H${cx(9)}`, fed())
    + vak(cx(2)-36, 18, 72, 34, "BOORDNET|VOOR|SCHIP", 8) + vak(cx(5)-36, 18, 72, 34, "BOORDNET|ACHTER|SCHIP", 8)
    + brk(0, false) + brk(4, alive("g3")) + brk(5, S.micro && fed()) + brk(6, alive("shaft") && S.micro) + brk(7, alive("g1") && S.micro) + brk(8, alive("g2") && S.micro) + brk(9, fed());
  // walvoeding
  s += vak(col(0), 110, W2, 32, "WAL|VOEDING", 9) + ["VS","PILOT","AS","PILOT","STORING","SPANNING","ST.ACCU 1","28.3  V","ST.ACCU 2","27.1  V"].map((x,j)=>st(0, 148+j*23, x)).join("");
  // info wal / overname
  s += st(1, 110, "0   V") + st(1, 134, "0.0  Hz") + knop(col(1), 158, W2, 46, "INFO|WAL", "gen:info:wal", 10)
    + vak(col(1), 210, W2, 40, "GENERATOR|OVERNAME|BIJ UITVAL", 8) + st(1, 255, "BEDRIJF", S.auto ? ok : null)
    + knop(col(1), 280, W2, 50, "AAN", "gen:auto:1", 13, S.auto) + knop(col(1), 335, W2, 50, "UIT", "gen:auto:0", 13, !S.auto);
  // info generator / synchronisatie
  s += st(2, 110, "0   V") + st(2, 134, "0.0  Hz") + knop(col(2), 158, W2, 46, "INFO|GENERATOR", "gen:info:gen", 10)
    + vak(col(2), 210, W2, 40, "SYNCHRO|NISATIE", 9) + st(2, 255, "BEDRIJF", S.sync ? ok : null)
    + knop(col(2), 280, W2, 50, "AAN", "gen:sync:1", 13, S.sync) + knop(col(2), 335, W2, 50, "UIT", "gen:sync:0", 13, !S.sync);
  // info microgrid / accu's
  const mg = S.micro && fed();
  s += st(3, 110, mg ? "232   V" : "0   V") + st(3, 134, mg ? "49.9  Hz" : "0.0  Hz") + knop(col(3), 158, W2, 46, "INFO|MICROGRID", "gen:info:micro", 10)
    + st(3, 290, "LICHTACCU") + st(3, 314, "27.8   V") + st(3, 340, "NOODACCU") + st(3, 364, "26.8   V");
  // bronnen
  const bron = (i, g, naam, u1, u2, r3, r4) => vak(col(i), 110, W2, 34, naam, 9) + st(i, 150, u1) + st(i, 174, u2) + r3 + r4
    + st(i, 246, "BEDRIJF", (g==="micro" ? mg : alive(g)) ? ok : null)
    + knop(col(i), 272, W2, 54, "START", "gen:start:"+g, 13, g==="micro" ? mg : alive(g)) + knop(col(i), 332, W2, 54, "STOP", "gen:stop:"+g, 13);
  s += bron(4, "g3", "GENERATOR|3", (window.GS3D ? Math.floor(GS3D.uren) : 11484)+"  HR", (window.GS3D ? Math.floor(GS3D.uren) : 11484)+"  HR", "", st(4, 222, "STORING", S.fault.g3 ? bad : null))
    + bron(5, "micro", "MICROGRID", "2206  HR", "2206  HR", st(5, 198, "READY", ["g1","g2","shaft"].some(alive) ? ok : null), st(5, 222, "STORING"))
    + bron(6, "shaft", "AS|GENERATOR", hmBB() ? "HM BEDRIJF" : "HM STOP", "VOORLADEN", st(6, 198, "READY", !S.fault.shaft && hmBB() ? ok : null), st(6, 222, "STORING", S.fault.shaft ? bad : null))
    + bron(7, "g1", "GENERATOR|1", "921  HR", "921  HR", st(7, 198, "COMAP IGNT", S.fault.g1 ? bad : null), st(7, 222, "COMAP DCU", S.fault.g1 ? bad : null))
    + bron(8, "g2", "GENERATOR|2", "899  HR", "899  HR", st(8, 198, "COMAP IGNT", S.fault.g2 ? bad : null), st(8, 222, "COMAP DCU", S.fault.g2 ? bad : null));
  s += vak(col(9), 110, W2, 34, "BOEG|SCHROEF", 9) + ["GEVRAAGD","READY","0  RPM","0  kW"].map((x,j)=>st(9, 150+j*24, x)).join("") + st(9, 246, "BEDRIJF")
    + knop(col(9), 272, W2, 54, "KEUZE|GEN 1", "gen:info:boeg", 10) + knop(col(9), 332, W2, 54, "KEUZE|GEN 2", "gen:info:boeg", 10);
  if (!fed()) s += `<rect x="500" y="22" width="270" height="26" rx="4" fill="#d93030"/>` + t(635, 40, "BLACK-OUT · GEEN BOORDNETBRON", 13);
  return s;
}
const GEN_INFO = { wal:"Walvoeding: geen bediening van walvoeding beschreven in de black-outinstructie.",
  gen:"De asgenerator zit op de BB-hoofdmotor en levert alleen als HM BB draait. Tijdens de vaart voedt de asgenerator het boordnet via microgrid. GS3: 64,4 kVA, machinekamer achter, kan het boordnet zonder microgrid voeden. GS1 en GS2: 425 kVA, machinekamer voor, boordnetvoeding via microgrid. Bij GS1 én GS3 in storing: GS2 handmatig starten via microgrid.",
  micro:"Microgrid is geen zelfstandige energiebron (p.1). Hij heeft GS1, GS2 of de asgenerator nodig.",
  boeg:"Boegschroef: de instructie vermeldt beperkt starten tijdens een black-out, maar beschrijft geen volledige bronselectielogica. Deze wordt niet verzonnen." };
function genKlik(a) {
  const [, w, g] = a.split(":");
  if (w==="start") g==="micro" ? microStart() : genStart(g);
  else if (w==="stop") { if (g==="micro") { S.micro = false; note("Microgrid gestopt."); } else genStop(g); }
  else if (w==="sync") { S.sync = g==="1"; note("Synchronisatie "+(S.sync?"AAN":"UIT")+"."); }
  else if (w==="auto") { S.auto = g==="1"; note("Generatorovername bij uitval "+(S.auto?"AAN":"UIT")+"."); }
  else if (w==="info") infoTekst = GEN_INFO[g];
}
function genScenario() {   // oefenbalk onder het scherm (alleen op het tabblad GENERATOREN)
  const src = fed() ? "boordnetbron beschikbaar" : "GEEN boordnetbron";
  return `<div class="gsRij"><b>SIMULATIE</b><select id="gsKeuze">${SCEN.map(x=>`<option value="${x.id}" ${exercise&&exercise.id===x.id?"selected":""}>${x.title}</option>`).join("")}</select>
    <button data-g="laad">Scenario laden</button><button data-g="stap">Volgende stap</button><button data-g="herstel">Herstelchecklist</button><button data-g="storing">Storingen</button><button data-g="open">Open punten</button></div>
    <div class="gsCap">${exercise.title} | ${exercise.page} | Stap ${stepIndex}/${exercise.steps.length} | <b style="color:${fed()?"#1d7a2c":"#c4161c"}">${src}</b><br>${infoTekst || exLog.at(-1) || exercise.route}</div>
    <div id="gsExtra">${gsExtraHtml()}</div>
    <div class="gsCredit">Generatormodel: Lennart van Dijkum · bron SI Blackout gecorrigeerd v2.pdf, rev. 1 · instructiemodel, geen gevalideerde PLC-logica</div>`;
}
let gsExtra = "";
function gsActie(k) {
  if (k==="laad") { loadScen(document.getElementById("gsKeuze").value); gsExtra = ""; }
  else if (k==="stap") volgendeStap();
  else if (k==="herstel") gsExtra = "herstel";
  else if (k==="storing") gsExtra = "storing";
  else if (k==="open") gsExtra = "open";
  else if (k.startsWith("rep:")) repair(k.slice(4));
  else if (k.startsWith("f:")) { const g = k.slice(2); S.fault[g] = true; S[g] = false; note(GSN[g]+" in storing. Dit is een losse testinjectie; kies een instructiescenario voor de beschreven automatische volgorde."); }
  else if (k.startsWith("h:")) { const g = k.slice(2); S.fault[g] = false; note("Storing hersteld: "+GSN[g]); }
}
function gsExtraHtml() {
  if (gsExtra==="herstel") return `<div class="gsLijst"><i>Herstel na black-out (p.4–6). Bediening buiten het EMS wordt hier geregistreerd. Ventilatie, overdruk, separator, trimpomp en noodaccu-laders starten niet automatisch.</i>`
    + herstelRijen().map(([tx,k,ok])=>`<button data-g="rep:${k}">${ok?"✓":"○"} ${tx}</button>`).join("")
    + `<i>Automatisch volgens p.4: drinkwaterpomp, vuilwaterpomp, regenwaterpomp, Tresco en camera’s. GPS-uitval in dit scenario: ${gpsOut?"JA (laden/lossen met rode groepen actief)":"NEE"}.</i></div>`;
  if (gsExtra==="storing") return `<div class="gsLijst">` + ["g1","g2","g3"].map(g=>`<button data-g="f:${g}">Storing ${GSN[g]}</button><button data-g="h:${g}">Storing ${GSN[g]} herstellen</button>`).join("") + `</div>`;
  if (gsExtra==="open") return `<div class="gsLijst"><i>Laden p.5 noemt niet expliciet automatisch/handmatig; oefening volgt handmatig p.6. Lossen op GS2: p.5 zegt andere groep, p.6 zegt GS2; oefening volgt p.5. Rode groepen p.6: uit/in versus in/uit; eindstand bij lossen ontbreekt. GPS-herstartactie ontbreekt. Geen startaantal boegschroef, accuduur, schakelvertraging of synchronisatiebeveiligingen verzonnen.<br>
    Modelkeuzes: groene voorschiplijn vereist synchronisatie; automatische aanvragen vereisen overname en synchronisatie AAN (afgeleid uit vertrekcontrole p.1); microgrid bij GS2-terugval apart handmatig; stappen zijn geen seconden.<br>
    Tijdens black-out (instructie): roerwerk en hoofdmotoren blijven werken, boegschroef beperkt starten; blauwbord en stuurhuis/achtermast omhoog werken niet; tank-/manifoldactuators, veiligheidssystemen en alarmeringen blijven operationeel.</i></div>`;
  return "";
}

// ---------- pagina's ----------
const MKAS = {
  1: () => { // tanks (voorbeeldwaarden van de foto)
    const tanks = [["BALLAST|MK AS BB",1,"100 %"],["BALLAST|MK AS SB",1,"100 %"],["GASOLIE|BB AS",0.43,"4.3 M³"],["GASOLIE|SB AS",0.33,"6.6 M³"],["UREUM|AS",0.4,"2.0 M³"],["DRINK|WATER|AS",0.97,"9.8 M³"],["ZWART|WATER|AS",0.37,"1.6 M³"]];
    return tanks.map(([n,f,v],i)=>{ const x = 40+i*106;
      return vak(x, 70, 80, 44, n, 10) + `<rect x="${x}" y="125" width="80" height="235" rx="4" fill="#8fc4f5" stroke="#2b6fd8" stroke-width="2"/>
        <rect x="${x+10}" y="140" width="22" height="190" fill="#b9a8e6"/><rect x="${x+10}" y="${140+190*(1-f)}" width="22" height="${190*f}" fill="#1f2fd8"/>
        ${[0,25,50,75,100].map(p=>`<line x1="${x+34}" x2="${x+42}" y1="${330-1.9*p}" y2="${330-1.9*p}" stroke="#123"/>`+t(x+58,334-1.9*p,p,9,"middle","#123","normal")).join("")}
        ${t(x+40, 352, v, 15, "middle", "#123")}`; }).join("") + t(400, 380, "voorbeeldwaarden (foto)", 11, "middle", "#9fb3d9", "normal");
  },
  2: () => vak(40,60,90,50,"BALLAST|PRIMING|POMP",10) + pomp(85,150,false) + status(48,195,74,"KLEP") + status(48,220,74,"DRUK")
     + vak(165,60,190,38,"BALLAST|POMP",11) + pomp(205,150,false) + status(255,125,95,"READY","#4cb82f") + status(255,150,95,"0  RPM") + status(255,175,95,"1000  RPM")
     + knop(160,205,85,70,"START","x") + knop(255,205,85,70,"RPM|PLUS","x") + knop(160,285,85,70,"STOP","x") + knop(255,285,85,70,"RPM|MIN","x")
     + vak(375,60,90,50,"BRANDBLUS|DEKWAS|POMP",10) + pomp(420,150,false) + knop(378,205,85,70,"START","x") + knop(378,285,85,70,"STOP","x")
     + vak(490,60,90,50,"HYDROFOOR|1",10) + pomp(535,150,true) + knop(492,205,85,70,"START","x") + knop(492,285,85,70,"STOP","x")
     + vak(610,60,170,38,"VUILWATER|POMP",11) + pomp(645,150,false) + status(690,130,85,"ALARM") + status(690,160,85,"NIVEAU")
     + knop(605,205,85,70,"START","x") + knop(697,205,85,70,"HAND","x") + knop(605,285,85,70,"STOP","x") + knop(697,285,85,70,"AUTO","x"),
  3: () => vak(30,60,180,48,"AFVOER|POMP",11) + pomp(75,150,false) + status(120,130,85,"ALARM") + status(120,160,85,"NIVEAU")
     + knop(30,205,85,70,"START","x") + knop(122,205,85,70,"HAND","x") + knop(30,285,85,70,"STOP","x") + knop(122,285,85,70,"AUTO","x")
     + vak(235,60,180,48,"KOELWATER|POMP DRIVES",11) + pomp(275,150,true) + status(320,125,90,"39  °C") + status(320,150,90,"0.6  BAR") + status(320,185,90,"HEATER")
     + knop(235,205,85,70,"START","x") + knop(235,285,85,70,"STOP","x")
     + vak(440,60,170,48,"SMEEROLIE|POMP",11) + pomp(480,150,false) + knop(440,205,80,70,"START","x") + knop(528,205,80,70,"LOOPTIJD|20  MIN","x",11) + knop(440,285,80,70,"STOP","x")
     + vak(630,60,160,48,"SEPARATOR",11) + pomp(690,150,false) + status(725,120,65,"HOOGNIVO") + status(725,145,65,"LAAGNIVO") + status(725,170,65,"ZEER LAAG")
     + knop(630,205,50,70,"AAN","x",11) + knop(685,205,50,70,"START","x",11) + knop(740,205,50,70,"AUTO","x",11) + knop(630,285,50,70,"UIT","x",11) + knop(685,285,50,70,"STOP","x",11),
  4: () => vak(30,60,180,48,"TRIMPOMP",11) + pomp(75,150,false) + status(120,115,85,"VS") + status(120,140,85,"BB AS") + status(120,165,85,"SB AS")
     + knop(30,205,85,70,"START","x") + knop(122,205,85,70,"OVERBRUG|30  MIN","x",11) + knop(30,285,85,70,"STOP","x") + knop(122,285,85,70,"LOOPTIJD|30  MIN","x",11)
     + vak(260,65,90,44,"CARTER|POMP",11) + pomp(305,150,PUMPS.CP.on) + knop(262,205,85,70,"START","cpStart",13,PUMPS.CP.on) + knop(262,285,85,70,"STOP","cpStop")
     + vak(395,65,90,44,"VUILOLIE|POMP",11) + pomp(440,150,vuilPomp) + knop(397,205,85,70,"START","vpStart",13,vuilPomp) + knop(397,285,85,70,"STOP","vpStop")
     + vak(530,65,90,50,"HYDRAULIEK|POMP|STUURHUIS",10) + pomp(575,150,false)
     + vak(660,65,90,44,"VETSMEER|POMP",11) + pomp(705,150,false),
  5: () => { const V = VENT, kl = V.T >= 55 ? "#e0402a" : V.T >= 45 ? "#d9a21b" : "#4cb82f";
    const rst = r => r.open >= 1 ? ["OPEN","#4cb82f"] : r.open <= 0 ? ["DICHT",null] : [r.dicht ? "SLUITEN" : "OPENEN","#c8c42a"];
    return [["voor","MACHINEKAMER|VENTILATOR VOOR",20,"LUCHT|ROOSTER|VOOR"],["achter","MACHINEKAMER|VENTILATOR ACHTER",275,"LUCHT|ROOSTER|ACHTER"],["od","OVERDRUK|VENTILATOR   VERWARMING",530,"VERWARMING"]].map(([k,n,x,z])=>{ const f = V[k], od = k==="od";
       const [rs, rk] = od ? (f.heater ? ["AAN","#4cb82f"] : ["UIT",null]) : rst(f);
       return vak(x,60,240,48,n,11) + pomp(x+38,150,f.rpm > 30) + status(x+85,118,75, !fed() ? "GEEN SPANNING" : f.on ? "BEDRIJF" : "READY", !fed() ? "#c0392b" : "#4cb82f")
       + status(x+85,143,75,`${Math.round(f.rpm)}  RPM`) + status(x+85,168,75,`${f.set}  RPM`)
       + vak(x+165,125,72,55,z,9) + status(x+165,185,72,rs,rk)
       + knop(x,215,75,65,od?"AAN":"START","v:"+k+":start",13,f.on) + knop(x+82,215,75,65,"RPM|PLUS","v:"+k+":plus") + knop(x,288,75,65,od?"UIT":"STOP","v:"+k+":stop") + knop(x+82,288,75,65,"RPM|MIN","v:"+k+":min")
       + (od ? knop(x+165,215,72,65,"AAN","v:od:hAan",13,f.heater)+knop(x+165,288,72,65,"UIT","v:od:hUit") : knop(x+165,288,72,65,"AUTO","v:"+k+":auto",13,f.auto)); }).join("")
     + `<rect x="20" y="360" width="500" height="24" rx="3" fill="${kl}" stroke="#2b6fd8"/>` + t(270,377,`TEMPERATUUR MACHINEKAMER AS   ${V.T.toFixed(1)} °C`,13)
     + `<rect x="530" y="360" width="240" height="24" rx="3" fill="url(#emsLicht)" stroke="#2b6fd8"/>` + t(650,377,`BUITENLUCHT   ${V.buiten} °C`,13,"middle","#123"); },
};
const DEKL = { voor:[["LED|STRALER|MAST SB","LEDSTRALER|TRUNKDEK|SB","TL|TRUNKDEK|SB"],["LED'S|DEK","PL|MACHINE|KAMER"],["LED|STRALER|MAST BB","LEDSTRALER|TRUNKDEK|BB","TL|TRUNKDEK|BB"]],
  achter:[["LED|STRALER|STUURHUIS|SB","LED'S|DEUR","LED'S|INGANG|MACHINE|KAMER","LED'S|DEK","LED|STRALER|ACHTERDEK|SB"],[null,"TL|KOLOM",null,"LED|STRALER|MAST","TL|VLEUGEL"],["LED|STRALER|STUURHUIS|BB","LED'S|ONDER|STUURHUIS","PL|WONING",null,"LED|STRALER|ACHTERDEK|BB"]] };
const lknop = (x,y,n,w=78) => n ? `<g data-a="licht" data-n="${n}" style="cursor:pointer"><rect x="${x}" y="${y}" width="${w}" height="62" rx="3" fill="${licht[n]?"#3fbf3a":"url(#emsKnop)"}" stroke="#3a6cf0" stroke-width="2"/>${regels(x+w/2,y+31,n,w<70?8:9)}</g>` : "";
const PAG = {
  info: () => t(400,72,"Plc software : Omron Sysmac Studio V1.59",14,"middle","#fff","normal") + t(400,90,"HMI software: Weintek EasyBuilder Pro V6.09.02",14,"middle","#fff","normal")
     + `<rect x="85" y="68" width="60" height="12" fill="#c8102e"/><rect x="85" y="80" width="60" height="12" fill="#fff"/><rect x="85" y="92" width="60" height="12" fill="#21468b"/>`
     + t(30,125,"HOOGTE MAST:   6.27  M",13,"start") + t(770,130,"HOOGTE MAST:   7.00  M",13,"end")
     + `<path d="M25,175 L60,160 L740,160 L775,170 L770,205 L700,212 L60,212 L35,205 Z" fill="none" stroke="#c9d6ff" stroke-width="2"/>
        <path d="M80,160 L80,135 M75,135 L95,135 M640,160 L640,140 L700,140 L700,160 M650,140 L650,128 L690,128" stroke="#c9d6ff" stroke-width="2" fill="none"/>
        ${Array.from({length:30},(_,i)=>`<line x1="${110+i*18}" x2="${110+i*18}" y1="160" y2="168" stroke="#c9d6ff"/>`).join("")}`
     + vak(25,222,150,48,"SB VS    2.44  M|DIEPGANG|BB VS    2.37  M",10) + vak(325,222,150,48,"SB MIDDEN    2.34  M|DIEPGANG|BB MIDDEN    2.28  M",10) + vak(625,222,150,48,"SB AS    2.27  M|DIEPGANG|BB AS    2.16  M",10)
     + ["RODE|GROEP|MK VS","RODE|GROEP|DEK VS","RODE|GROEPEN|SCHAKELAAR|LADING","RODE|GROEP|DEK AS","RODE|GROEP|SH 400V","RODE|GROEP|OMVORMER|STUURHUIS","RODE|GROEP|SH 24V","RODE|GROEP|OMVORMER|WONING","RODE|GROEP|WONING","RODE|GROEP|MK AS"]
       .map((n,i)=>`<rect x="${22+i*76}" y="282" width="70" height="56" rx="3" fill="${i===2?"#5aa8f0":"#4cbf2f"}" stroke="#2f7a1e"/>${regels(57+i*76,310,n,8.5)}`).join("")
     + t(400,360,"SUMATRA",14) + t(400,376,"voorbeeldwaarden (foto)",10,"middle","#9fb3d9","normal"),
  gen: () => genPagina(),
  mkvs: () => t(400,200,"Van deze pagina is nog geen foto.",18,"middle","#cfd8ff","normal"),
  mkas: () => MKAS[mkas](),
  dek: () => vak(40,40,250,40,"VOOR|SCHIP",11) + knop(345,30,80,50,"VAAR|LICHTEN","licht0",11) + vak(470,40,310,40,"ACHTER|SCHIP",11)
     + DEKL.voor.map((r,j)=>r.map((n,i)=>lknop(40+i*85,92+j*92,n)).join("")).join("") + DEKL.achter.map((r,j)=>r.map((n,i)=>lknop(470+i*63,92+j*92,n,59)).join("")).join(""),
  alarm: () => { const rijen = log.slice(-9).reverse();
     return (rijen.length ? rijen.map((a,i)=>t(30,50+i*30,datum(a.t,"/"),15,"start",a.actief?"#ffd24d":"#c9b46a") + t(150,50+i*30,tijd(a.t),15,"start",a.actief?"#ffd24d":"#c9b46a") + t(240,50+i*30,a.tekst.toUpperCase().slice(0,60),13,"start",a.actief?"#ffd24d":"#c9b46a")).join("")
       : t(400,120,"Geen alarmen.",16,"middle","#cfd8ff","normal"))
     + knop(455,300,90,55,"RESET|ALARM","reset",12) + knop(680,300,90,55,"RESET|NOVEC AS","x",12)
     + `<rect x="710" y="30" width="60" height="45" rx="4" fill="none" stroke="#8aa0d0"/><circle cx="740" cy="52" r="12" fill="none" stroke="#c9d6ff" stroke-width="3"/>`; },
  com: () => ["PLC WATCHDOG","TWEEDRAADS TOUCHSCREEN|MACHINEKAMER VOORSCHIP","TWEEDRAADS TOUCHSCREEN|DEK VOORSCHIP","TWEEDRAADS I/O KAST 480V|MACHINEKAMER VOORSCHIP","TWEEDRAADS I/O KAST 400V|MACHINEKAMER VOORSCHIP","TWEEDRAADS DRIVE MACHINE|KAMER VENTILATOR BB VOORSCHIP","TWEEDRAADS DRIVE MACHINE|KAMER VENTILATOR SB VOORSCHIP","TWEEDRAADS DRIVE BALLAST|POMP DEK VOORSCHIP",
      "DEVICENET COMMUNICATIE|TWEEDRAADS SYSTEEM ONLINE","TWEEDRAADS TOUCHSCREEN|MACHINEKAMER ACHTERSCHIP","TWEEDRAADS I/O KAST 400V|MACHINEKAMER ACHTERSCHIP","TWEEDRAADS I/O KAST 24V|MACHINEKAMER ACHTERSCHIP",null,"TWEEDRAADS DRIVE MACHINE|KAMER VENTILATOR BB ACHTERSCHIP","TWEEDRAADS DRIVE MACHINE|KAMER VENTILATOR SB ACHTERSCHIP","TWEEDRAADS DRIVE OVERDRUK|VENTILATOR ACHTERSCHIP",
      "DEVICENET COMMUNICATIE|TWEEDRAADS SYSTEM UNIT ERROR","TWEEDRAADS TOUCHSCREEN|WONING ACHTERSCHIP","TWEEDRAADS TOUCHSCREEN|STUURHUIS LESSENAAR ACHTERSCHIP","TWEEDRAADS TOUCHSCREEN|STUURHUIS BUREAU ACHTERSCHIP","TWEEDRAADS I/O KAST|STUURHUIS ACHTERSCHIP","TWEEDRAADS DRIVE BALLAST|POMP DEK ACHTERSCHIP","TWEEDRAADS DRIVE|AS GENERATOR ACHTERSCHIP","TWEEDRAADS DRIVE|MICROGRID ACHTERSCHIP"]
     .map((n,i)=>{ if (!n) return ""; const x = 22+Math.floor(i/8)*258, y = 14+(i%8)*47; const ok = !/WATCHDOG|UNIT ERROR/.test(n);
       return `<rect x="${x}" y="${y}" width="250" height="42" rx="3" fill="url(#emsLicht)" stroke="#2b6fd8"/><circle cx="${x+16}" cy="${y+21}" r="7" fill="${ok?"#7be04a":"#3a78d8"}"/>${regels(x+132,y+21,n,9,"#123")}`; }).join(""),
};
const TABS = [["info","INFO"],["gen","GENERA|TOREN"],["mkvs","MACHINE|KAMER VS|1-2"],["mkas",null],["dek","DEK|VERLICH|TING"],["alarm","ALARM"],["com","COMMUNI|CATIE"]];

// ---------- venster ----------
const css = document.createElement("style");
css.textContent = `#emsBg { position:fixed; inset:0; background:rgba(10,12,16,.55); display:none; align-items:center; justify-content:center; z-index:51; padding:12px; }
#emsBg.open { display:flex; }
#emsKast { background:#d9dcd8; border-radius:6px; padding:22px; width:min(980px,100%); max-height:100%; overflow:auto; position:relative; box-shadow:0 20px 60px rgba(0,0,0,.6); }
#emsRand { background:#111; border-radius:16px; padding:34px 40px 18px; position:relative; }
#emsRand svg { display:block; width:100%; height:auto; font-family:"Segoe UI",Verdana,Arial,sans-serif; }
#emsLed { position:absolute; left:58px; top:12px; color:#f0a020; font:14px Arial; }
#emsMerk { color:#ccc; text-align:center; font:bold 22px Arial,sans-serif; letter-spacing:2px; margin-top:10px; }
#emsSluit { position:absolute; right:10px; top:6px; font:14px Arial,sans-serif; padding:5px 10px; border-radius:6px; border:1px solid #888; background:#fff; cursor:pointer; z-index:2; }
#emsScen { font:13px Arial,sans-serif; background:#f2fbff; border:1px solid #9bb9c7; border-radius:6px; padding:8px 10px; margin-top:10px; color:#111; }
#emsScen .gsRij { display:flex; gap:6px; flex-wrap:wrap; align-items:center; }
#emsScen .gsRij b { color:#815800; }
#emsScen select, #emsScen button { font:13px Arial,sans-serif; min-height:32px; padding:4px 8px; border:1px solid #777; border-radius:5px; background:#fff; cursor:pointer; }
#emsScen select { max-width:330px; }
#emsScen .gsCap { padding-top:6px; line-height:1.35; }
#emsScen .gsLijst { display:flex; flex-direction:column; gap:4px; margin-top:6px; align-items:flex-start; }
#emsScen .gsLijst i { font-size:12px; color:#444; }
#emsScen .gsCredit { text-align:right; font-size:11px; color:#4b5563; margin-top:6px; }
#emsNoot { font:12px Arial,sans-serif; color:#444; text-align:center; margin-top:8px; }`;
document.head.appendChild(css);
const bg = document.createElement("div"); bg.id = "emsBg";
bg.innerHTML = `<div id="emsKast" role="dialog" aria-label="EMS-scherm"><button id="emsSluit">✕ Sluiten</button>
  <div id="emsRand"><span id="emsLed">⏻</span><svg viewBox="0 0 ${W} ${H}">
    <defs><linearGradient id="emsKnop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3cff"/><stop offset="1" stop-color="#0d1aa8"/></linearGradient>
      <linearGradient id="emsLicht" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd0ff"/><stop offset="1" stop-color="#4f9ef0"/></linearGradient>
      <linearGradient id="emsLogo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef"/><stop offset="1" stop-color="#1f5fe0"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="#1c2129"/>
    <circle cx="20" cy="26" r="8" fill="#5bd02a"/><text x="36" y="38" font-size="30" font-weight="900" font-style="italic" fill="url(#emsLogo)">EMS</text>
    <text id="emsKlok" x="780" y="30" font-size="13" text-anchor="end" fill="#eef" font-weight="bold"></text>
    <g id="emsPag" transform="translate(0,20)"></g><g id="emsTabs"></g></svg></div>
  <div id="emsMerk">WEINTEK</div>
  <div id="emsScen"></div>
  <div id="emsNoot">Simulatie. Werkend: GENERATOREN (black-outscenario's), carterpomp en vuiloliepomp (Machinekamer AS 4-5), ventilatie (AS 5-5), alarmen, dekverlichting. Overige waarden zijn voorbeeldwaarden van de foto's.</div></div>`;
document.body.appendChild(bg);
const sluit = () => { open = false; bg.classList.remove("open"); };
window.openEMS = (p, n) => { open = true; if (p) pagina = p; if (n) mkas = n; bg.classList.add("open"); teken(); };
bg.querySelector("#emsSluit").onclick = sluit;
bg.addEventListener("click", e => { if (e.target === bg) return sluit();
  const g = e.target.closest("[data-a]"); if (!g) return; const a = g.dataset.a;
  if (a.startsWith("tab:")) { const p = a.slice(4); if (p==="mkas" && pagina==="mkas") mkas = mkas%5 + 1; pagina = p; }
  else if (a==="cpStart") { if (!PUMPS.CP.defect && fed()) PUMPS.CP.on = true; } else if (a==="cpStop") PUMPS.CP.on = false;
  else if (a==="vpStart") vuilPomp = TANK.VOT.lvl > 0.001 && fed(); else if (a==="vpStop") vuilPomp = false;
  else if (a==="licht") licht[g.dataset.n] = !licht[g.dataset.n]; else if (a==="licht0") licht["VAAR"] = !licht["VAAR"];
  else if (a.startsWith("gen:")) genKlik(a);
  else if (a.startsWith("v:")) ventKlik(a);
  else if (a==="reset") { for (let i=log.length-1;i>=0;i--) if (!log[i].actief) log.splice(i,1); }
  teken(); });
document.addEventListener("keydown", e => { if (e.key==="Escape" && open) sluit(); });
bg.querySelector("#emsScen").addEventListener("click", e => { const b = e.target.closest("[data-g]"); if (!b) return; e.stopPropagation(); gsActie(b.dataset.g); teken(); });
document.querySelectorAll("[data-ems]").forEach(b => b.onclick = () => openEMS(b.dataset.ems || null, +b.dataset.emsn || null));

function teken() {
  if (!open) return;
  bg.querySelector("#emsKlok").textContent = `${datum(nu())} ${d2(nu().getHours())}:${d2(nu().getMinutes())}`;
  const vol = pagina==="com";
  bg.querySelector("#emsPag").innerHTML = PAG[pagina]();
  bg.querySelector("#emsPag").setAttribute("transform", vol ? "translate(0,0)" : "translate(0,20)");
  const sc = bg.querySelector("#emsScen"); sc.style.display = pagina==="gen" ? "" : "none";
  if (pagina==="gen") { const html = genScenario();
    if (sc.dataset.h !== html) { sc.dataset.h = html; sc.innerHTML = html; } }
  bg.querySelector("#emsTabs").innerHTML = TABS.map(([p,n],i)=>knop(72+i*95, 410, 90, 64, n || `MACHINE|KAMER AS|${mkas}-5`, "tab:"+p, 12.5, pagina===p)).join("");
}
// alarmen uit de simulatie verzamelen (met tijd van eerste melding)
let tl = 0;
EXTRA.tick.push((dt, dtReal) => { tl += dtReal; if (tl < 0.3) return; tl = 0;
  const act = new Set();
  const alle = [...FLOW.msgs]; for (const f of EXTRA.msgs) if (f !== msgFn) alle.push(...f());
  for (const [k, s] of alle) if (k==="alarm") { act.add(s); if (!log.some(a=>a.tekst===s && a.actief)) log.push({t:nu(), tekst:s, actief:true}); }
  for (const a of log) if (a.actief && !act.has(a.tekst)) a.actief = false;
  teken(); });
const msgFn = () => vuilPomp ? [["info", `Vuiloliepomp draait: vuile-olietank wordt leeggepompt (aanname: afgifte). Nog ${Math.round(TANK.VOT.lvl*TANK.VOT.vol)} L.`]] : [];
EXTRA.msgs.push(msgFn);
})();
