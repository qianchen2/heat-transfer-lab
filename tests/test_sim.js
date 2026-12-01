// Fast physics checks (node, no browser): for each close-up, the result students are meant to see, and that every
// end the game waits for is reached in time; then a few whole-house safety checks.
// Times are game seconds (real physics). With Speed up ×5, 5 game minutes = 1 real minute.
const SIM = require('./sim.js');
let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) fails++; };
const run = (s, secs, fn) => { for (let t = 0; t < secs - 1e-9; t += 0.1) { SIM.step(s, 0.1); if (fn) fn(s); } };
const r = x => Math.round(x * 10) / 10;
const firstTime = (setup, done, cap) => { const s = SIM.create(-10); setup(s); let t = null; run(s, cap, s => { if (t === null && done(s)) t = s.time; }); return t; };
const mins = t => t === null ? 'never' : r(t / 60) + ' min';

// ---- Kitchen
{ // pan (stove high): never hotter than the burner; heats from the bottom up and evenly across; the handle stays cooler
  const s = SIM.create(-10); s.stove = 3; let over = 0; run(s, 60, s => { over = Math.max(over, Math.max(...s.pan, ...s.panL) - s.burner); });
  const col = [0, 1, 2, 3, 4].map(j => s.panL[j * 5 + 2]), rise = i => s.pan[i] - s.air.kitchen;
  ok(over <= 0.01 && col.every((v, i) => !i || v <= col[i - 1] + 0.01) && Math.abs(rise(0) - rise(4)) < 0.15 * rise(0) && s.pan[9] < s.pan[0],
    `pan: never hotter than the burner, heats bottom-up (${col.map(r).join(' > ')}) and evenly, handle cooler`); }
{ // pot: boils on every setting (the end), sooner on a higher one, within 12 minutes; never above 100 °C
  let mx = 0; const t = [1, 2, 3].map(lv => firstTime(s => s.potStove = lv, s => { mx = Math.max(mx, s.water); return s.boiling; }, 900));
  ok(t.every(Boolean) && t[0] > t[1] && t[1] > t[2] && t[0] < 720 && mx <= 100, `pot boils on Low/Medium/High at ${t.map(mins).join(' / ')}; water never above 100 °C`); }
{ // the pan and the pot have their own burners: turning one on leaves the other alone
  const a = SIM.create(-10); a.stove = 3; run(a, 300); const b = SIM.create(-10); b.potStove = 3; run(b, 300); const K = a.air.kitchen;
  ok(a.water < K + 1 && a.potBurner < K + 1 && b.pan[0] < b.air.kitchen + 1 && b.burner < b.air.kitchen + 1 && a.pan[0] > K + 30 && b.water > b.air.kitchen + 30,
    `pan and pot are separate: pan on → pot water ${r(a.water)} °C; pot on → pan ${r(b.pan[0])} °C (kitchen ${r(K)} °C)`); }
{ // toaster: the wires glow within seconds; bread never hotter than the wires; pops in 1–3 minutes; whole wheat toasts sooner
  const s = SIM.create(-10); s.toaster.on = true; let mx = -1, pop = null; run(s, 1); const e1 = s.toaster.elem;
  run(s, 239, s => { if (s.toaster.on) mx = Math.max(mx, s.toaster.bread - s.toaster.elem); else if (pop === null) pop = s.time; });
  const w = SIM.create(-10); SIM.setBread(w, 'wheat'); w.toaster.on = true; let wp = null; run(w, 240, s => { if (!s.toaster.on && wp === null) wp = s.time; });
  ok(e1 < 250 && mx <= 0.01 && pop > 60 && pop < 180 && wp < pop, `toaster: wires heat gradually, bread below the wires, pops at ${r(pop)} s (wheat ${r(wp)} s)`); }

