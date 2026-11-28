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
  5: () => [["MACHINEKAMER|VENTILATOR VOOR",20,999,1000,"LUCHT|ROOSTER|VOOR"],["MACHINEKAMER|VENTILATOR ACHTER",275,984,1000,"LUCHT|ROOSTER|ACHTER"],["OVERDRUK|VENTILATOR   VERWARMING",530,1927,2000,"BEDRIJF"]].map(([n,x,r1,r2,z])=>
       vak(x,60,240,48,n,11) + pomp(x+38,150,true) + status(x+85,118,75,"READY","#4cb82f") + status(x+85,143,75,`${r1}  RPM`) + status(x+85,168,75,`${r2}  RPM`)
       + vak(x+165,125,72,55,z,9) + (z!=="BEDRIJF"?status(x+165,185,72,"OPENEN","#c8c42a"):"")
       + knop(x,215,75,65,x===530?"AAN":"START","x") + knop(x+82,215,75,65,"RPM|PLUS","x") + knop(x,288,75,65,x===530?"UIT":"STOP","x") + knop(x+82,288,75,65,"RPM|MIN","x")
       + (x===530 ? knop(x+165,215,72,65,"AAN","x")+knop(x+165,288,72,65,"UIT","x") : knop(x+165,288,72,65,"AUTO","x"))).join(""),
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
  gen: () => { const kol = [["GENERATOR|3","11483  HR"],["MICROGRID","2206  HR"],["AS|GENERATOR","HM BEDRIJF"],["GENERATOR|1","921  HR"],["GENERATOR|2","899  HR"]];
     return `<path d="M40,72 H330 M420,72 H770" stroke="#6be04a" stroke-width="4"/>` + vak(40,30,90,36,"BOORDNET|VOOR|SCHIP",9) + vak(345,30,90,36,"BOORDNET|ACHTER|SCHIP",9)
     + vak(20,105,85,34,"WAL|VOEDING",10) + ["VS","PILOT","AS","PILOT","STORING","SPANNING","ST.ACCU 1","28.3  V","ST.ACCU 2","27.1  V"].map((s,i)=>status(20,145+i*24,85,s)).join("")
     + status(115,105,80,"0   V") + status(115,130,80,"0.0  Hz") + vak(115,157,80,48,"INFO|WAL",10) + vak(115,212,80,48,"GENERATOR|OVERNAME|BIJ UITVAL",8)
     + status(205,105,80,"0   V") + status(205,130,80,"0.0  Hz") + vak(205,157,80,48,"INFO|GENERATOR",10) + vak(205,212,80,40,"SYNCHRO|NISATIE",9)
     + status(295,105,80,"232   V") + status(295,130,80,"49.9  Hz") + vak(295,157,80,48,"INFO|MICROGRID",10)
     + kol.map(([n,u],i)=>{ const x = 385+i*82; return vak(x,100,76,40,n,9) + status(x,146,76,u) + status(x,170,76,u==="HM BEDRIJF"?"VOORLADEN":u) + status(x,194,76,"READY",i===1?"#4cb82f":null)
         + status(x,218,76,i>2?"COMAP DCU":"STORING",i===2?"#d93030":null) + status(x,242,76,"BEDRIJF",i===1||i===3?"#4cb82f":null) + knop(x,272,76,60,"START","x") + knop(x,338,76,40,"STOP","x"); }).join("")
     + t(400,392,"voorbeeldwaarden (foto) · niet gesimuleerd",10,"middle","#9fb3d9","normal"); },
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
  <div id="emsNoot">Simulatie. Werkend: carterpomp en vuiloliepomp (Machinekamer AS 4-5), alarmen, dekverlichting. Overige waarden zijn voorbeeldwaarden van de foto's.</div></div>`;
document.body.appendChild(bg);
const sluit = () => { open = false; bg.classList.remove("open"); };
window.openEMS = (p, n) => { open = true; if (p) pagina = p; if (n) mkas = n; bg.classList.add("open"); teken(); };
bg.querySelector("#emsSluit").onclick = sluit;
bg.addEventListener("click", e => { if (e.target === bg) return sluit();
  const g = e.target.closest("[data-a]"); if (!g) return; const a = g.dataset.a;
  if (a.startsWith("tab:")) { const p = a.slice(4); if (p==="mkas" && pagina==="mkas") mkas = mkas%5 + 1; pagina = p; }
  else if (a==="cpStart") PUMPS.CP.on = true; else if (a==="cpStop") PUMPS.CP.on = false;
  else if (a==="vpStart") vuilPomp = TANK.VOT.lvl > 0.001; else if (a==="vpStop") vuilPomp = false;
  else if (a==="licht") licht[g.dataset.n] = !licht[g.dataset.n]; else if (a==="licht0") licht["VAAR"] = !licht["VAAR"];
  else if (a==="reset") { for (let i=log.length-1;i>=0;i--) if (!log[i].actief) log.splice(i,1); }
  teken(); });
document.addEventListener("keydown", e => { if (e.key==="Escape" && open) sluit(); });
document.querySelectorAll("[data-ems]").forEach(b => b.onclick = () => openEMS(b.dataset.ems || null, +b.dataset.emsn || null));

function teken() {
  if (!open) return;
  bg.querySelector("#emsKlok").textContent = `${datum(nu())} ${d2(nu().getHours())}:${d2(nu().getMinutes())}`;
  const vol = pagina==="com";
  bg.querySelector("#emsPag").innerHTML = PAG[pagina]();
  bg.querySelector("#emsPag").setAttribute("transform", vol ? "translate(0,0)" : "translate(0,20)");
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
