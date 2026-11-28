# Vuile olie MK-achter – interactief schema (2D en 3D)

Twee losse HTML-bestanden, offline te openen in Chrome, Edge of Firefox:

| Bestand | Wat |
|---|---|
| `vuilolie_simulator.html` | 2D-schema, naar Illustrator-tekening `vuil olie mk achter 0.2` (22-03-2026). |
| `vuilolie_3d.html` | 3D-machinekamer met dezelfde bediening: 2× Caterpillar C32 (geel, zonder uitlaatsysteem), 2× keerkoppeling Masson MMW 4250, carterpomp, lekbak, vuile-olietank, voorsmeerpompen en leidingen. Three.js zit in het bestand (geen internet nodig). |

**Bediening (beide):** klik op een afsluiter om hem open/dicht te zetten. Afsluiter **1** (BB en SB) is een driewegkraan: *voorsmeren* (carter → voorsmeerpomp) of *vuile olie* (carter → carterpomp). Klik op een pomp om hem aan/uit te zetten. In 3D kan ook op de labels geklikt worden; slepen = draaien, rechts slepen = schuiven, scrollen = zoomen. Knoppen voor standaardaanzichten, vloerplaten en doorzichtige motoren.

**Taken:** carter HM BB, carter HM SB, keerkoppeling BB, keerkoppeling SB, lekbak, of vrij oefenen. Met stappenplan, oranje hints, "Zet alles in doelstand" en "Ruststand".

**Meldingen:** pomp gestart voordat alles klaarstaat, carterpomp droog, voorsmeerpomp droog of tegen dichte afsluiter, vuile-olietank (bijna) vol, lekbak leeg (open zuigeind).

## Gegevens
In `bron/gegevens.js` (één plek voor 2D en 3D):
- `carter_hm_l: 138`: carter per hoofdmotor (Caterpillar C32), 138 L smeerolie (opgegeven door Lennart).
- `keerkoppeling_l`, `lekbak_l`, `vuilolietank_l`, `carterpomp_l_min`: nog `null` (wordt opgezocht).
- Bij `null` rekent de simulator met een indicatieve waarde (keerkoppeling 40 L, lekbak 30 L, vuile-olietank 1000 L, pomp 20 L/min) en toont hij alleen %.

**3D:** realistische weergave (omgevingslicht met reflecties, filmische belichting, afgeronde randen, verf- en traanplaattexturen, machinekamer met huid, spanten en TL-verlichting; de wand aan de kant van de kijker is onzichtbaar). Afsluiters zijn echte kleppen met handwiel: groen = open, rood = dicht; bij de driewegkraan wijst de hendel naar de open uitgang. Vaste onderdelen worden bij het laden samengevoegd, zodat het ook op een eenvoudige pc vlot draait. Maten en plaatsing zijn **schematisch**, afgeleid van de 2D-tekening, niet opgemeten. De kleur van de keerkoppelingen (grijsblauw) is een aanname.

**Aannames en open vragen** staan in het zijpaneel (BB/SB-volgorde, standen van afsluiter 1, ruststand, 2 en 3 BB in serie, persafsluiter voorsmeerpomp, voorsmeerpomp SB, aansluiting lekbak).

## Bouwen
Wijzig alleen de bestanden in `bron/` en draai daarna:
```bash
python3 vuilolie/bron/build.py
```
| Bronbestand | Inhoud |
|---|---|
| `gegevens.js` | Inhouden en pompcapaciteit. |
| `logica.js` | Gedeeld: routes, stroming, stappenplan, meldingen, simulatielus. |
| `zijpaneel.html` | Gedeeld zijpaneel. |
| `sim_template.html` | 2D-weergave (SVG). |
| `sim3d_template.html` | 3D-weergave (three.js r147). |
| `*.b64` | Pompplaatjes voor 2D, geknipt uit de tekening. |
| `lib/` | three.js r147 met OrbitControls, RoomEnvironment, RoundedBoxGeometry en BufferGeometryUtils (MIT-licentie, `three-LICENSE.txt`). |
