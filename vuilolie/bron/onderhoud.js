/* =====================================================================
   ONDERHOUD HOOFDMOTOREN – verversen volgens de gebruiksaanwijzing
   "C32 HOMO Verversen" (mts Sumatra). Gedeeld door 2D en 3D.
   Onderdelen per motor: vuldop, peilstok + vulpistool, 2 smeeroliefilters,
   duplex-gasoliefilter met omschakelaar (5 standen), ontluchtingskraantje
   en opvulpompje, 4 carterdampfilters (2 per kant: klein + groot "TOP").
   Hoeveelheden die niet bekend zijn, zijn indicatief (zie gegevens.js).
   ===================================================================== */
(function () {
const FILTER_L = GEGEVENS.oliefilter_l > 0 ? GEGEVENS.oliefilter_l : 2.5;
const NALOOP_L = GEGEVENS.naloop_l > 0 ? GEGEVENS.naloop_l : 5;
const P_GAS = 350;   // kPa, indicatieve gasoliedruk na het filter bij draaiende motor
const DEEL = [1, 0.75, 0.5, 0.25, 0];   // aandeel filter 1 per stand van de omschakelaar
const STANDNAAM = ["100% filter 1", "75 / 25", "50 / 50", "25 / 75", "100% filter 2"];
const CT = k => TANK[k==="BB"?"CBB":"CSB"];
const liters = k => CT(k).lvl * CT(k).vol;
const peilPct = k => (liters(k) - CARTER_MIN) / (CARTER_MAX - CARTER_MIN);   // 0 = MIN, 1 = MAX
const r1 = v => Math.round(v*10)/10;

function nieuw(k) {
  return { k, vuldop:true, melding:"", meldingT:0, methode:1,
    olie:[{staat:"oud", gevuld:true, nat:false, klaar:false}, {staat:"oud", gevuld:true, nat:false, klaar:false}],
    gas:{ schak:0, f:[{staat:"oud", lucht:0, vulling:1, nat:false, vent:false}, {staat:"schoon", lucht:0, vulling:1, nat:false, vent:false}], uitOntl:false },
    damp:[{naam:"BB-kant klein", groot:false, staat:"oud", top:true}, {naam:"BB-kant groot", groot:true, staat:"oud", top:true},
          {naam:"SB-kant klein", groot:false, staat:"oud", top:true}, {naam:"SB-kant groot", groot:true, staat:"oud", top:true}],
    racor:[{staat:"oud", voor:true, achter:true}, {staat:"oud", voor:true, achter:true}, {staat:"oud", voor:false, achter:false}],   // 2 in gebruik, 1 standby
    naloop:{gestart:false, rest:0, klaar:false, weg:false}, tekort:0, stil:9999, gepeild15:false, actief:false,
    laatste:(k==="BB"?GEGEVENS.laatste_verversing_bb:GEGEVENS.laatste_verversing_sb) ?? null, geregistreerd:false };
}
const ONDH = window.ONDH = { BB:nieuw("BB"), SB:nieuw("SB") };
const meld = (O, t) => { O.melding = t; O.meldingT = 6; };
const draait = k => HM[k].toestand !== "stop" || HM[k].rpm > 0;

// ---------- handelingen ----------
const ACT = {
  vuldop(k) { const O=ONDH[k]; O.vuldop = !O.vuldop; meld(O, O.vuldop ? "Vuldop erop." : "Vuldop eraf."); },
  peilen(k) { const O=ONDH[k];
    if (draait(k)) return meld(O, "Peil bij een stilstaande motor (na een kwartier).");
    if (O.stil >= 900) O.gepeild15 = true;
    const p = peilPct(k);
    meld(O, `Peilstok: ${p < 0 ? "onder MIN" : p > 1 ? "boven MAX (te vol!)" : Math.round(p*100)+"% tussen MIN en MAX"} (≈ ${Math.round(liters(k))} L in het carter)` + (O.stil < 900 ? ". Let op: nog geen kwartier stil, het peil kan nog stijgen." : "."));
  },
  vul(k, l) { const O=ONDH[k];
    if (O.vuldop) return meld(O, "Eerst de vuldop eraf.");
    if (draait(k)) return meld(O, "Niet vullen bij een draaiende motor.");
    const T = CT(k); T.lvl = Math.min(1.2, T.lvl + l/T.vol); meld(O, `${l} L schone olie in het carter gedaan.`);
  },
  olieLos(k, i) { const O=ONDH[k], f=O.olie[i];
    if (draait(k)) return meld(O, "Niet bij een draaiende motor!");
    if (f.staat==="oud" && liters(k) > 5) meld(O, "Let op: het carter is nog niet leeg."); else meld(O, `Smeeroliefilter ${i+1} losgedraaid.`);
    if (f.gevuld) O.tekort += FILTER_L;    // olie verdwijnt met het oude filter
    f.staat = "weg"; f.gevuld = false; f.klaar = false; f.nat = false;
  },
  olieVul(k, i) { const f=ONDH[k].olie[i]; f.klaar = true; meld(ONDH[k], `Nieuw smeeroliefilter ${i+1} gevuld met schone olie.`); },
  oliePlaats(k, i, nat) { const O=ONDH[k], f=O.olie[i];
    f.staat = "nieuw"; f.gevuld = f.klaar; f.nat = nat; f.klaar = false;
    if (f.gevuld) O.tekort = Math.max(0, O.tekort - FILTER_L);
    meld(O, nat ? `Filter ${i+1} met een sleutel nagetrokken. Fout: alleen handvast! Losdraaien en opnieuw plaatsen.` :
            f.gevuld ? `Smeeroliefilter ${i+1} handvast geplaatst.` : `Filter ${i+1} LEEG geplaatst. Fout: eerst vullen met schone olie!`);
  },
  schak(k, p) { const O=ONDH[k]; O.gas.schak = p; meld(O, `Omschakelaar op ${STANDNAAM[p]}.`); },
  gasLos(k, i) { const O=ONDH[k], f=O.gas.f[i];
    f.staat = "weg"; f.lucht = 1; f.vulling = 0; f.vent = false; f.nat = false;
    meld(O, `Gasoliefilter ${i+1} losgedraaid` + (draait(k) && DEEL[O.gas.schak]*(i?-1:1)+(i?1:0) > 0 ? " TERWIJL de motor erop draait!" : "."));
  },
  gasPlaats(k, i, vulling, nat) { const O=ONDH[k], f=O.gas.f[i]; if (i===0) O.vuilForceer = false;
    f.staat = "nieuw"; f.vulling = vulling; f.lucht = 1 - vulling; f.nat = nat;
    meld(O, nat ? `Gasoliefilter ${i+1} nagetrokken. Fout: alleen handvast!` : `Gasoliefilter ${i+1} handvast geplaatst (${vulling===0?"leeg":"half gevuld"}).`);
  },
  vent(k, i) { const O=ONDH[k], f=O.gas.f[i]; f.vent = !f.vent; meld(O, `Ontluchtingskraantje filter ${i+1} ${f.vent?"open":"dicht"}.`); },
  primer(k, i) { const O=ONDH[k], f=O.gas.f[i];
    if (f.staat==="weg") return meld(O, "Er zit geen filter.");
    if (!f.vent) return meld(O, "Ontluchting is dicht: de lucht kan er niet uit. Eerst het kraantje open.");
    f.lucht = Math.max(0, f.lucht - 0.15);
    meld(O, f.lucht <= 0 ? "Gasolie komt uit de ontluchting: opvangen en schoonmaken. Sluit nu het kraantje." : "5 slagen met het opvulpompje… er komt nog lucht uit.");
  },
  racorKraan(k, i, kant) { const O=ONDH[k], r=O.racor[i]; r[kant] = !r[kant];
    meld(O, `Racor-filter ${i+1}: kogelkraantje ${kant} ${r[kant]?"open":"dicht"}.`); },
  racorVervang(k, i) { const O=ONDH[k], r=O.racor[i];
    if (r.voor || r.achter) return meld(O, `Eerst beide kogelkraantjes (voor én achter) van Racor-filter ${i+1} dicht!`);
    r.staat = "nieuw"; meld(O, `Racor-filter ${i+1}: element vervangen.`); },
  dampLos(k, i) { const d=ONDH[k].damp[i]; d.staat = "weg"; meld(ONDH[k], `Carterdampfilter ${d.naam} verwijderd.`); },
  koelwater(k) { HM[k].koelwater = 1; meld(ONDH[k], "Koelwater bijgevuld tot het merk op het peilglas."); },
  dampPlaats(k, i, top) { const O=ONDH[k], d=O.damp[i]; d.staat = "nieuw"; d.top = top;
    meld(O, d.groot && !top ? `Fout: bij het grote filter moet "TOP" aan de bovenkant staan. Verwijderen en opnieuw plaatsen.` : `Carterdampfilter ${d.naam} geplaatst.`); },
};
window.ONDERHOUD_ACT = ACT;

// ---------- simulatie ----------
EXTRA.tick.push((dt, dtReal) => {
  for (const k of ["BB","SB"]) { const O = ONDH[k], m = HM[k], T = CT(k), cid = k==="BB"?"CBB":"CSB";
    O.meldingT = Math.max(0, O.meldingT - dtReal);
    DEBIET[cid] = (O.vuldop ? 0.15 : 1) * (0.7 + 0.6*Math.min(1, Math.max(0, (m.tOlie-22)/63)));   // warme olie is dunner en loopt sneller weg                         // vuldop dicht → vacuüm, pomp zuigt nauwelijks
    O.stil = m.toestand==="stop" && m.rpm===0 ? O.stil + dt : 0;
    // naloop: als het carter de eerste keer leeg is, loopt er in ±5 min nog olie na
    if (O.actief && !O.naloop.gestart && T.lvl <= 0.01) { O.naloop.gestart = true; O.naloop.rest = NALOOP_L; O.tekort += NALOOP_L; }
    if (O.naloop.gestart && O.naloop.rest > 0) { const d = Math.min(O.naloop.rest, NALOOP_L/300*dt); O.naloop.rest -= d; T.lvl += d/T.vol; if (O.naloop.rest <= 1e-6) O.naloop.klaar = true; }
    if (O.naloop.klaar && FLOW.src.includes(cid)) O.naloop.weg = true;
    if (m.toestand === "stop") continue;
    // smeerolie bij draaiende motor
    if (O.olie.some(f=>f.staat==="weg") && m.rpm > 80) {   // geen smeeroliefilter: olie spuit onder druk uit het filterhuis
      const l = Math.min(T.lvl*T.vol, 5*dtReal); T.lvl -= l/T.vol; plas("mot"+k, l); spuit("filter"+k); m.pOlie *= 0.15; continue; }
    if (O.tekort > 0 && m.toestand==="loopt") { const d = Math.min(O.tekort, 0.5*dt, T.lvl*T.vol); O.tekort -= d; T.lvl -= d/T.vol;
      if (O.olie.some(f=>!f.gevuld)) m.pOlie *= 0.3; }
    if (!O.vuldop && m.rpm > 80) { const l = Math.min(T.lvl*T.vol, 0.04*dtReal); T.lvl -= l/T.vol; plas("mot"+k, l); spuit("vuldop"+k); }   // olienevel uit de vulpijp
    if ((O.olie.some(f=>f.nat) || O.gas.f.some(f=>f.nat)) && m.rpm > 80) plas("mot"+k, 0.01*dtReal);                                        // beschadigde pakking: druppelt
    if (O.gas.f.some(f=>f.vent) && m.rpm > 80) { plas("gas"+k, 0.06*dtReal); spuit("vent"+k); }                                             // gasolie uit de ontluchting
    // gasolie: aandeel per filter, lucht in het filter
    const deel = [DEEL[O.gas.schak], 1 - DEEL[O.gas.schak]];
    let lucht = 0;
    O.gas.f.forEach((f,i) => { const l = f.staat==="weg" ? 1 : (f.vent ? Math.max(f.lucht, 0.5) : f.lucht); lucht += deel[i]*l;
      if (m.toestand==="loopt" && f.staat!=="weg" && !f.vent) f.lucht = Math.max(0, f.lucht - deel[i]*dt/60); });
    O.luchtIn = lucht;
    if (m.toestand==="loopt" && racorInGebruik(O) === 0) { HM.api.stop(m, "Motor afgeslagen: geen gasolietoevoer, alle Racor-voorfilters dicht!"); continue; }
    if (m.toestand==="loopt") {
      if (lucht > 0.65) HM.api.stop(m, "Motor afgeslagen: lucht in de brandstof. Direct terug naar het schone filter!");
      else if (lucht > 0.35) { m.rpm = Math.max(0, m.rpm - Math.random()*120); m.sputter = true; } else m.sputter = false;
    }
  }
});
const racorInGebruik = O => O.racor.filter(r => r.voor && r.achter).length;
// vervuiling gasoliefilter: oud filter in gebruik en het interval verstreken (of instructeur zet "vuil filter")
EXTRA.tick.push(() => { for (const k of ["BB","SB"]) { const O = ONDH[k], m = HM[k], us = urenSinds(k);
  const oudInGebruik = O.gas.f[0].staat === "oud" && DEEL[O.gas.schak] > 0.5;
  const doel = O.vuilForceer && oudInGebruik ? 1 : (oudInGebruik && us != null ? Math.max(0, Math.min(1, (us - GEGEVENS.verversinterval_uren)/200)) : 0);
  m.filterVuil = doel; } });
// verversinterval bijhouden
function urenSinds(k) { const O = ONDH[k]; return O.laatste==null ? null : HM[k].uren - O.laatste; }

// ---------- meldingen ----------
EXTRA.msgs.push(() => {
  const r = [];
  for (const k of ["BB","SB"]) { const O = ONDH[k], m = HM[k], cid = k==="BB"?"CBB":"CSB";
    if (O.vuldop && FLOW.src.includes(cid)) r.push(["warn", `Vuldop HM ${k} zit er nog op: er ontstaat vacuüm en de carterpomp zuigt nauwelijks. Haal de vuldop eraf.`]);
    if (!O.vuldop && m.toestand!=="stop") r.push(["alarm", `Vuldop HM ${k} is eraf terwijl de motor draait!`]);
    if (m.sputter && m.toestand==="loopt") r.push(["alarm", `HM ${k} sputtert: te weinig gasolie (lucht in het nieuwe filter). Schakel direct naar 100% schone filter!`]);
    if (O.tekort > 0 && m.toestand==="loopt" && O.olie.some(f=>!f.gevuld)) r.push(["alarm", `Lage oliedruk HM ${k}: de smeeroliefilters waren niet gevuld.`]);
    if (O.olie.some(f=>f.staat==="nieuw" && !f.gevuld)) r.push(["warn", `HM ${k}: een smeeroliefilter is leeg geplaatst. Losdraaien, vullen met schone olie en opnieuw plaatsen.`]);
    if (O.olie.some(f=>f.nat) || O.gas.f.some(f=>f.nat)) r.push(["warn", `HM ${k}: een filter is met een sleutel nagetrokken. Alleen handvast!`]);
    if (O.damp.some(d=>d.groot && d.staat==="nieuw" && !d.top)) r.push(["warn", `HM ${k}: groot carterdampfilter verkeerd om ("TOP" moet boven).`]);
    if (O.gas.f.some(f=>f.vent) && m.toestand!=="stop") r.push(["warn", `HM ${k}: ontluchtingskraantje van het gasoliefilter staat open bij draaiende motor.`]);
    const ru = racorInGebruik(O), half = O.racor.filter(r => r.voor !== r.achter).length;
    if (ru === 0) r.push(["alarm", `HM ${k}: geen enkel Racor-voorfilter in gebruik. De motor krijgt geen gasolie!`]);
    else if (ru !== 2 && !(TAKEN[scn] && TAKEN[scn].motor===k && !done.every(Boolean))) r.push(["warn", `HM ${k}: ${ru} Racor-voorfilter${ru>1?"s":""} in gebruik (standaard 2 in gebruik en 1 standby).`]);
    if (half) r.push(["warn", `HM ${k}: bij ${half} Racor-filter${half>1?"s":""} staat maar één kogelkraantje open.`]);
    if (peilPct(k) > 1.02) r.push(["warn", `Carter HM ${k} te vol (boven MAX op de peilstok).`]);
    const us = urenSinds(k); if (us != null && us >= GEGEVENS.verversinterval_uren) r.push(["warn", `HM ${k}: verversen nodig (${Math.floor(us)} uur sinds de laatste verversing, interval ${GEGEVENS.verversinterval_uren} uur).`]);
  }
  return r;
});

// ---------- taken "Verversen HM BB / SB" ----------
for (const k of ["BB","SB"]) {
  const vv = TAKEN[k==="BB"?"cbb":"csb"].set, O = () => ONDH[k], f0 = () => ONDH[k].gas.f[0];
  const kranen = Object.keys(RUST).filter(x=>!PUMPS[x]);
  const verversStand = () => kranen.every(x => getState(x) === (x in vv ? vv[x] : RUST[x]));
  const rustKranen = () => kranen.every(x => getState(x) === RUST[x]);
  const VV = {...Object.fromEntries(kranen.map(x=>[x, x in vv ? vv[x] : RUST[x]])), CP:false};
  const RK = Object.fromEntries(kranen.map(x=>[x, RUST[x]]));
  TAKEN["v"+k.toLowerCase()] = {
    bron: k==="BB"?"CBB":"CSB", motor:k, titel:`Verversen hoofdmotor ${k}`, set:vv,
    init() { const m = ONDH[k].methode; ONDH[k] = nieuw(k); ONDH[k].methode = m; ONDH[k].actief = true;
      CT(k).lvl = 1; const h = HM[k]; h.toestand = "stop"; h.rpm = 0; h.nood = false; h.alarm = ""; h.hendel = 0; },
    uitleg() { const m = ONDH[k].methode;
      return `<b>Taak:</b> Verversen hoofdmotor ${k} (Caterpillar C32), volgens de gebruiksaanwijzing "C32 HOMO Verversen".<br>
        Onderdelen bedienen in het <a href="#" onclick="openOnderhoud('${k}');return false">onderhoudspaneel HM ${k}</a>${window.THREE?" of door op de motor te klikken":""}; de motor via de <a href="#" onclick="openKast('${k}');return false">bedieningskast</a>.
        <div class="row" style="margin-top:6px"><span>Gasoliefilter:</span>
        <label class="tankchk"><input type="radio" name="meth" ${m===1?"checked":""} onchange="kiesMethode('${k}',1)"> methode 1 (draaiende motor)</label>
        <label class="tankchk"><input type="radio" name="meth" ${m===2?"checked":""} onchange="kiesMethode('${k}',2)"> methode 2 (stilstaande motor)</label></div>
        <div class="note">Stappen met ☐ vink je zelf af door erop te klikken. LET OP: ververs alles op Marad-interval (${GEGEVENS.verversinterval_uren} uur).</div>`; },
    stappen() { const m1 = ONDH[k].methode === 1;
      const S = [
        {kop:"Voorafgaand", txt:"☐ Controleer of er een monster genomen moet worden.", hand:1},
        {txt:"☐ Controleer of er voldoende filters zijn. Pak je de laatste, bestel dan nieuwe.", hand:1},
        {txt:`Hoofdmotor ${k} gestopt.`, ok:()=>HM[k].toestand==="stop" && HM[k].rpm===0},
        {txt:"☐ Maak een lock-out en registreer deze.", hand:1},
        {txt:`Beveilig de motor tegen onbedoeld inschakelen: activeer de noodstop (rode knop op de bedieningskast ${k}).`, ok:()=>HM[k].nood},
        {kop:"Smeeroliefilters", txt:"Haal de smeerolievuldop eraf om vacuüm te voorkomen.", ok:()=>!O().vuldop},
        {txt:"Zet de afsluiters van de carterpomp in de verversstand ("+Object.keys(vv).map(x=>vNaam(x)+" "+standTxt(x,vv[x])).join(", ")+").", ok:verversStand, doel:VV},
        {txt:"Start de carterpomp (op het EMS-scherm, Machinekamer AS 4-5, of lokaal).", ok:()=>PUMPS.CP.on, doel:{...VV, CP:true}},
        {txt:"Pomp het carter leeg en peil af en toe. Is het carter leeg, stop dan de carterpomp.", ok:()=>CT(k).lvl<=0.01 && !PUMPS.CP.on, doel:()=>({...VV, CP:CT(k).lvl>0.01})},
        {txt:"Wacht 5 minuten: de laatste olie loopt na in het carter.", ok:()=>O().naloop.klaar},
        {txt:"Start de carterpomp nogmaals en pomp de nagelopen olie weg. Stop daarna de pomp.", ok:()=>O().naloop.weg && CT(k).lvl<=0.01 && !PUMPS.CP.on, doel:()=>({...VV, CP:CT(k).lvl>0.01 || !O().naloop.weg})},
        {txt:"Sluit de afsluiters die je voor het leegpompen hebt opengezet (ruststand).", ok:rustKranen, doel:RK},
        {txt:"Draai de 2 smeeroliefilters los.", ok:()=>O().olie.every(f=>f.staat!=="oud")},
        {txt:"Vul de nieuwe smeeroliefilters met schone olie en bevestig ze. Let op: handvast, niet natrekken!", ok:()=>O().olie.every(f=>f.staat==="nieuw" && f.gevuld && !f.nat)},
        {txt:`Vul het carter met het pistool tot 50% op het peilstokmerk (≈ ${Math.round(PEIL50)} L).`, ok:()=>peilPct(k)>=0.47 && peilPct(k)<=1},
        {kop:"Gasoliefilters", txt:"Zet de omschakelaar op 100% schone filter: filter 2, het filter dat je NIET vervangt.", ok:()=>O().gas.schak===4},
        {txt:"Draai het oude gasoliefilter (filter 1) los.", ok:()=>f0().staat!=="oud"},
        ...(m1 ? [{txt:"Methode 1: plaats het nieuwe gasoliefilter zonder het op te vullen. Let op: handvast, niet natrekken!", ok:()=>f0().staat==="nieuw" && f0().vulling===0 && !f0().nat}]
               : [{txt:"Methode 2: vul het nieuwe gasoliefilter voor de helft en plaats het handvast (niet natrekken).", ok:()=>f0().staat==="nieuw" && f0().vulling===0.5 && !f0().nat},
                  {txt:"Zet het ontluchtingskraantje open.", ok:()=>f0().vent},
                  {txt:"Geef slagen met het handmatige opvulpompje tot er gasolie uit de ontluchting komt (opvangen en schoonmaken). Sluit daarna het kraantje.", ok:()=>f0().lucht<=0 && !f0().vent}]),
        {kop:"Racor-voorfilters gasolie", txt:"Vervang de 3 Racor-elementen. Per element: kogelkraantje voor én achter dicht, element vervangen, daarna beide kraantjes weer open.", ok:()=>O().racor.every(r=>r.staat==="nieuw")},
        {txt:"Zet de Racor-filters in de bedrijfsstand: 2 elementen in gebruik (beide kraantjes open), 1 standby (beide kraantjes dicht).", ok:()=>racorInGebruik(O())===2 && O().racor.every(r=>r.voor===r.achter)},
        {kop:"Carterdampfilters", txt:'Vervang de carterdampfilters: 2 per kant van de motor, 1 klein en 1 groot. Bij het grote filter moet "TOP" aan de bovenkant staan.', ok:()=>O().damp.every(d=>d.staat==="nieuw" && d.top)},
        {kop:"Proefdraaien", txt:"Controleer of alle afsluiters weer in de bedrijfsstand staan en sluit de vuldop.", ok:()=>rustKranen() && O().vuldop && !PUMPS.CP.on, doel:RK},
        {txt:"Hef de lock-out op: ontgrendel de noodstop en reset met de groene knop.", ok:()=>!HM[k].nood && !HM[k].alarm},
        {txt:"Start de motor om proef te draaien.", ok:()=>HM[k].toestand==="loopt"},
        ...(m1 ? [{txt:"Zet de omschakelaar op 75-25: 75% schone (niet vervangen) filter, 25% nieuw filter.", ok:()=>O().gas.schak===3 && HM[k].toestand==="loopt"},
                  {txt:"Is de gasoliedruk op beide meters gelijk? Zet de omschakelaar dan op 50-50.", ok:()=>O().gas.schak===2 && f0().lucht<0.05 && HM[k].toestand==="loopt"},
                  {txt:"Blijf opletten: zakt de druk in het nieuwe filter of sputtert de motor, schakel dan direct naar 100% schone filter. Werk zo toe tot de motor volledig op het nieuwe filter draait.", ok:()=>O().gas.schak===0 && f0().lucht<0.02 && HM[k].toestand==="loopt"}]
               : [{txt:"Schakel de omschakelaar naar het nieuwe filter (100% filter 1).", ok:()=>O().gas.schak===0 && HM[k].toestand==="loopt"}]),
        {txt:"☐ Controleer tijdens het proefdraaien op lekkages.", hand:1},
        {txt:"Stop de motor.", ok:()=>HM[k].toestand==="stop"},
        {txt:"Peil de motor na een kwartier en vul indien nodig smeerolie bij (tussen MIN en MAX). Sluit daarna de vuldop.", ok:()=>O().gepeild15 && peilPct(k)>=0 && peilPct(k)<=1 && O().vuldop},
        {txt:"☐ Rond de administratie af in Marad en voorraadbeheer.", hand:1},
      ];
      for (const s of S) if (s.hand) s.ok = () => !!s.vink;
      return S; },
  };
}
window.kiesMethode = (k, m) => { ONDH[k].methode = m; buildSteps(); };
// administratie afgerond → uren van deze verversing vastleggen
EXTRA.tick.push(() => { const t = TAKEN[scn]; if (!t || !t.motor) return; const O = ONDH[t.motor];
  if (STEPS.length && done.every(Boolean) && !O.geregistreerd) { O.geregistreerd = true; O.laatste = HM[t.motor].uren; } });

// ---------- onderhoudspaneel ----------
const css = document.createElement("style");
css.textContent = `
#ondBg { position:fixed; inset:0; background:rgba(10,12,16,.45); display:none; align-items:center; justify-content:center; z-index:49; padding:12px; }
#ondBg.open { display:flex; }
#ondPaneel { background:#f4f5f7; border-radius:10px; width:min(980px,100%); max-height:100%; overflow:auto; padding:16px 18px; font:14px "Segoe UI",Arial,sans-serif; color:#222; box-shadow:0 20px 60px rgba(0,0,0,.45); }
#ondPaneel h3 { margin:0 0 4px; font-size:18px; }
#ondPaneel .sub { color:#666; font-size:13px; margin-bottom:10px; }
#ondPaneel .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(280px,1fr)); gap:10px; }
#ondPaneel .kaart { background:#fff; border:1px solid #d9dde2; border-radius:8px; padding:10px 12px; }
#ondPaneel .kaart h4 { margin:0 0 6px; font-size:14px; text-transform:uppercase; letter-spacing:.03em; color:#555; }
#ondPaneel .ond { border-top:1px solid #eee; padding:6px 0; }
#ondPaneel .ond:first-of-type { border-top:0; }
#ondPaneel .st { font-weight:600; }
#ondPaneel .st.goed { color:#1d7a2c; } #ondPaneel .st.fout { color:#c4161c; } #ondPaneel .st.let { color:#b06000; }
#ondPaneel button { font:13px "Segoe UI",Arial,sans-serif; padding:5px 9px; margin:3px 4px 0 0; border:1px solid #b9bec5; background:#fff; border-radius:6px; cursor:pointer; }
#ondPaneel button:hover { background:#eef2ff; }
#ondPaneel button.on { background:#2e3192; color:#fff; border-color:#2e3192; }
#ondPaneel .seg button { margin:2px 0; border-radius:0; } #ondPaneel .seg { display:flex; flex-wrap:wrap; }
#ondPaneel .meld { background:#fff8e0; border-left:5px solid #f0a020; padding:6px 9px; border-radius:5px; margin:8px 0; min-height:20px; }
#ondPaneel .noot { font-size:12px; color:#666; margin-top:8px; }
#ondSluit { float:right; }
`;
document.head.appendChild(css);
const bg = document.createElement("div"); bg.id = "ondBg";
bg.innerHTML = `<div id="ondPaneel" role="dialog" aria-label="Onderhoud hoofdmotor"></div>`;
document.body.appendChild(bg);
const paneel = bg.querySelector("#ondPaneel");
let open = null, sleutel = "";
window.openOnderhoud = k => { open = k; sleutel = ""; bg.classList.add("open"); teken(true); };
const sluit = () => { open = null; bg.classList.remove("open"); };
bg.addEventListener("click", e => { if (e.target === bg) sluit(); });
document.addEventListener("keydown", e => { if (e.key==="Escape" && open) sluit(); });
paneel.addEventListener("click", e => { const b = e.target.closest("button[data-a]"); if (!b) return;
  if (b.dataset.a === "sluit") return sluit();
  const args = JSON.parse(b.dataset.arg || "[]"); ACT[b.dataset.a](open, ...args); teken(true); });
document.querySelectorAll("[data-ond]").forEach(b => b.onclick = () => openOnderhoud(b.dataset.ond));

const knop = (a, t, arg=[]) => `<button data-a="${a}" data-arg='${JSON.stringify(arg)}'>${t}</button>`;
function peilstok(k) {
  const p = Math.max(-0.4, Math.min(1.25, peilPct(k))), Y = v => 210 - (v+0.4)/1.65*190;
  return `<svg viewBox="0 0 120 225" width="110" style="float:right">
    <rect x="52" y="10" width="16" height="205" rx="3" fill="#cfd3d6" stroke="#888"/>
    <rect x="53" y="${Y(p)}" width="14" height="${214-Y(p)}" fill="#5b3a12" opacity=".85"/>
    ${[[1,"MAX"],[0.5,"50%"],[0,"MIN"]].map(([v,t])=>`<line x1="44" x2="76" y1="${Y(v)}" y2="${Y(v)}" stroke="#222" stroke-width="2"/><text x="80" y="${Y(v)+4}" font-size="12">${t}</text>`).join("")}
  </svg>`;
}
function drukmeter(v, t) { const a = (225 - 270*Math.min(1, v/600))*Math.PI/180;
  return `<svg viewBox="0 0 80 80" width="70"><circle cx="40" cy="40" r="36" fill="#fafafa" stroke="#777" stroke-width="3"/>
    ${[0,1,2,3,4,5,6].map(i=>{ const b=(225-270*i/6)*Math.PI/180; return `<line x1="${40+Math.cos(b)*30}" y1="${40-Math.sin(b)*30}" x2="${40+Math.cos(b)*25}" y2="${40-Math.sin(b)*25}" stroke="#333"/>`; }).join("")}
    <line x1="40" y1="40" x2="${40+Math.cos(a)*27}" y2="${40-Math.sin(a)*27}" stroke="#d01818" stroke-width="3"/><circle cx="40" cy="40" r="4"/>
    <text x="40" y="62" font-size="10" text-anchor="middle">${Math.round(v)} kPa</text><text x="40" y="76" font-size="9" text-anchor="middle">${t}</text></svg>`;
}
function stOlie(f) { return f.staat==="oud" ? `<span class="st let">oud filter</span>` : f.staat==="weg" ? `<span class="st fout">verwijderd</span>${f.klaar?" · nieuw filter gevuld klaar":""}` :
  `<span class="st ${f.gevuld&&!f.nat?"goed":"fout"}">nieuw${f.gevuld?", gevuld":", LEEG"}${f.nat?", nagetrokken!":""}</span>`; }
function stGas(f) { return f.staat==="oud" ? `<span class="st let">oud (in gebruik)</span>` : f.staat==="schoon" ? `<span class="st goed">schoon (reserve)</span>` : f.staat==="weg" ? `<span class="st fout">verwijderd</span>` :
  `<span class="st ${f.nat?"fout":"goed"}">nieuw${f.vulling===0?" (leeg geplaatst)":" (half gevuld)"}${f.nat?", nagetrokken!":""}</span>`; }
function teken(forceer) {
  if (!open) return; const k = open, O = ONDH[k], m = HM[k];
  const deel = [DEEL[O.gas.schak], 1-DEEL[O.gas.schak]];
  const druk = i => { const f = O.gas.f[i]; return m.toestand!=="loopt" || f.staat==="weg" ? 0 : P_GAS*(1 - Math.max(f.lucht, f.vent?0.5:0)) * (O.luchtIn > 0.35 && deel[i] > 0 && f.lucht > 0.2 ? 0.6 : 1); };
  // alleen opnieuw opbouwen als de toestand verandert (anders gaan klikken verloren)
  const key = JSON.stringify([k, O.vuldop, O.olie, O.gas.schak, O.gas.f.map(f=>[f.staat,f.vent,f.vulling,f.nat,f.lucht<=0]), O.damp, O.racor, Math.round(m.koelwater*100), Math.round(m.tHT), m.toestand, Math.round(peilPct(k)*100), Math.round(druk(0)/10), Math.round(druk(1)/10), O.meldingT>0?O.melding:"", Math.round(urenSinds(k)??-1)]);
  if (!forceer && key === sleutel) return; sleutel = key;
  const us = urenSinds(k);
  paneel.innerHTML = `<button id="ondSluit" data-a="sluit">✕ Sluiten</button>
    <h3>Onderhoud hoofdmotor ${k} · Caterpillar C32</h3>
    <div class="sub">Motor: <b>${m.nood?"NOODSTOP":m.toestand==="loopt"?Math.round(m.rpm)+" rpm":m.toestand}</b> · Draaiuren ${Math.floor(m.uren)} · Sinds verversen: <b>${us==null?"onbekend":Math.floor(us)+" / "+GEGEVENS.verversinterval_uren+" uur"}</b>
      · <a href="#" onclick="openKast('${k}');return false">bedieningskast</a></div>
    <div class="meld">${O.meldingT>0 ? O.melding : "Kies een handeling."}</div>
    <div class="grid">
      <div class="kaart"><h4>Smeerolie</h4>${peilstok(k)}
        <div class="ond">Vuldop: <span class="st ${O.vuldop?"goed":"let"}">${O.vuldop?"erop":"eraf"}</span><br>${knop("vuldop", O.vuldop?"Vuldop eraf":"Vuldop erop")}</div>
        <div class="ond">Peilstok ${knop("peilen","Peilen")}<br><span class="noot">Carter ≈ ${Math.round(liters(k))} L · MIN ${CARTER_MIN} · 50% ${Math.round(PEIL50)} · MAX ${Math.round(CARTER_MAX)} L (indicatief; totaal ${GEGEVENS.carter_hm_l} L incl. filters en koeler)</span></div>
        <div class="ond">Vulpistool (schone olie):<br>${knop("vul","+ 20 L",[20])}${knop("vul","+ 5 L",[5])}${knop("vul","+ 1 L",[1])}</div>
      </div>
      <div class="kaart"><h4>Smeeroliefilters</h4>
        ${O.olie.map((f,i)=>`<div class="ond">Filter ${i+1}: ${stOlie(f)}<br>${f.staat==="weg"
          ? (f.klaar?"":knop("olieVul","Nieuw filter vullen met schone olie",[i])) + knop("oliePlaats","Plaatsen (handvast)",[i,false]) + knop("oliePlaats","Plaatsen + natrekken met sleutel",[i,true])
          : knop("olieLos","Losdraaien",[i])}</div>`).join("")}
      </div>
      <div class="kaart"><h4>Gasoliefilters (duplex, CAT 1R-0755)</h4>
        <div class="ond">Omschakelaar (filter 1 / filter 2):<div class="seg">${STANDNAAM.map((t,p)=>`<button data-a="schak" data-arg="[${p}]" class="${O.gas.schak===p?"on":""}">${t}</button>`).join("")}</div></div>
        ${O.gas.f.map((f,i)=>`<div class="ond" style="display:flex;gap:8px;align-items:center"><div>${drukmeter(druk(i), "filter "+(i+1))}</div><div>Filter ${i+1}: ${stGas(f)} · aandeel ${Math.round(deel[i]*100)}%<br>${f.staat==="weg"
          ? knop("gasPlaats","Nieuw plaatsen, NIET gevuld (handvast)",[i,0,false]) + knop("gasPlaats","Nieuw plaatsen, half gevuld (handvast)",[i,0.5,false]) + knop("gasPlaats","Plaatsen + natrekken",[i,0,true])
          : knop("gasLos","Losdraaien",[i]) + knop("vent",f.vent?"Ontluchting dicht":"Ontluchting open",[i]) + knop("primer","Opvulpompje (5 slagen)",[i])}</div></div>`).join("")}
      </div>
      <div class="kaart"><h4>Koelwater (expansietank)</h4>
        <div class="ond">Niveau peilglas: <span class="st ${m.koelwater<0.5?"fout":"goed"}">${Math.round(m.koelwater*100)} %</span> · HT ${Math.round(m.tHT)} °C<br>${knop("koelwater","Bijvullen tot het merk")}</div>
      </div>
      <div class="kaart"><h4>Racor-voorfilters gasolie (tussen de motoren)</h4>
        ${O.racor.map((r,i)=>`<div class="ond">Element ${i+1}: <span class="st ${r.voor&&r.achter?"goed":r.voor||r.achter?"fout":"let"}">${r.voor&&r.achter?"in gebruik":r.voor||r.achter?"half open!":"standby (dicht)"}</span> · ${r.staat==="nieuw"?"nieuw element":"oud element"}<br>
          ${knop("racorKraan",`Kraantje voor: ${r.voor?"open → dicht":"dicht → open"}`,[i,"voor"])}${knop("racorKraan",`Kraantje achter: ${r.achter?"open → dicht":"dicht → open"}`,[i,"achter"])}${knop("racorVervang","Element vervangen",[i])}</div>`).join("")}
        <div class="noot">Standaard: 2 in gebruik, 1 standby. Vervangen op het interval van ${GEGEVENS.verversinterval_uren} uur.</div>
      </div>
      <div class="kaart"><h4>Carterdampfilters</h4>
        ${O.damp.map((d,i)=>`<div class="ond">${d.naam}: ${d.staat==="oud"?`<span class="st let">oud</span>`:d.staat==="weg"?`<span class="st fout">verwijderd</span>`:`<span class="st ${d.top?"goed":"fout"}">nieuw${d.groot?(d.top?", TOP boven":", TOP ONDER!"):""}</span>`}<br>${d.staat==="weg"
          ? (d.groot ? knop("dampPlaats","Plaatsen, TOP boven",[i,true]) + knop("dampPlaats","Plaatsen, TOP onder",[i,false]) : knop("dampPlaats","Nieuw plaatsen",[i,true]))
          : knop("dampLos","Verwijderen",[i])}</div>`).join("")}
      </div>
    </div>
    <div class="noot">Hoeveelheden en drukken zijn een simulatie (indicatief). Naar de gebruiksaanwijzing "C32 HOMO Verversen" (mts Sumatra).</div>`;
}
let tp = 0;
EXTRA.tick.push((dt, dtReal) => { tp += dtReal; if (tp > 0.25) { tp = 0; teken(false);
  const st = document.getElementById("hmVervers");
  if (st) st.innerHTML = ["BB","SB"].map(k => { const u = urenSinds(k); return `HM ${k} verversen: ${u==null?"laatste onbekend":Math.floor(u)+" / "+GEGEVENS.verversinterval_uren+" uur"}`; }).join(" · ");
} });
})();
