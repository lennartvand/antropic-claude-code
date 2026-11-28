# Vuile olie MK-achter – interactief schema

Open `vuilolie_simulator.html` in een browser (offline, één bestand). Zelfde bediening als de ballastsimulator.

- **Bron:** Illustrator-tekening `vuil olie mk achter 0.2` (22-03-2026).
- **Bediening:** klik op een afsluiter om hem open/dicht te zetten. Afsluiter **1** (BB en SB) is een driewegkraan: *voorsmeren* (carter → voorsmeerpomp) of *vuile olie* (carter → carterpomp). Klik op een pomp om hem aan/uit te zetten.
- **Taken:** carter HM BB, carter HM SB, keerkoppeling BB, keerkoppeling SB, lekbak, of vrij oefenen. Met stappenplan, oranje hints, "Zet alles in doelstand" en "Ruststand".
- **Meldingen:** pomp gestart voordat alles klaarstaat, carterpomp droog, voorsmeerpomp droog of tegen dichte afsluiter, vuile-olietank (bijna) vol, lekbak leeg (open zuigeind).
- Inhouden en snelheden zijn **indicatief** (alleen %).

**Aannames en open vragen** staan in het zijpaneel van de simulator (BB/SB-volgorde, standen van afsluiter 1, ruststand, 2 en 3 BB in serie, persafsluiter voorsmeerpomp, voorsmeerpomp SB, aansluiting lekbak).

**Bouwen:** wijzig `bron/sim_template.html` en draai `python3 vuilolie/bron/build.py`. De pompplaatjes (`bron/*.b64`) zijn uit de tekening geknipt.
