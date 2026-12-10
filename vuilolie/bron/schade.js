/* =====================================================================
   SCHADE – gevolgen van fouten, gedeeld door 2D en 3D.
   Bijgehouden in window.SCHADE (gemaakt in logica.js):
     plas[k]   liters op de vloer (mot BB/SB = smeerolie bij de motor, gas BB/SB = gasolie, VOT = overloop vuile-olietank)
     spuit[k]  tijdstempel: er spuit nu iets (filterBB, vuldopBB, ventBB, VOT ...)
     rook[k]   sterkte rook (motBB, kkBB, CP ...), neemt vanzelf af
   Defecten: HM[k].defect (motorschade), HM[k].kkDefect (keerkoppeling), PUMPS.CP.defect (carterpomp).
   Alle gevolgen zijn een vereenvoudigde lesweergave, geen voorspelling van echte schade.
   ===================================================================== */
(function () {
const spuitAan = k => performance.now() - (SCHADE.spuit[k] || -1e9) < 350;
window.spuitAan = spuitAan;
EXTRA.tick.push((dt, dtReal) => {
  for (const k in SCHADE.rook) SCHADE.rook[k] = Math.max(0, SCHADE.rook[k] - dtReal*0.35);
  // carterpomp droog: wordt warm, gaat na een minuut kapot
  const CP = PUMPS.CP;
  if (CP.defect) CP.on = false;
  if (CP.on && !FLOW.src.length) { SCHADE.cpDroog += dtReal; if (SCHADE.cpDroog > 20) rook("CP", 0.4 + (SCHADE.cpDroog-20)/30);
    if (SCHADE.cpDroog > 60) { CP.defect = true; CP.on = false; rook("CP", 6); } }
  else SCHADE.cpDroog = Math.max(0, SCHADE.cpDroog - dtReal*2);
});
EXTRA.msgs.push(() => {
  const r = [];
  for (const k of ["BB","SB"]) { const m = HM[k];
    if (m.defect) r.push(["alarm", `MOTORSCHADE HM ${k}: gestart zonder olie, lagers vastgelopen. Motor kan niet meer starten.`]);
    else if (m.droog > 0) r.push(["alarm", `HM ${k} draait ZONDER OLIEDRUK! Direct stoppen!`]);
    if (m.kkDefect) r.push(["alarm", `KEERKOPPELING ${k} DEFECT: ingeschakeld zonder olie, platen verbrand. Schakelt niet meer in.`]);
    else if (m.kkDroog > 0.5) r.push(["alarm", `Keerkoppeling ${k} slipt en wordt heet: geen olie! Hendel direct naar neutraal.`]);
    if (spuitAan("filter"+k)) r.push(["alarm", `HM ${k}: SMEEROLIE SPUIT uit het filterhuis (geen filter)! Motor direct stoppen!`]);
    if (spuitAan("vent"+k)) r.push(["alarm", `HM ${k}: gasolie spuit uit de ontluchting van het gasoliefilter!`]);
    const pm = SCHADE.plas["mot"+k] || 0, pg = SCHADE.plas["gas"+k] || 0;
    if (pm > 0.5) r.push(["warn", `Olieplas bij HM ${k}: ≈ ${Math.round(pm)} L smeerolie op de vloer. Opruimen (glijgevaar, milieu).`]);
    if (pg > 0.5) r.push(["warn", `Gasolieplas bij HM ${k}: ≈ ${Math.round(pg)} L. Opruimen (brandgevaar).`]);
  }
  if (PUMPS.CP.defect) r.push(["alarm", "CARTERPOMP DEFECT: te lang drooggedraaid. Pomp start niet meer."]);
  else if (SCHADE.cpDroog > 20) r.push(["alarm", "Carterpomp loopt warm: draait al te lang droog! Stoppen."]);
  if ((SCHADE.plas.VOT || 0) > 0.5) r.push(["alarm", `Vuile-olietank overgelopen: ≈ ${Math.round(SCHADE.plas.VOT)} L vuile olie op de vloer.`]);
  return r;
});
window.storingZet = v => { const k = v.slice(2);
  if (v.startsWith("kw")) HM[k].koelwater = 0.25; else if (v.startsWith("fv")) ONDH[k].vuilForceer = true; };
window.schadeHerstellen = () => {
  for (const k of ["BB","SB"]) { HM[k].koelwater = 1; if (window.ONDH) ONDH[k].vuilForceer = false; }
  HM.api.herstel(); PUMPS.CP.defect = false; SCHADE.cpDroog = 0;
  for (const k of ["plas","spuit","rook"]) SCHADE[k] = {};
};
document.querySelectorAll("[data-schade]").forEach(b => b.onclick = () => window.schadeHerstellen());
})();
