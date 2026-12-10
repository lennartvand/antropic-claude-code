/* =====================================================================
   GELUID – gemaakt in de browser (Web Audio), geen geluidsbestanden.
   Hoofdmotoren (brom die meegaat met het toerental), GS3, carterpomp,
   voorsmeerpompen, alarmtoeter bij een alarm, klap bij een black-out.
   Standaard UIT; aanzetten met de knop "Geluid" (browsers eisen een klik).
   ===================================================================== */
(function () {
let ctx = null, master = null, aan = false;
const bronnen = {};
function motorGeluid(naam, basis, kleur) {   // brom: twee zaagtanden + gefilterde ruis, volume en toon volgen het toerental
  const g = ctx.createGain(); g.gain.value = 0; g.connect(master);
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 400; lp.connect(g);
  const o1 = ctx.createOscillator(); o1.type = "sawtooth"; o1.frequency.value = basis; o1.connect(lp); o1.start();
  const o2 = ctx.createOscillator(); o2.type = "square"; o2.frequency.value = basis*0.5; const g2 = ctx.createGain(); g2.gain.value = 0.35; o2.connect(g2); g2.connect(lp); o2.start();
  const ruis = ctx.createBufferSource(); const b = ctx.createBuffer(1, ctx.sampleRate*2, ctx.sampleRate); const d = b.getChannelData(0);
  for (let i=0;i<d.length;i++) d[i] = Math.random()*2-1;
  ruis.buffer = b; ruis.loop = true; const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = kleur; bp.Q.value = 0.8;
  const gr = ctx.createGain(); gr.gain.value = 0.25; ruis.connect(bp); bp.connect(gr); gr.connect(lp); ruis.start();
  bronnen[naam] = { zet(rpm, vol, base=basis) { const t = ctx.currentTime, f = Math.max(8, base*rpm/1000);
    o1.frequency.setTargetAtTime(f, t, 0.15); o2.frequency.setTargetAtTime(f*0.5, t, 0.15); lp.frequency.setTargetAtTime(250 + rpm*0.6, t, 0.2);
    g.gain.setTargetAtTime(vol, t, 0.25); } };
}
function pompGeluid(naam, f) {
  const g = ctx.createGain(); g.gain.value = 0; g.connect(master);
  const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = f; o.connect(g); o.start();
  const lfo = ctx.createOscillator(); lfo.frequency.value = 9; const lg = ctx.createGain(); lg.gain.value = f*0.03; lfo.connect(lg); lg.connect(o.frequency); lfo.start();
  bronnen[naam] = { zet(_, vol) { g.gain.setTargetAtTime(vol, ctx.currentTime, 0.1); } };
}
function toeter() {
  const g = ctx.createGain(); g.gain.value = 0; g.connect(master);
  const o = ctx.createOscillator(); o.type = "square"; o.frequency.value = 880; o.connect(g); o.start();
  bronnen.toeter = { zet(_, vol) { const t = ctx.currentTime; g.gain.setTargetAtTime(vol * ((Math.floor(t*2.5)%2) ? 1 : 0), t, 0.01); } };
}
function klap() {   // black-out: korte doffe klap van de schakelaars
  if (!ctx) return; const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = "sine"; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(40, t+0.25);
  g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t+0.4); o.connect(g); g.connect(master); o.start(t); o.stop(t+0.45);
}
function maak() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = 0.35; master.connect(ctx.destination);
  motorGeluid("BB", 48, 180); motorGeluid("SB", 51, 190); motorGeluid("GS3", 75, 320);
  pompGeluid("CP", 210); pompGeluid("VB", 260); pompGeluid("VS", 270); toeter();
}
window.geluidAan = v => { aan = v; if (aan && !ctx) maak(); if (ctx) { aan ? ctx.resume() : ctx.suspend(); } knop(); };
function knop() { document.querySelectorAll("[data-geluid]").forEach(b => { b.textContent = aan ? "🔊 Geluid aan" : "🔇 Geluid uit"; b.classList.toggle("on", aan); }); }
document.querySelectorAll("[data-geluid]").forEach(b => b.onclick = () => geluidAan(!aan)); knop();
let wasStroom = true, alarmStil = 0;
window.alarmStil = () => { alarmStil = 30; };
EXTRA.tick.push((dt, dtReal) => {
  const stroom = !window.BOORDNET || BOORDNET();
  if (wasStroom && !stroom) klap(); wasStroom = stroom;
  alarmStil = Math.max(0, alarmStil - dtReal);
  if (!aan || !ctx) return;
  for (const k of ["BB","SB"]) { const m = HM[k]; bronnen[k].zet(m.rpm, m.rpm > 30 ? Math.min(0.5, 0.18 + m.rpm/3000) : 0); }
  const g3 = window.GS3D ? GS3D.rpm : 0; bronnen.GS3.zet(g3, g3 > 30 ? 0.12 : 0, 75);
  bronnen.CP.zet(0, PUMPS.CP.on ? 0.05 : 0); bronnen.VB.zet(0, PUMPS.VB.on ? 0.04 : 0); bronnen.VS.zet(0, PUMPS.VS.on ? 0.04 : 0);
  let alarm = false; for (const f of EXTRA.msgs) { if (f().some(x => x[0]==="alarm")) { alarm = true; break; } }
  if (!alarm) alarm = FLOW.msgs.some(x => x[0]==="alarm");
  bronnen.toeter.zet(0, alarm && !alarmStil ? 0.05 : 0);
});
})();