// ---- Living room
{ // fireplace (3 logs): the cats never pass the fire; black cat warms more than the white cat, both above the air
  const s = SIM.create(-10); s.logs = 3; let bad = 0; run(s, 290, s => { if (s.catD > s.fire || s.catW > s.fire) bad++; });
  ok(!bad && s.catD > s.catW + 2 && s.catW > s.air.living + 2, `fireplace: black cat ${r(s.catD)} > white cat ${r(s.catW)} > air ${r(s.air.living)} °C`); }
{ // poker: heats from the tip toward the handle, never above the fire; the brass handle stays cool enough to hold
  const s = SIM.create(-10); s.logs = 3; s.pokerIn = true; let bad = 0; run(s, 290, s => { if (Math.max(...s.poker) > s.fire + 0.01) bad++; });
  ok(!bad && s.poker[0] > s.poker[5] && s.poker[5] > s.poker[9] && s.poker[9] < 40, `poker: tip ${r(s.poker[0])} > middle ${r(s.poker[5])} > handle ${r(s.poker[9])} °C`); }
{ // thermostat: heats only (no air conditioner)
  const a = SIM.create(30); run(a, 60); a.setpoint = 18; run(a, 30); const b = SIM.create(-10); b.setpoint = 26; run(b, 3);
  ok(!a.ac && !a.furnace && b.furnace && !b.ac, 'thermostat: set below the room nothing runs; above it the furnace runs'); }

// ---- Sunroom
{ // seed mat: the soil warms from the bottom up; its top reaches 25 °C on every setting (the end), sooner when hotter
  const s = SIM.create(-10); s.matSet = 3; run(s, 120); const ordered = s.soil.every((v, i) => !i || v <= s.soil[i - 1] + 0.01);
  const t = [1, 2, 3].map(m => firstTime(s => s.matSet = m, s => s.soil[SIM.SOIL_N - 1] >= SIM.SEED_T, 900));
  ok(ordered && t.every(Boolean) && t[0] > t[1] && t[1] > t[2] && t[0] < 720, `seed mat: warms bottom-up; top reaches ${SIM.SEED_T} °C at ${t.map(mins).join(' / ')}`); }
{ // cushions (blinds open): the black cushion warms more than the white one
  const s = SIM.create(-10); s.blinds = true; run(s, 300); ok(s.cushB > s.cushW + 10, `cushions: black ${r(s.cushB)} vs white ${r(s.cushW)} °C after 5 min`); }
{ // fish tank: every size reaches the end temperature, a smaller tank sooner, within 15 minutes
  const t = SIM.TANK_SIZES.map(L => firstTime(s => { s.tankL = L; s.tankHeat = true; }, s => s.tank >= SIM.TANK_END, 1000));
  ok(t.every(Boolean) && t[0] < t[1] && t[1] < t[2] && t[2] < 900, `fish tank reaches ${SIM.TANK_END} °C at ${t.map(mins).join(' / ')} (3 / 5 / 7 L)`); }

// ---- Bathroom
{ // sink: no change until the water lands; hot water warms the basin, cold water cools it
  const s = SIM.create(-10), b0 = s.basinC[0]; s.faucet = 3; run(s, 1); const b1 = s.basinC[0]; run(s, 29);
  const c = SIM.create(-10); c.faucet = 1; run(c, 30);
  ok(Math.abs(b1 - b0) < 0.01 && s.basin > 40 && c.basin < c.air.bathroom - 5, `sink: waits for the water, hot ${r(s.basin)} / cold ${r(c.basin)} °C`); }
{ // shower warms the tiles; heat lamp: the dark towel warms more than the white one
  const s = SIM.create(-10); s.shower = 3; run(s, 60); const h = SIM.create(-10); h.heatLamp = true; run(h, 300);
  ok(s.tiles > 40 && h.towelD > h.towelW + 3 && h.towelW > h.air.bathroom + 2, `shower tiles ${r(s.tiles)} °C; towels dark ${r(h.towelD)} vs white ${r(h.towelW)} °C`); }

// ---- Bedroom
{ // mug: a hotter drink makes a hotter mug, and the drink cools; bed lamp: the dark pillowcase warms more
  const a = SIM.create(-10); a.mug = 3; a.mugDrink = 90; run(a, 600); const b = SIM.create(-10); b.mug = 1; b.mugDrink = 60; run(b, 600);
  const l = SIM.create(-10); l.bedLamp = true; run(l, 300);
  ok(a.mugOut > b.mugOut + 10 && a.mugDrink < 90 && l.pilD > l.pilL + 2 && l.pilL > l.air.bedroom + 2, `mug ${r(a.mugOut)} vs ${r(b.mugOut)} °C; pillowcases ${r(l.pilD)} vs ${r(l.pilL)} °C`); }

