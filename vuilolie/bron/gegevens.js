/* ---- GEGEVENS: vul hier de echte waarden in. null = nog niet bekend (dan rekent de simulator met een indicatieve waarde en toont alleen %). ---- */
const GEGEVENS = {
  carter_hm_l: 138,          // totale smeerolievulling per hoofdmotor (C32): carter + filters/koeler, liter
  olie_in_systeem_l: null,   // deel daarvan dat in filters, koeler en leidingen zit; leeg = indicatief 13
  oliefilter_l: null,        // inhoud van één smeeroliefilter; leeg = indicatief 2,5
  naloop_l: null,            // olie die na het leegpompen nog naloopt in het carter; leeg = indicatief 5
  peil_min_l: null,          // carterinhoud bij het MIN-merk op de peilstok; leeg = indicatief 100
  // (MAX-merk = carter_hm_l − olie_in_systeem_l)
  verversinterval_uren: 1000,// Marad-interval verversen (uren)
  laatste_verversing_bb: null, // draaiuren HM BB bij de laatste verversing
  laatste_verversing_sb: null, // draaiuren HM SB bij de laatste verversing
  carter_gs3_l: 11,         // carter GS3 (Caterpillar C4.4), liter
  keerkoppeling_l: null,     // inhoud carter per keerkoppeling, liter
  lekbak_l: null,            // inhoud lekbak, liter
  vuilolietank_l: 1300,      // inhoud vuile-olietank, liter (1,3 m³)
  carterpomp_l_min: null,    // capaciteit carterpomp, liter per minuut
  // hoofdmotoren (bedieningskast)
  hm_stationair_rpm: null,   // stationair toerental; leeg = indicatief 600
  hm_max_rpm: null,          // maximaal toerental (vol vooruit); leeg = indicatief 1800
  kk_reductie: null,         // reductie keerkoppeling (bijv. 4.5); leeg = schroeftoerental onbekend ("–")
  draaiuren_bb: null,        // draaiuren HM BB bij de start van de simulatie
  draaiuren_sb: 1975,        // draaiuren HM SB (foto bedieningskast)
};
