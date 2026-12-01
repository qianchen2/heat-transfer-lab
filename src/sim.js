// Particle House — temperature model (pure, no DOM).
// Real physics in SI units: temperature in °C, time in seconds of REAL time, energy in joules (J), power in watts (W = J/s).
// Material values are typical handbook values (Engineering ToolBox; CRC Handbook of Chemistry and Physics).
// The formulas:
//   heat stored          Q = m · c · ΔT                       (so ΔT = Q / C, with heat capacity C = m · c in J/K)
//   conduction           P = k · A · ΔT / L  = G · ΔT          (Fourier's law; G = k·A/L is a "conductance" in W/K)
//   surface to a fluid   P = h · A · ΔT                       (Newton's law of cooling; h in W/m²·K)
//   radiation given off  P = ε · σ · A · (T⁴ − T_surroundings⁴)   (Stefan–Boltzmann law, T in kelvin)
//   radiation received   E = P / (4π r²)  (or P / (2π r²) into a half-space) (inverse square law, W/m²); absorbed = a · E · A
//   evaporation          P = 16.5 · h · (p_sat(T) − p_air) per m², with p in kPa (Lewis relation); mass lost = P / L_v
// Every object is split into a few pieces; each piece's temperature changes by (sum of powers in) × dt / C.
const SIM = (() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const SIGMA = 5.67e-8;                      // Stefan–Boltzmann constant (W/m²·K⁴)
  const K4 = T => (T + 273.15) ** 4;          // absolute temperature to the 4th power
  const LV = 2.26e6;                          // energy to evaporate 1 kg of water (J/kg)
  const H_AIR = 10;                           // object surface ↔ room air: natural convection plus infrared exchange with the room (W/m²·K)
  const H_WATER = 500;                        // object surface ↔ still water, natural convection (W/m²·K)
  const H_FILM = 1000;                        // surface ↔ a film of running water (W/m²·K)
  const psat = T => 0.6108 * Math.exp(17.27 * T / (T + 237.3));   // water vapour pressure at the surface (kPa), Tetens formula
  const evapW = (A, T, Ta, rh = 0.5, h = 5) => Math.max(0, A * 16.5 * h * (psat(T) - rh * psat(Ta)));   // evaporation (W)
  // materials: k = thermal conductivity (W/m·K), rho = density (kg/m³), c = specific heat capacity (J/kg·K)
  const MAT = {
    copper: { k: 401, rho: 8960, c: 385 }, castIron: { k: 52, rho: 7200, c: 460 }, aluminum: { k: 205, rho: 2700, c: 900 }, steel: { k: 50, rho: 7850, c: 490 }, brass: { k: 110, rho: 8500, c: 380 },
    stainless: { k: 16, rho: 8000, c: 500 }, glass: { k: 1.0, rho: 2500, c: 840 }, wood: { k: 0.12, rho: 500, c: 1600 },
    plastic: { k: 0.19, rho: 1380, c: 1000 }, water: { k: 0.6, rho: 1000, c: 4186 }, air: { k: 0.026, rho: 1.2, c: 1005 },
    ceramic: { k: 1.3, rho: 2300, c: 840 }, soil: { k: 0.4, rho: 1000, c: 1800 }, fabric: { k: 0.05, rho: 200, c: 1300 },
    shingle: { k: 0.7, rho: 1100, c: 1260 }, osb: { k: 0.13, rho: 650, c: 1700 }, gypsum: { k: 0.17, rho: 800, c: 1090 },
    fibreglass: { k: 0.04, rho: 12, c: 840 }, wool: { k: 0.04, rho: 25, c: 1300 }, foam: { k: 0.03, rho: 30, c: 1450 },
  };
  const area = d => Math.PI * d * d / 4;

  // conduction along a chain of pieces (finite differences of Fourier's law)
  // C = heat capacity of each piece (J/K), G = conductance between piece i and i+1 (W/K), Gl = loss conductance of each piece to amb (W/K),
  // src = [[piece, conductance to the source (W/K), source temperature], …]. C, G and Gl can be numbers or arrays.
  function conduct(T, C, G, src, amb, Gl, dt) {
    const n = T.length, o = T.slice(), at = (v, i) => typeof v === 'number' ? v : v[i];
    for (let i = 0; i < n; i++) {
      let P = at(Gl, i) * (amb - T[i]);
      if (i > 0) P += at(G, i - 1) * (T[i - 1] - T[i]);
      if (i < n - 1) P += at(G, i) * (T[i + 1] - T[i]);
      o[i] += P * dt / at(C, i);
    }
    for (const [i, g, Ts] of src) o[i] += g * (Ts - T[i]) * dt / at(C, i);
    return o;
  }
  // something with its own heat capacity that warms toward a target (a burner, a bulb's glass, a duct): time constant tau (s)
  const lag = (cur, target, tau, dt) => cur + (target - cur) * Math.min(1, dt / tau);

  // ---- positions in the close-up pictures, and how many metres one picture pixel is in each close-up ----
  // Pairs of dark and light objects are always the same distance from the source (a fair test: only the colour is different).
  const POS = {
    toaster: { src: [137, 300], bread: [363, 290] },
    heatlamp: { src: [360, 75], towelD: [200, 300], towelW: [520, 300], m: 0.0018 },       // towels 0.5 m from the lamp
    lamp: { src: [360, 189], pilD: [255, 334], pilL: [465, 334], m: 0.0014 },             // pillows 0.25 m from the bulb
    fireplace: { src: [130, 470], catD: [390, 482], catW: [332, 312], m: 0.0077 },        // cats 2 m from the fire
    spaceheater: { src: [360, 330], mitA: [150, 260], mitB: [570, 260], m: 0.0018 },      // mittens 0.4 m from the heater
  };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const metres = (scene, obj) => dist(POS[scene].src, POS[scene][obj]) * POS[scene].m;
  // How much of the radiation reaching an object it absorbs (absorptivity a; the rest bounces off).
  // Colour is how an object reflects VISIBLE light, so it matters most for sources that give off lots of visible light:
  // sunlight (big difference), a bright bulb (clear difference), and glowing wires, coils and flames, which give off mostly
  // infrared that dark and light things absorb more alike (smaller difference, but still there).
  const ABSORB = { sun: { dark: 0.9, light: 0.25 }, bulb: { dark: 0.9, light: 0.45 }, glow: { dark: 0.9, light: 0.65, wheat: 0.78 } };
  const absorbBread = (kind, toast) => { const a = ABSORB.glow[kind === 'wheat' ? 'wheat' : 'light']; return a + (0.92 - a) * clamp(toast, 0, 1) * 0.8; };   // toast gets darker as it browns
  // a thin layer that absorbs radiation and loses heat to the room air: heat capacity per m² (J/m²·K)
  const layer = (T, Eabs, Ta, Cm2, h, dt) => T + (Eabs - h * (T - Ta)) * dt / Cm2;

  // ---- the objects ----
  const STOVE_T = [null, 320, 420, 520];   // burner temperature by stove setting (°C): an electric coil runs a few hundred degrees
  const G_BURN = 3.5;                      // burner flame ↔ pan or pot bottom (W/K)
  const FIRE_T = [null, 500, 650, 800];    // flame temperature by number of logs (°C)
  const BURN_TIME = 600;                   // how long the logs burn (s)
  const PAN_CONTACT = [0.15, 0.24, 0.28, 0.24, 0.15];   // share of the flame under each pan piece, from the far edge (0) to the edge with the handle (4)
  const PAN_N = 10, PAN_BODY = 5;
  // pan: stainless steel, 24 cm across, in 5 strips. Stainless steel conducts heat about 13 times more slowly than aluminium, so you
  // can watch the heat creep through it. Handle: a plastic (Bakelite) handle 18 cm long, 25 × 15 mm, fixed to the pan by a short steel
  // stub. Plastic is an insulator (k = 0.19 W/m·K, about 85 times less than stainless steel), so the handle stays cool.
  const HANDLE_A = 0.025 * 0.015;
  // The pan's bottom is drawn much thicker than a real one: 2.5 cm of stainless steel, worked out as 5 strips across × 5 layers of 5 mm,
  // so you can watch the heat climb from the bottom (touching the flame) to the top, and spread sideways. (A real pan bottom is a few
  // millimetres thick and does the bottom-to-top part in a few seconds.) Its sides are stainless steel walls 8 cm tall and 3 mm thick,
  // in 6 pieces, standing on the top layer at each edge: energy climbs them only by conduction through the metal.
  const PL = 5, PDZ = 0.005, P_TOP = 0.048 * 0.2;                                   // layers, layer thickness (m), top area of one piece (m²)
  const PN_C = MAT.stainless.rho * P_TOP * PDZ * MAT.stainless.c;                    // one piece: 4.8 cm × 20 cm × 5 mm of steel (J/K)
  const PG_UP = MAT.stainless.k * P_TOP / PDZ, PG_SIDE = MAT.stainless.k * 0.2 * PDZ / 0.048;   // between layers; between strips (W/K)
  const WALL_N = 6, WALL_A = Math.PI * 0.24 / 2 * 0.003, WALL_DX = 0.08 / WALL_N;     // each wall: half the rim, 3 mm thick, 8 cm tall
  const WALL_C = MAT.stainless.rho * WALL_A * WALL_DX * MAT.stainless.c, WALL_G = MAT.stainless.k * WALL_A / WALL_DX, WALL_L = H_AIR * 2 * (Math.PI * 0.24 / 2) * WALL_DX;
  const PL_TOP = H_AIR * P_TOP, PL_EDGE = H_AIR * 0.2 * PDZ;                         // losses to the air: top surface; outer edges (W/K)
  const PAN_C = [0, 0, 0, 0, 0, ...Array(5).fill(MAT.plastic.rho * HANDLE_A * 0.036 * MAT.plastic.c)];
  const PAN_G = [0, 0, 0, 0, MAT.stainless.k * 4e-5 / 0.02, ...Array(4).fill(MAT.plastic.k * HANDLE_A / 0.036)];
  const PAN_L = [0, 0, 0, 0, 0, ...Array(5).fill(H_AIR * 0.08 * 0.036)];
  const HC = PAN_C.slice(5), HG = PAN_G.slice(5, 9), HL = PAN_L.slice(5), G_NECK = PAN_G[4];
  // attic: a light metal roof (0.5 mm of dark-painted steel sheet, as on many cabins and garages) with insulation right under it,
  // per m² of roof: 2.5 cm of insulation in 5 layers of 5 mm, then a thin (6 mm) ceiling board.
  // An empty bay holds air that moves (convection) and lets radiation cross: together they pass about 6 W/m²·K across the gap.
  // The foam is rigid foam board (polyisocyanurate, k ≈ 0.023 W/m·K: it holds a gas that conducts less than air).
  const BAYS = ['none', 'fibreglass', 'wool', 'foam'], BAY_N = 5, BAY_DX = 0.005;
  const BAY_MAT = { none: { k: 6 * 0.025, rho: 1.2, c: 1005 }, fibreglass: MAT.fibreglass, wool: MAT.wool, foam: { k: 0.023, rho: 30, c: 1450 } };
  const ATTIC_DAYS = [-20, 35];     // the roof close-up's cold day and hot (sunny) day: outside air (°C)
  const C_SHINGLE = MAT.steel.rho * MAT.steel.c * 0.0005, C_CEIL = MAT.gypsum.rho * MAT.gypsum.c * 0.006;     // (the metal roof keeps the old name 'shingle')
  const ROOF_A = 40;                       // roof area over the attic (m²)
  const SOIL_N = 4, SOIL_DZ = 0.00425, MAT_T = [null, 30, 35, 40], SEED_T = 25;   // seedling heat mat settings (°C); a shallow seed-starting tray: 1.7 cm of soil in 4 layers; tomato seeds sprout best once the soil around them is about 25 °C
  const C_SOIL = MAT.soil.rho * MAT.soil.c * SOIL_DZ, G_SOIL = MAT.soil.k / SOIL_DZ;   // per m²
  // fish tank: students choose a small tank of 3, 5 or 7 litres. It loses heat through its glass and open top: 4.5 W/K for a 20-litre
  // tank, less for a smaller one (in proportion to its surface, which goes as volume^(2/3)). The run ends when the water reaches 40 °C.
  const SHOWER_T = [42, 46, 50];     // (the shower's water settings, °C)
  const TANK_SIZES = [3, 5, 7], TANK_END = 40, tankC = s => s.tankL * MAT.water.c, tankUA = s => 4.5 * Math.pow(s.tankL / 20, 2 / 3);
  // The heater: a glass tube 28 cm long and 2.5 cm across, kept at 90 °C while it is on (much hotter than a real aquarium heater, so the
  // tank warms in minutes instead of hours). The water touching it takes heat at h·A·ΔT, with h = 800 W/m²·K for water moving past
  // a hot upright tube: about 1 kW at first, less as the water warms.
  const HEATER_T = 90, HEATER_HA = 800 * Math.PI * 0.025 * 0.28, TANK_P = HEATER_HA * (HEATER_T - 21);
  const HEATER_RISE = HEATER_T - 21;
  const C_POT = 1 * MAT.water.c + 1 * MAT.steel.c, POT_UA = 1.5, POT_SURF = 0.045;   // 1 litre of water in a 1 kg steel pot; open top 0.045 m²
  const DEW = 8;          // entrance air is damp from wet boots: below this the glass collects droplets
  const FALL = 1.3;       // seconds for water to fall from the faucet to the bottom of the sink
  const MUG_T = [60, 75, 90], MUG_RUN = 600;     // (the hot chocolate's starting temperatures, °C; the mug's run: 10 minutes)
  const CH_N = 8, SINK_L = 1.5, TAP_T = [15, 8, 30, 50];     // (CH_N: strips in a chain; the plugged sink holds 1.5 litres; tap water: off, cold, warm, hot)
  const C_ROOM = 5e5;     // a room's air plus the surface layer of its walls and furniture (J/K)
  const UA = { kitchen: 15, living: 25, entrance: 20, bathroom: 12, sunroom: 40, bedroom: 15 };   // heat loss to the outside through walls, windows and leaks (W/K)
  const START = { kitchen: 20, living: 20, entrance: 18, bathroom: 19, sunroom: 21, bedroom: 19, attic: 15 };
  // mittens: 100 g of wool holding 50 g of water each, 0.02 m² facing the heater
  const MIT_WOOL = 0.1 * 1300, MIT_WATER = 0.05;
  const HEAT_W = [500, 1000, 1500], COIL_T = [390, 515, 600];     // space heater settings (Low / Medium / High) and how hot the coil glows

  function create(outside = -10) {
    const s = {
      outside, time: 0,
      air: { ...START },
      // kitchen
      stove: 0, burner: 20, potStove: 0, potBurner: 20, pan: Array(PAN_N).fill(20), panL: Array(25).fill(20), wallL: Array(6).fill(20), wallR: Array(6).fill(20), water: 20, conv: 0, boiling: false,
      toaster: { on: false, elem: 20, bread: 20, toast: 0, kind: 'white', moist: 1 },
      // living room
      setpoint: 0, furnace: false,      // (the thermostat starts Off: an object runs only while its close-up is open)
      ac: false, vent: 20, duty: 0, ventHigh: false,
      logs: 0, fire: 20, catD: 20, catW: 20, burn: 0, burntOut: false,
      poker: Array(10).fill(20), pokerIn: false, pokerCU: 0, pokerSrc: [],
      // sunroom
      blinds: false, cushB: 21, cushW: 21,
      matSet: 0, matT: 21, soil: Array(SOIL_N).fill(21),
      tankHeat: false, tankOn: false, tankH: 21, tank: 21, tankL: 5,
      // bathroom
      shower: 0, tiles: 19, tilesC: Array(CH_N).fill(19), steam: 0, heatLamp: false, bulbB: 19, towelD: 19, towelW: 19, faucet: 0, basin: 19, basinC: Array(CH_N).fill(19), fRun: 0, tapT: 15, basinCU: 0, basinSrc: [],
      // bedroom
      mug: 0, mugDrink: 19, mugOut: 19, mugCU: 0, heater: 0, heaterT: 19, bbPos: -1, bedLamp: false, bulbD: 19, pilD: 19, pilL: 19,
      // front entrance
      door: false, doorFor: -1, entranceCU: 0, traySet: -1, ...windowStart(18, outside), cond: 0,
      spaceHeater: false, heatSet: -1, coilE: 18, mitten: outside, wet: 0, mitA: outside, mitB: outside, wetA: 0, wetB: 0,
      // attic
      ...atticState(15, outside),
    };
    return s;
  }
  // single-pane window at rest: inside face and outside face of the glass (h inside 8, outside 25 with wind, 4 mm of glass)
  function windowStart(E, O) { const U = 1 / (1 / 8 + 0.004 / MAT.glass.k + 1 / 25), q = U * (E - O); return { glassIn: E - q / 8, glassOut: O + q / 25 }; }
  function atticState(a, O) {
    // one roof bay, filled with the insulation the students choose (fibreglass to start)
    return { bayMat: 1, shingle: a, board: a, bay: Array(BAY_N).fill(a), ceil: a,
      icePick: [1, 4], iceOn: false, iceB: [1, 4].map(m => iceBlock(m)) };     // (melting ice blocks: aluminium and wood to start)
  }
  // ---- Melting ice blocks: two blocks, the same size (9 cm × 9 cm, 2.4 cm thick), each worked out in 3D as 9 × 9 × 4 pieces
  // (1 cm × 1 cm × 6 mm), sitting on an insulating mat in 20 °C room air. A 50 g ice cube (about 3.8 cm across) sits in the middle of
  // each; the 3 × 3 pieces under it give it heat through a thin film of meltwater (h = 5000 W/m²·K, in series with half a piece of the
  // block). Heat moves between neighbouring pieces by conduction, G = k·A/L. Room air warms the blocks' tops and sides, the ice and the
  // meltwater (h = 10 W/m²·K). The ice stays at 0 °C while it melts: every 334 J melts 1 g. The meltwater spreads over the block's top as
  // a puddle about 2.5 mm deep (0.25 g on each 1 cm² piece), starting next to the ice, and is warmed by the pieces it covers and the air.
  const ICE_MATS = [{ k: 401, rho: 8960, c: 385 }, { k: 205, rho: 2700, c: 900 }, { k: 16, rho: 8000, c: 500 },
    { k: 0.2, rho: 1180, c: 1470 }, { k: 0.15, rho: 600, c: 1700 }, { k: 0.04, rho: 150, c: 1900 }];     // copper, aluminium, steel, plastic, wood, cork
  const ICE_ROOM = 20, ICE_G = 50, ICE_SIDE = Math.cbrt(ICE_G / 0.917) / 100, ICE_NX = 9, ICE_NY = 4, ICE_DX = 0.01, ICE_DZ = 0.006, ICE_UNDER = [3, 4, 5];
  const ICE_TOPS = []; for (let w = 0; w < ICE_NX; w++) for (let i = 0; i < ICE_NX; i++) if (!(ICE_UNDER.includes(i) && ICE_UNDER.includes(w))) ICE_TOPS.push([i, w]);
  ICE_TOPS.sort((a, b) => Math.hypot(a[0] - 4, a[1] - 4) - Math.hypot(b[0] - 4, b[1] - 4));      // (the puddle covers the pieces nearest the ice first)
  const iceIdx = (i, j, w) => (w * ICE_NY + j) * ICE_NX + i;      // (j = 0 bottom layer; w = row into the picture)
  function iceBlock(mi) { const m = ICE_MATS[mi], D = ICE_DX, Z = ICE_DZ;
    return { mi, C: m.rho * m.c * D * D * Z, GH: m.k * Z * D / D, GV: m.k * D * D / Z, GC: 1 / (1 / (5000 * D * D) + (Z / 2) / (m.k * D * D)),
      GW: 1 / (1 / (0.6 / 0.00125 * D * D) + (Z / 2) / (m.k * D * D)), GT: H_AIR * D * D, GS: H_AIR * Z * D,
      T: new Float64Array(ICE_NX * ICE_NY * ICE_NX).fill(ICE_ROOM), ice: ICE_G, water: 0, Tw: 0 }; }
  // the temperature of piece (i, j) in the slice through the middle of the block (where the ice sits), as drawn
  const iceSlice = (b, i, j) => b.T[iceIdx(i, j, 4)];
  function iceStep(b, dt) {
    const T = b.T, N = new Float64Array(T), NX = ICE_NX, NY = ICE_NY, SL = NX * NY, hasIce = b.ice > 0, R = ICE_ROOM;
    const wet = new Set(ICE_TOPS.slice(0, Math.min(ICE_TOPS.length, Math.ceil(b.water / 0.25 - 1e-9))).map(([i, w]) => iceIdx(i, NY - 1, w)));
    let contact = 0, toWater = 0;
    for (let w = 0; w < NX; w++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = iceIdx(i, j, w); let q = 0;
      if (i > 0) q += b.GH * (T[k - 1] - T[k]); if (i < NX - 1) q += b.GH * (T[k + 1] - T[k]);
      if (w > 0) q += b.GH * (T[k - SL] - T[k]); if (w < NX - 1) q += b.GH * (T[k + SL] - T[k]);
      if (j > 0) q += b.GV * (T[k - NX] - T[k]); if (j < NY - 1) q += b.GV * (T[k + NX] - T[k]);
      if (j === NY - 1) {
        if (ICE_UNDER.includes(i) && ICE_UNDER.includes(w)) { if (hasIce) { const p = b.GC * T[k]; q -= p; contact += p; } else if (b.water > 0) { const p = b.GW * (T[k] - b.Tw); q -= p; toWater += p; } else q += b.GT * (R - T[k]); }
        else if (wet.has(k)) { const p = b.GW * (T[k] - b.Tw); q -= p; toWater += p; }
        else q += b.GT * (R - T[k]); }
      if (i === 0 || i === NX - 1) q += b.GS * (R - T[k]);
      if (w === 0 || w === NX - 1) q += b.GS * (R - T[k]);
      N[k] = T[k] + q * dt / b.C; }
    b.T = N;
    if (hasIce) { const dm = Math.min(b.ice, (contact + H_AIR * ICE_SIDE * ICE_SIDE * 5 * R) * dt / 334);     // (grams melted: 334 J per gram)
      b.Tw = b.water + dm > 0 ? (b.water * b.Tw) / (b.water + dm) : 0; b.ice -= dm; b.water += dm; if (b.ice < 1e-9) b.ice = 0; }
    if (b.water > 0) { const area = Math.max(1, wet.size) * ICE_DX * ICE_DX; b.Tw += (toWater + H_AIR * area * (R - b.Tw)) * dt / (b.water / 1000 * MAT.water.c); }
  }
  function resetAttic(s) { const a = START.attic; s.air.attic = a; Object.assign(s, atticState(a, s.outside)); }
  function resetKitchen(s) {
    const a = START.kitchen;
    s.air.kitchen = a; s.stove = 0; s.burner = a; s.potStove = 0; s.potBurner = a; s.pan.fill(a); s.panL.fill(a); s.wallL.fill(a); s.wallR.fill(a); s.water = a; s.conv = 0; s.boiling = false;
    s.toaster = { on: false, elem: a, bread: a, toast: 0, kind: 'white', moist: 1 };
  }
  function resetLiving(s) {
    const a = START.living;
    s.air.living = a; s.setpoint = 0; s.furnace = false; s.ac = false; s.vent = a; s.duty = 0; s.ventHigh = false;
    s.logs = 0; s.fire = a; s.catD = a; s.catW = a; s.burn = 0; s.burntOut = false; s.poker.fill(a); s.pokerIn = false;
  }
  function resetSunroom(s) {
    const a = START.sunroom; s.air.sunroom = a; s.blinds = false; s.cushB = a; s.cushW = a;
    s.matSet = 0; s.matT = a; s.soil.fill(a); s.tankHeat = false; s.tankOn = false; s.tankH = a; s.tank = a;
  }
  function resetBathroom(s) {
    const a = START.bathroom; s.air.bathroom = a; s.shower = 0; s.tiles = a; s.tilesC.fill(a); s.steam = 0; s.heatLamp = false; s.bulbB = a; s.towelD = a; s.towelW = a; s.faucet = 0; s.basin = a; s.basinC.fill(a);
  }
  function resetBedroom(s) {
    const a = START.bedroom; s.air.bedroom = a; s.mug = 0; s.mugDrink = a; s.mugOut = a; s.mugCU = 0; s.heater = 0; s.heaterT = a; s.bedLamp = false; s.bulbD = a; s.pilD = a; s.pilL = a;
  }
  function resetEntrance(s) {
    const a = START.entrance; s.air.entrance = a; s.door = false; Object.assign(s, windowStart(a, s.outside)); s.cond = 0;
    s.spaceHeater = false; s.heatSet = -1; s.coilE = a; s.mitten = s.mitA = s.mitB = s.outside; s.wet = s.wetA = s.wetB = 0;
  }
  function wetMittens(s) { s.wet = s.wetA = s.wetB = 1; }
  // "Start over" inside one close-up: that object goes back to how it started and its control turns off (room air is kept)
  function resetItem(s, item) {
    const A = s.air, K = A.kitchen, L = A.living, Sr = A.sunroom, B = A.bathroom, D = A.bedroom, E = A.entrance, At = A.attic;
    switch (item) {
      case 'pan': s.stove = 0; s.burner = K; s.pan.fill(K); s.panL.fill(K); s.wallL.fill(K); s.wallR.fill(K); break;
      case 'pot': s.potStove = 0; s.potBurner = K; s.water = K; s.conv = 0; s.boiling = false; break;
      case 'toaster': s.toaster = { on: false, elem: K, bread: K, toast: 0, kind: 'white', moist: 1 }; break;
      case 'furnace': s.air.living = START.living; s.setpoint = 0; s.furnace = false; s.ac = false; s.vent = START.living; s.ventHigh = false; break;
      case 'fireplace': s.logs = 0; s.fire = L; s.catD = L; s.catW = L; s.burn = 0; s.burntOut = false; s.pokerIn = false; s.poker.fill(L); break;     // (the poker is in the same fireplace)
      case 'poker': s.pokerIn = false; s.poker.fill(L); s.logs = 0; s.fire = L; s.burn = 0; s.burntOut = false; break;     // this close-up has the fire's controls too, so its start is: no fire
      case 'cushions': s.blinds = false; s.cushB = Sr; s.cushW = Sr; break;
      case 'tank': s.tankHeat = false; s.tankOn = false; s.tankH = Sr; s.tank = Sr; break;     // (the tank keeps the size the student chose)
      case 'seedmat': s.matSet = 0; s.matT = Sr; s.soil.fill(Sr); break;
      case 'shower': s.shower = 0; s.steam = 0; s.tilesC.fill(B); s.tiles = B; break;
      case 'heatlamp': s.heatLamp = false; s.bulbB = B; s.towelD = B; s.towelW = B; break;
      case 'sink': s.faucet = 0; s.basinC.fill(B); s.basin = B; s.fRun = 0; s.tapT = 15; s.basinCU = 0; s.basinSrc = []; break;
      case 'mug': s.mug = 0; s.mugDrink = D; s.mugOut = D; s.mugCU = 0; break;
      case 'baseboard': s.heater = 0; s.heaterT = D; s.bbPos = -1; break;
      case 'lamp': s.bedLamp = false; s.bulbD = D; s.pilD = D; s.pilL = D; break;
      case 'door': s.door = false; s.doorFor = -1; break;
      case 'window': s.cond = 0; Object.assign(s, windowStart(E, s.outside)); break;
      case 'boottray': s.traySet = -1; break;
      case 'roofbays': { const a = atticState(At, s.outside); for (const k of ['bayMat', 'shingle', 'board', 'bay', 'ceil']) s[k] = a[k]; break; }
      case 'iceblocks': s.iceOn = false; s.iceB = s.icePick.map(m => iceBlock(m)); break;
      case 'spaceheater': s.spaceHeater = false; s.heatSet = -1; s.coilE = E; s.mitten = s.mitA = s.mitB = s.outside; s.wet = s.wetA = s.wetB = 0; break;     // (dry mittens just in from outside, as cold as the outdoors)
    }
  }
  function setBread(s, kind) {
    if (s.toaster.kind === kind) return;
    s.toaster = { on: false, elem: s.toaster.elem, bread: s.air.kitchen, toast: 0, kind, moist: 1 };   // a fresh slice
  }

  function substep(s, dt) {
    const A = s.air, O = s.outside, K = A.kitchen, L = A.living;
    const roomP = { kitchen: 0, living: 0, entrance: 0, bathroom: 0, sunroom: 0, bedroom: 0, attic: 0 };   // power each room's air gains from the objects in it (W)

    // ---- Kitchen: stove + pan (conduction along a chain of pieces) ----
    // the burner has its own heat capacity: it takes about 25 s to warm up to its setting
    // the pan and the pot each sit on their own burner, with its own setting: one never heats the other
    s.burner = lag(s.burner, s.stove > 0 ? STOVE_T[s.stove] : K, 25, dt);
    s.potBurner = lag(s.potBurner, s.potStove > 0 ? STOVE_T[s.potStove] : K, 25, dt);
    { // the pan: piece [strip i, layer j] is s.panL[j * 5 + i]; layer 0 is the bottom (on the flame), layer 4 the top
      const T = s.panL, N = T.slice(), mid = 2 * 5 + 4;                                // (the handle is fixed to the middle of the handle-side edge)
      for (let j = 0; j < PL; j++) for (let i = 0; i < 5; i++) { const k = j * 5 + i; let q = 0;
        if (j > 0) q += PG_UP * (T[k - 5] - T[k]); if (j < PL - 1) q += PG_UP * (T[k + 5] - T[k]);
        if (i > 0) q += PG_SIDE * (T[k - 1] - T[k]); if (i < 4) q += PG_SIDE * (T[k + 1] - T[k]);
        if (j === 0) q += G_BURN * PAN_CONTACT[i] * (s.burner - T[k]);                 // the flame heats only the bottom layer
        if (j === PL - 1) q += PL_TOP * (K - T[k]); if (i === 0 || i === 4) q += PL_EDGE * (K - T[k]);
        if (k === mid) q += G_NECK * (s.pan[5] - T[k]);
        N[k] = T[k] + q * dt / PN_C; }
      const h = conduct(s.pan.slice(5), HC, HG, [[0, G_NECK, T[mid]]], K, HL, dt);
      for (const [w, k] of [[s.wallR, (PL - 1) * 5], [s.wallL, (PL - 1) * 5 + 4]]) {          // the walls stand on the top layer: far edge (strip 0) and handle edge (strip 4)
        const q = 2 * WALL_G * (T[k] - w[0]), nw = conduct(w, Array(WALL_N).fill(WALL_C), Array(WALL_N - 1).fill(WALL_G), [], K, Array(WALL_N).fill(WALL_L), dt);
        nw[0] += q * dt / WALL_C; N[k] -= q * dt / PN_C; for (let i = 0; i < WALL_N; i++) w[i] = nw[i]; }
      for (let k = 0; k < PL * 5; k++) T[k] = N[k];
      for (let i = 0; i < 5; i++) { let a = 0; for (let j = 0; j < PL; j++) a += T[j * 5 + i]; s.pan[i] = a / PL; }   // (each strip's average)
      for (let i = 0; i < 5; i++) s.pan[5 + i] = h[i]; }
    if (s.stove > 0) roomP.kitchen += 0.3 * G_BURN * (s.burner - K);    // most of the flame's heat that misses the pan warms the kitchen
    if (s.potStove > 0) roomP.kitchen += 0.3 * G_BURN * (s.potBurner - K);

    // ---- Kitchen: pot of water (1 litre in a 1 kg steel pot, heated from below; convection inside) ----
    let Pw = G_BURN * (s.potBurner - s.water) - POT_UA * (s.water - K) - evapW(POT_SURF, s.water, K);
    if (s.potCU > 0) s.potCU -= dt;     // (while the pot close-up is open, its water particles work out the water temperature)
    else s.water += Pw * dt / C_POT;
    if (s.water > 100) s.water = 100;     // at 100 °C the extra energy turns water into steam instead of warming it
    s.boiling = s.potStove > 0 && s.water >= 99.9 && Pw > 0;
    s.conv = s.potStove > 0 ? clamp((s.potBurner - s.water) / 200, 0, 1) : 0;
    if (s.boiling) s.conv = 1;

    // ---- Kitchen: toaster (radiation from glowing wires to bread) ----
    // wires: 1100 W of electricity into about 30 g of wire and mica card (C = 27 J/K); they glow and radiate from 0.03 m²
    const t = s.toaster;
    const wireRad = 0.9 * SIGMA * 0.03 * (K4(t.elem) - K4(K));
    t.elem += ((t.on ? 1100 : 0) - wireRad - 0.3 * (t.elem - K)) * dt / 27;
    // bread: a 3 mm surface layer on both faces (0.024 m², C = 50 J/K) holding 6 g of water. 70% of the wires' radiation reaches it.
    // While it still holds water its surface cannot go above 100 °C: the energy dries it instead. Then it browns above 120 °C.
    const toBread = 0.7 * 0.9 * SIGMA * 0.03 * (K4(t.elem) - K4(t.bread)) * absorbBread(t.kind, t.toast);
    let Pb = toBread - 0.84 * (t.bread - K);
    if (t.bread >= 100 && t.moist > 0 && Pb > 0) { t.moist = Math.max(0, t.moist - Pb * dt / (0.0063 * LV)); t.bread = 100; }
    else t.bread += Pb * dt / 50;
    if (t.on && t.bread > 120) t.toast = Math.min(1.3, t.toast + (t.bread - 120) / 1500 * dt);
    if (t.on && t.toast >= 1) t.on = false;   // toast pops up
    if (t.on) roomP.kitchen += 1100 - toBread;

    // ---- Living room: thermostat + furnace (convection) ----
    // the thermostat heats when the room is below the setting and cools (air conditioning) when it is above;
    // a small dead band in between stops it flipping from heating to cooling
    if (s.setpoint <= 0) { s.furnace = false; s.ac = false; }
    else {
      if (L < s.setpoint - 0.5) s.furnace = true; else if (L >= s.setpoint) s.furnace = false;
      s.ac = false;     // (no air conditioner: the thermostat only heats)
    }
    // the ducts take about 40 s to bring 45 °C (heating) or 13 °C (cooling) air to the vent; 50 litres of air a second come out
    s.vent = lag(s.vent, s.furnace ? 45 : s.ac ? 13 : L, 40, dt);
    if (s.furnace || s.ac) roomP.living += 0.06 * MAT.air.c * (s.vent - L);
    s.duty += ((s.furnace || s.ac ? 1 : 0) - s.duty) * dt / 60;

    // ---- Living room: fireplace (radiation to the cats) ----
    // flames take about a minute to catch and a few minutes to die down; the fire radiates from its 0.3 m² opening, half of it into the room
    // the logs burn for 10 minutes, whatever how many there are (more logs make a hotter fire), then the fire dies down. The flames are
    // at full strength from the moment the logs go in
    if (s.logs > 0) { s.burn += dt; if (s.burn >= BURN_TIME) { s.logs = 0; s.burntOut = true; } }
    s.fire = s.logs > 0 ? FIRE_T[s.logs] : lag(s.fire, L, 20, dt);     // (once the logs have burnt out the fire is gone: only a little warm ash is left, which cools in under a minute)
    const Pfire = s.fire > L + 30 ? 0.5 * 0.9 * SIGMA * 0.3 * (K4(s.fire) - K4(L)) : 0;
    const Efire = d => Pfire / (2 * Math.PI * d * d);
    // a black cat and a white cat, the same distance from the fire: fur is a thin layer (300 J/m²·K) that also loses heat to the room
    // black fur absorbs nearly all of the fire's light and heat (0.95); white fur reflects much of it and absorbs less than half (0.45)
    s.catD = layer(s.catD, 0.95 * Efire(metres('fireplace', 'catD')), L, 300, 16, dt);
    s.catW = layer(s.catW, 0.45 * Efire(metres('fireplace', 'catW')), L, 300, 16, dt);
    roomP.living += 0.3 * Pfire;

    // ---- Living room: fireplace poker (a brass rod 70 cm long, 1 cm thick, in 10 pieces; the tip (2 pieces) sits in the flames) ----
    // (while its close-up is open, the poker takes energy only from the hot gas particles touching it: the close-up sends those touches in
    //  pokerSrc, as [piece, W/K, °C]. Without the close-up, the flames touch the two tip pieces)
    { const B = MAT.brass, C = B.rho * B.c * area(0.01) * 0.07, G = B.k * area(0.01) / 0.07, Gl = H_AIR * Math.PI * 0.01 * 0.07;
      const tip = s.logs > 0 ? s.fire : L + 0.3 * (s.fire - L), Gf = 100 * Math.PI * 0.01 * 0.07;   // flames pass energy at about 100 W/m²·K
      const src = s.pokerCU > 0 ? s.pokerSrc : s.pokerIn ? [[0, Gf, tip], [1, Gf, tip]] : [];
      if (s.pokerCU > 0) s.pokerCU -= dt;
      s.poker = conduct(s.poker, C, G, src, L, Gl, dt); }

    // ---- Sunroom: sunlight on the cushions (radiation) ----
    const Sr = A.sunroom, Esun = s.blinds ? 600 : 50;     // sunlight through the glass roof (W/m²); closed blinds let a little through
    // both cushions sit side by side under the glass, so the same sunlight falls on each; fabric over foam is a 840 J/m²·K layer
    s.cushB = layer(s.cushB, ABSORB.sun.dark * Esun, Sr, 840, 15, dt);
    s.cushW = layer(s.cushW, ABSORB.sun.light * Esun, Sr, 840, 15, dt);
    roomP.sunroom += Esun * 6 * 0.5;       // 6 m² of glass roof
    // Seedling heat mat: its own thermostat holds it at the setting (it takes about a minute to get there).
    // The mat warms the bottom layer of soil; energy passes up one layer at a time (conduction); the top loses heat to the air.
    s.matT = lag(s.matT, s.matSet ? MAT_T[s.matSet] : Sr, 60, dt);
    { const Gl = Array(SOIL_N).fill(0); Gl[SOIL_N - 1] = H_AIR;
      s.soil = conduct(s.soil, C_SOIL, G_SOIL, [[0, 2 * G_SOIL, s.matT]], Sr, Gl, dt); }
    // Fish tank: the 90 °C heater stays on until it is switched off (no thermostat). The heater only warms the water touching it;
    // convection carries that energy around the tank. (It can't boil: well below 100 °C the tank loses as much heat as the heater gives.)
    s.tankOn = !!s.tankHeat;
    if (s.tankCU > 0) s.tankCU -= dt;     // (the close-up's water particles are working out the water temperature)
    else s.tank += (HEATER_HA * Math.max(0, s.tankH - s.tank) - tankUA(s) * (s.tank - Sr)) * dt / tankC(s);
    s.tank = Math.min(s.tank, 99);
    s.tankH = lag(s.tankH, s.tankOn ? HEATER_T : s.tank, 30, dt);     // (the tube takes about half a minute to heat up or cool down)
    if (s.tankOn) roomP.sunroom += tankUA(s) * (s.tank - Sr);

    // ---- Bathroom: shower, ceiling heat lamp, sink faucet ----
    const Bt = A.bathroom, ws = [Bt, ...SHOWER_T][s.shower];
    // tiles: 8 mm ceramic tiles in 5 cm strips; running water (h = 1000 W/m²·K) covers strips 0 and 1; energy creeps along the wall from there
    { const a = 0.05 * 0.3, C = MAT.ceramic.rho * MAT.ceramic.c * a * 0.008, G = MAT.ceramic.k * 0.3 * 0.008 / 0.05;
      s.tilesC = conduct(s.tilesC, C, G, s.shower ? [[0, H_FILM * a, ws], [1, H_FILM * a * 0.5, ws]] : [], Bt + 4 * s.steam, (H_AIR + 7) * a, dt); s.tiles = s.tilesC[0]; }
    s.steam = lag(s.steam, s.shower ? s.shower / 3 : 0, 3, dt);
    if (s.shower) roomP.bathroom += 300 * s.shower;
    // a 250 W infrared heat lamp with a reflector: its filament glows at once; its glass takes a minute or two to get to about 350 °C
    s.bulbB = s.heatLamp ? 350 : lag(s.bulbB, Bt, 60, dt);     // (the lamp glows at full strength the moment it is switched on; its glass takes about a minute to cool)
    { const E = d => s.heatLamp ? 2.5 * 0.85 * 250 / (4 * Math.PI * d * d) : 0;    // the reflector sends 2.5 times as much forward
      // a dark towel and a white towel hang the same distance from the bulb: 0.5 kg/m² of cotton (650 J/m²·K)
      s.towelD = layer(s.towelD, ABSORB.bulb.dark * E(metres('heatlamp', 'towelD')), Bt, 650, H_AIR, dt);
      s.towelW = layer(s.towelW, ABSORB.bulb.light * E(metres('heatlamp', 'towelW')), Bt, 650, H_AIR, dt); }
    if (s.heatLamp) roomP.bathroom += 250;
    // tap water: the water sitting in the pipe is at about 15 °C, so it takes a few seconds for hot (or cold) water to come through
    const ft = TAP_T[s.faucet];
    s.tapT = lag(s.tapT, ft, 1.7, dt);
    s.fRun = s.faucet ? s.fRun + dt : 0;
    const landed = s.fRun > FALL;     // nothing touches the basin until the falling water reaches it
    // sink basin: 10 mm ceramic in 4 cm strips; the water lands and pools around the drain (strips 0-1)
    { const a = 0.04 * 0.3, C = MAT.ceramic.rho * MAT.ceramic.c * a * 0.01, G = MAT.ceramic.k * 0.3 * 0.01 / 0.04;
      // (while the sink's close-up is open, its basin takes heat only from the water particles touching it: the close-up sends those
      //  touches in basinSrc, as [strip, W/K, °C]; otherwise running tap water lands on strips 0-1)
      const src = s.basinCU > 0 ? s.basinSrc : landed ? [[0, H_FILM * a, s.tapT], [1, H_FILM * a * 0.5, s.tapT]] : [];
      if (s.basinCU > 0) s.basinCU -= dt;
      s.basinC = conduct(s.basinC, C, G, src, Bt, H_AIR * a, dt); s.basin = s.basinC[0]; }

    // ---- Bedroom: a mug of hot chocolate on the nightstand, baseboard heater, hanging lamp ----
    const D = A.bedroom;
    // the mug: 250 mL of hot chocolate (1050 J/K) in a ceramic mug (250 J/K) loses about 0.7 W/K to the room, so it takes about half an
    // hour to cool most of the way; the outside of the mug is only a few degrees cooler than the drink (a thin ceramic wall). (While the close-up
    // is open its particles set both.)
    if (s.mugCU > 0) s.mugCU -= dt;
    else if (s.mug) { s.mugDrink += -0.7 * (s.mugDrink - D) * dt / 1300; s.mugOut = lag(s.mugOut, D + 0.9 * (s.mugDrink - D), 40, dt); }
    else { s.mugDrink = D; s.mugOut = lag(s.mugOut, D, 60, dt); }
    if (s.mug) roomP.bedroom += 0.7 * (s.mugDrink - D);
    // baseboard heater: the fins reach 45 °C (low) or 60 °C (high) in about a minute and a half, giving the room 500 W or 1000 W
    s.heaterT = lag(s.heaterT, s.heater ? [0, 45, 60][s.heater] : D, 90, dt);
    roomP.bedroom += Math.max(0, s.heaterT - D) / 40 * 1000;
    // a 100 W old-style bulb: its glass gets to about 200 °C; 90 W leaves the filament as light and infrared, the same in every direction
    s.bulbD = s.bedLamp ? 200 : lag(s.bulbD, D, 40, dt);     // (full strength the moment it is switched on; the glass takes under a minute to cool)
    { const E = d => s.bedLamp ? 90 / (4 * Math.PI * d * d) : 0;
      // a dark pillowcase and a light one side by side on the bed, the same distance below the bulb (cotton over filling: 400 J/m²·K)
      s.pilD = layer(s.pilD, ABSORB.bulb.dark * E(metres('lamp', 'pilD')), D, 400, H_AIR, dt);
      s.pilL = layer(s.pilL, ABSORB.bulb.light * E(metres('lamp', 'pilL')), D, 400, H_AIR, dt); }
    if (s.bedLamp) roomP.bedroom += 100;

    // ---- Front entrance: front door (convection), single-pane window (conduction), space heater (radiation) ----
    const En = A.entrance;
    // window: 4 mm of glass in two halves (C = 4200 J/m²·K each); the inside face touches the hallway air (h = 8), the outside face the
    // outdoor air (h = 25, with wind). (While the window close-up is open, its particles work out the glass temperature instead.)
    if (s.winCU > 0) s.winCU -= dt;
    else { const Cg = MAT.glass.rho * MAT.glass.c * 0.002, Gg = MAT.glass.k / 0.002;
      const gi = s.glassIn, go = s.glassOut;
      s.glassIn += (8 * (En - gi) + Gg * (go - gi)) * dt / Cg; s.glassOut += (25 * (O - go) + Gg * (gi - go)) * dt / Cg; }
    if (!(s.winCU > 0)) s.cond = clamp(s.cond + (DEW - s.glassIn) * 0.02 * dt, 0, 1);     // (the window close-up works out its own fog)
    // space heater: Low / Medium / High = 500 / 1000 / 1500 W into a coil and its reflector (about 100 J/K). The coil glows hotter on a higher
    // setting (about 390 / 515 / 600 °C: the radiation it gives off goes up with the fourth power of its kelvin temperature, so 3 times
    // the power needs only a third more kelvins); 60% leaves as radiation, sent forward by the reflector
    const hs = s.heatSet >= 0 ? s.heatSet : 2;
    s.coilE = lag(s.coilE, s.spaceHeater ? COIL_T[hs] : En, 40, dt);
    const Pcoil = HEAT_W[hs] * clamp((s.coilE - En) / (COIL_T[hs] - En), 0, 1);
    // two wet mittens the same distance from the heater, one black (A) and one white (B): the black one absorbs more radiation,
    // so it warms more and its water evaporates faster. Evaporating water takes energy away, so a wet mitten stays cooler than a dry one.
    for (const [m, w, pos, ab] of [['mitA', 'wetA', 'mitA', ABSORB.glow.dark], ['mitB', 'wetB', 'mitB', ABSORB.glow.light]]) {
      const d = metres('spaceheater', pos), E = 0.6 * Pcoil / (2 * Math.PI * d * d);
      const water = s[w] * MIT_WATER, C = MIT_WOOL + water * MAT.water.c;
      const ev = s[w] > 0 ? evapW(0.04, s[m], En, 0.5) : 0;
      s[m] += (ab * E * 0.02 - H_AIR * 0.04 * (s[m] - En) - ev) * dt / C;
      s[w] = Math.max(0, s[w] - ev * dt / LV / MIT_WATER);
    }
    s.mitten = s.mitA; s.wet = (s.wetA + s.wetB) / 2;
    if (s.spaceHeater) roomP.entrance += HEAT_W[hs];

    // ---- Attic: insulation under the roof; melting ice blocks ----
    const At = A.attic;
    // The metal roof touches the outside air (h = 20 with wind), so it follows the outside temperature. On warm days the sun is out as
    // well (warm days here are sunny summer days: sunshine starts above 10 °C and is full, 800 W/m², at 30 °C); its radiation heats the
    // dark metal well above the air. Energy passes from the metal, through the bay, to the ceiling board, which touches the attic air
    // (h = 8). All per m² of roof.
    const sunRoof = clamp((O - 10) / 20, 0, 1);
    { const bm = BAY_MAT[BAYS[s.bayMat]], Cl = bm.rho * bm.c * BAY_DX, Gl = bm.k / BAY_DX, a = s.bay;
      const sh = s.shingle, bd = s.board, ce = s.ceil;
      s.shingle += (ABSORB.sun.dark * 800 * sunRoof + 20 * (O - sh) + 2 * Gl * (a[0] - sh)) * dt / C_SHINGLE;
      // (air holds almost no energy, so an empty bay's layers settle very fast: they are worked out in smaller steps)
      const k = Math.max(1, Math.ceil(5 * Gl * dt / Cl)), h = dt / k; let n = a.slice();
      for (let it = 0; it < k; it++) { const o = n.slice();
        for (let j = 0; j < BAY_N; j++) { const up = j ? o[j - 1] : sh, dn = j < BAY_N - 1 ? o[j + 1] : ce, gu = j ? Gl : 2 * Gl, gd = j < BAY_N - 1 ? Gl : 2 * Gl;
          n[j] = o[j] + (gu * (up - o[j]) + gd * (dn - o[j])) * h / Cl; } }
      s.ceil += (2 * Gl * (a[BAY_N - 1] - ce) + 8 * (At - ce)) * dt / C_CEIL;
      s.bay = n; s.board = s.shingle;     // (no roof boards on a metal roof: 'board' simply follows the sheet)
      roomP.attic += ROOF_A * 8 * (s.ceil - At); }
    if (s.iceOn) for (const b of s.iceB) for (let k = 0, n = Math.ceil(dt / 0.05); k < n; k++) iceStep(b, dt / n);     // (small steps: copper's pieces settle fast)

    // ---- Room air: heat flows through walls to the outside and between rooms (W/K), plus what the objects give off ----
    // The house's own central heating (not shown) makes up for what each room loses through its outside walls at its starting
    // temperature, so a room only changes when something in it, or next to it, changes. (The living room too, until its thermostat is switched on.)
    const E = A.entrance, B = A.bathroom, S = A.sunroom, Dr = A.bedroom;
    const bg = r => r === 'living' && s.setpoint > 0 ? 0 : UA[r] * Math.max(0, START[r] - O);     // (once its thermostat is switched on, the living room's furnace does all its heating)
    const ex = (a, b, g) => g * (A[b] - A[a]);
    const P = {
      living: UA.living * (O - L) + ex('living', 'kitchen', 40) + ex('living', 'entrance', 40) + ex('living', 'sunroom', 20) + ex('living', 'bathroom', 20),
      kitchen: UA.kitchen * (O - K) + ex('kitchen', 'living', 40),
      entrance: UA.entrance * (O - E) + ex('entrance', 'living', 40) + (s.door ? 600 * (O - E) : 0),     // an open front door swaps about 0.5 m³ of air a second (cold air in low, warm air out high)
      bathroom: UA.bathroom * (O - B) + ex('bathroom', 'living', 20) + ex('bathroom', 'bedroom', 20),
      sunroom: UA.sunroom * (O - S) + ex('sunroom', 'living', 20),
      bedroom: UA.bedroom * (O - Dr) + ex('bedroom', 'bathroom', 20) + ex('bedroom', 'living', 30),
    };
    // the attic: the house below warms it a little (30 W/K) and the ceilings under the roof bays pass heat to it (above)
    const Pat = 30 * ((L + K + B + Dr) / 4 - At) + roomP.attic;
    if (s.livingCU > 0) s.livingCU -= dt;     // (while the thermostat close-up is open, its air particles work out the living room's air temperature)
    if (s.entranceCU > 0) s.entranceCU -= dt;     // (likewise the front door's close-up works out the hallway's)
    for (const r in P) if (!(r === 'living' && s.livingCU > 0) && !(r === 'entrance' && s.entranceCU > 0)) A[r] += (P[r] + bg(r) + roomP[r]) * dt / C_ROOM;
    A.attic += Pat * dt / (0.1 * C_ROOM);     // (a small attic's air and the light surfaces it touches: about 50 kJ/K)
    s.time += dt;
  }

  // dt is in seconds of real time (the game passes its fast-forward factor in here). Pieces are updated in steps of at most 0.1 s.
  function step(s, dt) {
    dt = Math.min(dt, 10);
    const n = Math.ceil(dt / 0.1);
    for (let i = 0; i < n; i++) substep(s, dt / n);
  }

  // swapping the insulation: the new material goes in and the bay and the ceiling board start again from the attic temperature (a fair test)
  function setBay(s, m) { s.bayMat = m; s.bay = Array(BAY_N).fill(s.air.attic); s.ceil = s.air.attic; }
  // the roof at rest: with the attic air held at a given temperature for a long time, the same energy flows through every layer each
  // second (from the sun-warmed shingles down to the attic air, or up from the attic air to the cold outside): find each layer's temperature
  function atticSteady(s, At) {
    const bm = BAY_MAT[BAYS[s.bayMat]], Gl = bm.k / BAY_DX, O = s.outside, Qs = ABSORB.sun.dark * 800 * clamp((O - 10) / 20, 0, 1);
    const Rs = [0, 1 / (2 * Gl), ...Array(BAY_N - 1).fill(1 / Gl), 1 / (2 * Gl), 1 / 8], Rin = Rs.reduce((a, r) => a + r, 0);
    const q = (O + Qs / 20 - At) / (Rin + 1 / 20);      // (W per m² of roof, downward)
    let T = O + (Qs - q) / 20; s.shingle = T; T -= q * Rs[0]; s.board = T; T -= q * Rs[1];
    for (let j = 0; j < BAY_N; j++) { s.bay[j] = T; if (j < BAY_N - 1) T -= q * Rs[2 + j]; }
    T -= q * Rs[BAY_N + 1]; s.ceil = T; s.air.attic = At; }
  return { C_POT, POT_UA, POT_SURF, G_BURN, evapW, POS, ABSORB, MAT, BAYS, BAY_N, SOIL_N, MAT_T, SEED_T, SHOWER_T, MUG_T, MUG_RUN, SINK_L, TAP_T, CH_N, TANK_SIZES, TANK_END, tankC, tankUA, TANK_P, HEATER_HA, HEATER_T, HEATER_RISE, H_WATER, H_AIR, SIGMA,
    HEAT_W, ATTIC_DAYS, ICE_G, ICE_NX, ICE_NY, iceBlock, iceSlice, atticSteady, setBread, setBay, resetAttic, create, step, resetItem, resetEntrance, wetMittens, CH_N, DEW, resetKitchen, resetLiving, resetSunroom,
    resetBathroom, resetBedroom, PAN_N, PAN_BODY, PN_C, STOVE_T, FIRE_T, clamp, metres, START };
})();
if (typeof module !== 'undefined') module.exports = SIM;