// ---- Front entrance
{ // open door: the hallway cools, never below the outside, more on a colder day
  const d = out => { const s = SIM.create(out); run(s, 60); const e0 = s.air.entrance; s.door = true; run(s, 120); return [e0 - s.air.entrance, s.air.entrance >= s.outside]; };
  const [a, b] = [d(-30), d(0)]; ok(a[0] > b[0] && a[0] > 3 && a[1] && b[1], `door: the hallway drops ${r(a[0])} °C in 2 min at −30 °C (${r(b[0])} at 0 °C), never below outside`); }
{ // space heater: the black mitten warms more than the white one; both far warmer than with the heater off
  const m = on => { const s = SIM.create(-10); SIM.resetItem(s, 'spaceheater'); s.spaceHeater = on; s.heatSet = 2; run(s, 480); return s; };
  const [a, o] = [m(true), m(false)]; ok(a.mitA > a.mitB + 4 && a.mitB > o.mitB + 10 && a.mitA < a.coilE, `space heater: black ${r(a.mitA)} vs white ${r(a.mitB)} °C after 8 min (off: ${r(o.mitA)})`); }

// ---- Attic
{ // roof: from 20 °C, 10 minutes of the day: the empty bay changes the attic air most, then fibreglass, then foam board
  for (const [d, out] of SIM.ATTIC_DAYS.entries()) {
    const at = [0, 1, 3].map(m => { const s = SIM.create(out); SIM.resetItem(s, 'roofbays'); SIM.setBay(s, m); s.shingle = s.board = s.ceil = s.air.attic = 20; s.bay.fill(20); run(s, 600); return [s.air.attic, s.shingle]; });
    const sg = d ? 1 : -1, A = at.map(x => x[0]);
    ok(sg * (A[0] - A[1]) > 3 && sg * (A[1] - A[2]) > 1.2 && sg * (A[2] - 20) > 0 && (!d || at[0][1] > out + 15),
      `roof, ${d ? 'hot' : 'cold'} day: attic air empty ${r(A[0])} / fibreglass ${r(A[1])} / foam ${r(A[2])} °C${d ? `; metal roof ${r(at[0][1])} °C in the sun` : ''}`); } }
{ // ice blocks: after 8 minutes, the better the conductor, the more of its 50 g ice cube has melted
  const pct = [0, 1, 2, 3, 4, 5].map(m => { const s = SIM.create(-10); SIM.resetItem(s, 'iceblocks'); s.iceB = [SIM.iceBlock(m)]; s.iceOn = true; run(s, 480); return Math.round(100 * (1 - s.iceB[0].ice / SIM.ICE_G)); });
  ok(pct[0] > pct[1] && pct[1] > pct[2] && pct[2] > pct[3] + 20 && pct[3] >= pct[5] && pct[0] < 100, `ice melted in 8 min: copper ${pct[0]}, aluminium ${pct[1]}, steel ${pct[2]}, plastic ${pct[3]}, wood ${pct[4]}, cork ${pct[5]} %`); }

