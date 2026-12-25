# Vuile olie MK-achter – interactief schema (2D en 3D)

Trainingssimulator vuile olie, hoofdmotoren en boordnet voor de **MTS Sumatra**.
Gemaakt door **Lennart van Dijkum** · **versie 1.0** · december 2026.

In beide simulators staat bovenaan het zijpaneel klein "MTS Sumatra · versie 1.0" met de knop **ℹ Over**. Die opent de pagina *Over & updates*: wat het programma is, wie het gemaakt heeft (de naam staat alleen daar), dat het een trainingsmiddel is (instructies aan boord gaan altijd voor) en alle updates per datum. Een overzicht voor rederij en kantoor staat in `Vuilolie_simulator_overzicht.pdf` (bron: `docs/overzicht.html`).

Twee losse HTML-bestanden, offline te openen in Chrome, Edge of Firefox:

| Bestand | Wat |
|---|---|
| `vuilolie_simulator.html` | 2D-schema, naar Illustrator-tekening `vuil olie mk achter 0.2` (22-03-2026). |
| `vuilolie_3d.html` | 3D-machinekamer met dezelfde bediening: 2× Caterpillar C32 (oker-geel zoals op de foto's, met luchtfilter, waterafscheiders, koelwaterleidingen, bedieningskast en geïsoleerde uitlaten), 2× keerkoppeling Masson MMW 4250, carterpomp, lekbak, vuile-olietank, voorsmeerpompen en leidingen, GS3, hoofdschakelbord met EMS, microgridkast, beunkoelers en ventilatie. Three.js zit in het bestand (geen internet nodig). |

**Bediening (beide):** klik op een afsluiter om hem open/dicht te zetten. Afsluiter **1** (BB en SB) is een driewegkraan: *voorsmeren* (carter → voorsmeerpomp) of *vuile olie* (carter → carterpomp). Klik op een pomp om hem aan/uit te zetten. In 3D kan ook op de labels geklikt worden; slepen = draaien, rechts slepen = schuiven, scrollen = zoomen. Knoppen voor standaardaanzichten, vloerplaten en doorzichtige motoren.

**Taken (8 + vrij oefenen):** carter HM BB leeg, carter HM SB leeg, keerkoppeling BB leeg, keerkoppeling SB leeg, lekbak leeg, carter GS3 leeg, verversen HM BB, verversen HM SB, of vrij oefenen. Met stappenplan, oranje hints, "Zet alles in doelstand" en "Ruststand".

**Meldingen:** pomp gestart voordat alles klaarstaat, carterpomp droog, voorsmeerpomp droog of tegen dichte afsluiter, vuile-olietank (bijna) vol, lekbak leeg (open zuigeind).

## Hoofdschakelbord (3D)
Tussen de motoren staat het hoofdschakelbord (grijs, 4 deuren) met het EMS-paneel; klik op het scherm om het EMS te openen. Schakelaar "Hoofdschakelbord" om het te verbergen. De motoren staan 0,9 m verder uit elkaar (hart op ±2,5 m). Front van het bord naar BB. Het bord staat op vloerplaatniveau (0,9 m boven de bilge) op een stalen onderstel; daaronder lopen de kabels naar de motoren. Het EMS-scherm zit op ooghoogte als je over de platen loopt. 

## Machinekamer en uitlaten (3D)
Naar de foto's: grijs geverfde bodem, witte wanden en plafond met verstijvingen, 12 TL-armaturen, leidingen en een kabelbaan tegen het dek. Wanden zijn alleen van binnenuit zichtbaar (de wand aan de kant van de kijker kijk je doorheen; het plafond verdwijnt van bovenaf). Zilveren, gewatteerd geïsoleerde uitlaten van de turbo's omhoog en langs het dek naar achteren. Op de motoren: zwarte kabelboom, blauwe slang naar de expansietank, stickers KOELWATER. Schakelaars **Machinekamer** en **Uitlaten** om ze te verbergen. Bij een black-out gaan de TL-lampen uit. Maten van de ruimte en de loop van de uitlaten zijn aannames.

## Extra realisme
- **Geluid** (knop in het zijpaneel, standaard uit): motorgebrom dat meegaat met het toerental (HM BB/SB, GS3), carterpomp en voorsmeerpompen, alarmtoeter bij een alarm, klap bij een black-out. Gemaakt in de browser, geen geluidsbestanden.
- **Beweging**: motoren trillen als ze draaien (harder bij droog draaien), warmte boven de uitlaten, wijzers op de manometers (oliedruk, gasoliedruk, Racor) en op de paneelmeters van het hoofdschakelbord lopen mee, peilglas koelwater volgt het niveau.
- **Uiterlijk**: oliesporen op de motoren, ADR-MXLI-stickers op de expansietanks, vloerplaten standaard aan en half doorzichtig, hoofdschakelbord met meters/lampjes/nokkenschakelaars en roosters, koelwater: per motor 4 leidingen (HT in/uit met rode band, LT in/uit met blauwe band) laag aan de voorkant, onder de vloerplaten naar voren naar de beunkoelers in de voorste hoeken (BB en SB). Op de beunkoeler BB zitten ook GS3 (2 leidingen) en de microgrid. De microgrid-kast staat op de platen, vlak voor de beunkoeler BB: 2 deuren die je in 3D open en dicht klikt; links (als je ervoor staat) de gelijkrichter, rechts de microgrid (omvormer, accumodules, koelunit onderin met 2 leidingen naar de beun BB). Afmetingen van de beunkoelers en de kast zijn een aanname. Brandstofleidingen Racor → duplexfilter (plaatsen aanname).
- **Loopmodus** (optie, vinkje in de bovenbalk): rondlopen op ooghoogte met W/A/S/D of pijltjes (Shift = sneller, slepen = rondkijken, knoppen voor touch); je botst tegen motoren, kasten en wanden. Een standaardaanzicht kiezen zet de loopmodus uit.
- **Gedrag**: koude motor zwaar belasten → waarschuwing (eerst opwarmen tot ±60 °C); koelwaterniveau (onderhoudspaneel) te laag → temperatuur loopt op, stop bij 104 °C; warme olie is dunner en wordt sneller weggepompt; vervuild gasoliefilter (oud filter na het interval, of instructeur) → lage brandstofdruk, haalt het volle toerental niet. Instructeur-menu "Storing inzetten…" in het zijpaneel.

## Beeldkwaliteit en snelheid (3D)
Alles staat in `bron/beeld.js`.
- **Keuze "Beeld"** in de bovenbalk: *Automatisch* (standaard) verlaagt eerst de scherpte en dan de effecten als het beeld onder ±48 per seconde zakt, en probeert later weer hoger; *Maximaal* houdt alles aan; *Snel* is voor een trage computer.
- **Beeld:** spiegelingen van de machinekamer zelf (TL-buizen, wanden, platen), contactschaduw in hoeken en onder onderdelen (AO), zachte schaduw van 4096 × 4096, slijtage en stof in verf en metaal, lichte gloed rond lampen en 4× randverzachting. Zonder WebGL2 valt het terug op gewoon tekenen.
- **Licht:** het licht van de 12 TL-armaturen (zachte schaduw en twee weerkaatsingen) is vooraf berekend en staat in `bron/licht.b64`. Na elke verandering aan vaste onderdelen in 3D opnieuw berekenen (ongeveer 1 minuut, vraagt Node met Playwright):
  ```bash
  python3 vuilolie/bron/build.py && node vuilolie/bron/bak_licht.js && python3 vuilolie/bron/build.py
  ```
  Vergeet je dat, dan werkt alles nog, maar met vlak licht en een melding in de console.
- **Snelheid:** vaste onderdelen zijn per bewegend deel samengevoegd (klikbare onderdelen blijven onzichtbaar bestaan op laag 1), eerst wordt alleen de diepte getekend, de schaduw wordt alleen vernieuwd als er iets verandert, en noodlampen die uit zijn kosten geen rekentijd.
- **Let op bij uitbreiden:** iets dat beweegt, verdwijnt of van kleur verandert, moet in de lijsten `W` (bewegend deel), `los` of `vm` (materiaal) bij de aanroep van `samenvoegen` in `sim3d_template.html`. Werpt het schaduw, zet het dan ook in de functie bij `maakBeeld`.

## GS3 (3D)
Caterpillar C4.4 (64,4 kVA) in een fluisterkist, tussen de schroefas van HM SB en de trap, met ±90 cm vrije ruimte naar de trap. Statuslampjes volgen het EMS (groen = in bedrijf, rood = storing); klik op GS3 opent het EMS op GENERATOREN. De lekbak staat nu onder de trap. Kist wit. Maten (2,2 × 1,0 × 1,35 m) zijn aannames.

## GS3 lokaal paneel (gs3.js)
GS3 staat op een stalen fundatie op vloerplaatniveau. Zwarte kast met DEIF-regelaar boven de fluisterkist (naast RVS-tank "Koelwater hulpmotor 3"), naar de foto's. Knop "GS3 lokaal paneel (DEIF)" of klik op de kast in 3D.
- Scherm 3 pagina's (pijltjes/OK): 1/3 U-Supply, Speed, Run absolute (11484 hrs), datum/tijd; 2/3 P. Oil, T. Coolant, T. Fuel, LoadSpeed; 3/3 T Intake Man, P. Boost, Fuel Rate, Trip fuel. Statusregel ENGINE READY/RUNNING · REMOTE/MANUAL.
- AUTO (REMOTE, EMS bedient) / MAN (lokaal START/STOP). POWER ON/OFF, NOODSTOP (blokkeert ook start vanuit EMS), ALARM RESET. Rood/groen vierkant = generatorschakelaar open/gesloten.
- Gekoppeld aan GS3 in het EMS; draaiuren lopen op en staan ook in het EMS. Bevestigd: de knop met het draaikolkje is AUTOMAAT (groen ledje = automaat, REMOTE). Bevestigd: de knop met de twee pijltjes (⇄) is handbediening (MAN), POWER OFF stopt GS3. Het sleutelschakelaartje (Schneider) is het slot van de kast (bevestigd).

## Carter GS3 leegpompen
Carter GS3 (C4.4) = 11 L (`carter_gs3_l`). Taak **Carter GS3 leeg**: via afsluiter **5 GS3** (aftap carter GS3, aanname: aparte afsluiter, aansluiting op de zuigleiding naar de carterpomp) met de carterpomp naar de vuile-olietank. Leerpunt: in de haven voedt GS3 het boordnet; eerst GS1/GS2 + microgrid bijzetten, dan GS3 stoppen, anders black-out en geen spanning op de carterpomp. GS3 met een (bijna) leeg carter start niet (DEIF) en valt uit bij lage oliedruk. Knop "Carter GS3 vullen (11 L)".

## Noodverlichting bij black-out
Zodra het EMS geen boordnetbron heeft (geen GS3, en ook niet GS1/GS2/asgenerator via de microgrid): 3D wordt schemerig en alleen de noodlampen branden (5 stuks; die boven de trap met groen bordje UITGANG is opgegeven, de andere plekken zijn een aanname). 2D: verduisterd met lichtplekken en een rode balk. Op de accu's werken nog: EMS-paneel, bedieningskasten hoofdmotoren, voorsmeerpompen. Carterpomp en vuiloliepomp vallen uit en starten niet. Komt er een bron terug, dan gaat het licht weer aan.

## Fouten hebben gevolgen (schade.js)
Wat je ziet als het misgaat (2D en 3D; lesweergave, geen voorspelling van echte schade):
- **Motor draaien zonder smeeroliefilter**: olie spuit uit het filterhuis (±5 L/s), plas op de vloer groeit, carter loopt leeg, oliedruk zakt.
- **Motor starten zonder olie**: geen oliedruk, motor loopt onrustig en rookt, na ±3 s **motorschade** (lagers vast); motor start daarna niet meer.
- **Keerkoppeling inschakelen zonder olie**: slipt, wordt heet en rookt, na ±5 s **keerkoppeling defect** (schakelt niet meer in).
- **Vuldop eraf bij draaiende motor**: olienevel uit de vulpijp. **Ontluchting gasoliefilter open bij draaiende motor**: gasolie spuit eruit (gasolieplas). **Filter nagetrokken**: lekt.
- **Carterpomp te lang droog**: na ±20 s warm (rook), na ±60 s **carterpomp defect**.
- **Vuile-olietank vol en doorpompen**: tank **loopt over**, vuile olie op de vloer.
- Knop **Schade herstellen + opruimen** (zijpaneel, voor de instructeur) zet alles weer heel en ruimt de plassen op.

## Bedieningskast hoofdmotoren
In 2D en 3D (knoppen "Bedieningskast BB/SB" in het zijpaneel, of klik op de kast). Het scherm volgt de foto's van de echte kast:
- **Home** (meters: uitlaat, olie­druk, toerental, olietemp, koelwater HT, schroef-RPM en de vakjes eronder), **Hendel** (hendel, PWM %, KK druk/temp), **Motordata 1 en 2**, **Draaiuren**. Bladeren met << / >> / Home.
- Knoppen **Start**, **Stop**, **EM-STOP**, **NOOD CONTROL**; fysieke **noodstop** (rood, gele kraag) en groene **gereed/reset**-knop; een hendel (brug) om vooruit/neutraal/achteruit en gas te geven.
- Stilstaande motor: het scherm toont wat de echte kast dan toont (J1939 "niet beschikbaar": -273 / -40 / 0).
- Koppeling met de vuile olie: melding als het carter of de keerkoppeling wordt leeggepompt terwijl de motor draait, lage oliedruk bij een (bijna) leeg carter (de motor valt dan uit in de simulatie), het stappenplan controleert eerst dat de motor stilstaat.
- **Alle waarden zijn een simulatie (indicatief)**, geen gegevens van de motor. Aangenomen: starten alleen in neutraal; groene knop = gereed/reset.

## Verversen hoofdmotoren
Taken **Verversen HM BB / SB**, naar de gebruiksaanwijzing "C32 HOMO Verversen" (mts Sumatra). Stappenplan met kopjes Voorafgaand, Smeeroliefilters, Gasoliefilters, Carterdampfilters, Proefdraaien. Stappen met ☐ (monster, filtervoorraad, lock-out, lekkages, Marad-administratie) vink je zelf af; de rest controleert het programma.
- **Onderhoudspaneel** per motor (knop "Onderhoud BB/SB", of in 3D klikken op filters/vuldop/peilstok): vuldop, peilstok (MIN / 50% / MAX), vulpistool, 2 smeeroliefilters (vullen met schone olie, handvast plaatsen), duplex-gasoliefilter CAT 1R-0755 met omschakelaar in 5 standen, drukmeters, ontluchtingskraantje en opvulpompje, 4 carterdampfilters (klein + groot met "TOP").
- Gasoliefilter: keuze **methode 1** (nieuw filter leeg, tijdens proefdraaien via 75-25 en 50-50 naar het nieuwe filter) of **methode 2** (half vullen, ontluchten met het opvulpompje).
- Wat er misgaat: vuldop dicht → vacuüm, pomp zuigt nauwelijks; na het leegpompen loopt er olie na (5 min); filter leeg geplaatst of nagetrokken; "TOP" verkeerd om; motor starten zonder filter; te snel naar het nieuwe gasoliefilter → motor sputtert of slaat af; vuldop eraf of ontluchting open bij draaiende motor; carter te vol.
- **Racor-voorfilters gasolie**: 3 per motor, tussen de motoren, met de lekbak in de vloerplaten en de filters erboven, elk met een kogelkraantje voor en achter; standaard 2 in gebruik en 1 standby. Vervangen hoort bij het verversen (interval 1000 uur). Geen enkel element open → motor slaat af. In 3D kun je direct op de kogelkraantjes klikken. Werkwijze vervangen is een aanname (kraantjes dicht, element vervangen, kraantjes open).
- Smeerolie- en gasoliefilters hangen bij beide motoren aan de buitenkant (HM BB: BB-zijde, HM SB: SB-zijde). De Racor-filters staan tussen de motoren.
- Bij het afronden van de administratie wordt de verversing vastgelegd; het zijpaneel toont uren sinds verversen / interval (1000 uur, Marad).
- Ook de taken "Carter HM leeg" hebben nu de stap "vuldop eraf" (en aan het eind "vuldop erop").


## EMS-scherm (Weintek)
Knop "EMS-scherm" in het zijpaneel. Naar de foto's: tabbladen INFO, GENERATOREN, MACHINEKAMER VS 1-2 (nog geen foto), MACHINEKAMER AS 1-5 (opnieuw klikken = volgende pagina), DEKVERLICHTING, ALARM, COMMUNICATIE.
- Werkend: **carterpomp START/STOP** (MK AS 4-5), **vuiloliepomp** (aanname: pompt de vuile-olietank leeg voor afgifte, indicatief 40 L/min), alarmpagina met de alarmen uit de simulatie (tijd van eerste melding, RESET ALARM wist de opgeloste), dekverlichting aan/uit.
- **GENERATOREN** werkt: het black-outmodel uit `EMS_SCHERP_scenarios_Lennart.html` (Lennart van Dijkum; bron SI Blackout gecorrigeerd v2.pdf, rev. 1) is overgenomen in de opmaak van het EMS-paneel. START/STOP voor GS3, microgrid, asgenerator, GS1, GS2; synchronisatie en generatorovername AAN/UIT; groene/zwarte railen en schakelaars; STORING/COMAP rood. Onder het scherm: 11 scenario's (vaart, laden, lossen), Volgende stap, Herstelchecklist, Storingen, Open punten. Black-out en storingen komen in de alarmlijst. De **asgenerator zit op de BB-hoofdmotor**: alleen beschikbaar als HM BB draait; stopt HM BB terwijl de asgenerator het boordnet voedt → black-out → GS3 automatisch (p.2). Scenario 'Vaart' start HM BB. Startsituatie van de simulator: 'Haven • stilliggend op GS3' (aanname, niet uit de instructie). In 3D staat de asgenerator (grijze elektromotor met traanplaat afscherming) op de BB-keerkoppeling. Instructiemodel, geen gevalideerde PLC-logica.
- **Ventilatie** (MK AS 5-5) werkt: zie het hoofdstuk Ventilatie machinekamer.
- Overige waarden (diepgang, tanks) zijn **voorbeeldwaarden van de foto's**, geen simulatie.

## Gegevens
In `bron/gegevens.js` (één plek voor 2D en 3D):
- `carter_hm_l: 138`: totale smeerolievulling per hoofdmotor (C32), inclusief filters en koeler (opgegeven door Lennart). Het carter zit bij MAX op 138 − `olie_in_systeem_l` (indicatief 13 L) = 125 L.
- `olie_in_systeem_l`, `oliefilter_l`, `naloop_l`, `peil_min_l`: nog onbekend, indicatief 13 / 2,5 / 5 / 100 L.
- `vuilolietank_l: 1300` (1,3 m³, opgegeven door Lennart). `verversinterval_uren: 1000`.
- `keerkoppeling_l`, `lekbak_l`, `carterpomp_l_min`: nog `null` (wordt opgezocht).
- `hm_stationair_rpm`, `hm_max_rpm`, `kk_reductie`, `draaiuren_bb`, `draaiuren_sb` (1975, van de foto): voor de bedieningskast.
- Bij `null` rekent de simulator met een indicatieve waarde (keerkoppeling 40 L, lekbak 30 L, vuile-olietank 1000 L, pomp 20 L/min) en toont hij alleen %.

**3D:** realistische weergave (omgevingslicht met reflecties, filmische belichting, afgeronde randen, verf- en traanplaattexturen, in een machinekamer met wanden, plafond en TL-verlichting naar de foto's). Afsluiters zijn echte kleppen met handwiel: groen = open, rood = dicht; bij de driewegkraan wijst de hendel naar de open uitgang. Vaste onderdelen worden bij het laden samengevoegd, zodat het ook op een eenvoudige pc vlot draait. Maten en plaatsing zijn **schematisch**, afgeleid van de 2D-tekening, niet opgemeten. De kleur van de keerkoppelingen (grijsblauw) is een aanname.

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
| `motor.js` | Gedeeld: motorsimulatie en scherm van de bedieningskast. |
| `ems.js` | Gedeeld: EMS-scherm. |
| `gs3.js` | Gedeeld: lokaal DEIF-paneel GS3. |
| `schade.js` | Gedeeld: gevolgen van fouten (schade, plassen, rook). |
| `geluid.js` | Gedeeld: geluid (Web Audio). |
| `onderhoud.js` | Gedeeld: verversen (taken, onderdelen, onderhoudspaneel). |
| `beeld.js` | Alleen 3D: beeldkwaliteit, samenvoegen, automatische kwaliteit. |
| `bak_licht.js`, `licht.b64` | Alleen 3D: vooraf berekend lamplicht en het script dat het maakt. |
| `zijpaneel.html` | Gedeeld zijpaneel, met versie en de pagina *Over & updates* (lijst `UPD`: bij elke nieuwe versie aanvullen). |
| `sim_template.html` | 2D-weergave (SVG). |
| `sim3d_template.html` | 3D-weergave (three.js r147). |
| `*.b64` | Pompplaatjes voor 2D, geknipt uit de tekening. |
| `lib/` | three.js r147 met OrbitControls, RoomEnvironment, RoundedBoxGeometry en BufferGeometryUtils (MIT-licentie, `three-LICENSE.txt`). |

## Ventilatie machinekamer (EMS Machinekamer AS 5-5)
- Tabblad 5 van Machinekamer AS werkt: ventilator **voor** en **achter** met START/STOP, RPM PLUS/MIN (stappen van 100, 200–1000 rpm) en AUTO (aanname: toeren regelen op de machinekamertemperatuur). Het luchtrooster opent na het starten (±20 s, OPENEN → OPEN) en sluit na het stoppen. Overdrukventilator met verwarming: AAN/UIT, toeren en verwarming AAN/UIT (geen invloed op de temperatuur).
- Temperatuurmodel (indicatief, aanname): draaiende hoofdmotoren (meer bij hogere belasting) en GS3 warmen de machinekamer op, de luchtstroom van de ventilatoren voert de warmte af naar buiten. Buitentemperatuur kiezen in het zijpaneel (winter 5 °C, voorjaar 18 °C, zomer 30 °C, hittegolf 35 °C). De temperatuur staat onder op tabblad 5 en achter "MK" in het zijpaneel.
- Gevolgen: vanaf 45 °C een waarschuwing, vanaf 55 °C alarm (ook op de alarmpagina). Boven 50 °C haalt een hoofdmotor het volle toerental niet meer, en de luchtinlaattemperatuur op de bedieningskast loopt mee. Hoofdmotor draaien zonder ventilatie geeft een melding over luchttekort.
- Bij een black-out vallen de ventilatoren uit en starten ze niet vanzelf. De herstelstappen "Ventilatie STOP" en "Ventilatie START" in het black-outmodel bedienen de ventilatoren ook.
- 3D: de ventilatie-inlaat komt door het dek boven GS3 binnen (ventilator met draaiende rotor, toerental van ventilator achter). Er zijn drie aftakkingen: naar voren langs de DEIF-kast en het koelwatertankje van GS3, naar SB, en naar BB (voor de trap langs). Klik op het kanaal om het EMS op tabblad 5 te openen. De plaats van ventilator voor is nog onbekend; maten en loop van het kanaal zijn een aanname.

## Updates
Dezelfde lijst staat in het programma onder **ℹ Over**.

**25 december 2026**
- 3D-licht vernieuwd: licht van de 12 TL-armaturen vooraf berekend, met zachte schaduw en weerkaatsing.

**23 december 2026**
- 3D-beeld vernieuwd (spiegelingen, contactschaduw, scherpere schaduwen, contrast, slijtage) en ongeveer 80 % minder tekenopdrachten per beeld.
- Keuze "Beeld" in de bovenbalk: Automatisch, Maximaal of Snel.

**15 december 2026 · versie 1.0**
- Pagina *Over & updates* in het programma (knop ℹ Over), met de naam van de maker.
- 3D: blauwe kast aan het voorschot weggehaald.
- Overzichtsdocument (PDF) voor rederij en kantoor: wat het programma kan en oplevert, met ADN en CDNI.

**11 december 2026**
- Ventilatie machinekamer werkt (EMS MK AS 5-5): start, stop, toeren, automaat, rooster.
- Machinekamertemperatuur met seizoenen; te warm geeft alarm en minder vermogen van de hoofdmotoren.
- 3D: ventilatie-inlaat boven GS3 met aftakkingen naar BB, SB en voren.

**10 december 2026**
- 3D-machinekamer naar de foto's (wanden, plafond, TL, leidingen, geïsoleerde uitlaten, motordetails).
- Geluid, opwarmen, koelwaterniveau, warme olie loopt sneller weg, vuil gasoliefilter, instructeur-storingen.
- Trillende motoren, meters met wijzers, warmte boven de uitlaat, vuil en stickers, half doorzichtige vloerplaten, loopmodus (optie).
- Hoofdschakelbord op vloerplaatniveau met kabels eronder en EMS-scherm op ooghoogte; Racor-filters hoger.
- HT/LT-koelwater onder de platen naar de beunkoelers in de hoeken; GS3 op vloerplaatniveau met koelwater naar beunkoeler BB.
- Microgridkast aan BB met twee deuren (gelijkrichter links, microgrid rechts) en eigen koelunit.
- Correctie: ringen en kogelkraantjes van de Racor-filters op de juiste hoogte.

**28 november 2026 · eerste versie**
- Interactief schema met werkende afsluiters en pompen; carter hoofdmotor 138 L.
- 3D-versie met C32-hoofdmotoren en Masson-keerkoppelingen; 2D en 3D delen de logica.
- Werkende bedieningskast hoofdmotoren.
- Verversen volgens C32 HOMO Verversen, onderhoudspaneel, vuile-olietank 1,3 m³.
- Racor-voorfilters met kogelkraantjes; filters HM BB aan de buitenkant.
- EMS-scherm (Weintek) met carterpomp en tabblad GENERATOREN met het black-outmodel; asgenerator op HM BB.
- GS3 (Cat C4.4, fluisterkist) met lokaal DEIF-paneel; carter GS3 (11 L) leegpompen.
- Fouten hebben zichtbare gevolgen (olie spuit, plassen, rook, schade).
- Noodverlichting bij black-out.
