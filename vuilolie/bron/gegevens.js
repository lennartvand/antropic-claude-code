/* ---- GEGEVENS: vul hier de echte waarden in. null = nog niet bekend (dan rekent de simulator met een indicatieve waarde en toont alleen %). ---- */
const GEGEVENS = {
  carter_hm_l: 138,          // inhoud carter per hoofdmotor (Caterpillar), liter
  keerkoppeling_l: null,     // inhoud carter per keerkoppeling, liter
  lekbak_l: null,            // inhoud lekbak, liter
  vuilolietank_l: null,      // inhoud vuile-olietank, liter
  carterpomp_l_min: null,    // capaciteit carterpomp, liter per minuut
  // hoofdmotoren (bedieningskast)
  hm_stationair_rpm: null,   // stationair toerental; leeg = indicatief 600
  hm_max_rpm: null,          // maximaal toerental (vol vooruit); leeg = indicatief 1800
  kk_reductie: null,         // reductie keerkoppeling (bijv. 4.5); leeg = schroeftoerental onbekend ("–")
  draaiuren_bb: null,        // draaiuren HM BB bij de start van de simulatie
  draaiuren_sb: 1975,        // draaiuren HM SB (foto bedieningskast)
};