// ---- Whole house
{ // every control warms the objects it should
  const snap = s => ({ burner: s.burner, bread: s.toaster.bread, catD: s.catD, poker3: s.poker[3], cushB: s.cushB, tiles: s.tiles, towelD: s.towelD, basin: s.basin,
    mugOut: s.mugOut, heaterT: s.heaterT, pilD: s.pilD, coilE: s.coilE, vent: s.vent, soilTop: s.soil[SIM.SOIL_N - 1], tank: s.tank });
  const checks = [['stove', s => s.stove = 3, 'burner', 60], ['toaster', s => s.toaster.on = true, 'bread', 20], ['logs', s => s.logs = 3, 'catD', 120], ['poker', s => { s.logs = 3; s.pokerIn = true; }, 'poker3', 290],
    ['blinds', s => s.blinds = true, 'cushB', 60], ['shower', s => s.shower = 3, 'tiles', 60], ['heat lamp', s => s.heatLamp = true, 'towelD', 120], ['faucet', s => s.faucet = 3, 'basin', 30],
    ['mug', s => { s.mug = 3; s.mugDrink = 90; }, 'mugOut', 120], ['baseboard', s => s.heater = 2, 'heaterT', 120], ['bed lamp', s => s.bedLamp = true, 'pilD', 120],
    ['space heater', s => s.spaceHeater = true, 'coilE', 60], ['thermostat', s => s.setpoint = 30, 'vent', 120], ['heat mat', s => s.matSet = 3, 'soilTop', 600], ['tank', s => s.tankHeat = true, 'tank', 300]];
  const bad = checks.filter(([n, act, k, secs]) => { const a = SIM.create(-10), b = SIM.create(-10); act(b); run(a, secs); run(b, secs); return !(snap(b)[k] > snap(a)[k] + 2); }).map(c => c[0]);
  ok(!bad.length, `every control warms the objects it should${bad.length ? ' (not: ' + bad.join(', ') + ')' : ''}`); }
{ // every close-up's reset puts its object back, and only its own
  const s = SIM.create(-10); s.faucet = 3; s.mug = 3; s.mugDrink = 90; run(s, 30); SIM.resetItem(s, 'sink'); const keep = s.mug === 3 && s.faucet === 0;
  for (const it of ['pan', 'pot', 'toaster', 'furnace', 'fireplace', 'poker', 'seedmat', 'cushions', 'tank', 'shower', 'heatlamp', 'sink', 'mug', 'baseboard', 'lamp', 'door', 'boottray', 'spaceheater', 'roofbays', 'iceblocks']) SIM.resetItem(s, it);
  ok(keep && !s.stove && !s.potStove && !s.logs && !s.shower && !s.heatLamp && !s.mug && !s.heater && !s.bedLamp && !s.door && !s.spaceHeater && !s.matSet && !s.tankHeat && !s.iceOn && s.bayMat === 1,
    'every close-up has a working reset that leaves the others alone'); }
{ // random play: nothing ever becomes not-a-number, colder than the outside (except cold tap water) or hotter than the fire
  let rnd = 12345; const R = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647; let bad = '';
  for (const out of [-30, 30]) { const s = SIM.create(out);
    for (let k = 0; k < 120; k++) {           // 10 minutes, a random change every 5 s
      switch (Math.floor(R() * 12)) {
        case 0: s.stove = Math.floor(R() * 4); s.potStove = Math.floor(R() * 4); break; case 1: s.matSet = Math.floor(R() * 4); break; case 2: s.toaster.on = R() < 0.5; break; case 3: s.setpoint = R() < 0.2 ? 0 : 26 + Math.floor(R() * 5); break;
        case 4: s.logs = R() < 0.5 ? 3 : 0; s.pokerIn = R() < 0.5; break; case 5: s.blinds = R() < 0.5; break; case 6: SIM.setBay(s, Math.floor(R() * 4)); break; case 7: s.shower = Math.floor(R() * 4); break;
        case 8: s.faucet = Math.floor(R() * 4); s.heatLamp = R() < 0.5; break; case 9: if (!s.mug) { s.mug = 3; s.mugDrink = 90; } s.bedLamp = R() < 0.5; break; case 10: s.heater = Math.floor(R() * 3); s.door = R() < 0.5; break;
        case 11: s.spaceHeater = R() < 0.5; s.tankHeat = R() < 0.5; if (R() < 0.3) { s.iceOn = true; } break; }
      for (let i = 0; i < 50; i++) SIM.step(s, 0.1);
      const vals = { ...s.air, burner: s.burner, water: s.water, bread: s.toaster.bread, fire: s.fire, catD: s.catD, cushB: s.cushB, tiles: s.tiles, mugOut: s.mugOut, coilE: s.coilE, mitA: s.mitA, ceil: s.ceil, tank: s.tank,
        ...(s.faucet !== 1 ? { basin: s.basin } : {}), ...Object.fromEntries(s.pan.map((v, i) => ['pan' + i, v])), ...Object.fromEntries(s.soil.map((v, i) => ['soil' + i, v])), ...Object.fromEntries(s.poker.map((v, i) => ['poker' + i, v])) };
      for (const [n, v] of Object.entries(vals)) if (!isFinite(v) || (out < 15 && v < out - 0.01) || v > 800) { bad = bad || `${n} = ${v} on a ${out} °C day`; } } }
  ok(!bad, `random play stays within real limits${bad ? ' (' + bad + ')' : ''}`); }
{ // real physics: the toaster's glowing wires settle where the radiation they give off (σ·T⁴) balances the 1100 W they take in
  const w = SIM.create(-10); w.toaster.on = true; run(w, 60); const T = w.toaster.elem, P = 0.9 * 5.67e-8 * 0.03 * ((T + 273.15) ** 4 - (w.air.kitchen + 273.15) ** 4);
  ok(Math.abs(P + 0.3 * (T - w.air.kitchen) - 1100) < 30, `toaster wires settle at ${r(T)} °C, where σ·T⁴ balances the power`); }
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
