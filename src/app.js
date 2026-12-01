(() => {
'use strict';
const O = '#2B2D42';
const S = SIM.create(-10);
const clamp = SIM.clamp;
const $ = id => document.getElementById(id);
// The physics runs in real time. "Speed up" makes every temperature change 60 times faster (1 second on screen = 1 minute of
// real time); particles still move at their normal pace so students can follow them. DT_T = seconds of real time in this frame.
// Speed up: everything runs 5 times faster: the particles move 5 times as fast and the heat moves 5 times as fast, so all of it stays
// in step with the clock (the timer shows real time: 1 second on screen is 5 seconds). The particles still vibrate at their usual pace,
// because how fast a particle vibrates shows how hot it is, not how much time has passed.
const FAST = 5; let TS = FAST, DT_T = 0;     // (Speed up ×5 is on by default: students can slow down to normal speed)

// ---------------------------------------------------------------- words students see (Grade 7 level)
let STR = I18N.en;
const LANGS = [['en', 'English'], ['fr', 'Français'], ['es', 'Español'], ['ar', 'العربية'], ['zh', '中文'], ['pa', 'ਪੰਜਾਬੀ'], ['tl', 'Tagalog'], ['uk', 'Українська']];

// ---------------------------------------------------------------- items & rooms
const ITEMS = {
  pan: { room: 'kitchen', at: [236, 394] }, pot: { room: 'kitchen', at: [430, 352] },
  toaster: { room: 'kitchen', at: [980, 410] }, furnace: { room: 'living', at: [1200, 343] }, fireplace: { room: 'living', at: [290, 560] },
  poker: { room: 'living', at: [440, 500] },
  seedmat: { room: 'sunroom', at: [560, 560] }, cushions: { room: 'sunroom', at: [1100, 480] }, tank: { room: 'sunroom', at: [130, 470] },
  shower: { room: 'bathroom', at: [290, 260] }, heatlamp: { room: 'bathroom', at: [810, 60] }, sink: { room: 'bathroom', at: [1065, 430] },
  mug: { room: 'bedroom', at: [818, 470] },
  roofbays: { room: 'attic', at: [210, 200] }, iceblocks: { room: 'attic', at: [650, 470] },
  door: { room: 'entrance', at: [245, 400] }, boottray: { room: 'entrance', at: [485, 600] }, spaceheater: { room: 'entrance', at: [1060, 520] }, baseboard: { room: 'bedroom', at: [980, 612] }, lamp: { room: 'bedroom', at: [554, 400] },
};
const BUILT = ['kitchen', 'living', 'entrance', 'bathroom', 'bedroom', 'sunroom', 'attic'];
const SW = 330, SH = 177.7;
// [x, y, width] of each room in the house picture (the attic is smaller: it fits under the peak of the roof)
const SLOTS = { attic: [593, 72, 180], bathroom: [172, 186], bedroom: [518, 186], sunroom: [864, 186], entrance: [172, 381.7], living: [518, 381.7], kitchen: [864, 381.7] };
const slotW = id => SLOTS[id][2] || SW, slotH = id => slotW(id) * SH / SW;

// ---------------------------------------------------------------- colours
const RAMP = [[-20, [30, 64, 200]], [20, [78, 168, 222]], [60, [155, 93, 229]], [150, [229, 68, 109]], [400, [193, 18, 31]]];
function tempRGB(T) {
  if (T <= RAMP[0][0]) return RAMP[0][1];
  for (let i = 1; i < RAMP.length; i++) if (T <= RAMP[i][0]) {
    const [t0, c0] = RAMP[i - 1], [t1, c1] = RAMP[i], f = (T - t0) / (t1 - t0);
    return c0.map((v, k) => Math.round(v + (c1[k] - v) * f));
  }
  return RAMP[RAMP.length - 1][1];
}
const tempColor = T => `rgb(${tempRGB(T).join(',')})`;
const mix = (a, b, f) => { const pa = [1, 3, 5].map(i => parseInt(a.substr(i, 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.substr(i, 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * clamp(f, 0, 1))).join(',')})`; };

// ---------------------------------------------------------------- svg string helpers
let H = null; // default heat key while drawing
const heatA = h => { const k = h === undefined ? H : h; return k ? ` data-heat="${k}"` : ''; };
const R = (x, y, w, h, f, o = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.rx || 0}" fill="${f}" stroke="${o.st || O}" stroke-width="${o.sw ?? 5}"${f === 'none' ? '' : heatA(o.h)} ${o.a || ''}/>`;
const C = (x, y, r, f, o = {}) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${o.st || O}" stroke-width="${o.sw ?? 5}"${f === 'none' ? '' : heatA(o.h)} ${o.a || ''}/>`;
const E = (x, y, rx, ry, f, o = {}) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" stroke="${o.st || O}" stroke-width="${o.sw ?? 5}"${f === 'none' ? '' : heatA(o.h)} ${o.a || ''}/>`;
const P = (d, f, o = {}) => `<path d="${d}" fill="${f}" stroke="${o.st || O}" stroke-width="${o.sw ?? 5}" stroke-linecap="round" stroke-linejoin="round"${f === 'none' ? '' : heatA(o.h)} ${o.a || ''}/>`;
const L = (x1, y1, x2, y2, c, w) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" pointer-events="none"/>`;
// ---------------------------------------------------------------- KITCHEN
function kitchenSVG() {
  H = 'air-kitchen'; let s = '';
  s += `<rect x="0" y="0" width="1300" height="640" fill="#DDF0D3" data-obj="air" data-heat="air-kitchen"/>`;
  s += R(60, 330, 1180, 86, '#CDE8C3', { sw: 0, a: 'pointer-events="none"' });
  for (let x = 100; x < 1240; x += 40) s += L(x, 330, x, 416, '#B5DBA8', 2);
  s += L(60, 358, 1240, 358, '#B5DBA8', 2) + L(60, 387, 1240, 387, '#B5DBA8', 2);
  // window to outside
  s += `<g data-obj="kwindow">` + R(555, 85, 210, 180, '#A9D6F5', { sw: 7, rx: 6, h: 'kwindow' });
  s += `<g id="k-snow" pointer-events="none">`; for (let i = 0; i < 9; i++) s += `<circle cx="${575 + (i * 47) % 175}" cy="${100 + (i * 61) % 150}" r="5" fill="#fff"/>`; s += `</g>`;
  s += L(660, 88, 660, 262, O, 5) + L(558, 175, 762, 175, O, 5) + `</g>` + R(540, 262, 240, 16, '#F4F8FB', { rx: 4 });
  // cabinets
  s += `<g data-obj="cabinet">`;
  for (const x of [60, 270, 830, 1040]) s += R(x, 80, 200, 150, '#E9C46A', { rx: 8 }) + C(x + (x === 60 || x === 830 ? 180 : 20), 155, 7, '#fff', { sw: 3 });
  s += `</g>`;
  // stove
  s += `<g data-obj="stove" data-item="pan">` + R(120, 428, 400, 212, '#ADB5BD', { rx: 6 }) + R(132, 436, 376, 44, '#DEE2E6', { sw: 4, rx: 6 })
    + R(150, 494, 340, 128, '#CED4DA', { sw: 4, rx: 10 }) + R(190, 520, 260, 64, '#495057', { sw: 4, rx: 8 }) + R(200, 502, 240, 9, '#6C757D', { sw: 3, rx: 4 })
    + C(320, 458, 17, '#F4F8FB', { sw: 4 }) + `<line id="k-dialPtr" x1="320" y1="458" x2="320" y2="445" stroke="${O}" stroke-width="5" stroke-linecap="round" pointer-events="none"/>`
    + C(362, 458, 7, '#6C757D', { sw: 3, a: 'id="k-light"' }) + R(108, 412, 424, 18, '#6C757D', { rx: 4 }) + `</g>`;
  s += E(232, 413, 66, 7, '#343A40', { sw: 4, h: 'burner', a: 'id="k-burner1" data-obj="burner" data-item="pan"' });
  s += E(430, 413, 66, 7, '#343A40', { sw: 4, h: 'potburner', a: 'id="k-burner2" data-obj="burner" data-item="pot"' });
  // pan: 10 pieces from the burner (right) to the handle end (left)
  s += `<g id="k-shimmer" opacity="0" pointer-events="none">`;
  for (const x of [195, 232, 270]) s += P(`M${x} 372 q-9 -11 0 -22 q9 -11 0 -22`, 'none', { st: '#FF8C42', sw: 5 });
  s += `</g><g data-obj="pan" data-item="pan">`;
  for (let i = 0; i < 10; i++) { const x0 = 300 - 27 * (i + 1); s += i < 5 ? R(x0, 380, 27.6, 32, '#6C757D', { sw: 0, h: `pan-${i}` }) : R(x0, 388, 27.6, 11, '#6C757D', { sw: 0, h: `pan-${i}` }); }
  s += R(165, 380, 135, 32, 'none', { rx: 5, a: 'pointer-events="none"' }) + R(30, 388, 135, 11, 'none', { rx: 5, a: 'pointer-events="none"' }) + L(158, 380, 307, 380, O, 7) + `</g>`;
  // pot (cut-away so you can see the water)
  s += `<g data-item="pot"><rect x="372" y="322" width="116" height="81" fill="#74C0FC" data-obj="water" data-heat="water"/>`;
  s += `<g id="k-bubbles" pointer-events="none" opacity="0">`; for (let i = 0; i < 6; i++) s += `<circle id="k-b${i}" cx="${385 + i * 18}" cy="395" r="5" fill="#fff" stroke="#4EA8DE" stroke-width="2"/>`; s += `</g>`;
  s += P('M372 322 q29 -6 58 0 t58 0', 'none', { st: '#2F80C9', sw: 3, a: 'pointer-events="none"' });
  s += `<g data-obj="potwall">` + R(360, 288, 12, 127, '#8D99AE', { sw: 4, h: 'potwall' }) + R(488, 288, 12, 127, '#8D99AE', { sw: 4, h: 'potwall' })
    + R(360, 403, 140, 12, '#8D99AE', { sw: 4, h: 'potwall' }) + R(350, 280, 160, 11, '#ADB5BD', { sw: 4, rx: 4, h: 'potwall' })
    + R(334, 296, 18, 10, '#6C757D', { sw: 3, rx: 4, h: 'potwall' }) + R(508, 296, 18, 10, '#6C757D', { sw: 3, rx: 4, h: 'potwall' }) + `</g></g>`;
  // steam
  s += `<g id="k-steam" opacity="0" pointer-events="none">`;
  for (const x of [400, 432, 464]) s += P(`M${x} 270 q-12 -14 0 -28 q12 -14 0 -28 q-12 -14 0 -28`, 'none', { st: '#E5446D', sw: 13 }) + P(`M${x} 270 q-12 -14 0 -28 q12 -14 0 -28 q-12 -14 0 -28`, 'none', { st: '#FFD6DE', sw: 6 });
  s += `</g>`;
  // counter
  s += `<g data-obj="counter">` + R(800, 470, 460, 170, '#E9C46A', { rx: 4 }) + L(953, 478, 953, 632, O, 4) + L(1106, 478, 1106, 632, O, 4)
    + R(860, 500, 40, 8, '#fff', { sw: 3, rx: 4 }) + R(1010, 500, 40, 8, '#fff', { sw: 3, rx: 4 }) + R(1160, 500, 40, 8, '#fff', { sw: 3, rx: 4 })
    + R(788, 458, 484, 16, '#D4A373', { rx: 5 }) + `</g>`;
  s += `<g data-obj="counter">` + R(1170, 412, 56, 48, '#E76F51', { rx: 6 }) + P('M1198 412 q-30 -40 -10 -70 M1198 412 q24 -36 8 -66 M1198 412 q2 -40 -2 -56', '#52B788', { sw: 4 }) + `</g>`;
  // toaster
  s += `<g id="k-bread" data-obj="bread" data-item="toaster"><path id="k-breadShape" d="M944 380 V318 q0 -22 22 -24 q10 -12 24 -12 q14 0 24 12 q22 2 22 24 V380Z" fill="#F2D49B" stroke="${O}" stroke-width="5" data-heat="bread"/></g>`;
  s += `<g data-obj="toaster" data-item="toaster">` + R(900, 362, 160, 98, '#E63946', { rx: 24, h: 'toasterbody' }) + R(936, 356, 88, 12, '#5A1E22', { sw: 4, rx: 5, h: 'toasterbody' })
    + R(912, 456, 22, 10, '#2B2D42', { sw: 3, rx: 3, h: 'toasterbody' }) + R(1026, 456, 22, 10, '#2B2D42', { sw: 3, rx: 3, h: 'toasterbody' })
    + R(1062, 380, 12, 66, '#ADB5BD', { rx: 6, sw: 3, h: 'toasterbody' }) + `<rect id="k-lever" x="1055" y="382" width="28" height="14" rx="6" fill="${O}" data-heat="toasterbody"/>` + `</g>`;
  s += `<g data-obj="coil" data-item="toaster">`; for (let j = 0; j < 3; j++) s += R(926, 392 + j * 18, 108, 9, '#5A1E22', { sw: 3, rx: 4, h: 'coil', a: 'class="k-coil"' }); s += `</g>`;
  s += `<rect x="0" y="640" width="1300" height="60" fill="#C9B79C" stroke="${O}" stroke-width="5" data-obj="floor" data-heat="air-kitchen"/>`;
  for (let x = 120; x < 1300; x += 160) s += L(x, 643, x, 700, '#B39F82', 3);
  H = null;
  return `<g id="room-kitchen" data-room="kitchen">${s}</g>`;
}

// ---------------------------------------------------------------- LIVING ROOM
function livingSVG() {
  H = 'air-living'; let s = '';
  s += `<rect x="0" y="0" width="1300" height="640" fill="#FBE1D6" data-obj="air" data-heat="air-living"/>`;
  s += R(0, 540, 1300, 100, '#F7CDBD', { sw: 0, a: 'pointer-events="none"' }) + L(0, 540, 1300, 540, '#E8AE98', 4);
  s += `<rect x="0" y="640" width="1300" height="60" fill="#C9A27E" stroke="${O}" stroke-width="5" data-obj="floor" data-heat="air-living"/>`;
  for (let x = 90; x < 1300; x += 150) s += L(x, 643, x, 700, '#B08A66', 3);
  // picture
  s += R(830, 190, 220, 150, '#FFFDF7', { rx: 6 }) + P('M846 324 L900 250 L940 300 L975 262 L1034 324Z', '#81B29A', { sw: 4 }) + C(1000, 232, 14, '#FFD23F', { sw: 3 });
  // fireplace
  s += `<g data-obj="fireplace" data-item="fireplace">` + R(150, -10, 280, 320, '#C1666B', { h: 'fireplace' }) + R(150, 318, 280, 322, '#C1666B', { h: 'fireplace' }) + `</g>`;
  for (let y = 30; y < 640; y += 34) { s += L(152, y, 428, y, '#9E4A50', 3); for (let x = 150 + ((y / 34) % 2 ? 35 : 0) + 35; x < 430; x += 70) s += L(x, y, x, y + 34, '#9E4A50', 3); }
  s += `<g data-obj="mantel" data-item="fireplace">` + R(118, 300, 344, 26, '#7F4F3A', { rx: 4, h: 'mantel' }) + `</g>`;
  s += `<g data-obj="firebox" data-item="fireplace">` + P('M200 640 V470 q0 -40 40 -40 H340 q40 0 40 40 V640Z', '#3A2E39', { h: 'firebox' }) + `</g>`;
  s += E(300, 652, 280, 30, '#FFB703', { sw: 0, h: false, a: 'id="l-glow" opacity="0" pointer-events="none"' });
  s += `<g data-obj="fire" data-item="fireplace">`
    + R(222, 612, 136, 18, '#8D5A3B', { rx: 9, sw: 4, a: 'id="l-log1"' }) + R(234, 596, 112, 18, '#A06A48', { rx: 9, sw: 4, a: 'id="l-log2"' }) + R(252, 580, 76, 18, '#8D5A3B', { rx: 9, sw: 4, a: 'id="l-log3"' })
    + `<g id="l-flames" transform="translate(290 610) scale(0)">`
    + P('M-70 0 Q-62 -70 -40 -50 Q-30 -120 0 -80 Q20 -140 36 -60 Q54 -86 66 0Z', '#F77F00', { sw: 4, h: 'fire' })
    + P('M-40 0 Q-30 -40 -14 -30 Q0 -80 18 -36 Q34 -50 40 0Z', '#FFD23F', { sw: 3, h: 'fire' }) + `</g>`
    + R(212, 628, 156, 9, O, { sw: 0, rx: 3 }) + `</g>`;
  // rug + cat
  s += E(640, 652, 250, 20, '#E9C46A', { sw: 4, h: 'rug', a: 'data-obj="rug"' });
  // a black cat on the rug and a white cat on a cat tree, the same distance from the fire
  const catAt = (x, y, col, line, h) => P(`M${x - 52} ${y + 18} q-40 0 -30 -26 q8 -18 24 -6`, 'none', { sw: 9, st: O }) + P(`M${x - 52} ${y + 18} q-40 0 -30 -26 q8 -18 24 -6`, 'none', { sw: 5, st: col })
    + E(x, y, 56, 24, col, { h }) + C(x + 56, y - 12, 22, col, { h })
    + P(`M${x + 40} ${y - 26} l4 -22 l12 16Z`, col, { sw: 4, h }) + P(`M${x + 64} ${y - 30} l12 -18 l4 22Z`, col, { sw: 4, h })
    + P(`M${x + 46} ${y - 10} q5 4 10 0 M${x + 62} ${y - 10} q5 4 10 0`, 'none', { sw: 3, st: line });
  s += R(724, 520, 18, 122, '#C68B59', { rx: 4 }) + R(676, 504, 116, 18, '#A06A48', { rx: 6 });
  s += `<g data-obj="cat" data-item="fireplace">` + catAt(600, 622, '#343A40', '#ADB5BD', 'catD') + catAt(712, 478, '#FFFFFF', O, 'catW') + `</g>`;
  s += `<text id="l-zzz" x="610" y="574" font-size="24" font-weight="800" fill="${O}" font-family="Nunito, sans-serif" pointer-events="none">z z z</text>`;
  // couch
  s += `<g data-obj="couch">` + R(800, 448, 280, 100, '#5E81AC', { rx: 18, h: 'couch' }) + R(790, 528, 300, 64, '#5E81AC', { rx: 14, h: 'couch' })
    + R(812, 508, 126, 38, '#81A1C1', { rx: 12, h: 'couch' }) + R(944, 508, 126, 38, '#81A1C1', { rx: 12, h: 'couch' })
    + R(766, 490, 48, 108, '#5E81AC', { rx: 18, h: 'couch' }) + R(1066, 490, 48, 108, '#5E81AC', { rx: 18, h: 'couch' })
    + R(800, 592, 14, 22, '#6B4226', { sw: 4, h: 'couch' }) + R(1066, 592, 14, 22, '#6B4226', { sw: 4, h: 'couch' }) + `</g>`;
  // fireplace poker + stand
  s += E(462, 640, 26, 7, '#6C757D', { sw: 4, h: false }) + L(478, 636, 478, 520, '#6C757D', 6);
  s += `<g id="l-poker" data-obj="poker" data-item="poker" transform="translate(462 632) rotate(-90)">`;
  for (let i = 0; i < 10; i++) s += R(i * 20, -5, 20.5, 10, '#6C757D', { sw: 0, h: `poker-${i}`, a: `data-i="${i}"` });
  s += R(0, -5, 200, 10, 'none', { sw: 4, rx: 4, a: 'pointer-events="none"' }) + P('M0 0 l-14 10 M0 0 l-14 -10', 'none', { sw: 5 })
    + R(196, -9, 30, 18, '#5C3D2E', { sw: 4, rx: 7, h: 'poker-9', a: 'data-i="9"' }) + `</g>`;
  // thermostat
  s += `<g data-obj="thermostat\" data-item="furnace">` + R(1160, 290, 80, 106, '#FFFFFF', { rx: 14, h: 'thermostat' }) + R(1171, 303, 58, 38, '#2B2D42', { rx: 6, sw: 3, h: false })
    + `<text id="l-sp" x="1200" y="330" text-anchor="middle" font-size="21" font-weight="800" fill="#7CFFB2" font-family="Nunito, sans-serif" pointer-events="none">20°</text>`
    + C(1200, 370, 10, '#ADB5BD', { sw: 3, a: 'id="l-flight"' }) + `</g>`;
  // warm air from the vent
  s += `<g id="l-wisps" opacity="0" pointer-events="none"><g id="l-wispsMove">`;
  for (const x of [702, 726, 750]) s += P(`M${x} 622 q-12 -18 0 -36 q12 -18 0 -36 q-12 -18 0 -36 q12 -18 0 -36`, 'none', { st: '#FF8C42', sw: 6, a: 'class="l-wisp"' }) + P(`M${x - 10} 486 l10 -12 l10 12`, 'none', { st: '#FF8C42', sw: 6, a: 'class="l-wisp"' });
  s += `</g></g>`;
  // the floor vent is away from the thermostat (so the thermostat reads the room, not the vent) and out in the room, so its warm air rises in the open
  s += `<g data-obj="vent" data-item="furnace">` + R(690, 632, 76, 16, '#ADB5BD', { rx: 3, sw: 4, h: 'vent' }) + `</g>`;
  for (let x = 702; x < 760; x += 14) s += L(x, 635, x, 645, O, 3);
  H = null;
  return `<g id="room-living" data-room="living">${s}</g>`;
}

// ---------------------------------------------------------------- rooms opening in a later build (static)
// ---------------------------------------------------------------- SUNROOM
function sunroomSVG() {
  H = 'air-sunroom'; let s = '';
  s += `<rect x="0" y="0" width="1300" height="640" fill="#FFF1C9" data-obj="air" data-heat="air-sunroom"/>`;
  s += `<rect x="0" y="640" width="1300" height="60" fill="#E9D8A6" stroke="${O}" stroke-width="5" data-heat="air-sunroom"/>`;
  // window and blinds; the sunbeam falls on the armchair cushions
  s += `<polygon id="s-beam" points="640,420 720,420 1215,525 985,525" fill="#FFD23F" opacity="0" pointer-events="none"/>`;
  s += R(120, 80, 600, 380, '#BDE0FE', { sw: 8, rx: 8, h: 'sglass' }) + L(420, 84, 420, 456, O, 6) + `<g id="s-blinds">`;
  for (let i = 0; i < 24; i++) s += R(126, 86 + i * 15.4, 588, 10, '#F6F1E6', { sw: 3, rx: 3, a: `class="s-slat" data-i="${i}"` });
  s += `</g>` + R(126, 70, 588, 18, '#E9D8A6', { sw: 4, rx: 4 });
  // potting bench: a tray of soil with seedlings on an electric heat mat (the dial sets the mat's temperature)
  s += R(280, 540, 420, 20, '#B5835A', { rx: 4 }) + R(296, 558, 16, 82, '#B5835A', { rx: 4 }) + R(668, 558, 16, 82, '#B5835A', { rx: 4 });
  s += `<g data-item="seedmat">` + R(310, 520, 330, 18, '#E63946', { rx: 4, sw: 4, h: 'matE', a: 'id="s-mat"' }) + R(322, 470, 306, 50, '#6B4226', { rx: 6, h: 'soil' })
    + [350, 400, 450, 500, 550, 600].map(x => P(`M${x} 470 v-26 M${x} 452 q-14 -12 -22 -2 M${x} 448 q14 -14 22 -4`, 'none', { st: '#52B788', sw: 5 })).join('')
    + R(650, 500, 44, 36, '#F4F8FB', { rx: 6, sw: 4 }) + `<circle id="s-matLight" cx="672" cy="512" r="6" fill="#ADB5BD" stroke="${O}" stroke-width="2"/>`
    + `<rect x="300" y="420" width="400" height="140" fill="transparent"/></g>`;
  // fish tank with a heater, on a stand by the wall (out of the sunbeam)
  s += R(36, 530, 188, 110, '#8D5A3B', { rx: 6 });
  s += `<g data-item="tank">` + R(26, 404, 208, 128, '#74C0FC', { rx: 6, sw: 6, h: 'tank' }) + R(32, 500, 196, 26, '#C9B79C', { sw: 0 })
    + `<rect id="s-tankH" x="44" y="420" width="12" height="80" rx="6" fill="#ADB5BD" stroke="${O}" stroke-width="3" data-heat="tankH"/>`
    + `<g id="s-fish">` + P('M150 470 q14 -10 28 0 q-14 10 -28 0Z M178 470 l12 -8 v16Z', '#FF8C42', { sw: 3 }) + `</g>`
    + `<g id="s-tankLoop" opacity="0" pointer-events="none">` + P('M70 490 V430 H200 V490', 'none', { st: '#E5446D', sw: 4, a: 'stroke-dasharray="8 8" id="s-tankDash"' }) + `</g>`
    + C(214, 418, 5, '#ADB5BD', { sw: 2, a: 'id="s-tankLight"' }) + `</g>`;
  // armchair + cushions
  s += R(960, 380, 250, 170, '#2A9D8F', { rx: 30 }) + R(940, 520, 290, 80, '#2A9D8F', { rx: 20 }) + R(920, 470, 50, 150, '#2A9D8F', { rx: 20 }) + R(1210, 470, 50, 150, '#2A9D8F', { rx: 20 });
  s += `<g data-item="cushions">` + R(990, 450, 100, 70, '#2B2D42', { rx: 18, h: 'cushB' }) + R(1100, 450, 100, 70, '#FFFFFF', { rx: 18, h: 'cushW' }) + `</g>`;
  s += R(1240, 560, 50, 80, '#D98E5A', { rx: 6 }) + P('M1265 560 q-40 -60 -14 -110 M1265 560 q30 -50 16 -100', '#52B788', { sw: 5 });
  H = null; return `<g id="room-sunroom" data-room="sunroom">${s}</g>`;
}

// ---------------------------------------------------------------- BATHROOM
function bathroomSVG() {
  H = 'air-bathroom'; let s = '';
  s += `<rect x="0" y="0" width="1300" height="640" fill="#CFEFF5" data-obj="air" data-heat="air-bathroom"/>`;
  s += `<rect x="0" y="640" width="1300" height="60" fill="#9BD2DE" stroke="${O}" stroke-width="5" data-heat="air-bathroom"/>`;
  // shower: tiles behind it, head, water, steam
  s += `<g data-item="shower"><rect x="60" y="60" width="420" height="390" fill="#BFE7EF" stroke="${O}" stroke-width="4" data-heat="tiles"/>`;
  for (let x = 120; x < 480; x += 60) s += L(x, 62, x, 448, '#9BD2DE', 3);
  for (let y = 120; y < 450; y += 60) s += L(62, y, 478, y, '#9BD2DE', 3);
  s += P('M200 0 V110 H270', 'none', { sw: 12 }) + R(250, 104, 80, 30, '#B8C0CC', { rx: 10 }) + `</g>`;
  s += `<g id="b-water" pointer-events="none" opacity="0">`; for (const x of [262, 290, 318]) s += `<line class="b-drop" x1="${x}" y1="146" x2="${x - 10}" y2="440" stroke="#4EA8DE" stroke-width="6" stroke-dasharray="12 12" stroke-linecap="round"/>`; s += `</g>`;
  s += R(110, 456, 560, 150, '#FFFFFF', { rx: 44 }) + R(96, 444, 588, 26, '#E8F4F8', { rx: 13 }) + R(150, 600, 24, 30, O, { sw: 0 }) + R(606, 600, 24, 30, O, { sw: 0 });
  s += `<g id="b-steam" opacity="0" pointer-events="none">`; for (const x of [180, 300, 420, 540]) s += P(`M${x} 420 q-14 -20 0 -40 q14 -20 0 -40 q-14 -20 0 -40`, 'none', { st: '#E5446D', sw: 14 }) + P(`M${x} 420 q-14 -20 0 -40 q14 -20 0 -40 q-14 -20 0 -40`, 'none', { st: '#FFD6DE', sw: 6 }); s += `</g>`;
  // ceiling heat lamp with a dark towel and a white towel hanging the same distance from it
  s += `<circle id="b-glow" cx="810" cy="44" r="110" fill="#FFB703" opacity="0" pointer-events="none"/>`;
  s += `<g data-item="heatlamp">` + R(760, -6, 100, 30, '#ADB5BD', { rx: 6 }) + `<circle id="b-bulb" cx="810" cy="44" r="24" fill="#E8E8E8" stroke="${O}" stroke-width="5" data-heat="bulbB"/>`
    + R(670, 280, 100, 16, '#B8C0CC', { rx: 6, sw: 4 }) + R(686, 294, 70, 150, '#264653', { rx: 8, h: 'towelD' })
    + R(850, 280, 100, 16, '#B8C0CC', { rx: 6, sw: 4 }) + R(866, 294, 70, 150, '#FFFFFF', { rx: 8, h: 'towelW' }) + `</g>`;
  // sink with faucet
  s += R(990, 130, 150, 210, '#BDE6F0', { rx: 75 }) + R(1045, 470, 40, 170, '#FFFFFF', { rx: 6 });
  s += `<g data-item="sink">` + `<path d="M990 420 H1140 V440 Q1140 480 1100 482 H1030 Q990 480 990 440Z" fill="#FFFFFF" stroke="${O}" stroke-width="5" data-heat="basin"/>`
    + P('M1065 420 V384 Q1065 368 1050 368 H1030', 'none', { sw: 10 }) + R(1020, 362, 16, 16, '#B8C0CC', { rx: 4, sw: 3 })
    + C(1092, 404, 10, '#4EA8DE', { sw: 3 }) + C(1122, 404, 10, '#E63946', { sw: 3 }) + `</g>`;
  s += `<line id="b-tap" x1="1030" y1="380" x2="1030" y2="430" stroke="#4EA8DE" stroke-width="7" stroke-linecap="round" stroke-dasharray="10 8" opacity="0" pointer-events="none"/>`;
  H = null; return `<g id="room-bathroom" data-room="bathroom">${s}</g>`;
}

// ---------------------------------------------------------------- BEDROOM
// ---------------------------------------------------------------- BEDROOM
function bedroomSVG() {
  H = 'air-bedroom'; let s = '';
  s += `<rect x="0" y="0" width="1300" height="640" fill="#DCEBFA" data-obj="air" data-heat="air-bedroom"/>`;
  s += `<rect x="0" y="640" width="1300" height="60" fill="#C9A27E" stroke="${O}" stroke-width="5" data-heat="air-bedroom"/>`;
  s += R(780, 110, 250, 250, '#BDE0FE', { sw: 8, rx: 6, h: 'bglass' }) + L(905, 114, 905, 356, O, 6) + L(784, 235, 1026, 235, O, 6);
  s += `<g id="d-wisps" opacity="0" pointer-events="none">`; for (const x of [1170, 1215, 1260]) s += P(`M${x} 580 q-12 -18 0 -36 q12 -18 0 -36 q-12 -18 0 -36 q12 -18 0 -36`, 'none', { st: '#E5446D', sw: 6 }); s += `</g>`;
  // the heater is on the wall across the room from the window, so its warm air makes one big loop through the room
  s += `<g data-item="baseboard">` + R(1140, 590, 150, 46, '#FFFFFF', { rx: 6, h: 'heater' }) + `</g>`;
  for (let x = 1156; x < 1270; x += 20) s += L(x, 598, x, 628, '#ADB5BD', 3);
  s += `<circle id="d-hlight" cx="1278" cy="602" r="5" fill="#ADB5BD" pointer-events="none"/>`;
  // bed, and a mug of hot chocolate on the nightstand beside it
  s += R(70, 360, 70, 280, '#8D5A3B', { rx: 10 }) + R(80, 500, 600, 90, '#FFFFFF', { rx: 14 }) + R(170, 470, 520, 100, '#9B5DE5', { rx: 18, h: 'blanket' }) + R(96, 452, 130, 52, '#FFFFFF', { rx: 20 });
  s += R(760, 520, 130, 16, '#A0673F', { rx: 4 }) + R(772, 536, 106, 104, '#8D5A3B', { rx: 4 });
  s += `<g data-item="mug">` + P('M840 482 C866 482 866 512 840 512', 'none', { sw: 7 }) + R(798, 474, 44, 46, '#F4F1DE', { rx: 7, h: 'mugOut' })
    + `<ellipse id="d-cocoa" cx="820" cy="478" rx="17" ry="4" fill="#7B4B2A" opacity="0" stroke="${O}" stroke-width="2"/>` + `</g>`;
  // a lamp hangs from the ceiling over two pillows lying side by side on the bed (a dark one and a light one): both are the same distance from the bulb
  s += `<g data-item="lamp">` + R(452, 434, 94, 36, '#3D405B', { rx: 14, h: 'pilD' }) + R(562, 434, 94, 36, '#F1FAEE', { rx: 14, h: 'pilL' }) + `</g>`;
  s += `<circle id="d-glow" cx="554" cy="340" r="90" fill="#FFD23F" opacity="0" pointer-events="none"/>`;
  s += `<g data-item="lamp">` + L(554, 0, 554, 290, '#2B2D42', 4) + `<circle id="d-bulb" cx="554" cy="334" r="14" fill="#E8E8E8" stroke="${O}" stroke-width="4" data-heat="bulbD"/>`
    + P('M520 330 L536 284 H572 L588 330Z', '#FFE8A3', { sw: 5 }) + `</g>`;
  H = null; return `<g id="room-bedroom" data-room="bedroom">${s}</g>`;
}

// ---------------------------------------------------------------- FRONT ENTRANCE
function entranceSVG() {
  H = 'air-entrance'; let s = '';
  s += `<rect x="0" y="0" width="1300" height="640" fill="#E6DDF7" data-obj="air" data-heat="air-entrance"/>`;
  s += `<rect x="0" y="640" width="1300" height="60" fill="#BFA88A" stroke="${O}" stroke-width="5" data-heat="air-entrance"/>`;
  // front door: the doorway shows the outside when the door swings open
  s += `<g data-item="door">` + R(100, 156, 290, 490, '#F2E8CF', { rx: 6, sw: 6 });
  s += `<rect id="e-outSky" x="120" y="176" width="250" height="464" fill="#A9D6F5" stroke="none"/><rect id="e-outGround" x="120" y="560" width="250" height="80" fill="#F4F8FB" stroke="none"/>`;
  s += `<g id="e-outSnow" pointer-events="none">`; for (const [x, y] of [[160, 220], [230, 280], [310, 230], [190, 360], [280, 420], [340, 340], [150, 480], [250, 510]]) s += `<circle cx="${x}" cy="${y}" r="5" fill="#fff"/>`; s += `</g>`;
  s += `<g id="e-doorClosed">` + R(120, 176, 250, 464, '#8D5A3B', { rx: 4, sw: 5, h: 'door' }) + R(150, 210, 190, 170, '#A06A48', { rx: 6, sw: 4, h: 'door' }) + R(150, 410, 190, 190, '#A06A48', { rx: 6, sw: 4, h: 'door' }) + C(344, 420, 12, '#FFD23F', { sw: 4 }) + `</g>`;
  s += `<g id="e-doorOpen" style="display:none">` + P('M120 176 L196 140 V676 L120 640Z', '#8D5A3B', { sw: 5, h: 'door' }) + C(186, 420, 9, '#FFD23F', { sw: 3 }) + `</g>`;
  s += `</g>`;
  // air moving through the open door: warm air escapes over the top, snow blows in along the floor
  s += `<g id="e-warmOut" opacity="0" pointer-events="none"><g id="e-warmOutMove">`; for (const y of [214, 262]) s += P(`M520 ${y} q-20 -14 -40 0 q-20 14 -40 0 q-20 -14 -40 0 q-20 14 -40 0 q-20 -14 -40 0`, 'none', { st: '#E5446D', sw: 6 }); s += `</g></g>`;
  s += `<g id="e-snowIn" opacity="0" pointer-events="none">`; for (let i = 0; i < 12; i++) s += `<circle class="e-flake" r="${6 + (i % 3)}" cy="${596 + (i % 3) * 14}" cx="0" fill="#fff" stroke="${O}" stroke-width="1.5"/>`; s += `</g>`;
  // heated boot tray with a pair of snowy boots
  s += `<g data-item="boottray">` + R(410, 626, 150, 16, '#ADB5BD', { rx: 6, sw: 4 }) + P('M428 626 V586 H462 L470 610 H488 V626Z', '#3A2E39', { sw: 4 }) + P('M496 626 V586 H530 L538 610 H556 V626Z', '#3A2E39', { sw: 4 });
  s += `<circle cx="445" cy="590" r="7" fill="#fff" stroke="#4EA8DE" stroke-width="2"/><circle cx="513" cy="590" r="7" fill="#fff" stroke="#4EA8DE" stroke-width="2"/></g>`;
  // single-pane window with condensation and frost
  s += `<g>` + R(560, 160, 290, 240, '#BDE0FE', { sw: 8, rx: 4, h: 'eglass' }) + L(705, 164, 705, 396, O, 6) + L(564, 280, 846, 280, O, 6) + R(546, 398, 318, 18, '#D9C7A7', { rx: 4, sw: 4 });
  s += `<g id="e-winSnow" pointer-events="none">`; for (const [x, y] of [[600, 200], [650, 340], [760, 210], [800, 350], [730, 320], [620, 260]]) s += `<circle cx="${x}" cy="${y}" r="6" fill="#fff"/>`; s += `</g>`;
  s += `<g id="e-drops" opacity="0" pointer-events="none">`;
  for (let i = 0; i < 34; i++) { const x = 574 + ((i * 53) % 262), y = 236 + ((i * 37) % 150); if (Math.abs(x - 705) < 8 || Math.abs(y - 280) < 8) continue; s += `<ellipse cx="${x}" cy="${y}" rx="${4 + (i % 3)}" ry="${5 + (i % 3)}" fill="#F1F9FF" stroke="#4EA8DE" stroke-width="2"/>`; }
  s += `</g><g id="e-frost" opacity="0" pointer-events="none">`;
  for (const [x, y, sx, sy] of [[566, 166, 1, 1], [844, 166, -1, 1], [566, 394, 1, -1], [844, 394, -1, -1], [699, 166, 1, 1], [711, 394, -1, -1]]) s += `<path d="M${x} ${y} h${60 * sx} q${-30 * sx} ${12 * sy} ${-38 * sx} ${36 * sy} q${-10 * sx} ${14 * sy} ${-22 * sx} ${40 * sy}Z" fill="#FFFFFF" opacity="0.92" stroke="#BDE0FE" stroke-width="2"/>`;
  s += `</g></g>`;
  // coat hooks
  s += R(900, 168, 340, 16, '#7F4F3A', { rx: 6 }) + P('M960 184 q-30 50 -24 150 h64 q6 -100 -24 -150Z', '#E76F51', { sw: 5 }) + P('M1170 184 q-30 50 -24 140 h64 q6 -90 -24 -140Z', '#4EA8DE', { sw: 5 });
  // space heater in the middle of a drying rack: a black mitten and a white mitten hang the same distance from it
  s += `<circle id="e-hglow" cx="940" cy="560" r="120" fill="#FF8C42" opacity="0" pointer-events="none"/>`;
  s += `<g data-item="spaceheater">` + R(880, 470, 120, 156, '#ADB5BD', { rx: 14 }) + R(898, 490, 84, 104, '#495057', { rx: 8, sw: 4 });
  for (const y of [510, 540, 570]) s += `<rect class="e-coil" x="908" y="${y}" width="64" height="12" rx="6" fill="#5A1E22" stroke="${O}" stroke-width="3" data-heat="coilE"/>`;
  s += R(890, 624, 30, 14, O, { sw: 0, rx: 3 }) + R(960, 624, 30, 14, O, { sw: 0, rx: 3 }) + `<circle id="e-hlight" cx="988" cy="482" r="5" fill="#6C757D" stroke="${O}" stroke-width="2"/>`;
  s += R(764, 436, 12, 204, '#B5835A', { rx: 4, sw: 4 }) + R(1104, 436, 12, 204, '#B5835A', { rx: 4, sw: 4 }) + R(754, 428, 372, 16, '#B5835A', { rx: 6, sw: 4 });
  for (const [mx, k] of [[782, 'D'], [1042, 'W']]) s += R(mx + 22, 420, 10, 30, '#FFD23F', { rx: 3, sw: 3 })
    + `<path class="e-mit${k}" d="M${mx} 446 h56 v66 q0 34 -28 34 q-28 0 -28 -34 v-12 q-18 4 -20 -14 q0 -16 20 -12Z" fill="${k === 'D' ? '#343A40' : '#FFFFFF'}" stroke="${O}" stroke-width="5" stroke-linejoin="round" data-heat="mit${k}"/>`;
  s += `</g>`;
  s += `<g id="e-drips" pointer-events="none">`; for (const [x, k, m] of [[800, 0, 'A'], [826, 1, 'A'], [1060, 2, 'B'], [1086, 3, 'B']]) s += `<ellipse class="e-drip" data-k="${k}" data-m="${m}" cx="${x}" cy="558" rx="4" ry="6" fill="#4EA8DE" stroke="${O}" stroke-width="1.5"/>`; s += `</g>`;
  s += `<g id="e-vapor" opacity="0" pointer-events="none">`; for (const x of [800, 824, 1060, 1084]) s += P(`M${x} 418 q-10 -14 0 -28 q10 -14 0 -28 q-10 -14 0 -28`, 'none', { st: '#E5446D', sw: 5 }); s += `</g>`;
  H = null; return `<g id="room-entrance" data-room="entrance">${s}</g>`;
}
// ---------------------------------------------------------------- ATTIC
function atticSVG() {
  H = 'air-attic'; let s = '';
  s += `<rect x="0" y="0" width="1300" height="640" fill="#F3E3C3" data-obj="air" data-heat="air-attic"/>`;
  s += `<rect x="0" y="640" width="1300" height="60" fill="#C9A27E" stroke="${O}" stroke-width="5" data-heat="air-attic"/>`;
  for (let x = 110; x < 1300; x += 170) s += L(x, 643, x, 700, '#B08A66', 3);
  // left slope of the roof: bays between the rafters, all filled with the insulation chosen in the close-up (one texture shown at a time)
  const ys = x => 430 * (1 - x / 540);
  s += `<g data-item="roofbays">`;
  for (let i = 0; i < 4; i++) { const x0 = i * 135, x1 = x0 + 135; s += `<polygon class="a-bay" points="${x0},0 ${x1},0 ${x1},${ys(x1)} ${x0},${ys(x0)}" fill="#F4A3B5" stroke="${O}" stroke-width="4" data-heat="bay"/>`; }
  s += `<clipPath id="a-clip"><polygon points="0,0 540,0 0,430"/></clipPath>`;
  for (let m = 1; m < 4; m++) { s += `<g id="a-tex${m}" pointer-events="none" clip-path="url(#a-clip)">`;
    for (let i = 0; i < 4; i++) { const x = i * 135 + 67;
      if (m === 2) for (let k = 0; k < 5; k++) s += P(`M${x - 40} ${30 + k * 26} q10 -10 20 0 q10 10 20 0 q10 -10 20 0 q10 10 20 0`, 'none', { st: '#C9B99A', sw: 3, h: false });
      if (m === 1) for (let k = 0; k < 5; k++) s += P(`M${x - 44} ${28 + k * 26} q22 -12 44 0 q22 12 44 0`, 'none', { st: '#E07A92', sw: 3, h: false });
      if (m === 3) for (let k = 0; k < 6; k++) s += C(x - 30 + (k % 3) * 30, 34 + Math.floor(k / 3) * 34, 11, 'none', { st: '#E0B000', sw: 3, h: false }); }
    s += `</g>`; }
  s += P('M0 430 L540 0', 'none', { sw: 6 }) + `<rect x="0" y="0" width="540" height="300" fill="transparent"/></g>`;
  // right slope of the roof
  s += `<polygon points="1300,0 760,0 1300,430" fill="#C68B59" stroke="${O}" stroke-width="5" pointer-events="none"/>`;
  // round vent window at the top of the gable
  s += C(650, 90, 44, '#BDE0FE', { sw: 6, h: false }) + L(610, 90, 690, 90, O, 4) + L(650, 50, 650, 130, O, 4);
  // the workbench
  s += R(470, 520, 360, 22, '#A06A48', { rx: 4 }) + R(490, 540, 18, 100, '#A06A48', { rx: 4 }) + R(792, 540, 18, 100, '#A06A48', { rx: 4 });
  // two blocks on the workbench, each with an ice cube on top (a metal one and a wooden one)
  s += `<g data-item="iceblocks"><rect x="520" y="470" width="110" height="40" rx="6" fill="#C0C6CC" stroke="${O}" stroke-width="5"/><rect x="670" y="470" width="110" height="40" rx="6" fill="#C68B59" stroke="${O}" stroke-width="5"/>`
    + `<rect x="557" y="432" width="36" height="36" rx="6" fill="#E6F6FF" stroke="${O}" stroke-width="4"/><rect x="707" y="432" width="36" height="36" rx="6" fill="#E6F6FF" stroke="${O}" stroke-width="4"/>`
    + `<rect x="500" y="400" width="300" height="120" fill="transparent"/></g>`;
  H = null; return `<g id="room-attic" data-room="attic">${s}</g>`;
}
// ---------------------------------------------------------------- HOUSE
function houseSVG() {
  let s = `<rect width="1366" height="704" fill="#A9D6F5"/>`;
  s += `<ellipse cx="120" cy="590" rx="380" ry="120" fill="#C8E3F7"/><ellipse cx="1260" cy="590" rx="420" ry="140" fill="#C8E3F7"/>`;
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; s += `<line x1="${1270 + 58 * Math.cos(a)}" y1="${95 + 58 * Math.sin(a)}" x2="${1270 + 80 * Math.cos(a)}" y2="${95 + 80 * Math.sin(a)}" stroke="#FFB703" stroke-width="8" stroke-linecap="round"/>`; }
  s += C(1270, 95, 44, '#FFD23F', { h: false }) + `<circle cx="1256" cy="82" r="11" fill="#FFF3B0"/>`;
  for (const [cx, cy] of [[150, 100], [420, 60]]) s += `<g fill="#fff" stroke="${O}" stroke-width="4"><ellipse cx="${cx}" cy="${cy}" rx="55" ry="26"/><ellipse cx="${cx + 40}" cy="${cy - 12}" rx="38" ry="28"/></g><ellipse cx="${cx + 12}" cy="${cy + 2}" rx="70" ry="20" fill="#fff"/>`;
  s += `<g id="h-snow">`; for (let i = 0; i < 46; i++) s += `<circle r="${3 + (i % 3)}" fill="#fff" opacity="0.95"/>`; s += `</g>`;
  s += `<path id="h-ground" d="M0 574 Q340 560 683 572 T1366 568 V704 H0Z" fill="#F4F8FB" stroke="${O}" stroke-width="5"/>`;
  for (const tx of [70, 1296]) s += R(tx - 9, 480, 18, 96, '#8D6346', { h: false }) + P(`M${tx} 350 L${tx - 58} 490 H${tx + 58}Z`, '#2A9D8F', { h: false }) + P(`M${tx - 24} 384 Q${tx} 398 ${tx + 24} 384 L${tx} 350Z`, '#F4F8FB', { h: false, a: 'class="h-cap"' });
  s += `<g id="h-smoke" opacity="0">` + C(466, 28, 12, '#E5E5E5', { sw: 3, h: false }) + C(482, 10, 15, '#E5E5E5', { sw: 3, h: false }) + `</g>`;
  s += R(440, 46, 50, 110, '#C1666B', { h: false }) + R(432, 38, 66, 16, '#9E4A50', { h: false });
  s += P('M118 180 L683 40 L1248 180Z', '#E76F51', { sw: 6, h: false }) + P('M180 168 L683 54 L1186 168', 'none', { sw: 4, a: 'opacity="0.3"' });
  s += P('M240 150 Q420 102 683 44 Q946 102 1126 150 Q1100 160 1070 152 Q900 110 683 62 Q466 110 296 158Z', '#F4F8FB', { sw: 4, h: false, a: 'id="h-roofsnow"' });
  s += R(152, 170, 1062, 410, '#F2E8CF', { sw: 6, h: false }) + R(152, 363.7, 1062, 18, '#D9C7A7', { h: false }) + R(140, 576, 1086, 14, '#B8A07E', { h: false });
  for (const [id, [x, y]] of Object.entries(SLOTS))
    s += `<svg x="${x}" y="${y}" width="${slotW(id)}" height="${slotH(id)}" viewBox="0 0 1300 700" preserveAspectRatio="none"><use href="#room-${id}"/></svg>` + R(x, y, slotW(id), slotH(id), 'none', { rx: 4, a: 'pointer-events="none"' });
  for (const id of Object.keys(SLOTS)) { const [x, y] = SLOTS[id]; s += `<rect class="slotHit" data-room="${id}" x="${x}" y="${y}" width="${slotW(id)}" height="${slotH(id)}" fill="transparent" style="cursor:pointer"/>`; }
  s += `<rect id="h-hover" x="0" y="0" width="${SW + 10}" height="${SH + 10}" rx="10" fill="none" stroke="#FFD23F" stroke-width="8" pointer-events="none" visibility="hidden"/>`;
  return s;
}

// ---------------------------------------------------------------- build DOM
$('roomDefs').innerHTML = kitchenSVG() + livingSVG() + bathroomSVG() + sunroomSVG() + entranceSVG() + bedroomSVG() + atticSVG();
$('houseSvg').innerHTML = houseSVG();
const heatEls = [...document.querySelectorAll('[data-heat]')];
const snowEls = [...document.querySelectorAll('#h-snow circle')].map((el, i) => ({ el, x: (i * 137) % 1366, y: (i * 89) % 600, v: 30 + (i % 5) * 9, w: i * 1.7 }));

function applyText() {
  if ($('lblOutside')) $('lblOutside').textContent = STR.outside; $('lblLang').textContent = STR.language; $('btnStartOver').textContent = STR.startOver;
  $('btnBack').textContent = STR.back; $('btnRoomReset').textContent = STR.roomReset;
  const rtl = $('app').dir === 'rtl';
  $('btnPrev').textContent = rtl ? '▶' : '◀'; $('btnNext').textContent = rtl ? '◀' : '▶';
  $('btnPrev').setAttribute('aria-label', STR.prevRoom); $('btnNext').setAttribute('aria-label', STR.nextRoom);
 
  $('lblTools').textContent = STR.tools; $('lblFast').textContent = TS > 1 ? STR.fastOn : STR.fast; $('lblThermo').textContent = STR.thermo; if (cu.item) renderGo();
  $('cuSub').textContent = STR.cuSub; $('cuBack').textContent = STR.cuBack; $('cuReset').textContent = STR.cuReset;
  if (cu.item) setScale();
}

// ---------------------------------------------------------------- scaling to the screen
let scale = 1;
function fit() {
  scale = Math.min(innerWidth / 1366, innerHeight / 768);
  const app = $('app');
  app.style.transform = `scale(${scale})`;
  app.style.left = (innerWidth - 1366 * scale) / 2 + 'px'; app.style.top = (innerHeight - 768 * scale) / 2 + 'px';
}
addEventListener('resize', fit); fit();
const appPt = (cx, cy) => { const r = $('app').getBoundingClientRect(); return [(cx - r.left) / scale, (cy - r.top) / scale]; };
const roomPt = (cx, cy) => { const r = $('roomSvg').getBoundingClientRect(); return [(cx - r.left) / r.width * 1300, (cy - r.top) / r.height * 700]; };
const roomToApp = (x, y) => [29.5 + x * 1307 / 1300, 64 + y * 704 / 700];

// ---------------------------------------------------------------- outside temperature
const outside = $('outside');     // (the outside-temperature bar has been removed: the outside is always −10 °C, unless a close-up has its own setting)
function setOutside(v) {
  S.outside = +v; if (outside) { outside.value = v; outside.style.setProperty('--fill', ((+v + 30) / 60 * 100) + '%'); }
  if ($('outsideVal')) $('outsideVal').textContent = (v < 0 ? '−' + Math.abs(v) : v) + ' °C';
  const ic = v <= 0 ? `<svg viewBox="0 0 32 32"><g stroke="#4EA8DE" stroke-width="3.5" stroke-linecap="round"><path d="M16 3v26M4.7 9.5l22.6 13M4.7 22.5l22.6-13"/></g></svg>`
    : v <= 15 ? `<svg viewBox="0 0 32 32"><g fill="#fff" stroke="${O}" stroke-width="2.5"><ellipse cx="13" cy="19" rx="10" ry="7"/><ellipse cx="20" cy="15" rx="8" ry="8"/></g><ellipse cx="16" cy="20" rx="12" ry="5" fill="#fff"/></svg>`
      : `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="8" fill="#FFD23F" stroke="${O}" stroke-width="2.5"/><g stroke="#FFB703" stroke-width="3" stroke-linecap="round"><path d="M16 2v4M16 26v4M2 16h4M26 16h4M6 6l3 3M23 23l3 3M6 26l3-3M23 9l3-3"/></g></svg>`;
  if ($('wxIcon')) $('wxIcon').innerHTML = ic;
  const cold = v <= 2;
  $('h-ground').setAttribute('fill', cold ? '#F4F8FB' : '#8AC926');
  $('h-roofsnow').style.display = cold ? '' : 'none';
  document.querySelectorAll('.h-cap').forEach(e => e.style.display = cold ? '' : 'none');
  $('h-snow').style.display = v <= 0 ? '' : 'none';
  $('k-snow').style.display = v <= 0 ? '' : 'none';
}
if (outside) outside.addEventListener('input', e => setOutside(e.target.value));

// ---------------------------------------------------------------- views
let room = null, busy = false;
const roomSlot = $('roomSlot'), defs = $('roomDefs');
function slotTransform(id) { const [x, y] = SLOTS[id]; return `translate(${x - 29.5 * slotW(id) / SW}px, ${y}px) scale(${slotW(id) / 1307})`; }
function placeRoom(id) {
  if (room) defs.appendChild($('room-' + room));
  room = id; roomSlot.appendChild($('room-' + id));
  $('roomTitle').textContent = STR.rooms[id];
  renderPins();
}
function enterRoom(id) {
  if (busy) return; busy = true; closeCloseup(); hideHover();
  placeRoom(id); $('app').classList.add('inRoom');
  const svg = $('roomSvg'), rv = $('roomView');
  rv.hidden = false; rv.classList.add('zooming');
  svg.style.transition = 'none'; svg.style.transform = slotTransform(id);
  void svg.getBoundingClientRect();
  svg.style.transition = 'transform .45s cubic-bezier(.3,.7,.3,1)'; svg.style.transform = 'none';
  setTimeout(() => { $('houseView').hidden = true; rv.classList.remove('zooming'); busy = false; updateToolbelt(); }, 470);
}
function exitRoom() {
  if (busy || !room) return; busy = true; closeCloseup(); setTool(null, true); setHot(null);
  const svg = $('roomSvg'), rv = $('roomView');
  $('houseView').hidden = false; rv.classList.add('zooming'); $('app').classList.remove('inRoom');
  svg.style.transition = 'transform .4s cubic-bezier(.5,0,.6,1)'; svg.style.transform = slotTransform(room);
  setTimeout(() => {
    defs.appendChild($('room-' + room)); room = null; rv.hidden = true; rv.classList.remove('zooming');
    svg.style.transition = 'none'; svg.style.transform = 'none'; busy = false; updateToolbelt();
  }, 410);
}
function nextRoom(dir) { if (!room || busy) return; closeCloseup(); setHot(null); const i = BUILT.indexOf(room); placeRoom(BUILT[(i + dir + BUILT.length) % BUILT.length]); }
$('btnBack').onclick = exitRoom; $('btnPrev').onclick = () => nextRoom(-1); $('btnNext').onclick = () => nextRoom(1);

// house hover + click
const hoverBox = $('h-hover');
function hideHover() { $('roomHover').hidden = true; hoverBox.setAttribute('visibility', 'hidden'); }
document.querySelectorAll('.slotHit').forEach(el => {
  const id = el.dataset.room;
  el.addEventListener('pointerenter', () => {
    const [x, y] = SLOTS[id]; const lab = $('roomHover');
    lab.textContent = STR.rooms[id];
    lab.style.left = (x + slotW(id) / 2) + 'px'; lab.style.top = (y - 8) + 'px'; lab.hidden = false;
    hoverBox.setAttribute('width', slotW(id) + 10); hoverBox.setAttribute('height', slotH(id) + 10);
    hoverBox.setAttribute('x', x - 5); hoverBox.setAttribute('y', y - 5); hoverBox.setAttribute('visibility', BUILT.includes(id) ? 'visible' : 'hidden');
  });
  el.addEventListener('pointerleave', hideHover);
  el.addEventListener('click', () => enterRoom(id));
});

// ---------------------------------------------------------------- tools
let tool = null, heatcam = false;
function setTool() {}
function updateToolbelt() {}


const chainAt = (arr, f) => interp(arr, clamp(f, 0, 1) * (arr.length - 1));
const interp = (arr, pos) => { const i = Math.floor(pos), f = pos - i; return i >= arr.length - 1 ? arr[arr.length - 1] : arr[i] + (arr[i + 1] - arr[i]) * f; };
// ---- pointer handling in a room: highlights and close-ups ----------------------
const roomSvg = $('roomSvg');
let lastMove = null, hotItem = null;
function setHot(item) {
  if (item === hotItem) return; hotItem = item;
  document.querySelectorAll('#roomSlot [data-item].hot').forEach(e => e.classList.remove('hot'));
  if (item) document.querySelectorAll(`#roomSlot [data-item="${item}"]`).forEach(e => e.classList.add('hot'));
}
roomSvg.addEventListener('pointermove', e => {
  if (busy) return;
  const [x, y] = roomPt(e.clientX, e.clientY), [ax, ay] = appPt(e.clientX, e.clientY), tip = $('thermoTip');
  lastMove = { el: e.target, x, y, ax, ay };
  const ig = e.target.closest('[data-item]'), item = ig ? ig.dataset.item : null;
  setHot(item);
  if (item) { tip.hidden = false; tip.style.left = ax + 'px'; tip.style.top = ay + 'px'; tip.textContent = STR.items[item]; }
  else tip.hidden = true;
});
roomSvg.addEventListener('pointerleave', () => { $('thermoTip').hidden = true; setHot(null); });
roomSvg.addEventListener('click', e => {
  if (busy) return;
  const ig = e.target.closest('[data-item]');
  if (ig) openCloseup(ig.dataset.item);
});

function renderPins() {}
function updatePins() {}
const pins = { kitchen: [], living: [] };

// ---- heat camera ------------------------------------------------------------------------
function heatVal(k) {
  const A = S.air, K = A.kitchen, L = A.living;
  if (k.startsWith('pan-')) return S.pan[+k.slice(4)];
  if (k.startsWith('poker-')) return S.poker[+k.slice(6)];
  switch (k) {
    case 'air-kitchen': return K; case 'air-living': return L; case 'air-bathroom': return A.bathroom; case 'air-sunroom': return A.sunroom;
    case 'air-entrance': return A.entrance; case 'air-attic': return A.attic;
    case 'bay': return S.ceil;
    case 'burner': return S.burner; case 'potburner': return S.potBurner; case 'potwall': return S.water + (S.potBurner - S.water) * 0.1; case 'water': return S.water;
    case 'toasterbody': return K + 0.1 * (S.toaster.elem - K); case 'coil': return S.toaster.elem; case 'bread': return S.toaster.bread;
    case 'kwindow': return (K + S.outside) / 2; case 'thermostat': return L; case 'vent': return S.vent;
    case 'fire': return S.logs ? S.fire : L; case 'firebox': return L + 0.35 * (S.fire - L); case 'fireplace': return L + 0.05 * (S.fire - L);
    case 'cushB': return S.cushB; case 'cushW': return S.cushW; case 'tank': return S.tank; case 'tankH': return S.tankH; case 'matE': return S.matT; case 'soil': return S.soil[1];
    case 'sglass': return (A.sunroom + S.outside) / 2;
    case 'tiles': return S.tiles; case 'towelD': return S.towelD; case 'towelW': return S.towelW; case 'bulbB': return S.bulbB; case 'basin': return S.basin;
    case 'mugOut': return S.mugOut; case 'heater': return S.heaterT; case 'bulbD': return S.bulbD; case 'pilD': return S.pilD; case 'pilL': return S.pilL;
    case 'bglass': return (A.bedroom + S.outside) / 2; case 'air-bedroom': return A.bedroom;
    case 'door': return S.door ? A.entrance : (A.entrance + S.outside) / 2; case 'eglass': return S.glassIn; case 'coilE': return S.coilE; case 'mitD': return S.mitA; case 'mitW': return S.mitB;
    case 'mantel': return L + 0.02 * (S.fire - L); case 'couch': return L; case 'catD': return S.catD; case 'catW': return S.catW; case 'rug': return L + 0.006 * (S.fire - L);
  }
  return K;
}
const heatColor = T => { const f = clamp((T + 10) / 70, 0, 1), st = [[0, [30, 64, 200]], [0.4, [78, 168, 222]], [0.62, [155, 93, 229]], [0.82, [229, 68, 109]], [1, [193, 18, 31]]];
  for (let i = 1; i < st.length; i++) if (f <= st[i][0]) { const [x0, c0] = st[i - 1], [x1, c1] = st[i], g = (f - x0) / (x1 - x0); return `rgb(${c0.map((v, k) => Math.round(v + (c1[k] - v) * g)).join(',')})`; } return 'rgb(193,18,31)'; };
function paintHeat() { for (const e of heatEls) e.style.fill = heatColor(heatVal(e.dataset.heat)); }

// ---------------------------------------------------------------- modals, buttons
function modal(html) { const m = $('modal'); m.querySelector('.card').innerHTML = html; m.hidden = false; }
function closeModal() { $('modal').hidden = true; }
$('modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.dataset.close !== undefined) closeModal(); });
$('btnStartOver').onclick = () => {
  modal(`<h2>${STR.startOverQ}</h2><p>${STR.startOverP}</p><div class="actions"><button class="btn light" data-close>${STR.cancel}</button><button class="btn yellow" id="btnYes">${STR.yesStart}</button></div>`);
  $('btnYes').onclick = () => { Object.assign(S, SIM.create(-10)); setOutside(-10); pins.kitchen = []; pins.living = []; renderPins(); closeCloseup(); closeModal(); timer.on = false; timer.t = 0; renderTimer(); };
};
$('btnRoomReset').onclick = () => {
  ({ attic: SIM.resetAttic, entrance: SIM.resetEntrance, kitchen: SIM.resetKitchen, living: SIM.resetLiving, sunroom: SIM.resetSunroom, bathroom: SIM.resetBathroom, bedroom: SIM.resetBedroom })[room](S);
  pins[room] = []; renderPins(); if (cu.item) cuRenderCtrl();
};
addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('modal').hidden) closeModal(); else if (cu.item) closeCloseup(); else if (room) exitRoom(); } });

// ---------------------------------------------------------------- CLOSE-UP VIEW (replaces the magnifying glass)
const CW = 720, CH = 566;
const FONTS = "Nunito, 'Noto Sans', 'Noto Sans Arabic', 'Noto Sans Gurmukhi', 'Noto Sans SC', 'Noto Sans CJK SC', Inter, system-ui, sans-serif";
const cuCv = $('cuCanvas'), cx = cuCv.getContext('2d');
const cu = { item: null, sc: null, P: null, slow: false, t: 0, lo: 20, hi: 100 };
// each close-up has its own colour scale, so small changes (20 °C -> 26 °C) are easy to see
const nT = T => clamp((T - cu.lo) / (cu.hi - cu.lo), 0, 1);
// Colour scale (like a thermal camera): white at room temperature (20 °C). Colder: light cyan, then blue, then navy.
// Warmer: yellow, orange, red, then dark maroon. Each side changes both hue and lightness, so it has about twice as many steps
// you can tell apart as a plain blue-white-red scale. (Blue against yellow/red also works for red-green colour blindness.)
const ROOM_T = 20, WHITE = [246, 246, 246];
const COLD_SIDE = [[0, [27, 42, 107]], [0.4, [44, 123, 182]], [0.8, [166, 221, 238]]];                       // navy, blue, light cyan (as a share of the cold side)
const HOT_SIDE = [[0.24, [255, 224, 102]], [0.56, [249, 142, 46]], [0.8, [215, 48, 31]], [1, [103, 0, 13]]];  // yellow, orange, red, maroon
const HOT_END = HOT_SIDE[HOT_SIDE.length - 1][1];
let CU_STOPS = [[0, COLD_SIDE[0][1]], [0.5, WHITE], [1, HOT_END]];
function scaleStops(lo, hi, W = ROOM_T) { const m = clamp((W - lo) / (hi - lo), 0, 1), st = [];
  if (m > 0) for (const [f, c] of COLD_SIDE) st.push([f * m, c]); st.push([m, WHITE]); if (m < 1) for (const [f, c] of HOT_SIDE) st.push([m + (1 - m) * f, c]); return st; }
const rgb = c => `rgb(${c.join(',')})`;
function setScale() {     // the close-up's colour bar and its labels
  // (white is normally room temperature, 20 °C; a close-up can move it (white: …) so that its warm things show warm colours, e.g. the
  //  front door, where the warmest thing, the hallway's air, is still below 20 °C)
  const W = cu.white; CU_STOPS = scaleStops(cu.lo, cu.hi, W); const rtl = $('app').dir === 'rtl', m = clamp((W - cu.lo) / (cu.hi - cu.lo), 0, 1);
  $('cuBar').style.background = 'linear-gradient(' + (rtl ? '270deg' : '90deg') + ',' + CU_STOPS.map(([f, c]) => `${rgb(c)} ${(f * 100).toFixed(1)}%`).join(',') + ')';
  // (a close-up where nothing gets warmer than room temperature has only the cold side of the scale: white is then its warmest end)
  $('cuCold').textContent = cu.lo < W ? STR.coldAt(cu.lo) : ''; $('cuHot').textContent = cu.hi > W ? STR.hotAt(cu.hi) : STR.whiteAt(cu.hi);
  $('cuRoom').textContent = cu.hi <= W ? '' : W === ROOM_T ? STR.roomAt(ROOM_T) : STR.whiteMid(W); $('cuTick').style[rtl ? 'right' : 'left'] = (m * 100).toFixed(1) + '%'; $('cuTick').style[rtl ? 'left' : 'right'] = ''; }
function cuColor(T) { const f = nT(T); for (let i = 1; i < CU_STOPS.length; i++) if (f <= CU_STOPS[i][0]) { const [a, ca] = CU_STOPS[i - 1], [b, cb] = CU_STOPS[i], g = (f - a) / (b - a); return `rgb(${ca.map((v, k) => Math.round(v + (cb[k] - v) * g)).join(',')})`; } return rgb(CU_STOPS[CU_STOPS.length - 1][1]); }
const motion = T => 0.55 * nT(T) + 0.45 * clamp((T + 20) / 420, 0, 1);
const ampFor = T => 0.7 + 3.3 * motion(T);
const wFor = T => 3 + 9 * motion(T);
const speedFor = T => 18 + 150 * motion(T);
const R6 = () => Math.random() * 6.283;
const rnd = (a, b) => a + Math.random() * (b - a);
const range = (a, b, s) => { const o = []; for (let v = a; v <= b + 0.01; v += s) o.push(v); return o; };
function lat(x0, x1, ys, sp = 22) { const o = []; ys.forEach((y, r) => { for (let x = x0 + (r % 2 ? sp / 2 : 0); x <= x1 + 0.1; x += sp) o.push({ x, y, r, p1: R6(), p2: R6() }); }); return o; }
function blob(x0, y0, rx, ry, sp = 21) {
  const o = []; let row = 0;
  for (let y = y0 - ry; y <= y0 + ry; y += sp * 0.9, row++) for (let x = x0 - rx + (row % 2 ? sp / 2 : 0); x <= x0 + rx; x += sp)
    if (((x - x0) / rx) ** 2 + ((y - y0) / ry) ** 2 <= 1) o.push({ x, y, p1: R6(), p2: R6() });
  return o;
}
// a liquid: the particles are packed close together, touching their neighbours (a slightly jumbled hexagon pattern), so they fill the space
function liquid(b, T, inside, s = 19) { const o = [];
  for (let j = 0, y = b[1] + s / 2; y <= b[3] - s / 3; j++, y += s * 0.866) for (let x = b[0] + s / 2 + (j % 2) * s / 2; x <= b[2] - s / 3; x += s) {
    const X = x + rnd(-2, 2), Y = y + rnd(-2, 2); if (inside && !inside(X, Y)) continue; const a = R6(); o.push({ x: X, y: Y, vx: Math.cos(a), vy: Math.sin(a), T }); }
  return o; }
function fluid(n, b, T) { return Array.from({ length: n }, () => { const a = R6(); return { x: rnd(b[0], b[2]), y: rnd(b[1], b[3]), vx: Math.cos(a), vy: Math.sin(a), T }; }); }
// test hook: when DOTLOG.on, every drawn particle position is recorded so the tests can check for unwanted shaking
const DOTLOG = { on: false, cur: null, frames: [], full: false, g: 'other', meta: null, metas: [], halos: [], pills: [] };
const groupOf = ps => { if (!DOTLOG.full || !cu.P) return 'other'; for (const k in cu.P) if (cu.P[k] === ps) return k; return 'other'; };
function dot(x, y, T, r = 9.5) { if (PROBE.cur && r > 6) PROBE.cur.push(x, y, T, PROBE.gas ? 1 : 0); if (DOTLOG.cur) { DOTLOG.cur.push(Math.round(x * 100) / 100, Math.round(y * 100) / 100); if (DOTLOG.meta) DOTLOG.meta.push(Math.round(T * 100) / 100, DOTLOG.g); } cx.fillStyle = cuColor(T); cx.beginPath(); cx.arc(x, y, r, 0, 6.283); cx.fill(); cx.stroke(); }
// Each particle keeps its own place in its wiggle and moves forward by (speed × time step) every frame.
// (Using sin(time × speed) would make particles flicker wildly whenever their speed changes.)
function wig(p, T) {
  const w = wFor(T); p.ph = (p.ph || 0) + w * cu.vdt; p.ph2 = (p.ph2 || 0) + w * 1.13 * cu.vdt;
  const a = ampFor(T); return [a * Math.sin(p.ph + p.p1), a * Math.cos(p.ph2 + p.p2)];
}
function solid(ps, Tf, dx = 0, dy = 0, r) {
  if (DOTLOG.meta) DOTLOG.g = groupOf(ps);
  for (const p of ps) { const T = Tf(p), [ox, oy] = wig(p, T); dot(p.x + dx + ox, p.y + dy + oy, T, r); }
  if (DOTLOG.meta) DOTLOG.g = 'other';
}
// Gases and liquids follow the same rules everywhere in the house:
//  * every particle keeps moving in random directions (faster when hotter), so a gas always fills its whole space;
//  * particles share energy with the particles around them and with any surface they touch;
//  * where the fluid is warmer on one side than the other, the warm side rises and the cool side sinks.
//    Because the fluid cannot pile up anywhere, this turns into a loop: a convection current.
//    (The loop is worked out on a coarse grid with a "stream function", which makes every flow a closed loop
//    or a flow from one opening to another, never a pile-up.)
//  * a fan or a blower is the only thing that pushes air directly (o.jet), and openings (o.open) let air flow through.
const DUMMY = {};
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;
// How fast a fluid particle touching a surface takes on its temperature: h / (ρ · c · d), from Newton's law of cooling, where d is the
// size of the bit of fluid the particle stands for. Air (d = 1 cm): h = 10 → 0.8 /s; next to a hot heater's fins h = 20 → 1.6 /s.
// Water (d = 3 mm): h = 500 → 0.04 /s; on a boiling pot bottom h = 2000 → 0.16 /s. R_EDGE: the edge of the picture, where the same
// air carries on out of sight (a particle there mixes with the rest of it).
// (in the close-up, the water touching the bottom is what the bottom heats, so the bottom is a little hotter than that water)
const potWater = () => cu.item === 'pot' && cu.P && cu.P.tbw != null ? cu.P.tbw : S.water;
const potBottom = () => { const w = potWater(); return w + (S.potStove ? 3.5 * Math.max(0, S.potBurner - w) / 0.045 / 2000 : 0); };
const KG = [0.12, 0.7];     // window glass: how much a touching air particle's energy changes the glass (calibrated so the glass takes about 4 minutes, like the real one)
const R_GAS = 0.8, R_HOT = 1.6, R_EDGE = 1, R_WATER = 0.04, R_BOIL = 0.16;
function moveFluid(ps, b, dt, o = {}) {
  if (!ps.length || dt <= 0) return;
  if (!dt) return;                                      // (stopped: no time passes, so nothing moves or changes; drawFluid adds a small jiggle)
  const liq = !!o.liquid, w = b[2] - b[0], h = b[3] - b[1], CS = o.cell || 26, rdt = dt / TS;
  let g = ps._g;
  if (!g || g.key !== b.join() + (o.key || '')) {
    const NX = Math.max(3, Math.round(w / CS)), NY = Math.max(3, Math.round(h / CS)), GX = NX + 2, GY = NY + 2;
    g = ps._g = { key: b.join() + (o.key || ''), NX, NY, GX, GY, cw: w / NX, ch: h / NY, psi: new Float32Array(GX * GY), om: new Float32Array(NX * NY),
      T: new Float32Array(NX * NY).fill(ps.reduce((a, p) => a + p.T, 0) / ps.length), solid: new Uint8Array(NX * NY), near: null, u: new Float32Array(NX * NY), v: new Float32Array(NX * NY) };
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const x = b[0] + (i + 0.5) * g.cw, y = b[1] + (j + 0.5) * g.ch;
      if (o.inside && !o.inside(x, y)) g.solid[i + NX * j] = 1;
      // how much of the cell is open space (used to check that the fluid fills its space evenly)
      let f = 0; for (let a = 0; a < 5; a++) for (let c = 0; c < 5; c++) f += !o.inside || o.inside(b[0] + (i + (a + 0.5) / 5) * g.cw, b[1] + (j + (c + 0.5) / 5) * g.ch) ? 1 : 0;
      (g.frac || (g.frac = new Float32Array(NX * NY)))[i + NX * j] = f / 25;
    }
    // ring = the cells just outside the space, in order around it (top, right, bottom, left)
    const ring = [];
    for (let i = 0; i < NX; i++) ring.push([i + 1, 0, 'top', b[0] + (i + 0.5) * g.cw]);
    for (let j = 0; j < NY; j++) ring.push([NX + 1, j + 1, 'right', b[1] + (j + 0.5) * g.ch]);
    for (let i = NX - 1; i >= 0; i--) ring.push([i + 1, NY + 1, 'bottom', b[0] + (i + 0.5) * g.cw]);
    for (let j = NY - 1; j >= 0; j--) ring.push([0, j + 1, 'left', b[1] + (j + 0.5) * g.ch]);
    g.ring = ring;
    // any particle that starts inside a wall or an object is moved to an open spot
    if (o.inside) for (const p of ps) for (let n = 0; n < 60 && !o.inside(p.x, p.y); n++) { p.x = b[0] + Math.random() * w; p.y = b[1] + Math.random() * h; }
    // a wall or object inside the space is one solid piece: the flow goes round it, never through it, so the whole piece has one stream value.
    // A piece joined to the outside wall takes the value of the wall where it is joined; a free-standing piece takes the average of the fluid around it.
    g.comp = []; const lab = new Int32Array(NX * NY).fill(-1);
    for (let k0 = 0; k0 < NX * NY; k0++) if (g.solid[k0] && lab[k0] < 0) {
      const cells = [], touch = [], st = [k0]; lab[k0] = g.comp.length;
      while (st.length) { const k = st.pop(), i = k % NX, j = (k / NX) | 0; cells.push(k);
        if (j === 0) touch.push(i); if (i === NX - 1) touch.push(NX + j); if (j === NY - 1) touch.push(NX + NY + (NX - 1 - i)); if (i === 0) touch.push(2 * NX + NY + (NY - 1 - j));
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + di, jj = j + dj, kk = ii + NX * jj;
          if (ii >= 0 && jj >= 0 && ii < NX && jj < NY && g.solid[kk] && lab[kk] < 0) { lab[kk] = g.comp.length; st.push(kk); } } }
      const edge = []; for (const k of cells) { const i = k % NX, j = (k / NX) | 0;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < NX && jj < NY && !g.solid[ii + NX * jj]) edge.push(ii + 1 + GX * (jj + 1)); } }
      g.comp.push({ cells: cells.map(k => (k % NX) + 1 + GX * (((k / NX) | 0) + 1)), touch, edge });
    }
  }
  const { NX, NY, GX, cw, ch, psi, om, T, solid, ring, u, v } = g, N = NX * NY;
  // 1. temperature of each cell = average of the particles in it (cells with no particles keep their last value)
  const cnt = new Float32Array(N), sum = new Float32Array(N);
  const cellOf = p => clamp(Math.floor((p.x - b[0]) / cw), 0, NX - 1) + NX * clamp(Math.floor((p.y - b[1]) / ch), 0, NY - 1);
  for (const p of ps) { const k = cellOf(p); cnt[k]++; sum[k] += p.T; }
  for (let k = 0; k < N; k++) if (cnt[k]) T[k] += (sum[k] / cnt[k] - T[k]) * Math.min(1, 6 * dt);
  // (the grid is only used to work out how the fluid flows. A particle's own temperature changes only when it touches something: see step 5.
  //  A cell with no particle in it right now takes its value from the cells around it, or from the surface it lies against.)
  const RP = o.r ?? 9, RC = 2 * RP + 2;              // particle radius; two particles touch when their centres are closer than RC
  const touching = (x, y, d) => { for (let a = 0; a < 8; a++) { const X = x + d * COS8[a], Y = y + d * SIN8[a];
      if (X < b[0] || X > b[2] || Y < b[1] || Y > b[3] || (o.inside && !o.inside(X, Y))) return true; } return false; };
  // (which spots are close enough to a wall or an object for a particle there to touch it: worked out once on a 4 px grid, then looked up)
  if (!g.near) { const W4 = Math.ceil(w / 4) + 1, H4 = Math.ceil(h / 4) + 1; g.near = new Uint8Array(W4 * H4); g.W4 = W4; g.H4 = H4;
    for (let j = 0; j < H4; j++) for (let i = 0; i < W4; i++) g.near[i + W4 * j] = touching(b[0] + i * 4, b[1] + j * 4, RP + 3) ? 1 : 0;
    g.cellNear = new Uint8Array(N); for (let k = 0; k < N; k++) g.cellNear[k] = touching(b[0] + ((k % NX) + 0.5) * cw, b[1] + (((k / NX) | 0) + 0.5) * ch, Math.max(cw, ch) / 2 + RP) ? 1 : 0; }
  const nearAt = (x, y) => g.near[clamp(Math.round((x - b[0]) / 4), 0, g.W4 - 1) + g.W4 * clamp(Math.round((y - b[1]) / 4), 0, g.H4 - 1)] === 1;
  { const T2 = T.slice(); for (let k = 0; k < N; k++) if (!solid[k] && !cnt[k]) { const i = k % NX, j = (k / NX) | 0; let s = 0, c = 0;
      if (i > 0 && !solid[k - 1]) { s += T[k - 1]; c++; } if (i < NX - 1 && !solid[k + 1]) { s += T[k + 1]; c++; }
      if (j > 0 && !solid[k - NX]) { s += T[k - NX]; c++; } if (j < NY - 1 && !solid[k + NX]) { s += T[k + NX]; c++; }
      if (c) T2[k] += (s / c - T[k]) * Math.min(1, 2 * dt);
      if (o.heat) { const x = b[0] + (i + 0.5) * cw, y = b[1] + (j + 0.5) * ch, hh = o.heat(x, y, DUMMY);
        if (hh && (hh[2] || g.cellNear[k])) T2[k] += (hh[0] - T2[k]) * Math.min(1, hh[1] * DT_T); } }
    T.set(T2); }
  // 2. the stream values on the outside wall: they only change across an opening (air flowing in or out)
  const rv = new Float32Array(ring.length); let acc = 0;
  for (let n = 0; n < ring.length; n++) {
    const r = ring[n];
    if (o.open) for (const op of o.open) if (op.side === r[2] && r[3] >= op.a && r[3] <= op.b) acc -= op.q * ((r[2] === 'top' || r[2] === 'bottom' ? cw : ch) / (op.b - op.a));
    rv[n] = acc; psi[r[0] + GX * r[1]] = acc;
  }
  // 3. warm fluid beside cooler fluid starts to turn (rise on the warm side, sink on the cool side)
  const TB = T;
  const BU = o.buoy ?? (liq ? 0.12 : 0.14), DR = liq ? 0.9 : 0.7, NU = 0.15;
  const nom = new Float32Array(N);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const k = i + NX * j; if (solid[k]) continue;
    const Tl = i > 0 && !solid[k - 1] ? TB[k - 1] : TB[k], Tr = i < NX - 1 && !solid[k + 1] ? TB[k + 1] : TB[k];
    const dTdx = 0.25 * Math.tanh((Tr - Tl) / (2 * cw) / 0.25);     // very big differences don't make the flow endlessly faster
    const ol = i > 0 ? om[k - 1] : 0, or = i < NX - 1 ? om[k + 1] : 0, ou = j > 0 ? om[k - NX] : 0, od = j < NY - 1 ? om[k + NX] : 0;
    nom[k] = om[k] + (-BU * dTdx * 60 - DR * om[k] + NU * (ol + or + ou + od - 4 * om[k]) * 4) * dt;
  }
  om.set(nom);
  // 4. solve for the stream function (a few relaxation sweeps per frame, carried on from the last frame)
  const setSolid = () => { for (const c of g.comp) { let val = 0;
      if (c.touch.length) { for (const n of c.touch) val += rv[n]; val /= c.touch.length; }
      else if (c.edge.length) { for (const q of c.edge) val += psi[q]; val /= c.edge.length; }
      for (const q of c.cells) psi[q] = val; } };
  setSolid();
  const h2 = cw * ch;
  for (let it = 0; it < (o.iters || 14); it++) {
    if (it % 4 === 3) setSolid();
    for (let j = 1; j <= NY; j++) for (let i = 1; i <= NX; i++) {
      const k = i - 1 + NX * (j - 1); if (solid[k]) continue;
      const q = i + GX * j;
      psi[q] += 1.6 * ((psi[q - 1] + psi[q + 1] + psi[q - GX] + psi[q + GX] + h2 * om[k]) / 4 - psi[q]);
    } }
  for (let j = 1; j <= NY; j++) for (let i = 1; i <= NX; i++) {
    const k = i - 1 + NX * (j - 1), q = i + GX * j;
    u[k] = solid[k] ? 0 : (psi[q + GX] - psi[q - GX]) / (2 * ch);
    v[k] = solid[k] ? 0 : -(psi[q + 1] - psi[q - 1]) / (2 * cw);
  }
  // 5. move the particles
  const sp0 = speedFor((cu.lo + cu.hi) / 2) * (liq ? 0.16 : 0.26) * (o.speed || 1);
  const CAP = liq ? 32 : 65, avg = ps.length / N, RS = (liq ? 0.16 : 0.26) * (o.speed || 1);
  // temperature of the fluid beside each spot at the same height (used to see if a particle is warmer than what is around it)
  const side = new Float32Array(N);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { let t = 0, c = 0;
    // (in a liquid, also the fluid just above and below: warm water under cooler water is top-heavy, so it rises through it in plumes)
    for (let jj = liq ? Math.max(0, j - 1) : j; jj <= (liq ? Math.min(NY - 1, j + 1) : j); jj++)
    for (let q = Math.max(0, i - 1); q <= Math.min(NX - 1, i + 1); q++) { const k = q + NX * jj; if (!solid[k]) { t += TB[k]; c++; } }
    side[i + NX * j] = c ? t / c : 0; }
  const BP = (o.rise ?? 1) * (liq ? 0.9 : 1.8), VR = liq ? 24 : 45;
  // how crowded each part of the space is, blurred over a few cells and over a fraction of a second, compared with an even spread.
  // A gas or liquid pushes out of crowded parts into emptier ones (pressure evens out quickly), so it always fills its space.
  // Warmer gas is a little less dense (density ~ 1 / absolute temperature), so its fair share is slightly smaller.
  if (!g.rho) { g.rho = new Float32Array(N).fill(1); g.free = 0; for (let k = 0; k < N; k++) if (!solid[k]) g.free++; }
  { const per = ps.length / g.free; let r = new Float32Array(N), meanK = 0;
    for (let k = 0; k < N; k++) if (!solid[k]) meanK += T[k] + 273; meanK /= g.free;
    for (let k = 0; k < N; k++) if (!solid[k]) r[k] = cnt[k] / (per * (liq ? 1 : meanK / (T[k] + 273)));
    for (let pass = 0, np = Math.min(NX, NY) < 10 ? 1 : 3; pass < np; pass++) { const r2 = new Float32Array(N);
      for (let k = 0; k < N; k++) if (!solid[k]) { const i = k % NX, j = (k / NX) | 0; let s = 0, c = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj;
          if (ii < 0 || jj < 0 || ii >= NX || jj >= NY || solid[ii + NX * jj]) continue; s += r[ii + NX * jj]; c++; }
        r2[k] = s / c; }
      r = r2; }
    const e = Math.min(1, 4 * dt); for (let k = 0; k < N; k++) if (!solid[k]) g.rho[k] += (r[k] - g.rho[k]) * e; }
  // the "pressure" that crowding builds up is felt across the whole space, not just next door: solve for it over the grid
  // (crowded spots are high, empty spots low; the fluid is pushed from high to low)
  if (!g.phi) g.phi = new Float32Array(N);
  { const rho = g.rho, phi = g.phi; let m = 0; for (let k = 0; k < N; k++) if (!solid[k]) m += rho[k]; m /= g.free;
    for (let it = 0; it < 24; it++) for (let k = 0; k < N; k++) if (!solid[k]) { const i = k % NX, j = (k / NX) | 0; let s2 = 0, c = 0;
      if (i > 0 && !solid[k - 1]) { s2 += phi[k - 1]; c++; } if (i < NX - 1 && !solid[k + 1]) { s2 += phi[k + 1]; c++; }
      if (j > 0 && !solid[k - NX]) { s2 += phi[k - NX]; c++; } if (j < NY - 1 && !solid[k + NX]) { s2 += phi[k + NX]; c++; }
      if (c) phi[k] += ((s2 + (rho[k] - m)) / c - phi[k]) * 1.5; }
    let pm = 0; for (let k = 0; k < N; k++) if (!solid[k]) pm += phi[k]; pm /= g.free; for (let k = 0; k < N; k++) phi[k] = solid[k] ? 0 : phi[k] - pm; }
  const rho = g.phi, rAt = (i, j) => { if (i < 0 || j < 0 || i >= NX || j >= NY) return null; const k = i + NX * j; return solid[k] ? null : rho[k]; };
  const PK = o.press ?? (liq ? 10 : 60);
  // particles never bunch up on top of each other: two that come closer than the usual spacing push apart (gently, so nothing shakes)
  // Conduction in a liquid or a gas happens only where particles touch: two particles that touch share their energy
  // (the warmer one cools by exactly as much as the cooler one warms). Liquid particles are packed close and touch all the time;
  // gas particles are far apart and touch only now and then, so a gas conducts far less than a liquid.
  const RR = 0.85 * Math.sqrt(g.free * cw * ch / ps.length), rpx = new Float32Array(ps.length), rpy = new Float32Array(ps.length);
  // How fast two touching particles share energy, from the fluid's thermal diffusivity α (m²/s) and the size of the bit of fluid a
  // particle stands for (d): about α / d² per second. Water (α = 1.4e-7, d = 3 mm): 0.016 /s. Air (α = 2.2e-5, d = 1 cm): 0.22 /s,
  // but gas particles touch only about 7% of the time, so each touch shares about 3 /s.
  // When the game is sped up, particles still move at their normal pace, so in one shown second the real water or air would have
  // been stirred around far more by its own currents than the particles can show. Touching particles therefore also share energy
  // the way that missing stirring would have mixed it (only when sped up; it is still only between particles that touch).
  const RM = Math.max(RR, RC), KC = Math.min(0.5, (o.contact ?? (liq ? 0.016 : 3)) * DT_T);
  // (only particles in the same or a neighbouring square of side RM can touch: sort them into squares first, so a liquid with
  //  hundreds of particles doesn't have to compare every pair)
  const BW = Math.max(1, Math.ceil((b[2] - b[0]) / RM) + 1), BH = Math.max(1, Math.ceil((b[3] - b[1]) / RM) + 1);
  const head = new Int32Array(BW * BH).fill(-1), nxt = new Int32Array(ps.length), bi = new Int32Array(ps.length), bj = new Int32Array(ps.length);
  for (let a = 0; a < ps.length; a++) { const i = clamp(Math.floor((ps[a].x - b[0]) / RM), 0, BW - 1), j = clamp(Math.floor((ps[a].y - b[1]) / RM), 0, BH - 1);
    bi[a] = i; bj[a] = j; nxt[a] = head[i + BW * j]; head[i + BW * j] = a; }
  for (let a = 0; a < ps.length; a++) for (let jj = Math.max(0, bj[a] - 1); jj <= Math.min(BH - 1, bj[a] + 1); jj++) for (let ii = Math.max(0, bi[a] - 1); ii <= Math.min(BW - 1, bi[a] + 1); ii++)
  for (let c = head[ii + BW * jj]; c >= 0; c = nxt[c]) { if (c <= a) continue;
    const dx = ps[a].x - ps[c].x, dy = ps[a].y - ps[c].y; if (Math.abs(dx) > RM || Math.abs(dy) > RM) continue;
    const d = Math.hypot(dx, dy);
    if (d < RC) { const q = (ps[c].T - ps[a].T) * KC; ps[a].T += q; ps[c].T -= q; }
    if (d >= RR || d < 0.01) continue; const f = 120 * (1 - d / RR) / d;
    rpx[a] += f * dx; rpy[a] += f * dy; rpx[c] -= f * dx; rpy[c] -= f * dy; }
  ps.forEach((p, n) => { p._rx = rpx[n]; p._ry = rpy[n]; });
  const opening = (side, c) => !!o.open && o.open.some(op => op.side === side && op.q && c >= op.a && c <= op.b);
  for (const p of ps) {
    // a particle that finds itself inside a wall or an object (it came in through an opening there, or the object moved) steps out to the nearest open spot
    if (o.inside && !o.inside(p.x, p.y)) escape(p, o.inside, b);
    const k = cellOf(p), i = k % NX, j = (k / NX) | 0;
    // a surface (a wall, a heater, the glass, the water's surface) warms or cools only the particles touching it.
    // (the third value marks the edge of the picture where the same fluid carries on out of sight: particles there touch the rest of it)
    const hh = o.heat ? o.heat(p.x, p.y, p) : null;
    p._touch = hh ? (hh[2] || nearAt(p.x, p.y)) : false;
    if (hh && p._touch) p.T += (hh[0] - p.T) * Math.min(1, hh[1] * DT_T);
    if (o.max != null) p.T = Math.min(o.max, p.T);
    // flow of the current at this spot (smoothly blended between cells)
    const fx = clamp((p.x - b[0]) / cw - 0.5, 0, NX - 1), fy = clamp((p.y - b[1]) / ch - 0.5, 0, NY - 1);
    const i0 = Math.min(NX - 2, fx | 0), j0 = Math.min(NY - 2, fy | 0), ax = fx - i0, ay = fy - j0, k0 = i0 + NX * j0;
    let U = (u[k0] * (1 - ax) + u[k0 + 1] * ax) * (1 - ay) + (u[k0 + NX] * (1 - ax) + u[k0 + NX + 1] * ax) * ay;
    let V = (v[k0] * (1 - ax) + v[k0 + 1] * ax) * (1 - ay) + (v[k0 + NX] * (1 - ax) + v[k0 + NX + 1] * ax) * ay;
    // a particle in a grid cell that is mostly object (it is right at the object's edge) moves with the open cell beside it
    if (solid[k]) { let best = 1e9, kn = -1;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= NX || jj >= NY || solid[ii + NX * jj]) continue;
        const d = (b[0] + (ii + 0.5) * cw - p.x) ** 2 + (b[1] + (jj + 0.5) * ch - p.y) ** 2; if (d < best) { best = d; kn = ii + NX * jj; } }
      if (kn >= 0) { U = u[kn]; V = v[kn]; } }
    // a particle warmer than the fluid beside it is lighter and drifts upward through it; a cooler one sinks
    p.rz = (p.rz || 0) + (-clamp(BP * (p.T + TB[k] - T[k] - side[k]), -VR, VR) - (p.rz || 0)) * Math.min(1, 3 * dt);
    V += p.rz;
    // next to a wall the flow (and a rising or sinking particle) turns along the wall instead of pushing into it
    const ex = b[0] + (i + 1) * cw - p.x, wx = p.x - b[0] - i * cw, ey = b[1] + (j + 1) * ch - p.y, wy = p.y - b[1] - j * ch;
    // (but not across an opening: there the fluid really does flow in or out)
    if (U > 0 && (i === NX - 1 ? !opening('right', p.y) : solid[k + 1])) U *= clamp(ex / (cw * 0.5), 0, 1); if (U < 0 && (i === 0 ? !opening('left', p.y) : solid[k - 1])) U *= clamp(wx / (cw * 0.5), 0, 1);
    if (V > 0 && (j === NY - 1 ? !opening('bottom', p.x) : solid[k + NX])) V *= clamp(ey / (ch * 0.5), 0, 1); if (V < 0 && (j === 0 ? !opening('top', p.x) : solid[k - NX])) V *= clamp(wy / (ch * 0.5), 0, 1);
    // (objects are drawn with finer edges than the flow grid: look a few pixels ahead too)
    if (o.inside) { const free = (dx, dy) => { if (o.inside(p.x + dx * 12, p.y + dy * 12)) return 1; return !o.inside(p.x + dx * 4, p.y + dy * 4) ? 0 : !o.inside(p.x + dx * 8, p.y + dy * 8) ? 0.5 : 1; };
      if (U > 0) U *= free(1, 0); else if (U < 0) U *= free(-1, 0);
      const V0 = V; if (V > 0) V *= free(0, 1); else if (V < 0) V *= free(0, -1);
      // warm fluid stopped by the underside of an object (cool fluid by its top) slides along it toward the nearest way round
      const lost = V0 - V;
      if (Math.abs(lost) > 1) { const sy = Math.sign(lost) * 14; let dir = 0;
        for (let d = 10; d <= 200 && !dir; d += 10) { if (o.inside(p.x - d, p.y + sy) && o.inside(p.x - d, p.y)) dir = -1; else if (o.inside(p.x + d, p.y + sy) && o.inside(p.x + d, p.y)) dir = 1; }
        U += dir * Math.abs(lost) * 0.7; } }
    // particles spread out from crowded spots (keeps the gas evenly spread)
    // (the crowding field is blurred and smoothed, and so is each particle's push; otherwise it flips every time a neighbour crosses a cell edge and the particle shakes)
    const r0 = solid[k] ? 0 : rho[k], rL = rAt(i - 1, j) ?? r0, rR = rAt(i + 1, j) ?? r0, rU = rAt(i, j - 1) ?? r0, rD = rAt(i, j + 1) ?? r0;
    const ease = Math.min(1, 2.5 * dt);
    p.sx = (p.sx || 0) + (clamp(PK * (rL - rR) + p._rx, -CAP, CAP) - (p.sx || 0)) * ease; p.sy = (p.sy || 0) + (clamp(PK * (rU - rD) + p._ry, -CAP, CAP) - (p.sy || 0)) * ease;
    const sx = p.sx, sy = p.sy;
    // a fan's push carries on for a moment and then fades
    const jt = o.jet ? o.jet(p.x, p.y, p) : null;
    if (jt) { p.jx = jt[0]; p.jy = jt[1]; }
    const jf = o.jetFade ?? 1.4; p.jx = (p.jx || 0) * Math.max(0, 1 - jf * dt); p.jy = (p.jy || 0) * Math.max(0, 1 - jf * dt);
    // random thermal motion: hotter particles move faster and also bump into others more often (they change direction sooner),
    // so they zig-zag quickly without drifting away from cold places (no piling up in cold corners)
    // Paths curve smoothly: each particle has a turning speed that drifts at random, instead of a new random kick every frame.
    const sp = speedFor(p.T) * RS, lam = Math.min(12, (liq ? 3 : 1.5) * (sp / sp0) ** 2), KT = 5;
    // (the random jiggle shows how hot a particle is, so it keeps its normal pace when sped up, like the vibration of solids;
    //  the currents that carry the heat, rising, sinking and blown, run sped up)
    p.tw = (p.tw || 0) * Math.max(0, 1 - KT * rdt) + Math.sqrt(2 * lam * KT * KT * rdt) * gauss();
    const da = p.tw * rdt, ca = Math.cos(da), sa = Math.sin(da), nvx = p.vx * ca - p.vy * sa; p.vy = p.vx * sa + p.vy * ca; p.vx = nvx;
    const m = Math.hypot(p.vx, p.vy) || 1; p.vx /= m; p.vy /= m;
    p.bx = clamp(U, -CAP, CAP); p.by = clamp(V, -CAP, CAP);
    const px = p.x, py = p.y;
    p.x += p.vx * sp * rdt + (p.bx + sx + p.jx) * dt; p.y += p.vy * sp * rdt + (p.by + sy + p.jy) * dt;
    if (o.exit && o.exit(p, px, py)) { if (o.inside && !o.inside(p.x, p.y)) escape(p, o.inside, b); continue; }                       // left through an opening; it comes back in through another one
    if (p.x < b[0]) { p.x = b[0]; p.vx = Math.abs(p.vx); p.jx = Math.abs(p.jx) * 0.3; } if (p.x > b[2]) { p.x = b[2]; p.vx = -Math.abs(p.vx); p.jx = -Math.abs(p.jx) * 0.3; }
    if (p.y < b[1]) { p.y = b[1]; p.vy = Math.abs(p.vy); p.jy = Math.abs(p.jy) * 0.3; } if (p.y > b[3]) { p.y = b[3]; p.vy = -Math.abs(p.vy); p.jy = -Math.abs(p.jy) * 0.3; }
    if (o.inside && !o.inside(p.x, p.y)) {                             // walls inside the space (a door frame, a chimney)
      const okX = o.inside(p.x, py), okY = o.inside(px, p.y);
      if (okX) { p.y = py; p.vy = -p.vy; p.jy *= -0.3; } else if (okY) { p.x = px; p.vx = -p.vx; p.jx *= -0.3; } else { p.x = px; p.y = py; p.vx = -p.vx; p.vy = -p.vy; p.jx *= -0.3; p.jy *= -0.3; }
    }
  }
}
const COS8 = Array.from({ length: 8 }, (_, a) => Math.cos(a * Math.PI / 4)), SIN8 = Array.from({ length: 8 }, (_, a) => Math.sin(a * Math.PI / 4));
function escape(p, inside, b) {
  for (let r = 4; r <= 160; r += 4) for (let a = 0; a < 16; a++) {
    const x = clamp(p.x + r * Math.cos(a * 0.3927), b[0], b[2]), y = clamp(p.y + r * Math.sin(a * 0.3927), b[1], b[3]);
    if (inside(x, y)) { p.x = x; p.y = y; return; }
  }
}
// radiation: a particle closer to the source receives more (inverse square law), so it is warmer than the middle of the object
function radT(p, src, mid, Tobj, Tair) { const d2 = (p.x - src[0]) ** 2 + (p.y - src[1]) ** 2, m2 = (mid[0] - src[0]) ** 2 + (mid[1] - src[1]) ** 2;
  return Tair + (Tobj - Tair) * clamp(m2 / d2, 0.4, 2.2); }
// a particle that leaves through an opening is replaced by one coming in somewhere else (the number of particles stays the same)
const reenter = (p, x, y, T, steam = false) => { p.x = x; p.y = y; p.T = T; p.bx = 0; p.by = 0; p.steam = steam; return true; };
const shim = p => { if (cu.dt) return [0, 0]; p.sd = p.sd ?? Math.random() * 6.28; const a = 1.2 + Math.max(0, p.T - 20) * 0.01;    // (stopped: a small jiggle in place)
  return [a * Math.sin(cu.t * 7 + p.sd), a * Math.sin(cu.t * 8.3 + p.sd * 1.7)]; };
const drawFluid = (ps, r = 9, liquid = false) => { if (DOTLOG.meta) DOTLOG.g = groupOf(ps) + (liquid ? ':liquid' : ':gas');
  if (liquid) {   // (a liquid has hundreds of particles: all the ones of one colour are drawn together, which is much faster on a slow computer)
    const byCol = new Map();
    for (const p of ps) { if (PROBE.cur) PROBE.cur.push(p.x, p.y, p.T, 0); if (DOTLOG.cur) { DOTLOG.cur.push(Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100); if (DOTLOG.meta) DOTLOG.meta.push(Math.round(p.T * 100) / 100, DOTLOG.g); }
      const c = cuColor(cu.lo + Math.round((p.T - cu.lo) / (cu.hi - cu.lo) * 120) / 120 * (cu.hi - cu.lo)); let path = byCol.get(c); if (!path) byCol.set(c, path = new Path2D()); const [jx, jy] = shim(p); path.moveTo(p.x + jx + r, p.y + jy); path.arc(p.x + jx, p.y + jy, r, 0, 6.283); }
    for (const [c, path] of byCol) { cx.fillStyle = c; cx.fill(path); cx.stroke(path); }
  } else { PROBE.gas = true; for (const p of ps) { const [jx, jy] = shim(p); (p.steam ? steamHalo : gasHalo)(p.x + jx, p.y + jy); dot(p.x + jx, p.y + jy, p.T, r); } PROBE.gas = false; }
  if (DOTLOG.meta) DOTLOG.g = 'other'; };
// every gas particle has a soft ring around it to show it is a gas; water vapour (steam) gets a pink one
// steam: a warm pink cloud around each steam particle so it stands out
function waterHalo(x, y) { cx.fillStyle = 'rgba(78,168,222,0.45)'; cx.beginPath(); cx.arc(x, y, 15, 0, 6.283); cx.fill(); }
// halos are drawn once into small images and then stamped (much faster than drawing a new circle for every particle)
function haloSprite(r, col) { const c = document.createElement('canvas'); c.width = c.height = 2 * r + 2; const g = c.getContext('2d'); g.fillStyle = col; g.beginPath(); g.arc(r + 1, r + 1, r, 0, 6.283); g.fill(); return c; }
const GAS_HALO = haloSprite(18, 'rgba(92,96,112,0.16)'), STEAM_HALO = haloSprite(19, 'rgba(229,68,109,0.22)');
function gasHalo(x, y) { if (DOTLOG.meta) DOTLOG.halos.push(x, y); cx.drawImage(GAS_HALO, x - 19, y - 19); }
function steamHalo(x, y) { if (DOTLOG.meta) DOTLOG.halos.push(x, y); cx.drawImage(STEAM_HALO, x - 20, y - 20); }
const avgT = (ps, f) => { const s = ps.filter(f); return s.length ? s.reduce((a, p) => a + p.T, 0) / s.length : null; };
function maybeSpark() {}
function wave(x1, y1, x2, y2, st) {
  if (st <= 0.02) return;
  const dx = x2 - x1, dy = y2 - y1, Ln = Math.hypot(dx, dy), ux = dx / Ln, uy = dy / Ln;
  cx.save(); cx.lineWidth = 4; cx.lineCap = 'round'; cx.strokeStyle = `rgba(247,127,0,${0.3 + 0.65 * st})`; cx.beginPath();
  for (let s = 0; s <= Ln; s += 4) { const o = 7 * Math.sin((s - cu.t * 160) / 12), X = x1 + ux * s - uy * o, Y = y1 + uy * s + ux * o; s ? cx.lineTo(X, Y) : cx.moveTo(X, Y); }
  cx.stroke(); cx.restore();
}
function box(x, y, w, h, fill, r = 0, sw = 3) { cx.fillStyle = fill; cx.lineWidth = sw; cx.beginPath(); cx.roundRect(x, y, w, h, r); cx.fill(); if (sw) cx.stroke(); cx.lineWidth = 2; }
function pill(x, y, text, mat) {
  if (DOTLOG.meta) DOTLOG.pills.push([text, mat || null, x, y]);
  const m = mat ? STR.mat[mat] : null;
  cx.font = `800 15px ${FONTS}`; let w = cx.measureText(text).width + 26;
  if (m) { cx.font = `700 13px ${FONTS}`; w = Math.max(w, cx.measureText(m).width + 26); }
  const h = m ? 46 : 30;
  x = clamp(x, w / 2 + 6, CW - w / 2 - 6);
  cx.fillStyle = '#fff'; cx.lineWidth = 3; cx.beginPath(); cx.roundRect(x - w / 2, y - h / 2, w, h, 15); cx.fill(); cx.stroke();
  cx.fillStyle = O; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.font = `800 15px ${FONTS}`; cx.fillText(text, x, m ? y - 8 : y + 1);
  if (m) { cx.font = `700 13px ${FONTS}`; cx.fillStyle = '#5C6070'; cx.fillText(m, x, y + 11); }
  cx.lineWidth = 2;
}
function flames(xc, baseY, w, k) {
  if (k <= 0.02) return;
  for (const [c, sc] of [['#F77F00', 1], ['#FFD23F', 0.55]]) for (let i = 0; i < 3; i++) {
    const x = xc + (i - 1) * w / 3, h = (120 + 35 * Math.sin(cu.t * 9 + i * 2)) * k * sc * (i === 1 ? 1.2 : 0.9), hw = w / 5 * sc;
    cx.fillStyle = c; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(x - hw, baseY);
    cx.quadraticCurveTo(x - hw, baseY - h * 0.6, x, baseY - h); cx.quadraticCurveTo(x + hw, baseY - h * 0.6, x + hw, baseY); cx.closePath(); cx.fill(); cx.stroke();
  }
  cx.lineWidth = 2;
}
function logsAt(xc, baseY, n) { for (let i = 0; i < n; i++) box(xc - 60 + i * 10, baseY - 18 - i * 15, 120 - i * 20, 16, i % 2 ? '#A06A48' : '#8D5A3B', 8, 3); }
const segBtns = (act, labels, on) => `<div class="seg">${labels.map((l, i) => `<button data-act="${act}" data-v="${i}" class="${i === on ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const stoveCtrl = () => `<h3>${STR.stoveTitle}</h3>` + segBtns('stove', STR.stoveLv, S.stove);
const stoveStatus = () => (S.stove ? STR.stoveOn(STR.stoveLv[S.stove]) : STR.stoveOff) + (S.boiling ? ' ' + STR.boiling : '');
const logsCtrl = () => `<h3>${STR.fireTitle}</h3>` + segBtns('logsSet', ['1', '2', '3'], S.logs - 1);     // (how many logs: 1, 2 or 3)
const fireK = () => S.logs ? clamp((S.fire - 60) / 740, 0, 1) : 0;     // (no logs: no flames)

// the bedroom heater's cover and element are solid: air can be anywhere else (it gets into the cover through the gap under its front)
// (the baseboard heater's two places: c = the channel inside its cover, p = the cover's front panels (air gets in under them),
//  e = the heating element. The room's wall is the back of the channel)
const BB_POS = [{ c: [80, 200], p: [[200, 224]], e: [104, 176] }, { c: [580, 700], p: [[556, 580]], e: [604, 676] }],
  BB_RUN = 480, bbIn = (G, x, y) => !G || !(G.p.some(([a, b]) => x > a - 4 && x < b + 4 && y > 326 && y < 452) || (x > G.e[0] - 4 && x < G.e[1] + 4 && y > 414 && y < 470));
let BB_GLASS = 0.0006, BB_ROOM = 0.3, BB_JET = 110, BB_RISE = 2.2;     // (BB_JET: how fast warm air leaves the heater's top, px/s)     // (how strongly the outdoor air cools the glass; how much heat the room's ceiling and floor take from the air)
// the thermostat's three settings: 10 °C (cooling), 30 °C and 40 °C (heating; 40 °C is impossible on a cold day)
let POKER_G = 0.25;     // (W/K that one touching gas particle passes to the piece of rod it touches; __PH.setPokerG to tune)
const tankX2 = () => 70 + 580 * S.tankL / 7;     // (the fish tank's far wall: a 7-litre tank fills the picture)
const MIRROR_Y = range(130, 306, 22), mirrorFog = P => P.fog ? P.fog.reduce((a, v) => a + v, 0) / P.fog.length : 0;     // (the shower's mirror: 9 rows of glass; how fogged it is, 0 to 1)
let FOG_RATE = 0.0035;     // (how fast the glass fogs, per second, in fully steamy air below its dew point; __PH.setFog to tune)
// (the plugged sink: its 3 rows of water; the average temperature of its water, and of the ceramic under the water)
// (the plugged sink: inside walls and floor for the water's centres; 60 particles of water; the average temperature of its water, and of
//  the ceramic it touches: the bottom strips 0-4 and the sides' strip 5, weighted by how much of each the water covers)
const SINK_IN = [171, 549, 433], SINK_N = 60, sinkWater = () => { const W = cu.P.w || []; return W.length ? W.reduce((a, p) => a + p.T, 0) / W.length : null; },
  sinkWet = () => { const w = [2, 2, 2, 2, 1.5, 1]; let a = 0, t = 0; w.forEach((k, i) => { a += k * S.basinC[i]; t += k; }); return a / t; };
// (the mug close-up: how fast heat moves between touching particles, per second, and how fast the room's air and evaporation take it)
const MUG_K = { ceramic: 0.12, wood: 0.008, drink: 0.12, mixD: 0.6, loss: 0.0015, evap: 0.001 };
function pourMug(P, T) { P.drink = liquid([292, 254, 428, 431], T, null, 19); }
// (the window close-up: where the panes stand for single, double and triple pane; each pane's heat capacity, J/m²·K; the panes'
//  steady temperatures for a hallway at E and outdoor air at O: 1/8 inside, 1/25 outside, and 0.17 m²·K/W across each gap)
const WIN = [[360], [316, 404], [290, 360, 430]], WIN_C = 8400,
  winSteady = (n, E, O) => { const R = 1 / 8 + 1 / 25 + 0.17 * (n - 1), q = (E - O) / R, o = [E - q / 8]; for (let k = 1; k < n; k++) o.push(o[k - 1] - q * 0.17); return o; };
const TRAY_T = [35, 50, 65], TRAY_G = 0.05, SNOW_M = 0.83, BOOT_G = 0.05, BOOT_CP = 4, BOOT_K = { tray: 0.05, inside: 0.08 };
// (the boot's shape: the top of its toe curve, and whether a point is inside the boot)
const toeTop = x => { const t = clamp((x - 400) / 90, 0, 1); return (1 - t) * (1 - t) * 352 + 2 * t * (1 - t) * 356 + t * t * 460; },
  inBoot = (x, y) => (x > 330 && x < 392 && y > 256) || (x >= 392 && x < 482 && y > toeTop(x) + 12);     // (+ W/K from the tray into the boot through its sole; between the boot's toe and the snow on it; J/K the boot's toe holds)     // (boot tray settings, °C; W/K between the tray and a snow particle resting on it; grams of snow per particle)
const DOOR_T = [60, 120, 180];     // (how long the front door can be left open, s: the run ends, and everything pauses, when it closes)
// (a wall thermometer: a small screen showing a temperature in big digits)
function wallThermo(x, y, T) { box(x - 52, y - 30, 104, 60, '#FFFFFF', 10, 4); box(x - 44, y - 22, 88, 44, '#1F2937', 6, 0);
  cx.save(); cx.fillStyle = '#7CF29A'; cx.font = `800 24px ${FONTS}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText((T < 0 ? '−' : '') + Math.abs(T).toFixed(1) + '°', x, y + 1); cx.restore();
  pill(x, y + 52, STR.cl.wallThermo); }     // (how long the front door can be left open, s; the door's run: 3 minutes)
const atticHold = () => { S.shingle = S.board = S.ceil = S.air.attic = ATTIC_START; S.bay.fill(ATTIC_START); };
const ICE_X = [190, 530], ICE_TOP = 340, ICE_AIR = 20, ICE_MAT = ['metal', 'metal', 'metal', 'plastic', 'wood', 'cork'];     // (the ice-block close-up: the blocks' centres, their top, the room's air)
const CUSH_RUN = 300, ATTIC_RUN = 600, ATTIC_START = 20, BAY_PICK = [0, 1, 3];     // (the roof close-up: a 10-minute run, the attic air starting at 20 °C, its three insulation choices; the cushions' run: 5 minutes)
const SP_SET = [26, 28, 30];
let WALL_LEAK = 0.2, FURN_Q = 3500;
const ROOM_C = 56000, ROOM_UA = 100, ROOM_FURN = 4800;     // (the thermostat's room: its air's heat capacity J/K, heat loss W/K, the furnace's heat into it W)     // (FURN_Q: how much air the blower pushes through the room each second, px²/s)
const SCENES = {
  // ---- stove + frying pan: conduction burner -> pan -> handle
  pan: {
    range: [0, 150],
    // an egg (straight from the fridge, 5 °C) is cracked into the cold pan; students choose Low, Medium or High, which starts the run.
    // Energy flows from the burner up through the steel into the egg, and from particle to particle up through the egg. Each egg-white
    // particle turns from see-through to white once it reaches 80 °C (it has cooked). The run ends when all of the egg white has cooked.
    init: P => { const K = S.air.kitchen; initEgg(P); P.body = lat(334, 700, [252, 274, 296, 318, 340]); P.handle = lat(40, 320, [285, 307]); P.burner = lat(342, 690, [364, 386, 408]);
      P.wallL = lat(334, 356, [120, 142, 164, 186, 208, 230]); P.wallR = lat(678, 700, [120, 142, 164, 186, 208, 230]); },     // the pan's sides, 8 cm tall   // (the pan's metal is drawn 8 particles thick)
    frame: (P, dt) => {
      const K = S.air.kitchen, hot = clamp((S.pan[0] - K) / 250, 0, 1);
      // (each particle row is one 5 mm layer of the steel: the bottom row touches the flame, the top row is the cooking surface)
      const bodyT = p => { const j = 4 - p.r, f = clamp((700 - p.x) / 366 * 4, 0, 4), i0 = Math.min(3, Math.floor(f)), L = S.panL;
        return L[j * 5 + i0] + (L[j * 5 + i0 + 1] - L[j * 5 + i0]) * (f - i0); };
      const handleT = p => interp(S.pan, 5 + clamp((320 - p.x) / 280, 0, 1) * 4);
      const wallT = (w, k) => p => interp([S.panL[k], ...w], clamp((252 - p.y) / 22, 0, 6));     // (each wall stands on the top layer's edge piece)
      box(0, 0, CW, CH, '#FBFBF8', 0, 0); box(0, 446, CW, 130, '#D5DADF', 0, 0); box(332, 424, 370, 20, '#6C757D', 5);
      box(326, 352, 384, 70, '#5C636B', 12); box(322, 106, 46, 150, '#DDE3EA', 12); box(668, 106, 46, 150, '#DDE3EA', 12); box(322, 236, 392, 116, '#DDE3EA', 12); box(26, 272, 304, 48, '#4A4E57', 20);
      
     
      solid(P.burner, () => S.burner); solid(P.body, bodyT); solid(P.handle, handleT); solid(P.wallL, wallT(S.wallL, 24)); solid(P.wallR, wallT(S.wallR, 20));
      maybeSpark((S.burner - bodyT({ x: 520, r: 4 })) * 3, dt, rnd(342, 690), 352);
      { const by = Math.floor(rnd(0, 4)), bx2 = rnd(334, 700); maybeSpark((bodyT({ x: bx2, r: by + 1 }) - bodyT({ x: bx2, r: by })) * 8, dt * 2, bx2, 263 + by * 22); }   // (energy moving up through the iron)
      const hx = rnd(40, 320); maybeSpark((handleT({ x: hx + 22 }) - handleT({ x: hx })) * 6, dt * 2, hx + 11, rnd(285, 307));
      maybeSpark((bodyT({ x: 340, r: 2 }) - handleT({ x: 320 })) * 2, dt, 327, rnd(285, 307));
      const bx = rnd(334, 678); maybeSpark((bodyT({ x: bx, r: 2 }) - bodyT({ x: bx + 22, r: 2 })) * 8, dt * 2, bx + 11, rnd(252, 340));     // (energy moving sideways through the metal)
      eggFrame(P, dt, bodyT);
      pill(515, 70, STR.cl.pan, 'stainless'); pill(180, 352, STR.cl.handle, 'plastic'); pill(515, 482, STR.cl.burner, 'metal');
    },
    temps: () => [['burner', S.burner], ['panTop', S.panL[22]], ['eggWhite', avgT(cu.P.egg || [], p => p.kind === 'white') ?? 5], ['yolk', avgT(cu.P.egg || [], p => p.kind === 'yolk') ?? 5], ['handleEnd', S.pan[9]]],
    ctrl: () => `<h3>${STR.stoveTitle}</h3>` + segBtns('stoveOn', STR.stoveLv.slice(1), S.stove - 1),
    clockDone: () => S.stove > 0 && !!cu.P.egg && cu.P.egg.every(p => p.kind !== 'white' || p.set), endText: () => STR.ends.egg, doneText: () => STR.done.egg,
  },
  // ---- pot of water: convection loop inside the water
  // (the pot's bottom is warmer than the water by the heat flowing through it divided by h: q = 3.5 W/K × (burner − water) over 0.045 m², h = 2000)
  pot: {
    range: [20, 100],
    init: P => { P.water = liquid([145, 155, 575, 440], S.water, null, 25);
      P.wl = lat(100, 122, range(140, 456, 22)); P.wr = lat(598, 620, range(140, 456, 22)); P.wb = lat(100, 620, [470]); P.burner = lat(140, 580, [500, 522]); },
    frame: (P, dt) => {
      const K = S.air.kitchen, potB = potBottom(), wallT = S.water + (potB - S.water) * 0.3;
      box(0, 0, CW, CH, '#FBFBF8', 0, 0); box(0, 538, CW, 40, '#D5DADF', 0, 0);
      box(86, 126, 548, 360, '#9AA3AD', 18, 4); box(128, 136, 464, 324, '#D7ECFB', 6, 3); box(126, 488, 468, 48, '#5C636B', 12, 4);
      // Conduction: flame -> burner -> pot bottom -> the water touching it. Convection: that warmed water rises, cooler water sinks to take its place.
      // Each particle stands for 1/N of the 1 litre (plus its share of the pot). The flame's power, 3.5 W/K × (burner − water), goes only into
      // the particles touching the hot bottom (most under the middle); the water loses heat at its surface (evaporation) and through the pot's sides.
      moveFluid(P.water, [145, 155, 575, 440], dt, { liquid: true, r: 12, rise: 1.4,
        heat: (x, y) => y > 414 && x > 170 && x < 550 ? [potB, 0] : y < 166 ? [K, 0] : null });
      { const Cp = SIM.C_POT / P.water.length, bot = P.water.filter(p => p._touch && p.y > 414), top = P.water.filter(p => p.y < 176);     // (it loses heat mostly at the surface: evaporation; the pot's sides lose much less, counted there too)
        const w = p => p.x > 250 && p.x < 470 ? 2 : 1, wsum = bot.reduce((a, p) => a + w(p), 0);
        P.tbw = bot.length ? bot.reduce((a, p) => a + p.T, 0) / bot.length : S.water;
        const Pin = S.potStove ? SIM.G_BURN * Math.max(0, S.potBurner - P.tbw) : 0, Pout = SIM.POT_UA * (S.water - K) + SIM.evapW(SIM.POT_SURF, S.water, K);
        for (const p of bot) p.T += Pin * DT_T * w(p) / (wsum * Cp);
        for (const p of top) { p.T -= Pout * DT_T / (top.length * Cp); p._touch = true; }     // (these touch the surface)
        // Water can't get hotter than 100 °C. Energy that would take it past 100 °C goes to the cooler water touching it. If all the water
        // touching it is already at 100 °C, it is passed up to the water touching it from above (as a tiny steam bubble would carry it),
        // until it reaches cooler water. At the surface, with no cooler water left to take it, it leaves as steam: that is boiling.
        let steam = 0, grid = null;
        // (the water touching a particle is looked up in a grid of 26 px cells: on a slow computer, checking every particle against
        //  every other one each frame was too slow once the water boils)
        const near = p => { if (!grid) { grid = new Map(); for (const q of P.water) { const k = Math.floor(q.x / 26) + ',' + Math.floor(q.y / 26); (grid.get(k) || grid.set(k, []).get(k)).push(q); } }
          const o = [], cx0 = Math.floor(p.x / 26), cy0 = Math.floor(p.y / 26);
          for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of grid.get((cx0 + i) + ',' + (cy0 + j)) || []) if (q !== p && Math.hypot(q.x - p.x, q.y - p.y) < 26) o.push(q);
          return o; };
        for (const p of P.water) if (p.T > 100 || p.eb) { let E = Math.max(0, p.T - 100) * Cp + (p.eb || 0); p.T = Math.min(p.T, 100); p.eb = 0;
          { const own = Math.min(E, (100 - p.T) * Cp); p.T += own / Cp; E -= own; }      // (first it warms the water it reached)
          const nb = near(p);
          const cool = nb.filter(q => q.T < 100), room = cool.reduce((a, q) => a + (100 - q.T) * Cp, 0);
          if (room > 0) { const f = Math.min(1, E / room); for (const q of cool) q.T += (100 - q.T) * f; E -= room * f; }
          if (E > 0) { if (p.y < 180) { steam += E; continue; }      // at the surface: steam
            const up = nb.filter(q => q.y < p.y - 4).sort((a, q) => a.y - q.y)[0];
            if (up) up.eb = (up.eb || 0) + E; else p.eb = E; } }       // (nothing just above it this moment: it keeps the energy for now)
        S.water = Math.min(100, P.water.reduce((a, p) => a + p.T, 0) / P.water.length);
        P.steamT = steam > 0.5 ? 1 : Math.max(0, (P.steamT || 0) - dt);
        if (P.steamT > 0 && S.water > 99) S.water = Math.max(S.water, 99.9);
        S.potCU = 0.5; }
      drawFluid(P.water, 11, true);     // (drawn a little smaller than the distance at which two particles touch, so they don't look piled up)
      solid(P.wl, () => wallT); solid(P.wr, () => wallT); solid(P.wb, () => potB); solid(P.burner, () => S.potBurner);
      maybeSpark((S.potBurner - potB) * 2, dt, rnd(140, 580), 486); maybeSpark((potB - S.water) * 3, dt, rnd(140, 580), 457);
      pill(360, 168, STR.cl.water); pill(655, 114, STR.cl.pot, 'metal'); pill(360, 548, STR.cl.burner, 'metal');
    },
    temps: () => [['burner', S.potBurner], ['potBottom', potBottom()], ['waterBottom', avgT(cu.P.water, p => p.y > 380) ?? S.water], ['waterTop', avgT(cu.P.water, p => p.y < 220) ?? S.water]],
    ctrl: () => `<h3>${STR.stoveTitle}</h3>` + segBtns('stoveOn', STR.stoveLv.slice(1), S.potStove - 1),
    // (students choose Low, Medium or High, which starts the run; it ends when the water starts to boil: steam leaving the surface)
    clockDone: () => S.potStove > 0 && (cu.P.steamT || 0) > 0 && S.water > 98,     // (steam leaving, and the water as a whole at the boil (the bottom at 100 °C, the top a little cooler): on a slow computer one big step can make a puff of steam early)
      endText: () => STR.ends.boil, doneText: () => STR.done.boil,
  },
  // ---- toaster: radiation from wires across an air gap
  toaster: {
    range: [20, 200],
    init: P => { const K = S.air.kitchen; P.wl = lat(126, 148, range(130, 470, 22)); P.wr = lat(572, 594, range(130, 470, 22));
      P.bread = []; range(110, 470, 22).forEach((y, r) => { for (let c = 0; c < 7; c++) P.bread.push({ x: 294 + c * 22 + (r % 2 ? 6 : 0), y, c, p1: R6(), p2: R6() }); }); },
    frame: (P, dt) => {
      const K = S.air.kitchen, e = S.toaster.elem, b = S.toaster.bread, st = clamp((e - 150) / 450, 0, 1);
      const breadT = p => K + (b - K) * (0.55 + 0.45 * Math.abs(p.c - 3) / 3);
      box(0, 0, CW, CH, '#FBFBF8', 0, 0); box(40, 90, 44, 430, '#E63946', 12); box(636, 90, 44, 430, '#E63946', 12); box(40, 500, 640, 34, '#E63946', 12);
      box(274, 92, 178, 398, mix(S.toaster.kind === 'wheat' ? '#C8925A' : '#F7E7C4', '#7A3E16', S.toaster.toast / 1.3), 24);     // white or whole wheat; it browns as it toasts
      box(112, 116, 50, 368, mix('#6C757D', '#FF8C42', st), 12, 4); box(558, 116, 50, 368, mix('#6C757D', '#FF8C42', st), 12, 4);
      // (only the radiation matters here, so the air in the gaps is not drawn)
      solid(P.wl, () => e); solid(P.wr, () => e); solid(P.bread, breadT);
      for (const y of [170, 300, 430]) { wave(162, y, 270, y, st); wave(558, y, 452, y, st); }
      const pb = P.bread[Math.floor(Math.random() * P.bread.length)]; if (pb && pb.c !== 3) { const inner = { c: pb.c + (pb.c < 3 ? 1 : -1) }; maybeSpark((breadT(pb) - breadT(inner)) * 5, dt * 3, pb.x + (pb.c < 3 ? 11 : -11), pb.y); }
      pill(137, 56, STR.cl.wires, 'metal'); pill(360, 72, S.toaster.kind === 'wheat' ? STR.cl.wheatBread : STR.cl.whiteBread, 'food');
    },
    temps: () => [['wires', S.toaster.elem], ['breadOut', S.toaster.bread], ['breadMid', S.air.kitchen + (S.toaster.bread - S.air.kitchen) * 0.55]],
    ctrl: () => `<h3>${STR.toasterTitle}</h3><div class="seg">` + (S.toaster.on ? `<button data-act="pop">${STR.popUp}</button>` : `<button data-act="push" class="on">${STR.push}</button>`)
      + (!S.toaster.on && S.toaster.toast > 0.05 ? `<button data-act="slice">${STR.newSlice}</button>` : '') + `</div>`
      + `<h3 style="margin-top:10px">${STR.breadTitle}</h3>` + segBtns('bread', [STR.whiteBread, STR.wheatBread], S.toaster.kind === 'wheat' ? 1 : 0),
    key: 'toaster', startOn: ['push'], clockDone: () => { if (S.toaster.on) cu.P.toasted = true; return !!cu.P.toasted && !S.toaster.on; }, endText: () => STR.ends.toast, doneText: () => STR.done.toast,     // (over once the lever, having gone down, pops up)     // (when the lever pops up the timer stops at how long the toast took, and only Reset is left)
  },
  // ---- thermostat + floor vent: a convection loop around the room
  furnace: {
    range: [10, 40],
    init: P => { P.air = fluid(96, [30, 44, 690, 500], S.air.living); },
    frame: (P, dt) => {
      const L = S.air.living;
      box(0, 0, CW, CH, '#FBE1D6', 0, 0); box(0, -4, CW, 30, '#EBD3C8', 0, 3); box(0, 514, CW, 60, '#C9A27E', 0, 3);
      // the room: the vent at the left end; the outside wall at the right end, with a big cold window; a door in the back wall at the
      // right with a gap under it (where the extra air leaves); the thermostat on the back wall, away from the vent and the window
      box(694, 60, 40, 330, '#A9D6F5', 0, 0); box(686, 66, 16, 318, '#BDE0FE', 6, 3);                       // window in the outside wall
      box(560, 300, 84, 200, '#E9C9AE', 6, 3); cx.fillStyle = O; cx.beginPath(); cx.arc(632, 404, 4, 0, 6.283); cx.fill();   // door (back wall)
      box(64, S.ventHigh ? 24 : 506, 120, 14, '#ADB5BD', 3, 3);
      // Convection, all the way round the room: warm air from the vent rises at the left, flows across the ceiling, cools against the
      // cold window at the right, sinks there and comes back along the floor to the vent. The blower only gives the air a gentle push;
      // warm air rising and cool air sinking does the rest. The extra air the vent pushes in leaves low on the far side, through the gap
      // under the door, so it also pulls the cooled air along the floor. (The vent can also be high, in the ceiling: then warm air stays up
      // at the ceiling and the floor stays cold; cool air from the air conditioner sinks through the whole room.)
      // (the walls, floor and ceiling soak up heat and leak it outside: their inside surface is a little cooler than the room's air, by a
      //  share of the difference to outside. On a cold day that leak is why the furnace can't get the room above about 30 °C)
      const fan = S.furnace || S.ac ? 1 : 0, glass = L + (S.outside - L) * 0.55, wallS = L + (S.outside - L) * WALL_LEAK, hi = S.ventHigh;     // (a single-pane window: its inside surface is far colder than the room)
      const Q = fan * FURN_Q, launch = p => { p.T = S.vent; p._touch = true; p.jx = rnd(-15, 15); p.jy = (hi ? 1 : -1) * rnd(70, 90); return true; };
      const atVent = (x, y, d) => x > 70 && x < 178 && (hi ? y < 44 + d : y > 500 - d);
      moveFluid(P.air, [30, 44, 690, 500], dt, { key: hi ? 'hi' : 'lo', rise: 2.5, jetFade: 0.8,
        heat: (x, y) => fan && atVent(x, y, 14) ? [S.vent, 6] : x > 660 && y > 60 && y < 390 ? [glass, R_GAS] : [wallS, R_GAS],     // (6: air in the vent opening is vent air; the room's other surfaces are at room temperature)
        open: [{ side: hi ? 'top' : 'bottom', a: 70, b: 178, q: Q }, { side: 'bottom', a: 566, b: 638, q: -Q }],
        jet: (x, y, p) => fan && atVent(x, y, 14) && (hi ? -(p.jy || 0) : (p.jy || 0)) > -40 && launch(p) ? [p.jx, p.jy] : null,     // the blower gives the air a gentle push out of the vent
        exit: p => fan && p.y > 484 && p.x > 566 && p.x < 638 && reenter(p, rnd(76, 172), hi ? 50 : 494, S.vent) && launch(p) });   // out under the door (it comes back in, through the furnace, at the vent)
      // (the thermostat reads the room's air: while this close-up is open, that is the average of these air particles)
      // The room's temperature (what the thermostat reads) comes from the energy going in and out of the room's air (about 56 kJ/K, a
      // living room's air): the furnace puts in up to 4.8 kW once its air is hot, and the room loses 100 W per degree it is warmer than
      // outside (walls, window, gaps). It starts at 20 °C. The particles show where that energy goes; they are kept in step with it
      // through the air touching the room's surfaces.
      if (!cu.started) S.air.living = 20;     // (before the run starts, and after Reset, the room is at 20 °C)
      if (dt) { if (cu.started) { const Pf = S.furnace ? ROOM_FURN * clamp((S.vent - 20) / 25, 0, 1) : 0; S.air.living += (Pf - ROOM_UA * (S.air.living - S.outside)) * dt / ROOM_C; }
        const avg = P.air.reduce((t, p) => t + p.T, 0) / P.air.length, tch = P.air.filter(p => p._touch);     // (the energy goes in and out
        if (tch.length) { const sh = (S.air.living - avg) * Math.min(1, dt / 8) * P.air.length / tch.length; for (const p of tch) p.T += sh; }     //  only where the air touches the vent, walls or window)
        S.livingCU = 0.5; }
      drawFluid(P.air);
      // the thermostat on the back wall (drawn over the air so its screen can always be read): the room's temperature (big) and what
      // it is set to (small), like a real one
      box(312, 176, 112, 108, '#FFFFFF', 14, 3); box(322, 186, 92, 62, O, 6, 0);
      cx.fillStyle = '#7CFFB2'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.font = `800 24px ${FONTS}`; cx.fillText(S.air.living.toFixed(1) + '°', 368, 208);
      cx.font = `700 12px ${FONTS}`; cx.fillText(S.setpoint > 0 ? `${STR.setTo} ${S.setpoint}°` : STR.off.toUpperCase(), 368, 234);
      cx.fillStyle = S.furnace ? '#FF8C42' : S.ac ? '#4EA8DE' : '#ADB5BD'; cx.beginPath(); cx.arc(368, 266, 8, 0, 6.283); cx.fill(); cx.stroke();
      pill(400, 60, STR.cl.roomAir); pill(124, S.ventHigh ? 30 : 544, S.ventHigh ? STR.cl.ventHigh : STR.cl.vent); pill(368, 156, STR.cl.thermostat);
      pill(640, 420 - 150, STR.cl.window, 'glass'); pill(602, 544, STR.cl.doorGap);
    },
    temps: () => [['ventAir', S.vent], ['ceilingAir', avgT(cu.P.air, p => p.y < 160) ?? S.air.living], ['floorAir', avgT(cu.P.air, p => p.y > 380 && p.x > 400) ?? S.air.living], ['room', S.air.living]],
    ctrl: () => `<h3>${STR.thermoTitle}</h3>` + segBtns('spSet', SP_SET.map(t => t + ' °C'), SP_SET.indexOf(S.setpoint)),     // (the vent is always low, in the floor)
    startOn: ['spSet'],      // (choosing where the vent is does not start the timer; choosing a setting does)
    // (the run is over when the room's air reaches the setting and the thermostat switches the furnace or air conditioner off: the timer
    //  stops and only Reset is left. If the room can never get there, e.g. 40 °C on a cold day, it never stops)
    clockDone: () => { if (S.furnace || S.ac) cu.P.hvacRan = true; return !!cu.P.hvacRan && !S.furnace && !S.ac; }, endText: () => STR.ends.room(S.setpoint), doneText: () => STR.done.room(S.setpoint),
  },
  // ---- fireplace: a black cat and a white cat the same distance from the fire (radiation; colour changes how much is absorbed)
  fireplace: {
    range: [15, 40],
    init: P => { const L = S.air.living, F = SIM.POS.fireplace; P.fg = [...fluid(28, [44, 300, 216, 520], L), ...fluid(16, [80, 10, 180, 290], L)];     // (no room air: radiation passes straight through it)
      P.catD = blob(F.catD[0], F.catD[1], 74, 34); P.catW = blob(F.catW[0], F.catW[1], 74, 34); },
    frame: (P, dt) => {
      const L = S.air.living, k = fireK(), st = clamp(S.logs / 3 * (S.fire - 100) / 600, 0, 1), F = SIM.POS.fireplace;
      box(0, 0, CW, CH, '#FBE1D6', 0, 0); box(0, 532, CW, 44, '#C9A27E', 0, 3); box(16, -4, 228, 538, '#C1666B', 0, 3);
      box(74, -4, 112, 300, '#4A3A45', 0, 3); box(38, 290, 184, 244, '#3A2E39', 30, 3);
      // cat tree: the white cat lies on its platform, the black cat on the floor, both the same distance from the fire (dashed arc)
      box(404, 362, 18, 172, '#C68B59', 4, 3); box(250, 346, 180, 18, '#A06A48', 6, 3);
      cx.save(); cx.setLineDash([10, 10]); cx.strokeStyle = 'rgba(43,45,66,.45)'; cx.lineWidth = 3; cx.beginPath(); cx.arc(F.src[0], F.src[1], Math.hypot(F.catD[0] - F.src[0], F.catD[1] - F.src[1]), -0.72, 0.1); cx.stroke(); cx.restore();
      for (const [c, col] of [[F.catD, '#343A40'], [F.catW, '#FFFFFF']]) { cx.fillStyle = col; cx.lineWidth = 3; cx.beginPath(); cx.ellipse(c[0], c[1], 88, 46, 0, 0, 6.283); cx.fill(); cx.stroke(); cx.lineWidth = 2; }
      logsAt(130, 528, S.logs); if (S.burntOut) box(70, 522, 120, 14, '#9C9C9C', 7, 3); flames(130, 518, 150, k);     // (burnt out: grey ash)
      // gas heated by the flames rises up the chimney and leaves at the top; room air comes in at the front of the fireplace to replace it
      const draft = 400 * Math.sqrt(Math.max(0, avgT(P.fg, () => true) - L));   // chimney draft: a column of hot gas is lighter than the air around it
      moveFluid(P.fg, [44, 10, 216, 520], dt, { inside: (x, y) => y > 298 || (x > 76 && x < 184),
        heat: (x, y) => S.logs && y > 400 && x > 64 && x < 196 ? [S.fire, 2.2, true] : y < 298 ? [L + (S.fire - L) * 0.15, R_GAS] : [L, R_GAS],     // (a particle in the flames is touching the burning wood and the flame)
        open: [{ side: 'top', a: 76, b: 184, q: -draft }, { side: 'right', a: 400, b: 520, q: draft }],     // room air comes in low at the front of the fireplace and feeds the fire
        exit: p => draft > 120 && p.y < 13 && reenter(p, 204, rnd(410, 516), L) });
      drawFluid(P.fg, 8);
      solid(P.catD, p => radT(p, F.src, F.catD, S.catD, L)); solid(P.catW, p => radT(p, F.src, F.catW, S.catW, L));
      wave(226, 420, 300, 470, st); wave(226, 480, 300, 486, st); wave(226, 360, 270, 320, st); wave(226, 410, 262, 340, st);
      if (st > 0.2) wave(380, 300, 470, 250, st * 0.6);    // some of the radiation bounces off the white fur
      pill(130, 270, S.burntOut ? STR.cl.ash : STR.cl.fire); pill(130, 30, STR.cl.hotGas);
      pill(460, 420, STR.cl.blackCat, 'fur'); pill(560, 316, STR.cl.whiteCat, 'fur'); pill(560, 190, STR.cl.sameDist);
    },
    temps: () => [['fire', S.fire], ['blackCat', S.catD], ['whiteCat', S.catW]],
    // (one button lights a full fire of 3 logs; the poker's close-up still lets students choose 1, 2 or 3)
    ctrl: () => `<h3>${STR.fireplaceTitle}</h3>` + segBtns('fireLight', [STR.lightFire], S.logs > 0 || S.burntOut ? 0 : -1),
    // (the run lasts 8 minutes, like the baseboard heater; the fire is still burning then)
    startOn: ['fireLight'], clockDone: () => { if (cu.time < BB_RUN) return false; cu.time = BB_RUN; return true; }, endText: () => STR.ends.bb, doneText: () => STR.done.bb,     // (the logs burn for 10 minutes: when they burn out the timer stops and only Reset is left)
  },
  // ---- fireplace poker: conduction along a brass rod
  poker: {
    range: [20, 300],
    init: P => { const L = S.air.living; P.fg = fluid(26, [36, 310, 204, 520], L);
      P.rod = []; for (let c = 0; c <= 20; c++) P.rod.push({ x: c * 21, y: 0, c, p1: R6(), p2: R6() }); },     // a thin rod: one row of particles
    frame: (P, dt) => {
      const L = S.air.living, k = fireK(), off = S.pokerIn ? 110 : 250, tT = p => interp(S.poker, clamp(p.c / 20 * 9, 0, 9));
      box(0, 0, CW, CH, '#FBE1D6', 0, 0); box(0, 540, CW, 36, '#C9A27E', 0, 3); box(-4, 240, 238, 304, '#C1666B', 0, 3); box(20, 296, 194, 248, '#3A2E39', 26, 3);
      logsAt(117, 538, S.logs); flames(117, 528, 150, k);
      const draft = 400 * Math.sqrt(Math.max(0, avgT(P.fg, () => true) - L));
      // the gas flows around the poker when it is in the fire, never through it
      moveFluid(P.fg, [36, 310, 204, 520], dt, { key: S.pokerIn ? 'in' : 'out', inside: (x, y) => !(S.pokerIn && y > 406 && y < 450 && x > off - 24),     // room for the hot rod's particles to vibrate
        // (the firebrick walls soon get as hot as the gases beside them and stop taking heat; the open front mixes with the room's air)
        heat: (x, y) => S.logs && y > 380 && x > 54 && x < 184 ? [S.fire, 2.2, true] : x > 196 ? [L, R_EDGE, true] : null,
        open: [{ side: 'top', a: 40, b: 150, q: -draft }, { side: 'right', a: 330, b: 520, q: draft }],     // gases go up the chimney above the fire; room air comes in across the front of the fireplace
        exit: p => draft > 120 && p.y < 313 && p.x > 40 && p.x < 150 && reenter(p, 202, Math.random() < 0.5 ? rnd(330, 400) : rnd(460, 516), L) });     // (not where the poker is)     // up the chimney (above this picture)
      
      // conduction: the poker takes energy only from the gas particles touching it, each one at the piece of the rod it touches, and
      // that gas particle cools by the same touch (the rod is 24 px thick and a gas particle 8 px across: touching is within 12 + 8 + a little)
      if (dt) { const src = [];
        if (S.pokerIn) for (const p of P.fg) { const rx = clamp(p.x - off, -12, 436);
          if (Math.hypot(p.x - off - rx, p.y - 428) > 28) continue;
          const i = Math.round(clamp(Math.round(rx / 21), 0, 20) / 20 * 9);
          src.push([i, POKER_G, p.T]); p.T += (S.poker[i] - p.T) * Math.min(1, 2 * DT_T); p._touch = true; }     // (a gas particle holds very little energy, so it soon takes the rod's temperature)
        S.pokerSrc = src; S.pokerCU = 0.5; }
      drawFluid(P.fg, 8);
      if (S.burntOut) box(57, 522, 120, 14, '#9C9C9C', 7, 3);     // (the logs are gone: a little grey ash is left)
      box(off - 12, 416, 448, 24, '#C9A43A', 12); box(off + 360, 402, 80, 52, '#5C3D2E', 18);
      solid(P.rod, tT, off, 428);
      cx.fillStyle = '#F4C7A1'; cx.lineWidth = 3; cx.beginPath(); cx.roundRect(off + 372, 446, 64, 46, 18); cx.fill(); cx.stroke(); cx.lineWidth = 2;
      const pr = P.rod[Math.floor(Math.random() * P.rod.length)]; if (pr && pr.c < 20) maybeSpark((tT(pr) - tT({ c: pr.c + 1 })) * 8, dt * 3, off + pr.x + 10, 428);
      if (S.pokerIn && S.logs) maybeSpark((S.fire * 0.55 - S.poker[0]) * 0.5, dt, off + rnd(0, 40), 428 + rnd(-6, 6));
      pill(117, 270, S.burntOut ? STR.cl.ash : STR.cl.fire); pill(120, 334, STR.cl.hotGas); pill(off + 200, 372, STR.cl.poker, 'brass'); pill(Math.min(off + 404, 650), 512, STR.cl.hand);
    },
    temps: () => [['fire', S.logs ? S.fire : S.air.living], ['pokerTip', S.poker[0]], ['pokerMid', S.poker[5]], ['pokerHandle', S.poker[9]]],
    ctrl: logsCtrl,
    // (the run lasts 5 minutes)
    clockDone: () => { if (cu.time < CUSH_RUN) return false; cu.time = CUSH_RUN; return true; }, endText: () => STR.ends.t5, doneText: () => STR.done.t5,     // (the timer starts with either control; the run ends when the logs burn out)
  },
};

// ---------------------------------------------------------------- close-ups for the upstairs rooms
const blindsCtrl = () => `<h3>${STR.blindsTitle}</h3>` + segBtns('blinds', [STR.blindsOpen, STR.blindsClose], S.blinds ? 0 : 1);
const sunStr = () => S.blinds ? 1 : 0.08;
function sunAndWindow(blindsX) {
  cx.fillStyle = '#FFD23F'; cx.lineWidth = 3; cx.beginPath(); cx.arc(40, 60, 34, 0, 6.283); cx.fill(); cx.stroke(); cx.lineWidth = 2;
  box(blindsX - 30, 20, 26, 380, '#BDE0FE', 4, 3);
  if (!S.blinds) for (let y = 24; y < 396; y += 14) box(blindsX, y, 10, 10, '#F6F1E6', 2, 2);
}
// ---------------------------------------------------------------- the fried egg in the pan
// The egg white is a thin layer (two rows of particles, each standing for a 2.5 mm layer of egg white) with the yolk sitting on it as a
// dome in the middle. Each particle stands for a 1.4 cm wide strip of egg, 8 cm deep: about 10 J/K of egg (mostly water).
// Egg conducts heat poorly (k ≈ 0.5 W/m·K): between rows 0.23 W/K, side by side 0.007 W/K; the bottom row touches the pan's top layer
// (0.46 W/K); exposed tops lose heat to the kitchen air (0.0115 W/K). Water in the egg can't get hotter than 100 °C (the extra energy
// turns it to steam: the sizzle). Egg white sets (turns from see-through to white) at about 80 °C.
const EGG = { C: 10.5, Gv: 0.23, Gh: 0.007, Gc: 0.46, Ga: 0.0115, set: 80, T0: 5, cx: 516 };
function initEgg(P) {
  const e = [], add = (x, y, kind) => e.push({ x, y, kind, T: EGG.T0, p1: R6(), p2: R6() });
  for (let x = 428; x <= 604; x += 22) add(x, 230, 'white');                                     // the bottom row of egg white, on the pan
  for (const x of [439, 461, 571, 593]) add(x, 208, 'white');                                    // the top row of egg white, either side of the yolk
  for (const x of [494, 516, 538]) add(x, 208, 'yolk'); for (const x of [505, 527]) add(x, 186, 'yolk'); add(516, 164, 'yolk');     // the yolk's dome
  P.egg = e; P.ebot = e.filter(p => p.y === 230);
  P.enb = []; for (let i = 0; i < e.length; i++) for (let k = i + 1; k < e.length; k++) { const dx = Math.abs(e[i].x - e[k].x), dy = Math.abs(e[i].y - e[k].y);
    if (Math.hypot(dx, dy) < 36) P.enb.push([i, k, dy > 5 ? EGG.Gv / 2 : EGG.Gh]); }                // (each particle touches two above and two below)
  P.etop = e.filter(p => !e.some(q => q !== p && q.y < p.y - 5 && Math.abs(q.x - p.x) < 15));          // (the ones open to the air on top)
}
function eggFrame(P, dt, bodyT) {
  const K = S.air.kitchen, e = P.egg;
  if (dt) { const h = SIM.PN_C;
    for (const p of P.ebot) { const f = clamp((700 - p.x) / 366 * 4, 0, 4), i0 = Math.min(3, Math.floor(f)), w = f - i0;
      const Tp = S.panL[20 + i0] * (1 - w) + S.panL[21 + i0] * w, q = EGG.Gc * (Tp - p.T);            // the pan's top layer under this particle
      p.T += q * dt / EGG.C; S.panL[20 + i0] -= q * (1 - w) * dt / h; S.panL[21 + i0] -= q * w * dt / h; }      // (the egg takes that energy from the pan)
    for (const [i, k, g] of P.enb) { const a = e[i], b = e[k], d = g * (b.T - a.T) * Math.min(dt, 1) / EGG.C; a.T += d; b.T -= d; }
    for (const p of P.etop) p.T += EGG.Ga * (K - p.T) * dt / EGG.C;
    for (const p of e) { if (p.T > 100) p.T = 100; if (p.kind === 'white' && p.T >= EGG.set) p.set = true; } }
  const RAW = 'rgba(208,230,186,0.95)', COOKED = '#FFFFFF', YOLK = '#FFB703';
  // the egg white: a flat puddle with thin edges, filled see-through (raw); each part turns white once it has cooked
  const wh = e.filter(p => p.kind === 'white'), puddle = new Path2D('M404 242 C404 229 413 220 427 218 C436 217 432 196 446 195 L586 195 C600 196 596 217 605 218 C619 220 628 229 628 242 Z');
  cx.fillStyle = RAW; cx.fill(puddle);
  cx.save(); cx.clip(puddle); cx.fillStyle = COOKED;
  for (const p of wh) if (p.set) { const y = p.y === 230 ? 233 : 205; cx.beginPath(); cx.ellipse(p.x, y, 17, 15, 0, 0, 6.283); if (p.x === 428 || p.x === 604) cx.ellipse(p.x + (p.x < 500 ? -14 : 14), y + 2, 14, 11, 0, 0, 6.283); cx.fill(); }     // (each row's own band)
  if (wh.every(p => p.set)) cx.fillRect(400, 190, 232, 56);     // (once all of it has cooked, the whole puddle is white)
  cx.restore(); cx.strokeStyle = O; cx.lineWidth = 4; cx.stroke(puddle); cx.lineWidth = 2;
  // the yolk: a round orange-yellow dome with a shine
  cx.fillStyle = YOLK; cx.strokeStyle = O; cx.lineWidth = 4; cx.beginPath(); cx.ellipse(EGG.cx, 214, 46, 64, 0, Math.PI, 0); cx.closePath(); cx.fill(); cx.stroke();
  cx.fillStyle = 'rgba(255,255,255,.75)'; cx.beginPath(); cx.ellipse(EGG.cx - 20, 168, 8, 13, -0.5, 0, 6.283); cx.fill(); cx.lineWidth = 2;
  solid(wh, p => p.T, 0, 0, 8); solid(e.filter(p => p.kind === 'yolk'), p => p.T, 0, 0, 8);
  pill(400, 160, STR.cl.eggWhite); pill(632, 150, STR.cl.yolk);
}
Object.assign(SCENES, {
  // ---- window + blinds + chocolate (radiation, melting and setting)

  // ---- black vs white cushion (radiation absorbed vs reflected): side by side on a bench under the window, the same distance from it
  cushions: {
    range: [15, 60],
    init: P => { P.b = lat(196, 324, range(372, 460, 22)); P.w = lat(396, 524, range(372, 460, 22)); },
    frame: (P, dt) => {
      const Sr = S.air.sunroom, st = S.blinds ? 1 : 0;
      box(0, 0, CW, CH, '#FFF1C9', 0, 0); box(0, 520, CW, 60, '#2A9D8F', 0, 3);
      box(170, 24, 380, 250, '#BDE0FE', 8, 5);
      if (st) { cx.fillStyle = '#FFD23F'; cx.lineWidth = 3; cx.beginPath(); cx.arc(250, 90, 32, 0, 6.283); cx.fill(); cx.stroke(); cx.lineWidth = 2; }
      else for (let y = 30; y < 268; y += 16) box(176, y, 368, 11, '#F6F1E6', 3, 2);
      box(150, 470, 420, 26, '#B5835A', 6); box(170, 496, 18, 26, '#B5835A', 3, 3); box(532, 496, 18, 26, '#B5835A', 3, 3);
      box(182, 358, 156, 116, '#2B2D42', 20); box(382, 358, 156, 116, '#FFFFFF', 20);
      if (st) { wave(240, 274, 240, 356, 1); wave(290, 274, 290, 356, 1); wave(430, 274, 430, 356, 1); wave(480, 274, 480, 356, 1); wave(520, 352, 640, 260, 0.7); wave(470, 352, 600, 230, 0.7); }
      solid(P.b, p => Sr + (S.cushB - Sr) * (1 - (p.y - 372) / 88 * 0.5)); solid(P.w, p => Sr + (S.cushW - Sr) * (1 - (p.y - 372) / 88 * 0.5));
      pill(330, 90, STR.cl.sun); pill(260, 544, STR.cl.blackCush, 'cloth');     // (the Sun label sits beside the sun in the window) pill(460, 544, STR.cl.whiteCush, 'cloth');
      if (st) pill(640, 200, STR.cl.bounce);
    },
    temps: () => [['blackCush', S.cushB], ['whiteCush', S.cushW], ['sunAir', S.air.sunroom]],
    ctrl: blindsCtrl,
    // (the run lasts 5 minutes: then the blinds close by themselves, the timer stops and only Reset is left; students watch both cushions cool)
    clockDone: () => { if (cu.time < CUSH_RUN) return false; cu.time = CUSH_RUN; S.blinds = false; return true; }, endText: () => STR.ends.blinds, doneText: () => STR.done.blinds,
  },
  // ---- ice cubes on a metal tray and a wooden tray (conduction, melting and freezing)

  // ---- roof vent (convection: warm air escapes, cool air comes in)
  // (the tank's and the pot's water particles are a little bigger than usual, so there are about 40% fewer of them: the current is
  //  easier to follow and the game runs faster)
  tank: {
    range: [20, 45],     // (a little above the 40 °C end, so the water still shows its warmer and cooler parts then)
    // students choose the tank: 3, 5 or 7 litres. The tank is the same height in each; its width (and so its number of water
    // particles) goes with its volume, so every particle stands for the same amount of water.
    init: P => { const X2 = tankX2(); P.X2 = X2; P.water = liquid([70, 160, X2, 462], S.tank, (x, y) => !(x > 78 && x < 140 && y > 172), 25); P.heater = lat(94, 116, range(196, 440, 22)); P.fishX = (190 + X2 - 60) / 2; P.fishY = 430; },
    frame: (P, dt) => {
      const Sr = S.air.sunroom, W = S.tank, X2 = P.X2;     // (X2: the inside of the far wall)
      box(0, 0, CW, CH, '#FFF8E1', 0, 0); box(0, 520, CW, 60, '#8D5A3B', 0, 3);
      // the tank: glass walls (tinted shape), water, gravel
      box(46, 132, X2 - 22, 384, '#CFEFFF', 10, 6); box(58, 150, X2 - 46, 322, '#9ED8F7', 4, 0); box(58, 470, X2 - 46, 40, '#C9B79C', 4, 3);
      cx.strokeStyle = '#2F80C9'; cx.lineWidth = 3; cx.beginPath(); for (let x = 58; x <= X2 + 12; x += 4) cx.lineTo(x, 152 + 2 * Math.sin(x / 18 + cu.t * 2)); cx.stroke(); cx.lineWidth = 2; cx.strokeStyle = O;
      // a plant by the far wall (decoration)
      for (const [x, h] of [[X2 - 50, 160], [X2 - 26, 120]]) { cx.strokeStyle = '#52B788'; cx.lineWidth = 8; cx.beginPath(); cx.moveTo(x, 472); cx.quadraticCurveTo(x - 20, 472 - h / 2, x + 6, 472 - h); cx.stroke(); }
      cx.lineWidth = 2; cx.strokeStyle = O;
      // the heater: a glass tube with a metal coil inside, on the left wall of the tank
      box(84, 180, 42, 276, mix('#ADB5BD', '#FF8C42', (S.tankH - W) / 20), 18, 4); box(98, 160, 14, 24, '#495057', 4, 3);
      // The water moves only because of temperature differences: water touching the heater warms up and rises;
      // it spreads along the top, cools against the glass and the surface, and sinks again on the far side.
      // (warmer water is lighter: in a tank 30 cm deep, water just 1 °C warmer than the water around it rises at a few centimetres per
      //  second, sqrt(g·β·ΔT·L), so a small temperature difference is enough to drive a clear current)
      moveFluid(P.water, [70, 160, X2, 462], dt, { liquid: true, r: 12, buoy: 4, rise: 3, inside: (x, y) => !(x > 78 && x < 140 && y > 172), key: 'L' + S.tankL,
        heat: (x, y) => x < 162 && y > 172 ? [S.tankH, 0] : x > X2 - 34 || y < 176 ? [Sr, P.lossRate || 0] : null });
      // Each particle stands for 1/N of the tank's water. The heater's energy goes only into the particles touching it
      // (ΔT = P · t / (m · c)); the tank loses heat through the far glass and the open top.
      const Cp = SIM.tankC(S) / P.water.length, onHeater = P.water.filter(p => p._touch && p.x < 162 && p.y > 172), edge = P.water.filter(p => p._touch && (p.x > X2 - 34 || p.y < 176));
      // (the hot tube gives heat to the water touching it, h·A·(tube − water), shared between the particles touching it; a particle
      //  can't get hotter than the tube)
      if (onHeater.length) { const ha = SIM.HEATER_HA / onHeater.length;
        for (const p of onHeater) { const d = S.tankH - p.T; if (d > 0) p.T += d * Math.min(1, ha * DT_T / Cp); } }
      P.lossRate = SIM.tankUA(S) / (Math.max(1, edge.length) * Cp);
      // while this close-up is open, the tank's temperature is the average of its water particles: the heater's energy only spreads
      // through the tank as the convection current carries the warmed water around
      S.tank = P.water.reduce((a, p) => a + p.T, 0) / P.water.length; S.tankCU = 0.5;
      drawFluid(P.water, 11, true);     // (drawn a little smaller than the distance at which two particles touch, so they don't look piled up)
      solid(P.heater, () => S.tankH);
      // a fish swims slowly back and forth near the bottom, between the heater and the plant (at its normal pace; it stops when paused)
      const fc = (190 + X2 - 60) / 2, fa = Math.max(10, (X2 - 60 - 190) / 2);
      P.fph = (P.fph || 0) + 0.4 * cu.vdt; P.fishX = fc - fa * Math.cos(P.fph); const fy = 430 + 6 * Math.sin(P.fph * 2.2), dir = Math.sin(P.fph) >= 0 ? 1 : -1;
      cx.save(); cx.translate(P.fishX, fy);
      cx.fillStyle = '#FF8C42'; cx.lineWidth = 3; cx.beginPath(); cx.ellipse(0, 0, 22, 12, 0, 0, 6.283); cx.fill(); cx.stroke();
      cx.beginPath(); cx.moveTo(-20 * dir, 0); cx.lineTo(-36 * dir, -12); cx.lineTo(-36 * dir, 12); cx.closePath(); cx.fill(); cx.stroke();
      cx.fillStyle = O; cx.beginPath(); cx.arc(11 * dir, -3, 2.5, 0, 6.283); cx.fill();
      cx.restore(); cx.lineWidth = 2;
      pill(105, 120, STR.cl.tankHeater, 'glass'); pill(Math.max((70 + X2) / 2, 300), 120, STR.cl.water); pill((46 + X2 + 24) / 2, 548, STR.cl.tankGlass, 'glass'); pill(P.fishX, fy - 38, STR.cl.fish);
    },
    temps: () => [['tankHeater', S.tankH], ['waterNearHeater', avgT(cu.P.water, p => p.x < 230) ?? S.tank], ['waterFarSide', avgT(cu.P.water, p => p.x > cu.P.X2 - 130) ?? S.tank], ['waterAvg', S.tank], ['sunAir', S.air.sunroom]],
    // (the tank size is chosen before the heater goes on; once the timer is running only the heater can be switched)
    ctrl: () => (cu.started ? '' : `<h3>${STR.tankSizeTitle}</h3>` + segBtns('tankSize', SIM.TANK_SIZES.map(l => l + ' L'), SIM.TANK_SIZES.indexOf(S.tankL)))
      + `<h3>${STR.tankTitle}</h3>` + segBtns('tankheat', [STR.on, STR.off], S.tankHeat ? 0 : 1),
    startOn: ['tankheat'],
    // (the heater has no thermostat: the run is over when the water, on average, reaches 40 °C. The timer stops and only Reset is
    //  left; the heater stays on, so the water keeps getting hotter. A smaller tank gets there sooner)
    clockDone: () => S.tank >= SIM.TANK_END, endText: () => STR.ends.tank(SIM.TANK_END), doneText: () => STR.done.tank(SIM.TANK_END),
  },
  // ---- seedling heat mat: the mat warms the bottom of the soil; energy moves up through the soil one layer at a time (conduction)
  seedmat: {
    range: [15, 45],
    init: P => { P.mat = lat(120, 600, [492]); P.soil = lat(130, 590, range(350, 460, 22)); },     // (1.7 cm of soil: 6 rows of particles)
    frame: (P, dt) => {
      const Sr = S.air.sunroom, layer = p => chainAt(S.soil, (460 - p.y) / 110);
      box(0, 0, CW, CH, '#FFF8E1', 0, 0); box(0, 520, CW, 60, '#B5835A', 0, 3);
      box(104, 478, 512, 30, mix('#F28482', '#E63946', nT(S.matT)), 8);       // the heat mat
      box(112, 330, 496, 146, '#6B4226', 10, 4);                               // the tray of soil
      for (let i = 0; i < 6; i++) { const x = 160 + i * 80, h = 34 + 6 * Math.sin(i * 2.1), B = 154;     // (B: how far down the seedlings stand, onto the top of the shallower tray) cx.strokeStyle = '#2D6A4F'; cx.lineWidth = 6; cx.lineCap = 'round';
        cx.beginPath(); cx.moveTo(x, 182 + B); cx.lineTo(x, 182 + B - h); cx.moveTo(x, 172 + B - h * 0.6); cx.quadraticCurveTo(x - 24, 150 + B - h * 0.6, x - 30, 168 + B - h * 0.6); cx.moveTo(x, 168 + B - h * 0.6); cx.quadraticCurveTo(x + 24, 146 + B - h * 0.6, x + 30, 164 + B - h * 0.6); cx.stroke(); }
      cx.lineWidth = 2; cx.strokeStyle = O; cx.lineCap = 'butt';
      solid(P.mat, () => S.matT); solid(P.soil, layer);
      pill(360, 540, STR.cl.heatMat, 'plastic'); pill(610, 404, STR.cl.soil, 'soil'); pill(360, 250, STR.cl.seedlings);
    },
    temps: () => [['heatMat', S.matT], ['soilBottom', S.soil[0]], ['soilMid', S.soil[2]], ['soilTop', S.soil[SIM.SOIL_N - 1]], ['sunAir', S.air.sunroom]],
    ctrl: () => `<h3>${STR.matTitle}</h3>` + segBtns('matOn', SIM.MAT_T.slice(1).map(fmtT), S.matSet - 1),
    // (the run is over when the top of the soil, where the seeds are, reaches 25 °C: the timer stops and only Reset is left. On the
    //  25 °C setting it never gets there: the top keeps losing heat to the sunroom's air)
    clockDone: () => S.matSet > 0 && S.soil[SIM.SOIL_N - 1] >= SIM.SEED_T, endText: () => STR.ends.soil(SIM.SEED_T), doneText: () => STR.done.soil(SIM.SEED_T),
  },


  // ---- shower (conduction into the tiles + convection of steamy air)
  shower: {
    range: [15, 50],
    // the mirror fogging race: a cold mirror hangs on the far wall. Steamy air from the shower rises, spreads under the ceiling and
    // touches the mirror; where the glass is cooler than the air's dew point, the water vapour turns back into tiny droplets on it (fog).
    // Hotter water gives off much more vapour, so the mirror fogs sooner. The run ends when the mirror is fully fogged.
    init: P => { P.tiles = lat(590, 700, range(60, 520, 22)); P.air = fluid(70, [70, 60, 560, 520], S.air.bathroom); P.drops = [];
      P.mirror = []; MIRROR_Y.forEach((y, r) => { for (const x of [24, 44]) P.mirror.push({ x, y, r, p1: R6(), p2: R6() }); });
      P.mT = MIRROR_Y.map(() => S.air.bathroom); P.fog = MIRROR_Y.map(() => 0); },
    frame: (P, dt) => {
      const B = S.air.bathroom, ws = [B, ...SIM.SHOWER_T][S.shower], n = MIRROR_Y.length;
      box(0, 0, CW, CH, '#CFEFF5', 0, 0); box(576, 40, 144, 500, '#BFE7EF', 0, 3); box(0, 530, CW, 50, '#9BD2DE', 0, 3);
      box(380, 30, 110, 28, '#B8C0CC', 10); box(470, 0, 14, 40, '#B8C0CC', 0, 3);
      box(6, MIRROR_Y[0] - 16, 58, MIRROR_Y[n - 1] - MIRROR_Y[0] + 32, '#8FC1D9', 6, 4);     // the mirror's glass (a darker blue, so the white fog shows up on it)
      if (S.shower && Math.random() < dt * 14) P.drops.push({ x: rnd(390, 480), y: 64, vx: rnd(60, 110), vy: 160 });
      P.drops = P.drops.filter(d => { d.x += d.vx * dt; d.y += d.vy * dt; if (d.x > 572) { d.x = 572; d.vx = 0; d.vy = 200; } return d.y < 525; });
      // air in the hot spray warms up and picks up water vapour: hotter water gives off much more of it (its vapour pressure is about
      // 8.2, 10.1 and 12.3 kPa at 42, 46 and 50 °C, against about 1 kPa in the room's air)
      const vap = [0, 0.64, 0.81, 1][S.shower];
      for (const p of P.air) {
        if (S.shower && p.x > 380 && p.y > 70 && Math.random() < dt) { p.steam = true; p.vap = vap; }     // (how much vapour it carries)
        if (p.steam && !S.shower && Math.random() < dt * 0.08) p.steam = false;       // the vapour slowly turns back into tiny droplets
      }
      // (warm, steamy air is lighter, so it rises strongly and gathers in a layer under the ceiling; the air cools again only where it
      //  touches the cooler floor or the wall below the mirror, then sinks back toward the spray)
      moveFluid(P.air, [70, 60, 560, 520], dt, { buoy: 0.22, rise: 2.6,
        heat: (x, y) => S.shower && P.drops.some(d => Math.abs(d.x - x) < 16 && Math.abs(d.y - y) < 16) ? [ws - 3, R_HOT, true] : x > 548 && S.shower ? [ws - 3, R_GAS] : y > 500 || (x < 84 && y > MIRROR_Y[n - 1] + 12) ? [B, R_EDGE] : null });     // air warms only where it touches a hot drop or the wet tiles
      // the air touching the mirror: the glass and the air swap heat. Water vapour spreads through the whole bathroom quickly, so how
      // much of it reaches the glass follows the room's humidity (the vapour the steamy air carries, averaged over all the air and over
      // the last few seconds). Where the glass is below the dew point of the air touching it (about 1 °C under the air's temperature:
      // the steamy air is nearly saturated), vapour turns back into tiny droplets on it (fog), and condensing warms the glass a little.
      if (dt) { let hs = 0; for (const p of P.air) if (p.steam) hs += p.vap ?? 1;
        P.hum = (P.hum || 0) + (hs / P.air.length - (P.hum || 0)) * Math.min(1, dt / 15);
        P.rowT ??= MIRROR_Y.map(() => B);
        for (const p of P.air) { if (p.x > 84 || p.y > MIRROR_Y[n - 1] + 12) continue;     // (the top of the glass reaches up to the ceiling's layer of air)
          const r = clamp(Math.round((p.y - MIRROR_Y[0]) / 22), 0, n - 1), d = p.T - P.mT[r];
          p.T -= d * Math.min(1, R_GAS * dt); P.mT[r] += d * Math.min(1, 0.06 * dt); p._touch = true;
        }
        for (let r = 0; r < n; r++) { let sT = 0, c = 0; for (const p of P.air) if (Math.abs(p.y - MIRROR_Y[r]) < 33) { sT += p.T; c++; }     // (the air beside each strip of glass: the room's air at that height,
          if (c) P.rowT[r] += (sT / c - P.rowT[r]) * Math.min(1, dt / 10); }                                                                  //  over the last few seconds)
        for (let r = 0; r < n; r++) { if (P.mT[r] < P.rowT[r] - 1 && P.hum > 0.02) { P.fog[r] = Math.min(1, P.fog[r] + FOG_RATE * P.hum * dt); P.mT[r] += 0.15 * P.hum * dt; }
          P.mT[r] += (B - P.mT[r]) * Math.min(1, 0.004 * dt); }     // (the glass slowly gives heat to the cool wall behind it)
      }
      drawFluid(P.air);
      solid(P.tiles, p => chainAt(S.tilesC, (p.x - 590) / 110 * 0.4 + Math.max(0, 280 - p.y) / 220 * 0.85));     // the spray lands from about 280 px down and runs down the tiles
      solid(P.mirror, p => P.mT[p.r]);
      // the fog: a white haze of tiny droplets over each part of the glass, thicker as more vapour has condensed there
      for (let r = 0; r < n; r++) if (P.fog[r] > 0.01) { cx.fillStyle = `rgba(250,252,253,${0.8 * P.fog[r]})`; cx.fillRect(8, MIRROR_Y[r] - 11, 54, 22);
        cx.fillStyle = `rgba(160,190,200,${0.8 * P.fog[r]})`; for (let k = 0; k < 4; k++) { cx.beginPath(); cx.arc(14 + ((r * 37 + k * 13) % 44), MIRROR_Y[r] - 7 + ((r * 11 + k * 7) % 14), 2, 0, 6.283); cx.fill(); } }
      for (const d of P.drops) dot(d.x, d.y, ws, 7);
      pill(435, 90, STR.cl.showerHead); pill(645, 32, STR.cl.tiles, 'ceramic'); if (S.shower) pill(440, 300, STR.cl.water); pill(220, 90, S.steam > 0.2 ? STR.cl.steamyAir : STR.cl.air);     // (the Water label is on the falling drops)
      pill(70, MIRROR_Y[n - 1] + 52, STR.cl.mirror, 'glass'); pill(70, MIRROR_Y[n - 1] + 98, STR.fogged(Math.round(100 * mirrorFog(P))));
    },
    temps: () => [['showerWater', S.shower ? SIM.SHOWER_T[S.shower - 1] : S.air.bathroom, S.shower ? null : STR.off], ['ceilingAir', avgT(cu.P.air, p => p.y < 200) ?? S.air.bathroom], ['mirror', cu.P.mT ? cu.P.mT.reduce((a, v) => a + v, 0) / cu.P.mT.length : S.air.bathroom], ['bathAir', S.air.bathroom]],
    ctrl: () => `<h3>${STR.showerTitle}</h3>` + segBtns('shower', [STR.off, ...SIM.SHOWER_T.map(t => t + ' °C')], S.shower),
    // (the run is over when the whole mirror is fogged: the timer stops and only Reset is left; the shower keeps running)
    clockDone: () => mirrorFog(cu.P) >= 0.995, endText: () => STR.ends.mirror, doneText: () => STR.done.mirror,
  },
  // ---- ceiling heat lamp: a dark towel and a white towel hang the same distance from the bulb (radiation; colour changes how much is absorbed)
  heatlamp: {
    range: [15, 40],
    init: P => { P.bulb = lat(330, 390, [64, 86]); P.towelD = lat(160, 240, range(200, 400, 22)); P.towelW = lat(480, 560, range(200, 400, 22)); },     // (no air particles: radiation passes straight through the air)
    frame: (P, dt) => {
      const B = S.air.bathroom, st = S.heatLamp ? 1 : 0, H = SIM.POS.heatlamp;
      box(0, 0, CW, CH, '#CFEFF5', 0, 0); box(0, -4, CW, 40, '#E8F4F8', 0, 3); box(0, 534, CW, 50, '#9BD2DE', 0, 3);
      cx.fillStyle = `rgba(255,183,3,${0.25 * nT(S.bulbB)})`; cx.beginPath(); cx.arc(360, 75, 70, 0, 6.283); cx.fill();
      box(310, 40, 100, 70, 'rgba(255,255,255,.6)', 30, 3);
      box(124, 170, 152, 16, '#B8C0CC', 6, 3); box(444, 170, 152, 16, '#B8C0CC', 6, 3);
      box(144, 186, 112, 236, '#264653', 14); box(464, 186, 112, 236, '#FFFFFF', 14);
      if (st) { wave(336, 108, 236, 200, 1); wave(330, 100, 236, 290, 1); wave(384, 108, 484, 200, 1); wave(390, 100, 484, 290, 1); wave(578, 250, 680, 180, 0.7); }
      solid(P.bulb, () => S.bulbB); solid(P.towelD, p => radT(p, H.src, H.towelD, S.towelD, B)); solid(P.towelW, p => radT(p, H.src, H.towelW, S.towelW, B));
      pill(360, 132, STR.cl.lampBulb); pill(200, 456, STR.cl.darkTowel, 'cloth'); pill(520, 456, STR.cl.whiteTowel, 'cloth');
      if (st) pill(640, 150, STR.cl.bounce);
    },
    temps: () => [['lampBulb', S.bulbB], ['darkTowel', S.towelD], ['whiteTowel', S.towelW], ['bathAir', S.air.bathroom]],
    ctrl: () => `<h3>${STR.lampTitle}</h3>` + segBtns('heatlamp', [STR.on, STR.off], S.heatLamp ? 0 : 1),
    // (like the cushions: the run lasts 5 minutes, then the lamp switches off by itself, the timer stops and only Reset is left)
    clockDone: () => { if (cu.time < CUSH_RUN) return false; cu.time = CUSH_RUN; S.heatLamp = false; return true; }, endText: () => STR.ends.lamp, doneText: () => STR.done.lamp,
  },
  // ---- sink faucet (conduction between water and the basin, both directions)
  sink: {
    range: [0, 50],
    // thermal equilibrium: the plug is in. Students choose cold, warm or hot water; the tap fills the basin with 1.5 litres and turns
    // itself off. Then the still water and the ceramic under it swap energy, from the warmer to the cooler, until they are at the same
    // temperature: that is the end of the run.
    init: P => {
      // bottom row (path length from the drain = |x - 360|), then up each side (210 + height climbed)
      P.basin = [...lat(150, 570, [452, 474]), ...lat(130, 152, range(320, 430, 22)), ...lat(568, 590, range(320, 430, 22))]
        .map(p => ({ ...p, f: clamp((p.y > 440 ? Math.abs(p.x - 360) : 210 + (452 - p.y)) / 342, 0, 1), under: p.y > 465 || p.x < 141 || p.x > 579 }));
      P.w = []; P.made = 0; P.full = false;
    },
    frame: (P, dt) => {
      const B = S.air.bathroom, ft = SIM.TAP_T[S.faucet], nb = SIM.CH_N - 1, [X0, X1, YF] = SINK_IN;
      box(0, 0, CW, CH, '#CFEFF5', 0, 0); box(116, 306, 490, 186, '#FFFFFF', 30); box(250, 40, 170, 30, '#B8C0CC', 12); box(370, 70, 30, 50, '#B8C0CC', 8);
      // the tap runs until 60 particles of water (1.5 litres) have come out, then turns itself off
      if (S.faucet > 0 && !P.full && Math.random() < dt * 4) { P.w.push({ x: 385 + rnd(-3, 3), y: 125, vx: rnd(-10, 10), vy: 160, T: ft, ph: R6() * 6 }); if (++P.made >= SINK_N) P.full = true; }
      // the water falls, lands, and spreads out over the bottom: gravity pulls each particle down, particles that overlap push each
      // other apart, and the bottom and sides of the basin stop them (small steps, so it stays steady even with Speed up)
      for (let k = 0, m = Math.ceil(dt / 0.008); k < m; k++) { const h = dt / m;
        // (a liquid flows: the particles slip past each other with only a little drag and keep jostling, so a heap slumps and levels out)
        // (and the water's own weight pushes it from where it is deeper toward where it is shallower, so its surface ends up flat)
        const col = new Array(22).fill(0), ci = p => clamp(Math.floor((p.x - X0 + 9.5) / 19), 0, 21); for (const p of P.w) if (p.y > 300) col[ci(p)]++;
        for (const p of P.w) { const i = ci(p); p.vy += 900 * h; p.vx += 260 * ((col[i - 1] ?? col[i]) - (col[i + 1] ?? col[i])) * h;
          p.vx *= Math.max(0, 1 - 1.5 * h); p.vy *= Math.max(0, 1 - 1.5 * h); p.vx += 60 * Math.sqrt(h) * gauss(); }
        for (let pass = 0; pass < 3; pass++) for (let a = 0; a < P.w.length; a++) for (let c = a + 1; c < P.w.length; c++) { const A = P.w[a], C = P.w[c], dx = C.x - A.x, dy = C.y - A.y;
          if (Math.abs(dx) > 18 || Math.abs(dy) > 18) continue; const d = Math.hypot(dx, dy) || 0.01; if (d >= 18) continue;
          const push = (18 - d) / d * 0.5, ux = dx * push, uy = dy * push; A.x -= ux; A.y -= uy; C.x += ux; C.y += uy;
          if (pass) continue; const rv = ((C.vx - A.vx) * dx + (C.vy - A.vy) * dy) / d; if (rv < 0) { const j = rv / d * 0.5; A.vx += j * dx; A.vy += j * dy; C.vx -= j * dx; C.vy -= j * dy; } }
        for (const p of P.w) { p.x += p.vx * h; p.y += p.vy * h;
          if (p.y > YF) { p.y = YF; if (p.vy > 0) p.vy *= -0.2; p.vx += (p.x < 360 ? -1 : 1) * 20 * h; }     // (landing water runs outward over the bottom)
          if (p.x < X0) { p.x = X0; p.vx = Math.abs(p.vx) * 0.3; } if (p.x > X1) { p.x = X1; p.vx = -Math.abs(p.vx) * 0.3; } } }
      if (dt && P.w.length) {
        // the water touching the ceramic swaps energy with it (still water on the basin: h ≈ 110 W/m²·K; one particle covers about 19 px
        // of a 43 px strip); the energy one gains the other loses. Neighbouring water particles share energy (the water mixes a little),
        // and the water's top surface loses a little heat to the room's air.
        const src = [], Cp = SIM.SINK_L * 4186 / SINK_N, g = 110 * 0.04 * 0.3 * 19 / 43, top = Math.min(...P.w.map(p => p.y));
        for (const p of P.w) { const floor = p.y >= YF - 1, side = p.x <= X0 + 1 || p.x >= X1 - 1;
          if (floor || side) { const st = Math.round(clamp(floor ? Math.abs(p.x - 360) / 342 : (210 + 452 - p.y) / 342, 0, 1) * nb), Tb = S.basinC[st];
            src.push([st, g, p.T]); p.T += (Tb - p.T) * Math.min(1, g * dt / Cp); p._touch = true; }
          if (P.full && p.y < top + 8) p.T += (B - p.T) * Math.min(1, 0.25 * dt / Cp); }
        for (let a = 0; a < P.w.length; a++) for (let c = a + 1; c < P.w.length; c++) { const A = P.w[a], C = P.w[c];
          if (Math.abs(A.x - C.x) < 21 && Math.abs(A.y - C.y) < 21 && Math.hypot(A.x - C.x, A.y - C.y) < 21) { const d = (C.T - A.T) * Math.min(0.5, 0.15 * dt); A.T += d; C.T -= d; A._touch = C._touch = true; } }
        S.basinSrc = src; S.basinCU = 0.5;
      }
      // the water: a pale-blue glow around each water particle marks it as water, apart from the white ceramic of the sink
      for (const p of P.w) waterHalo(p.x, p.y);
      drawFluid(P.w, 8.5, true);
      solid(P.basin, p => { const T = chainAt(S.basinC, p.f); return p.under ? B + (T - B) * 0.8 : T; });
      box(338, 440, 44, 12, '#495057', 5, 3);     // the plug in the drain
      pill(335, 24, STR.cl.faucet, 'metal'); pill(510, 520, STR.cl.basin, 'ceramic'); pill(330, 520, STR.cl.plug, 'rubber'); if (P.w.length) pill(560, 290, STR.cl.tapWater);
    },
    temps: () => [['sinkWater', sinkWater() ?? S.tapT], ['basinUnder', sinkWet()], ['basinRim', S.basinC[S.basinC.length - 1]]],
    ctrl: () => `<h3>${STR.faucetTitle}</h3>` + segBtns('faucet', STR.faucetLv.slice(1), S.faucet - 1),
    // (the run is over when the basin is full, the water has settled, and the water and the ceramic under it are within 1 °C of each other)
    clockDone: () => cu.P.full && cu.P.w.every(p => p.y > 360) && Math.abs(sinkWater() - sinkWet()) < 1, endText: () => STR.ends.sink, doneText: () => STR.done.sink,
  },

  // ---- a mug of hot chocolate on the nightstand (conduction through the mug's wall)
  // Students choose how hot the drink is when it is poured (60, 75 or 90 °C). Heat conducts from the drink into the ceramic wall, through
  // it, and out into the handle, the nightstand and the air touching the outside. After 10 minutes everything pauses and students measure
  // how hot the outside of the mug has become.
  mug: {
    range: [15, 95],
    init: P => {
      // the mug's wall, 2 particles thick, its base, and a D-shaped handle on the right; the nightstand's top under it (wood)
      const wall = []; for (const y of range(206, 436, 22)) for (const [x, o] of [[252, 1], [272, 0], [448, 0], [468, 1]]) wall.push({ x, y, out: o, m: 'c' });
      for (const x of range(252, 470, 22)) { wall.push({ x, y: 450, out: 0, m: 'c' }); wall.push({ x, y: 472, out: 1, m: 'c' }); }
      for (let k = 0; k <= 11; k++) { const a = -Math.PI / 2 + k * Math.PI / 11; wall.push({ x: 488 + 62 * Math.cos(a), y: 330 + 74 * Math.sin(a), out: 1, m: 'c', handle: true }); }
      for (const y of [494, 516]) for (const x of range(120, 612, 22)) wall.push({ x, y, out: y === 494 ? 1 : 0, m: 'w' });     // (lined up under the mug's base, so the two touch)
      P.sol = wall.map(q => ({ ...q, T: S.air.bedroom, p1: R6(), p2: R6() }));
      // which solid particles touch which (for conduction between them): ceramic to ceramic, wood to wood, and the mug's base onto the wood
      P.nb = P.sol.map((a, i) => P.sol.map((b, k) => k > i && Math.hypot(a.x - b.x, a.y - b.y) < 24 ? k : -1).filter(k => k >= 0));
      P.drink = [];
    },
    frame: (P, dt) => {
      const D = S.air.bedroom;
      box(0, 0, CW, CH, '#DCEBFA', 0, 0); box(96, 482, 528, 50, '#A0673F', 8, 3); box(120, 532, 480, 40, '#8D5A3B', 0, 3);     // the nightstand
      box(240, 194, 240, 290, '#F4F1DE', 26, 4);     // the mug (its particles are drawn on top)
      // the handle: a band of ceramic joined to the side of the mug (its particles are drawn on top)
      cx.lineCap = 'round'; for (const [w, c] of [[34, O], [28, '#F4F1DE']]) { cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); cx.ellipse(488, 330, 62, 74, 0, -Math.PI / 2, Math.PI / 2); cx.stroke(); }
      cx.lineCap = 'butt'; cx.lineWidth = 2; cx.strokeStyle = O;
      // the drink moves a little: drink cooled at the wall or at the surface sinks, and warmer drink rises (convection inside the mug)
      if (P.drink.length) moveFluid(P.drink, [292, 252, 428, 431], dt, { liquid: true, r: 9.5, buoy: 0.3, rise: 0.8, heat: () => null });
      // (the swaps of energy come after the particles have moved, so each one is marked as touching in the frame it happens)
      if (dt) {
        // conduction inside the solids: each particle shares energy with the ones it touches (ceramic faster than wood; the mug's base
        // rests on the nightstand, so heat also flows from the base into the wood)
        for (let i = 0; i < P.sol.length; i++) { const a = P.sol[i]; for (const k of P.nb[i]) { const b = P.sol[k], r = a.m === 'w' || b.m === 'w' ? MUG_K.wood : MUG_K.ceramic;
          const d = (b.T - a.T) * Math.min(0.5, r * dt); a.T += d; b.T -= d; } }
        // the drink touching the inner wall and base: the drink particle holds about 4 times the energy of a ceramic one
        for (const p of P.drink) for (const q of P.sol) { if (q.out || q.m !== 'c' || Math.abs(p.x - q.x) > 22 || Math.abs(p.y - q.y) > 22 || Math.hypot(p.x - q.x, p.y - q.y) > 22) continue;
          const d = (q.T - p.T) * Math.min(0.5, MUG_K.drink * dt); p.T += d; q.T -= d * 3.7; p._touch = true; }
        // the drink's particles share energy with their neighbours (it keeps itself well mixed: only a few degrees between top and bottom)
        for (let a = 0; a < P.drink.length; a++) for (let c = a + 1; c < P.drink.length; c++) { const A = P.drink[a], C = P.drink[c];
          if (Math.abs(A.x - C.x) > 22 || Math.abs(A.y - C.y) > 22 || Math.hypot(A.x - C.x, A.y - C.y) > 22) continue;
          const d = (C.T - A.T) * Math.min(0.5, MUG_K.mixD * dt); A.T += d; C.T -= d; A._touch = C._touch = true; }
        // the room's air (not drawn) takes heat from the outside of the mug, the handle and the top of the nightstand; the drink's surface
        // loses even more, mostly by evaporation (the steam you see over a hot drink), and faster the hotter it is
        for (const q of P.sol) if (q.out && !(q.m === 'c' && q.y === 472)) q.T += (D - q.T) * Math.min(1, (q.m === 'w' ? MUG_K.loss * 0.5 : MUG_K.loss) * dt);
        if (P.drink.length) { const top = Math.min(...P.drink.map(p => p.y));
          for (const p of P.drink) if (p.y < top + 14) { p.T += (D - p.T) * Math.min(1, MUG_K.evap * (1 + (p.T - D) / 40) * dt); p._touch = true; } }
      }
      for (const p of P.drink) waterHalo(p.x, p.y);
      drawFluid(P.drink, 8.5, true);
      solid(P.sol, q => q.T);
      // (the outside of the mug and the drink, for the thermometer list and the house view)
      const outs = P.sol.filter(q => q.out && q.m === 'c' && !q.handle);
      S.mugOut = outs.reduce((a, q) => a + q.T, 0) / outs.length; if (P.drink.length) S.mugDrink = P.drink.reduce((a, p) => a + p.T, 0) / P.drink.length; S.mugCU = 0.5;
      pill(360, 170, STR.cl.mug, 'ceramic'); pill(610, 330, STR.cl.handle, 'ceramic'); pill(360, 560, STR.cl.nightstand, 'wood');
      if (P.drink.length) pill(360, 300, STR.cl.cocoa);
    },
    temps: () => [['cocoa', S.mugDrink, S.mug ? null : STR.empty], ['mugOut', S.mugOut], ['handle', avgT(cu.P.sol, q => q.handle) ?? S.mugOut], ['nightstand', avgT(cu.P.sol, q => q.m === 'w' && q.y === 494 && q.x > 240 && q.x < 480) ?? S.air.bedroom]],
    ctrl: () => `<h3>${STR.mugTitle}</h3>` + segBtns('mug', SIM.MUG_T.map(t => t + ' °C'), S.mug - 1),
    // (the run lasts 10 minutes: then everything pauses and students measure the outside of the mug)
    clockDone: () => { if (cu.time < SIM.MUG_RUN) return false; cu.time = SIM.MUG_RUN; return true; }, endText: () => STR.ends.mug, doneText: () => STR.done.mug,
  },

  // ---- baseboard heater under the window (convection loop that blocks the cold draft)
  baseboard: {
    range: [-10, 35],
    // where should a heater go? Students choose one of two places for the same baseboard heater: under the window, or on the far wall. Choosing one switches it on (High) and starts the timer; after 10 minutes everything pauses and
    // students measure the air near the floor by the window, where the cold draft from the glass collects.
    init: P => { P.glass = lat(40, 62, range(70, 300, 22)); P.air = fluid(84, [80, 40, 700, 498], S.air.bedroom); P.h = []; },
    frame: (P, dt) => {
      const D = S.air.bedroom, on = S.heater > 0, G = S.bbPos >= 0 ? BB_POS[S.bbPos] : null;
      if (G && !P.h.length) P.h = lat(G.e[0] + 8, G.e[1] - 8, [431, 453]);     // (the heating element's particles, once the heater is placed)
      // each bit of glass is warmed only by the air particles touching its inside face and cooled by the outdoor air touching its outside face
      // (a double-pane window: its inside face stays well below room temperature on a cold day, but above freezing)
      for (const q of P.glass) { q.gT ??= D * 0.55 + S.outside * 0.45; let e = 0;
        for (const p of P.air) if (p.x < 92 && Math.abs(p.y - q.y) < 14) e += (p.T - q.gT) * 0.006;
        q.gT += (e + BB_GLASS * (S.outside - q.gT)) * Math.min(1, DT_T); }
      const glassAt = y => { let best = P.glass[0]; for (const q of P.glass) if (Math.abs(q.y - y) < Math.abs(best.y - y)) best = q; return best.gT; };
      box(0, 0, CW, CH, '#DCEBFA', 0, 0); box(0, 50, 34, 270, '#A9D6F5', 0, 0); box(0, 510, CW, 70, '#C9A27E', 0, 3);
      if (G) { box(G.c[0], 330, G.c[1] - G.c[0], 178, '#F1F3F5', 0, 3); box(G.e[0], 418, G.e[1] - G.e[0], 48, '#ADB5BD', 8, 3); }     // inside the heater's cover; the element with its fins
      // The heater is a metal cover with a gap at the bottom and slots at the top. Cool air from the floor flows in at the bottom, is warmed
      // by touching the hot element, rises up the channel and flows out of the top: that warm air is what heats the room. It rises, spreads
      // under the ceiling, and cools wherever it meets something colder, above all the window. Air cooled by the glass is heavier and slides
      // down it to the floor: a cold draft. A heater right under the window sends its warm air straight up the glass and stops the draft.
      // (inside the cover, the column of warm air is lighter than the room air beside it, so it is pushed up and out of the top like smoke
      //  up a chimney, about half a metre per second)
      moveFluid(P.air, [80, 40, 700, 498], dt, { inside: (x, y) => bbIn(G, x, y), jetFade: 1.0, key: 'bb' + S.bbPos, rise: BB_RISE, buoy: 0.25,
        jet: (x, y, p) => G && x > G.c[0] + 4 && x < G.c[1] - 4 && y > 330 && p.T > D + 3 ? [rnd(-8, 8), -BB_JET] : null,
        heat: (x, y) => G && x > G.e[0] - 14 && x < G.e[1] + 14 && y > 402 && y < 482 ? [on ? D + (S.heaterT - D) * 0.85 : S.heaterT, on ? R_HOT : R_GAS]
          : x < 92 && y < 312 ? [glassAt(y), R_GAS] : y < 58 || (y > 488 && !(G && x > G.c[0] && x < G.c[1])) ? [D, R_EDGE * BB_ROOM] : null });     // (the ceiling and floor take a little heat from the air)
      drawFluid(P.air);
      if (G) { for (const [a, b] of G.p) box(a, 330, b - a, 118, '#FFFFFF', 6, 3);     // the cover's front (air gets in under it)
        cx.lineWidth = 3; for (let x = G.c[0] + 10; x < G.c[1] - 8; x += 18) { cx.beginPath(); cx.moveTo(x, 324); cx.lineTo(x + 8, 324); cx.stroke(); } cx.lineWidth = 2;   // slots at the top
        solid(P.h, () => S.heaterT); pill(Math.max(260, (G.c[0] + G.c[1]) / 2), 290, STR.cl.bbHeater, 'metal'); }
      box(30, 58, 44, 254, '#BDE0FE', 8, 4); solid(P.glass, q => q.gT);
      // a pair of slippers on the floor near the window, where a person's feet would be
      box(238, 494, 34, 14, '#E76F51', 7, 3); box(276, 494, 34, 14, '#E76F51', 7, 3); pill(274, 540, STR.cl.slippers);
      pill(160, 170, STR.cl.winGlass, 'glass'); pill(380, 60, STR.cl.roomAir); pill(70, 24, STR.cl.outside);
    },
    temps: () => [['heater', S.heaterT], ['ceilingAir', avgT(cu.P.air, p => p.y < 160) ?? S.air.bedroom], ['glass', cu.P.glass && cu.P.glass[0].gT != null ? cu.P.glass.reduce((a, q) => a + q.gT, 0) / cu.P.glass.length : S.air.bedroom * 0.55 + S.outside * 0.45], ['floorWindow', avgT(cu.P.air, p => p.x > 225 && p.x < 325 && p.y > 430) ?? S.air.bedroom]],
    ctrl: () => `<h3>${STR.bbPosTitle}</h3>` + segBtns('bbPos', STR.bbPosLv, S.bbPos),
    // (the run lasts 8 minutes: then everything pauses and students measure the air at the slippers, near the floor by the window)
    clockDone: () => { if (cu.time < BB_RUN) return false; cu.time = BB_RUN; return true; }, endText: () => STR.ends.bb, doneText: () => STR.done.bb,
  },

  // ---- hanging lamp over the bed: a dark pillowcase and a light one side by side, the same distance from the bulb (radiation; colour changes how much is absorbed)
  lamp: {
    range: [15, 30],
    init: P => { P.wire = lat(338, 382, [178, 200]);     // (the bulb hangs 25 cm above the pillowcases)
      P.pilD = lat(186, 324, [312, 334, 356]); P.pilL = lat(396, 534, [312, 334, 356]); },
    frame: (P, dt) => {
      const D = S.air.bedroom, st = S.bedLamp ? 1 : 0, LP = SIM.POS.lamp;
      box(0, 0, CW, CH, '#DCEBFA', 0, 0); box(0, 520, CW, 60, '#B5835A', 0, 3);
      box(120, 196, 480, 130, '#8D5A3B', 18);                                                          // headboard
      box(96, 374, 528, 70, '#FFFFFF', 14); box(86, 444, 548, 76, '#9B5DE5', 12);                        // mattress and blanket
      cx.lineWidth = 4; cx.beginPath(); cx.moveTo(360, -4); cx.lineTo(360, 130); cx.stroke();                      // the lamp's cord
      cx.fillStyle = `rgba(255,210,63,${0.35 * nT(S.bulbD)})`; cx.beginPath(); cx.arc(360, 189, 44, 0, 6.283); cx.fill(); cx.stroke();
      cx.fillStyle = '#FFE8A3'; cx.beginPath(); cx.moveTo(306, 174); cx.lineTo(330, 130); cx.lineTo(390, 130); cx.lineTo(414, 174); cx.closePath(); cx.fill(); cx.stroke(); cx.lineWidth = 2;
      cx.save(); cx.setLineDash([10, 10]); cx.strokeStyle = 'rgba(255,255,255,.85)'; cx.lineWidth = 4; cx.beginPath();      // two equal dashed lines: bulb to each pillow
      for (const p of [LP.pilD, LP.pilL]) { const at = y => [LP.src[0] + (p[0] - LP.src[0]) * (y - LP.src[1]) / (p[1] - LP.src[1]), y]; cx.moveTo(...at(238)); cx.lineTo(...at(296)); } cx.stroke(); cx.restore();
      box(170, 296, 170, 78, '#3D405B', 22); box(380, 296, 170, 78, '#F1FAEE', 22);                     // the two pillowcases
      if (st) { wave(338, 218, 262, 294, 1); wave(352, 222, 312, 294, 1); wave(382, 218, 458, 294, 1); wave(368, 222, 408, 294, 1); wave(520, 296, 640, 220, 0.6); }
      solid(P.wire, () => S.bulbD); solid(P.pilD, p => radT(p, LP.src, LP.pilD, S.pilD, D)); solid(P.pilL, p => radT(p, LP.src, LP.pilL, S.pilL, D));
      pill(520, 110, STR.cl.bulbWire, 'metal'); pill(255, 400, STR.cl.darkPillow, 'cloth'); pill(465, 400, STR.cl.lightPillow, 'cloth'); pill(360, 266, STR.cl.sameDist);
    },
    temps: () => [['bulbWire', S.bulbD], ['darkPillow', S.pilD], ['lightPillow', S.pilL], ['bedAir', S.air.bedroom]],
    ctrl: () => `<h3>${STR.bedLampTitle}</h3>` + segBtns('bedlamp', [STR.on, STR.off], S.bedLamp ? 0 : 1),
    // (like the heat lamp: the run lasts 5 minutes, then the lamp switches off by itself and everything pauses for readings)
    clockDone: () => { if (cu.time < CUSH_RUN) return false; cu.time = CUSH_RUN; S.bedLamp = false; return true; }, endText: () => STR.ends.lamp, doneText: () => STR.done.lamp,
  },

});
// ---------------------------------------------------------------- FRONT ENTRANCE close-ups
const fmtT = v => (v < 0 ? '−' + Math.abs(v) : v) + ' °C';
const outsideCtrl = () => `<h3>${STR.outTitle}</h3><div class="row"><div class="seg"><button data-act="out" data-v="-5">${STR.colder}</button></div><div class="big" dir="ltr">${fmtT(S.outside)}</div><div class="seg"><button data-act="out" data-v="5">${STR.warmer}</button></div></div>`;
function outsideBg(x0, groundY) {
  box(x0, 0, CW - x0, CH, '#A9D6F5', 0, 0);
  box(x0, groundY, CW - x0, CH - groundY, S.outside <= 2 ? '#F4F8FB' : '#8AC926', 0, 3);
}
Object.assign(SCENES, {
  // ---- front door (convection: cold dense air slides in low, warm air escapes high)
  door: {
    // (white sits at 4 °C, so the hallway's air (18 °C at the start) shows orange and the outside air (−10 °C) blue; the scale reaches a
    //  little past both, so neither end is at its darkest)
    range: [-20, 26], white: 4,
    init: P => {
      P.air = fluid(64, [20, 30, 700, 500], S.air.entrance);
      for (const p of P.air) { p.out = p.x > 414; p.T = p.out ? S.outside : S.air.entrance; if (Math.abs(p.x - 414) < 30) p.x = p.out ? 450 : 378; }
      P.door = lat(403, 425, range(132, 500, 22));
    },
    frame: (P, dt) => {
      // (the door closes by itself once it has been open for the time the student chose)
      if (S.door && S.doorFor >= 0 && cu.time >= DOOR_T[S.doorFor]) S.door = false;
      const E = S.air.entrance, Oa = S.outside, open = S.door;
      const d = E - Oa, k = open ? clamp(Math.abs(d) / 20, 0.15, 1.3) : 0, sg = d >= 0 ? 1 : -1;
      box(0, 0, CW, CH, '#E6DDF7', 0, 0); outsideBg(436, 512); box(0, 512, 436, 60, '#BFA88A', 0, 3);
      box(392, -4, 44, 120, '#F2E8CF', 0, 3);
      if (!open) box(394, 116, 40, 396, '#8D5A3B', 4, 3);
      else { cx.fillStyle = '#8D5A3B'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(436, 116); cx.lineTo(500, 96); cx.lineTo(500, 536); cx.lineTo(436, 512); cx.closePath(); cx.fill(); cx.stroke(); cx.lineWidth = 2; }
      // No pushing here: the air moves only because of temperature differences.
      // Cold outside air is denser, so it flows in low through the doorway while warmer inside air flows out high.
      // Inside, the cold air spreads along the floor, mixes with the room air and is warmed by the house, so it rises again.
      // Particles keep moving randomly, so the gas always fills the whole hallway.
      const doorIn = E + (Oa - E) * 0.35;
      moveFluid(P.air, [20, 30, 700, 500], dt, { key: open ? 'open' : 'shut', rise: 1.5,
        inside: (x, y) => !(x > 386 && x < 444 && (y < 128 || !open)),
        heat: (x, y) => x > 444 ? [Oa, R_EDGE] : !open && x > 370 ? [doorIn, R_GAS] : [E, R_GAS] });     // edges of the picture: the outdoors / the rest of the house
      drawFluid(P.air);
      // a thermometer on the hallway wall shows the hallway's air temperature, as a wall thermostat would
      wallThermo(150, 150, E);
      if (!open) solid(P.door, p => E + (Oa - E) * (p.x - 403) / 22 * 0.6 + (Oa - E) * 0.2);
      pill(200, 40, STR.cl.insideAir); pill(580, 40, STR.cl.outsideAir); pill(414, 146, open ? STR.cl.doorOpen : STR.cl.door, open ? null : 'wood'); pill(414, 22, STR.cl.wallTop);
    },
    temps: () => [['hallAir', S.air.entrance], ['doorFloor', avgT(cu.P.air, p => p.x < 390 && p.y > 380) ?? S.air.entrance],
      ['doorTop', avgT(cu.P.air, p => p.x < 390 && p.y < 200) ?? S.air.entrance], ['outsideAir', S.outside]],
    // how long the door is left open: choosing opens it and starts the timer; it closes by itself after that time, and then everything
    // pauses and students read how cold the hallway has become
    ctrl: () => `<h3>${STR.doorForTitle}</h3>` + segBtns('doorFor', DOOR_T.map(t => fmtClock(t)), S.doorFor),
    clockDone: () => { if (S.doorFor < 0 || S.door) return false; cu.time = DOOR_T[S.doorFor]; return true; }, endText: () => STR.ends.door, doneText: () => STR.done.door,
  },
  // ---- single-pane window (conduction through the glass; condensation and frost)
  // ---- snow on a boot melting on a heated boot tray (conduction: the warm metal heats the snow and the boot only where they touch)
  boottray: {
    range: [-15, 65],
    // students choose the tray's setting (35, 50 or 65 °C), which starts the run. A boot just in from outside (−10 °C) stands on the tray
    // with snow packed on it: on top of its toe, and caked around its heel and toe down to the tray. Snow touching the tray melts first;
    // the boot warms from the bottom up, particle by particle, and melts the snow on its toe. Snow higher up sinks down as the snow
    // under it melts; meltwater rolls off the toe, runs onto the tray and spreads out. The run ends, and everything pauses, when all
    // the snow has melted.
    init: P => {
      P.tray = lat(120, 600, [470, 492]);
      // the boot: its particles fill its shape (a tall shaft at the heel, a toe reaching to the right); the bottom row is the sole
      P.boot = []; for (let y = 448, r = 0; y >= 262; y -= 20, r++) for (let x = 340 + (r % 2) * 11; x <= 476; x += 22) if (inBoot(x, y)) P.boot.push({ x, y, T: -10, p1: R6(), p2: R6() });
      P.bnb = P.boot.map((a, i) => P.boot.map((b, k) => k > i && Math.hypot(a.x - b.x, a.y - b.y) < 26 ? k : -1).filter(k => k >= 0));
      // snow columns: where each stands, what it rests on (the tray, or the boot's toe at the given height), how many particles high
      P.cols = [[288, 'tray', 3], [310, 'tray', 3], [490, 'tray', 3], [512, 'tray', 3], [406, 'boot', 2], [428, 'boot', 2], [450, 'boot', 2], [470, 'boot', 2]].map(c => c[1] === 'boot' ? [...c, toeTop(c[0]) - 12] : c);     // (snow on the toe sits on its curved top)
      P.snow = []; P.cols.forEach(([x, on, h, b], c) => { for (let j = 0; j < h; j++) P.snow.push({ c, j, x, y: (b ?? 448) - j * 20, T: -10, mf: 0, p1: R6(), p2: R6() }); });
      P.n0 = P.snow.length; P.water = []; P.melted = 0;
    },
    frame: (P, dt) => {
      const E = S.air.entrance, Tt = S.traySet >= 0 ? TRAY_T[S.traySet] : E;
      box(0, 0, CW, CH, '#E6DDF7', 0, 0); box(0, 504, CW, 70, '#C9A27E', 0, 3);
      box(104, 456, 512, 52, '#ADB5BD', 10, 4);     // the tray
      if (dt) {
        // the boot: the sole touches the warm tray; inside the boot each particle shares energy with the ones it touches (rubber and leather
        // are poor conductors, so it warms slowly from the bottom up); the room's air touches its outside a little
        for (const b of P.boot) { if (b.y >= 446) b.T += (Tt - b.T) * Math.min(1, BOOT_K.tray * dt); b.T += (E - b.T) * Math.min(1, 0.002 * dt); }
        for (let i = 0; i < P.boot.length; i++) for (const k of P.bnb[i]) { const a = P.boot[i], b = P.boot[k], d = (b.T - a.T) * Math.min(0.5, BOOT_K.inside * dt); a.T += d; b.T -= d; }
        const at = new Map(P.snow.map(q => [q.c + ',' + q.j, q]));
        for (const q of P.snow) { let w = 0; const Te = Math.min(0, q.T), col = P.cols[q.c];
          if (q.j === 0 && col[1] === 'tray') w += TRAY_G * (Tt - Te);
          // the snow and the boot swap energy wherever they touch: under the snow on the toe, and along the boot's sides where snow is
          // caked against the heel and the toe (that snow cools the boot there)
          for (const b of P.boot) { if (Math.abs(b.x - q.x) > 32 || Math.abs(b.y - q.y) > 32 || Math.hypot(b.x - q.x, b.y - q.y) > 32) continue;     // (the boot's leather between its particles and the snow: within 32 px counts as touching)
            const g = BOOT_G * (b.T - Te); w += g; b.T -= g * dt / BOOT_CP; }
          for (const p of P.water) if (Math.abs(p.x - q.x) < 22 && Math.abs(p.y - q.y) < 22) { const g = 0.02 * (p.T - Te); w += g; p.T -= g * dt / (SNOW_M * 4.18); p._touch = true; }
          for (const dj of [1, -1]) { const o = at.get(q.c + ',' + (q.j + dj)); if (o) w += 0.004 * (Math.min(0, o.T) - Te); }
          if (!at.get(q.c + ',' + (q.j + 1))) w += 0.001 * (E - Te);
          // below 0 °C the energy warms the snow; at 0 °C it melts it (334 J per gram) without warming it
          if (q.T < 0) { q.T += w * dt / (SNOW_M * 2.1); if (q.T > 0) q.T = 0; } else q.mf = Math.max(0, q.mf + w * dt / (SNOW_M * 334));
          q._touch = true; }
        // a snow particle that has melted becomes a drop of water where it is: on the toe it rolls down the toe and drops onto the tray;
        // on the tray it runs outward. The snow above it sinks down into its place.
        for (const q of P.snow.filter(q => q.mf >= 1)) { P.snow.splice(P.snow.indexOf(q), 1); P.melted++;
          const onBoot = P.cols[q.c][1] === 'boot';
          P.water.push({ x: q.x, y: q.y, T: 0, roll: onBoot, vx: onBoot ? 0 : (q.x > 400 ? 1 : -1) * rnd(15, 30) });
          for (const o of P.snow) if (o.c === q.c && o.j > q.j) o.j--; }
      }
      // the water moves smoothly: drops on the toe roll down its curve and fall to the tray; drops on the tray run outward and spread out,
      // round behind the boot and the snow too (the motion uses the clock, so it freezes when paused)
      const blocks = [];     // (the tray goes on behind the boot and the snow, so the water can spread all round them)
      const mdt = dt ? cu.vdt : 0;
      for (const p of P.water) {
        if (p.roll) { p.x = Math.min(502, p.x + 70 * mdt); p.y = p.x < 492 ? Math.max(p.y, toeTop(p.x) - 10) : Math.min(448, p.y + 160 * mdt); if (p.x >= 502 && p.y >= 448) { p.roll = false; p.vx = 25; } continue; }
        p.x += p.vx * mdt; p.vx *= Math.max(0, 1 - 0.6 * mdt); p.y = 448;
        for (const [lo, hi] of blocks) if (p.x > lo && p.x < hi) { const go = p.x - lo < hi - p.x ? lo : hi; p.x += Math.sign(go - p.x) * Math.min(Math.abs(go - p.x), 90 * mdt); } }
      const flat = P.water.filter(p => !p.roll);
      for (let it = 0; it < 3; it++) for (let a = 0; a < flat.length; a++) for (let c = a + 1; c < flat.length; c++) { const A = flat[a], C = flat[c], d = C.x - A.x;
        if (Math.abs(d) < 18) { const push = (18 - Math.abs(d)) * 0.5 * Math.sign(d || 1) * Math.min(1, 8 * mdt); A.x -= push; C.x += push; } }
      for (const p of flat) p.x = clamp(p.x, 130, 600);
      if (dt) for (const p of P.water) { p.T += (Tt - p.T) * Math.min(1, (p.roll ? 0.01 : 0.04) * dt); p._touch = true; }
      // the snow sinks smoothly into place
      for (const q of P.snow) { const ty = (P.cols[q.c][3] ?? 448) - q.j * 20; q.y += (ty - q.y) * Math.min(1, 6 * cu.vdt); }
      // (water that has run round behind the boot or a clump of snow is out of sight: only the water you can see is drawn)
      const seen = P.water.filter(p => (p.roll || !(p.x > 318 && p.x < 498)) && !P.snow.some(q => Math.abs(q.x - p.x) < 20 && Math.abs(q.y - p.y) < 20));     // (a drop rolling under snow on the toe is hidden by it too)
      for (const p of seen) waterHalo(p.x, p.y);
      drawFluid(seen, 8.5, true);
      // the boot's outline (its particles are drawn inside it); in front of the water, which spreads all round it on the tray
      cx.fillStyle = '#5C4D5A'; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(326, 460); cx.lineTo(326, 248); cx.lineTo(396, 248); cx.lineTo(400, 352);
      cx.quadraticCurveTo(486, 356, 490, 460); cx.closePath(); cx.fill(); cx.stroke(); cx.lineWidth = 2;
      // the snow, drawn on its own shape (one outline around each clump) so it reads as solid snow; the particles sit on top
      { const blob = new Path2D(); for (const q of P.snow) { blob.moveTo(q.x + 14, q.y); blob.arc(q.x, q.y, 14, 0, 6.283); }
        cx.strokeStyle = O; cx.lineWidth = 6; cx.stroke(blob); cx.fillStyle = '#F4FBFF'; cx.fill(blob); cx.lineWidth = 2; }
      solid(P.boot, b => b.T); solid(P.snow, q => q.T); solid(P.tray, () => Tt);
      const pct = Math.round(100 * P.melted / P.n0);
      pill(360, 540, STR.cl.bootTray, 'metal'); pill(362, 222, STR.cl.boot, 'rubber'); if (P.snow.length) pill(570, 330, STR.cl.snow, 'ice'); if (P.water.length) pill(180, 420, STR.cl.water);
      pill(620, 60, STR.meltedPct(pct));
    },
    temps: () => [['trayT', S.traySet >= 0 ? TRAY_T[S.traySet] : S.air.entrance], ['snowT', avgT(cu.P.snow || [], () => true) ?? 0], ['bootT', avgT(cu.P.boot || [], () => true) ?? -10], ['entranceAir', S.air.entrance]],
    ctrl: () => `<h3>${STR.trayTitle}</h3>` + segBtns('traySet', TRAY_T.map(t => t + ' °C'), S.traySet),
    // (the run is over when all the snow has melted and the last drop has rolled off the toe onto the tray)
    clockDone: () => cu.started && cu.P.snow && !cu.P.snow.length && !cu.P.water.some(p => p.roll), endText: () => STR.ends.tray, doneText: () => STR.done.tray,
  },
  // ---- space heater + a black and a white wet mitten, the same distance from it (radiation; colour changes how much is absorbed; evaporation)
  spaceheater: {
    range: [-15, 50],
    // students turn the heater on (1500 W), which starts the run. A black
    // mitten and a white mitten, dry and just in from outside (as cold as the outdoors), hang the same distance from it. The glowing coil
    // sends out radiation: the black mitten absorbs more of it than the white one, and a higher setting sends out more. The run lasts
    // 8 minutes, then everything pauses.
    init: P => {
      const H = SIM.POS.spaceheater;
      if (!cu.started) { S.mitA = S.mitB = S.mitten = S.outside; }     // (the mittens come in cold from outside each time the close-up opens)
      P.coil = lat(334, 386, [220, 280, 340, 400, 460]);
      P.mitA = blob(H.mitA[0], H.mitA[1], 46, 92, 26); P.mitB = blob(H.mitB[0], H.mitB[1], 46, 92, 26);     // (no air particles: radiation passes straight through the air)
    },
    frame: (P, dt) => {
      const E = S.air.entrance, H = SIM.POS.spaceheater, st = clamp((S.coilE - 120) / 480, 0, 1);     // (the glow and the waves grow as the coil heats up)
      box(0, 0, CW, CH, '#E6DDF7', 0, 0); box(0, 520, CW, 60, '#BFA88A', 0, 3);
      cx.fillStyle = `rgba(255,140,66,${0.3 * st})`; cx.beginPath(); cx.arc(360, 340, 150, 0, 6.283); cx.fill();
      box(296, 184, 128, 336, '#ADB5BD', 18); box(314, 204, 92, 292, '#495057', 10);
      // drying rack: the mittens hang the same distance from the heater, one on each side
      box(40, 84, 640, 16, '#B5835A', 6, 3); box(40, 84, 12, 436, '#B5835A', 4, 3); box(668, 84, 12, 436, '#B5835A', 4, 3);
      for (const [[mx, my], col] of [[H.mitA, '#2B2D42'], [H.mitB, '#FFFFFF']]) {
        box(mx - 3, 96, 6, my - 196, '#6C757D', 2, 2); cx.fillStyle = col; cx.lineWidth = 4; cx.beginPath(); cx.ellipse(mx, my, 58, 104, 0, 0, 6.283); cx.fill(); cx.stroke(); cx.lineWidth = 2;
        box(mx - 6, my - 116, 12, 20, '#FFD23F', 3, 2); }
      if (st > 0.02) { for (const [y1, y2] of [[260, 230], [330, 300]]) { wave(296, y1, 214, y2, st); wave(424, y1, 506, y2, st); } wave(630, 200, 700, 130, st * 0.6); }
      solid(P.coil, () => S.coilE); solid(P.mitA, p => radT(p, H.src, H.mitA, S.mitA, E)); solid(P.mitB, p => radT(p, H.src, H.mitB, S.mitB, E));
      pill(360, 150, STR.cl.heaterCoils, 'metal'); pill(150, 404, STR.cl.blackMitten, 'wool'); pill(570, 404, STR.cl.whiteMitten, 'wool');
      if (S.spaceHeater) pill(360, 40, STR.cl.heaterOn);
    },
    temps: () => [['coils', S.coilE], ['mitBlack', S.mitA], ['mitWhite', S.mitB], ['entranceAir', S.air.entrance]],
    ctrl: () => `<h3>${STR.sHeaterTitle}</h3>` + segBtns('heaterOn', [STR.heaterOnBtn], S.spaceHeater ? 0 : -1),
    // (the run lasts 8 minutes, like the baseboard heater)
    clockDone: () => { if (cu.time < BB_RUN) return false; cu.time = BB_RUN; return true; }, endText: () => STR.ends.bb, doneText: () => STR.done.bb,
  },
});
// ---------------------------------------------------------------- ATTIC close-ups
// trapped air: inside insulation the air sits in tiny pockets between fibres or in closed bubbles, so it cannot flow
// (no convection). Each particle only jiggles in its own pocket; energy passes slowly from pocket to pocket.
function trapped(ps, Tf) {
  if (DOTLOG.meta) DOTLOG.g = groupOf(ps) + ':gas';
  for (const p of ps) { const T = Tf(p), [ox, oy] = wig(p, T); gasHalo(p.x + ox * 1.6, p.y + oy * 1.6); dot(p.x + ox * 1.6, p.y + oy * 1.6, T, 8); }
  if (DOTLOG.meta) DOTLOG.g = 'other';
}
const BAY_TOP = 166, BAY_BOT = 418, BAY_COL = ['#EAF4FB', '#FBD3DC', '#F6F0E2', '#FFF3B0'], BAY_MAT = ['air', 'glassAir', 'woolAir', 'foamGas'];
// temperature at height y inside the bay (roof boards at the top, ceiling board at the bottom)
const bayLayer = y => { const a = S.bay, f = clamp((y - BAY_TOP) / (BAY_BOT - BAY_TOP), 0, 1) * (a.length + 1);
  return f <= 1 ? S.board + (a[0] - S.board) * f : f >= a.length ? a[a.length - 1] + (S.ceil - a[a.length - 1]) * (f - a.length) : interp(a, f - 1); };
const sunRoof = () => clamp((S.outside - 10) / 20, 0, 1);       // (as in the physics: warm days are sunny days)
Object.assign(SCENES, {
  // ---- insulation under the roof: outside air (and sunshine) -> shingles -> roof boards -> insulation -> ceiling board -> attic air
  roofbays: {
    range: [-20, 60],
    init: P => {
      const At = S.air.attic, m = S.bayMat; P.sh = lat(12, 708, [140]);     // (the metal roof: one row of particles)
      P.raf = [10, 710].flatMap(x => range(184, 404, 22).map(y => ({ x, y, p1: R6(), p2: R6() })));
      // an empty bay holds air that can flow; insulation holds air (or gas) trapped in tiny pockets that cannot flow
      P.gap = m === 0 ? fluid(36, [26, 172, 694, 412], At) : [];
      P.fib = []; if (m > 0) for (let y = 196; y <= 400; y += 34) for (let x = 46 + (((y - 196) / 34) % 2 ? 18 : 0); x < 690; x += 36) P.fib.push({ x, y, p1: R6(), p2: R6() });
      P.ceil = range(32, 688, 22).map(x => ({ x, y: 432, p1: R6(), p2: R6() }));
      P.attic = fluid(22, [20, 458, 700, 556], At);
    },
    frame: (P, dt) => {
      const At = S.air.attic, m = S.bayMat, sun = sunRoof();
      box(0, 0, CW, 120, sun > 0 ? '#A9D6F5' : '#C8D6E5', 0, 0);
      if (sun > 0) { cx.fillStyle = '#FFD23F'; cx.lineWidth = 3; cx.beginPath(); cx.arc(70, 36, 14 + 12 * sun, 0, 6.283); cx.fill(); cx.stroke(); cx.lineWidth = 2; for (const x of [200, 360, 520]) wave(x - 30, 4, x, 116, sun); }
      else for (const [x, y] of [[120, 34], [420, 30]]) { cx.fillStyle = '#F4F8FB'; cx.lineWidth = 3; cx.beginPath(); cx.ellipse(x, y, 46, 18, 0, 0, 6.283); cx.fill(); cx.stroke(); cx.lineWidth = 2; }
      // the metal roof: a dark-painted steel sheet with ribs (drawn much thicker than its 0.5 mm so its particles show)
      box(0, 120, CW, 42, '#5C6670', 0, 3); cx.strokeStyle = 'rgba(255,255,255,.25)'; cx.lineWidth = 2; for (let x = 30; x < CW; x += 60) { cx.beginPath(); cx.moveTo(x, 122); cx.lineTo(x, 160); cx.stroke(); } cx.strokeStyle = O;
      box(20, BAY_TOP, 680, BAY_BOT - BAY_TOP, BAY_COL[m], 0, 3);
      cx.lineWidth = 3;
      if (m === 1) for (let y = 186; y < 412; y += 17) { cx.strokeStyle = '#E07A92'; cx.beginPath(); cx.moveTo(26, y); for (let x = 26; x < 690; x += 12) cx.lineTo(x + 12, y + ((x / 12) % 2 ? 6 : -6)); cx.stroke(); }
      if (m === 2) for (let y = 186; y < 412; y += 17) { cx.strokeStyle = '#C9B99A'; cx.beginPath(); for (let x = 28; x < 680; x += 20) { cx.moveTo(x, y); cx.quadraticCurveTo(x + 10, y - 9, x + 20, y); } cx.stroke(); }
      if (m === 3) { cx.strokeStyle = '#E0B000'; for (const p of P.fib) { cx.beginPath(); cx.arc(p.x, p.y, 15, 0, 6.283); cx.stroke(); } }
      cx.strokeStyle = O; cx.lineWidth = 2;
      for (const x of [0, 700]) box(x, BAY_TOP, 20, BAY_BOT - BAY_TOP, '#A06A48', 0, 3);
      box(0, BAY_BOT + 2, CW, 28, '#E9ECEF', 0, 3); box(0, 450, CW, CH - 450, '#F3E3C3', 0, 0);
      // empty bay: the air in it can move, so warm air rises and cool air sinks (convection), and radiation crosses the gap
      if (m === 0) { moveFluid(P.gap, [26, 172, 694, 412], dt, { heat: (x, y) => y < 196 ? [S.board, R_GAS] : y > 388 ? [S.ceil, R_GAS] : [bayLayer(y), R_GAS] });
        const st = clamp(Math.abs(S.board - S.ceil) / 30, 0, 1); if (st > 0.1) for (const x of [180, 360, 540]) S.board > S.ceil ? wave(x, 176, x, 410, st) : wave(x, 410, x, 176, st); }
      moveFluid(P.attic, [20, 458, 700, 556], dt, { heat: (x, y) => y < 486 ? [S.ceil, R_GAS] : [At, R_EDGE] });
      drawFluid(P.gap); drawFluid(P.attic);
      solid(P.sh, () => S.shingle);
      solid(P.raf, p => bayLayer(p.y)); if (m > 0) trapped(P.fib, p => bayLayer(p.y)); solid(P.ceil, () => S.ceil);
      if (!cu.started) atticHold();     // (until the run starts, the whole roof and the attic air wait at 20 °C: once it starts, the outside works its way in)
      pill(560, 36, cu.P.day != null ? STR.cl.dayOut(STR.dayNames[cu.P.day], S.outside) : STR.cl.outside);
      wallThermo(96, 486, S.air.attic);
      pill(250, 140, STR.cl.metalRoof, 'metal');
      pill(360, 190, STR.bayNames[m], BAY_MAT[m]); pill(360, 433, STR.cl.ceilBoard, 'plaster'); pill(600, 530, STR.cl.atticAir);
    },
    temps: () => [['metalRoof', S.shingle], ['ceilBoard', S.ceil], ['atticAir', S.air.attic]],
    ctrl: () => `<h3>${STR.dayTitle}</h3>` + segBtns('atticDay', STR.dayNames, cu.P.day ?? -1) + `<h3 style="margin-top:10px">${STR.insTitle}</h3>`
      + segBtns('bayPick', BAY_PICK.map(m => STR.bayNames[m]), cu.P.bay != null ? BAY_PICK.indexOf(S.bayMat) : -1),
    // (students choose the day and the insulation; the run starts once both are chosen and lasts 10 minutes; the attic air starts at 20 °C)
    ready: () => cu.P.day != null && cu.P.bay != null,
    clockDone: () => { if (cu.time < ATTIC_RUN) return false; cu.time = ATTIC_RUN; return true; }, endText: () => STR.ends.mug, doneText: () => STR.done.mug,
  },
  // ---- melting ice blocks: two blocks of the same size at room temperature, each with the same 50 g ice cube on top. A metal block
  // feels colder to touch, yet it melts its ice much faster: it conducts heat from the whole block to the ice. Students choose the two
  // blocks, then place the ice cubes, which starts the run. It lasts 8 minutes; a label on each block shows how much of its ice has melted.
  iceblocks: {
    range: [0, 25],
    init: P => { S.air.attic = ICE_AIR;
      [0, 1].forEach(n => { const o = []; for (let j = 0; j < SIM.ICE_NY; j++) for (let i = 0; i < SIM.ICE_NX; i++) o.push({ x: ICE_X[n] - 120 + i * 30 + (j % 2 ? 4 : -4), y: ICE_TOP + 72 - j * 24, i, j, p1: R6(), p2: R6() }); P['blk' + n] = o; P['wat' + n] = []; });
      P.ice = [0, 1].map(n => { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push({ x: ICE_X[n] - 22 + c * 22, y: ICE_TOP - 24 - r * 22, k: r * 3 + c, p1: R6(), p2: R6() }); return o; });
    },
    frame: (P, dt) => {
      S.air.attic = ICE_AIR;     // (the room around the blocks stays at 20 °C: the blocks have sat in it for a long time)
      box(0, 0, CW, CH, '#FBFBF8', 0, 0); box(0, 470, CW, 96, '#E8DCCB', 0, 3);      // the wall and the workbench
      for (let n = 0; n < 2; n++) { const b = S.iceB[n], X = ICE_X[n], mi = S.icePick[n], metal = mi < 3;
        box(X - 150, 436, 300, 12, '#C9C2B6', 5, 0);                                      // the insulating mat under the block
        box(X - 138, ICE_TOP - 6, 276, 108, metal ? '#DDE3EA' : '#EFE6D8', 10, 3);         // the block
        solid(P['blk' + n], p => SIM.iceSlice(b, p.i, p.j));
        // the ice cube: 9 particles; one turns into a drop of meltwater for each ninth of the ice that has melted
        const left = S.iceOn ? Math.ceil(9 * b.ice / SIM.ICE_G - 1e-9) : 9, cube = P.ice[n].filter(p => p.k < left);
        if (cube.length) { const rows = Math.ceil(cube.length / 3); box(X - 36, ICE_TOP - 24 - (rows - 1) * 22 - 14, 72, rows * 22 + 6, 'rgba(225,244,255,0.85)', 8, 3); }
        solid(cube, () => 0);
        const W = P['wat' + n]; while (W.length < 9 - left) { const k = W.length, sd = k % 2 ? 1 : -1; W.push({ x: X + sd * 12, y: ICE_TOP - 40, tx: X + sd * (50 + (k >> 1) * 19), ty: ICE_TOP - 18, vx: 0, vy: 0, p1: R6(), p2: R6() }); }
        for (const d of W) { d.x += (d.tx - d.x) * Math.min(1, cu.vdt * 3); d.y += (d.ty - d.y) * Math.min(1, cu.vdt * 3); d.T = b.Tw; d._touch = true; waterHalo(d.x, d.y); }
        drawFluid(W, 8.5, true);
        pill(X, 214, STR.iceMatNames[mi] + ' (' + STR.solidWord + ')', ICE_MAT[mi]);
        pill(X, 520, STR.meltedPct(Math.round(100 * (1 - (S.iceOn ? b.ice : SIM.ICE_G) / SIM.ICE_G))));
      }
      pill(360, 300, STR.cl.ice, 'ice'); if (P.wat0.length || P.wat1.length) pill(360, 240, STR.cl.water);
    },
    temps: () => [0, 1].map(n => [STR.iceMatNames[S.icePick[n]], avgT(Array.from(S.iceB[n].T).map(T => ({ T })), () => true)]).concat([['atticAir', S.air.attic]]),
    ctrl: () => [0, 1].map(n => `<div class="row pickRow"><b>${[STR.blockA, STR.blockB][n]}</b><select class="pick" data-act="${['iceA', 'iceB'][n]}">`
        + STR.iceMatNames.map((m, k) => `<option value="${k}"${k === S.icePick[n] ? ' selected' : ''}>${m}</option>`).join('') + `</select></div>`).join('')
      + `<div class="seg" style="margin-top:8px"><button data-act="icePlace" data-v="0" class="${S.iceOn ? 'on' : ''}">${STR.placeIce}</button></div>`,
    startOn: ['icePlace'],
    // (the run lasts 8 minutes, like the baseboard heater)
    clockDone: () => { if (cu.time < BB_RUN) return false; cu.time = BB_RUN; return true; }, endText: () => STR.ends.bb, doneText: () => STR.done.bb,
  },
});
function fitSide() {
  const side = document.querySelector('.cuSide'); if (!side || $('closeup').hidden) return;
  side.classList.remove('compact', 'tight');
  if (side.scrollHeight > 578) side.classList.add('compact');
  if (side.scrollHeight > 578) side.classList.add('tight');
}
let cuCtrlSig = '';
// (once a close-up's run is over, e.g. the toast has popped up, its controls go away: the only thing left to do is Reset)
function cuRenderCtrl() { cuCtrlSig = cu.clockDone ? '' : cu.sc.ctrl(); $('cuCtrl').innerHTML = cuCtrlSig; lockCtrl(); fitSide(); }
// once a run has started, every control is locked (greyed out) until Reset, so the data a student collects isn't spoiled by a stray click
function lockCtrl() { const lock = !!(cu.item && cu.started); for (const el of $('cuCtrl').querySelectorAll('button, select, input')) el.disabled = lock; }
function openCloseup(item) {
  if (!SCENES[item]) return;
  showDone(false); setSpeed(true); $('toolThermo').disabled = false;     // (every close-up opens at Speed ×5; the thermometer works in close-ups)
  cu.started = false; cu.paused = false; cu.clockDone = false; cu.time = 0; renderGo(); renderClock();   // (timer at 0 until a control starts it)
  document.body.classList.add('cuOpen');   // (the room's glowing outlines are switched off behind a close-up: they are costly to draw on a slow computer)
  cu.item = item; cu.sc = SCENES[item]; cu.P = {}; cu.t = 0; thermos.length = 0; [cu.lo, cu.hi] = cu.sc.range; cu.white = cu.sc.white ?? ROOM_T; cu.sc.init(cu.P);
  setScale();
  $('cuTitle').textContent = STR.items[item];
  cuRenderCtrl();
  setHot(null); $('thermoTip').hidden = true;
  const panel = $('cuPanel'), [ax, ay] = roomToApp(...ITEMS[item].at);
  panel.style.transformOrigin = `${ax - 120}px ${ay - 84}px`;
  $('closeup').hidden = false; panel.classList.remove('open'); void panel.offsetWidth; panel.classList.add('open'); fitSide();
}
// Leaving a close-up switches its object off and puts it back as it was (only the object being explored is ever running,
// which keeps the game light on slower computers)
// (leaving a close-up or pressing Reset also puts the outside temperature back to −10 °C, so every run starts on the same day)
const OUTSIDE_START = -10;
// (Reset and leaving put the close-up's room air back to its starting temperature too, so every run starts the same)
const resetRoomAir = it => { const r = ITEMS[it] && ITEMS[it].room; if (r) S.air[r] = SIM.START[r]; };
function closeCloseup() { $('toolThermo').disabled = true; showDone(false); if (cu.item) { setOutside(OUTSIDE_START); resetRoomAir(cu.item); SIM.resetItem(S, cu.item); } $('closeup').hidden = true; document.body.classList.remove('cuOpen'); cu.item = null; thermos.length = 0; setPlacing(false); }
$('cuBack').onclick = closeCloseup;
$('cuReset').onclick = () => { if (!cu.item) return; showDone(false); setSpeed(true);     // (Reset also goes back to Speed ×5)
  setOutside(OUTSIDE_START); resetRoomAir(cu.item); SIM.resetItem(S, cu.item); cu.P = {}; cu.sc.init(cu.P); cu.started = false; cu.paused = false; cu.clockDone = false; cu.time = 0; renderGo(); renderClock(); cuRenderCtrl(); };
$('closeup').addEventListener('click', e => { if (e.target.id === 'closeup') closeCloseup(); });
function setSpeed(fast) { TS = fast ? FAST : 1; $('toolFast').classList.toggle('on', fast); $('toolFast').setAttribute('aria-pressed', fast ? 'true' : 'false');
  $('lblFast').textContent = fast ? STR.fastOn : STR.fast; }
$('toolFast').onclick = () => setSpeed(TS === 1);
// the two rods in the race are chosen from drop-down lists
$('cuCtrl').addEventListener('change', e => { const sel = e.target.closest('select[data-act]'); if (!sel) return;
  if (sel.dataset.act === 'iceA' || sel.dataset.act === 'iceB') { if (cu.started) return; const n = sel.dataset.act === 'iceA' ? 0 : 1;      // (choosing a block: a fresh block, no ice yet; the run starts with the ice)
    S.icePick[n] = +sel.value; S.iceB[n] = SIM.iceBlock(+sel.value); cu.P = {}; cu.sc.init(cu.P); cuRenderCtrl(); } });
$('cuCtrl').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const v = +b.dataset.v;
  switch (b.dataset.act) {
    case 'stove': S.stove = v; break;
    case 'bread': SIM.setBread(S, v ? 'wheat' : 'white'); break;
    case 'push': if (S.toaster.toast > 0.05) { S.toaster.toast = 0; S.toaster.bread = S.air.kitchen; } S.toaster.on = true; if (cu.clockDone) { cu.clockDone = false; cu.time = 0; renderClock(); } break;   // (a new timing from 0)
    case 'pop': S.toaster.on = false; break;
    case 'slice': S.toaster.toast = 0; S.toaster.bread = S.air.kitchen; break;
    case 'fireLight': if (!S.burntOut && !S.logs) S.logs = 3; break;
    case 'logsSet': if (!S.burntOut) { S.logs = v + 1; if (cu.item === 'poker') S.pokerIn = true; } break;     // (in the poker close-up, lighting the fire also puts the poker's tip in it)
    case 'spSet': S.setpoint = SP_SET[v]; break;
    case 'sp': S.setpoint = S.setpoint <= 0 ? (v > 0 ? 20 : 0) : (S.setpoint + v < 5 ? 0 : Math.min(40, S.setpoint + v)); break;     // (Off, then 5–40 °C; switching on starts at 20 °C, about room temperature)
    case 'logs': S.logs = clamp(S.logs + v, 0, 3); break;
    case 'poker': S.pokerIn = v === 0; break;
    case 'blinds': S.blinds = v === 0; break;
    case 'tankheat': S.tankHeat = v === 0; break;
    case 'tankSize': if (!cu.started) { S.tankL = SIM.TANK_SIZES[v]; cu.P = {}; cu.sc.init(cu.P); } break;     // (a new tank: its particles are laid out again)
    case 'seedmat': S.matSet = v; break;
    case 'matOn': if (!S.matSet) S.matSet = v + 1; break;     // (the heat mat: 30, 35 or 40 °C)
    case 'bay': SIM.setBay(S, v); if (cu.P && cu.item === 'roofbays') { cu.P = {}; cu.sc.init(cu.P); } break;
    case 'atticDay': { const keep = { ...cu.P }; setOutside(SIM.ATTIC_DAYS[v]); cu.P = {}; cu.sc.init(cu.P); cu.P.day = v; if (keep.bay != null) cu.P.bay = keep.bay; atticHold(); break; }     // (cold day or hot, sunny day)
    case 'bayPick': { const keep = { ...cu.P }; SIM.setBay(S, BAY_PICK[v]); cu.P = {}; cu.sc.init(cu.P); cu.P.bay = v; if (keep.day != null) cu.P.day = keep.day; atticHold(); break; }     // (empty, fibreglass or foam board)

    case 'shower': S.shower = v; break;
    case 'heatlamp': S.heatLamp = v === 0; break;
    case 'faucet': S.faucet = v + 1; break;     // (cold, warm or hot: the tap fills the plugged sink and turns itself off)
    case 'traySet': if (S.traySet < 0) S.traySet = v; break;     // (the tray switches on at that setting)
    case 'mug': if (!S.mug) { S.mug = v + 1; S.mugDrink = SIM.MUG_T[v]; pourMug(cu.P, SIM.MUG_T[v]); } break;     // (pouring: the mug fills with hot chocolate at that temperature)
    case 'heater': S.heater = v; break;
    case 'doorFor': if (S.doorFor < 0) { S.doorFor = v; S.door = true; } break;     // (the front door opens; it closes by itself later)
    case 'bbPos': if (S.bbPos < 0) { S.bbPos = v; S.heater = 2; cu.P.h = []; } break;     // (placing the heater switches it on, on High)
    case 'bedlamp': S.bedLamp = v === 0; break;
    case 'door': S.door = v === 0; break;
    case 'out': setOutside(clamp(S.outside + v, -30, 30)); break;
    case 'wipe': S.cond = 0; break;
    case 'stoveOn': if (cu.item === 'pot') { if (!S.potStove) S.potStove = v + 1; } else if (!S.stove) S.stove = v + 1; break;     // (Low, Medium or High: the pot's burner or the pan's)
    case 'icePlace': if (!S.iceOn) { S.iceB = S.icePick.map(m => SIM.iceBlock(m)); S.iceOn = true; } break;     // (the ice cubes go on both blocks at once)
    case 'heaterOn': if (!S.spaceHeater) { S.heatSet = 2; S.spaceHeater = true; } break;     // (the heater switches on at 1500 W)
  }
  const before = cuCtrlSig; cuRenderCtrl();
  // (the first control that changes something starts the clock; a close-up can name the controls that start it, e.g. the toaster's lever:
  //  choosing the bread first does not start it)
  if (!cu.started && cuCtrlSig !== before && (!cu.sc.startOn || cu.sc.startOn.includes(b.dataset.act)) && (!cu.sc.ready || cu.sc.ready())) { cu.started = true; cu.paused = false; renderGo(); }
});
function drawCloseup(dt, go = true) {
  if (!cu.item) return;
  // (cu.t and cu.vdt set the vibration and jiggle: they keep the normal pace, and stop too while paused, so everything is frozen in place)
  const vdt = cu.paused ? 0 : dt, sdt = go ? dt * TS : 0; cu.t += vdt; cu.vdt = vdt; cu.dt = sdt; DT_T = sdt;
  if (sdt && !cu.clockDone) { cu.time = Math.min(359999, (cu.time || 0) + sdt); renderClock(); }
  // (the run is over, e.g. the toast has popped up: the timer stops for good and everything pauses, so students can take their readings;
  //  Resume lets them watch what happens next, and Pause and Reset stay available)
  if (cu.sc.clockDone && !cu.clockDone && cu.started && cu.sc.clockDone()) { cu.clockDone = true; cu.paused = true; renderClock(); renderGo(); cuRenderCtrl(); showDone(true); }
  if (DOTLOG.cur) { DOTLOG.frames.push(DOTLOG.cur); if (DOTLOG.meta) { DOTLOG.metas.push(DOTLOG.meta); DOTLOG.lastHalos = DOTLOG.halos; DOTLOG.lastPills = DOTLOG.pills; } }
  DOTLOG.cur = DOTLOG.on ? [] : null; DOTLOG.meta = DOTLOG.on && DOTLOG.full ? [] : null; if (DOTLOG.meta) { DOTLOG.halos = []; DOTLOG.pills = []; }
  cx.clearRect(0, 0, CW, CH); cx.lineWidth = 2; cx.strokeStyle = O;
  PROBE.cur = [];
  cu.sc.frame(cu.P, sdt);
  thermos.forEach(th => readThermo(th, DT_T)); PROBE.cur = null;
  thermos.forEach(drawThermo);
}
// ---------------------------------------------------------------- tool bar: thermometers (placed on the close-up)
// A thermometer measures only what touches its bulb: its own temperature moves toward the temperature of the particles touching it,
// so it takes a moment to settle (like a real one). Nothing touching it (an empty bit of gas) means it keeps its reading until a particle bumps into it.
const PROBE = { cur: null, gas: false }, thermos = [], THERMO_MAX = 5, TH_R = 21;     // TH_R: a particle whose centre is this close is touching the bulb
let placing = false;
function readThermo(th, dt) { const P = PROBE.cur; let s = 0, n = 0, g = 0;
  for (let i = 0; i < P.length; i += 4) { const d = Math.hypot(P[i] - th.x, P[i + 1] - th.y); if (d < TH_R) { const w = 1 - d / TH_R + 0.2; s += P[i + 2] * w; n += w; g += P[i + 3] * w; } }
  // (a small thermometer bulb settles in a few seconds in a liquid or against a solid, but in air, which carries heat to it far more
  //  slowly, it takes about 15 seconds, as a real one does: so in moving air it shows the air's average, not every passing particle)
  // (before a run starts, and after Reset, nothing is changing: the thermometer shows what it touches straight away)
  if (n) th.T += (s / n - th.T) * (cu.started ? Math.min(1, (g / n > 0.5 ? 0.07 : 0.3) * dt) : 1); }
function drawThermo(th) {
  const [lo, hi] = cu.sc.range, f = clamp((th.T - lo) / (hi - lo), 0, 1), x = th.x, y = th.y, top = y - 52;
  cx.save(); cx.lineWidth = 3; cx.strokeStyle = O;
  cx.fillStyle = '#FFFFFF'; cx.beginPath(); cx.roundRect(x - 6, top, 12, 50, 6); cx.fill(); cx.stroke();
  cx.fillStyle = '#E5446D'; cx.fillRect(x - 2.5, top + 6 + 38 * (1 - f), 5, 38 * f + 6);
  cx.beginPath(); cx.arc(x, y, 8, 0, 6.283); cx.fill(); cx.stroke();
  // (the reading sits just above the thermometer, centred on it; kept inside the picture at the edges)
  const txt = (th.T < 0 ? '−' : '') + Math.abs(th.T).toFixed(1) + ' °C'; cx.font = `800 15px ${FONTS}`; const w = cx.measureText(txt).width + 16, bx = clamp(x - w / 2, 4, CW - w - 4), by = Math.max(4, top - 32);
  cx.fillStyle = '#FFFFFF'; cx.beginPath(); cx.roundRect(bx, by, w, 26, 8); cx.fill(); cx.stroke();
  cx.fillStyle = O; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(txt, bx + w / 2, by + 13);
  th.box = [Math.min(x - 10, bx), by - 2, Math.max(x + 10, bx + w), y + 10]; cx.restore(); }
function setPlacing(on) { placing = on; $('toolThermo').classList.toggle('on', on); $('toolThermo').setAttribute('aria-pressed', on ? 'true' : 'false'); cuCv.classList.toggle('placing', on); }
function cuPoint(e) { const r = cuCv.getBoundingClientRect(), k = r.width / cuCv.offsetWidth;     // (k: the close-up may be scaled to fit the screen)
  return [((e.clientX - r.left) / k - cuCv.clientLeft) / cuCv.clientWidth * CW, ((e.clientY - r.top) / k - cuCv.clientTop) / cuCv.clientHeight * CH]; }
$('toolThermo').onclick = () => { if (!cu.item) return; setPlacing(!placing); };     // (the thermometer is for the close-ups: elsewhere its button is greyed out)
cuCv.addEventListener('click', e => {
  const [x, y] = cuPoint(e);
  // clicking a thermometer that is already there takes it away
  const hit = thermos.findIndex(th => th.box && x >= th.box[0] && x <= th.box[2] && y >= th.box[1] && y <= th.box[3]);
  if (hit >= 0 && !placing) { thermos.splice(hit, 1); return; }
  if (!placing) return;
  const room = (ITEMS[cu.item] || {}).room;
  thermos.push({ x: clamp(x, 10, CW - 10), y: clamp(y, 60, CH - 10), T: S.air[room] ?? 20 });     // it starts at the temperature of the room it was in
  while (thermos.length > THERMO_MAX) thermos.shift();     // only 5 at a time: the oldest one goes
  setPlacing(false);
});
function refreshCloseupText() {
  if (!cu.item) return;
  renderEnd();
  if (cu.sc.ctrl() !== cuCtrlSig) cuRenderCtrl();
}



// ---------------------------------------------------------------- per-frame visuals
const q = id => $(id);
function updateVisuals(t, dt) {
  // kitchen
  const bc = T => mix('#343A40', '#FF4D2E', clamp((T - 60) / 360, 0, 1));     // (each burner glows by its own temperature)
  q('k-burner1').setAttribute('fill', bc(S.burner)); q('k-burner2').setAttribute('fill', bc(S.potBurner));
  q('k-dialPtr').setAttribute('transform', `rotate(${[-120, -40, 40, 120][Math.max(S.stove, S.potStove)]} 320 458)`);
  q('k-light').setAttribute('fill', S.stove || S.potStove ? '#FF4D2E' : '#6C757D');
  q('k-shimmer').setAttribute('opacity', clamp((S.pan[0] - 70) / 160, 0, 0.85));
  q('k-shimmer').setAttribute('transform', `translate(0 ${-((t * 18) % 10)})`);
  q('k-bubbles').setAttribute('opacity', S.water > 88 && S.potStove ? 1 : 0);
  for (let i = 0; i < 6; i++) q('k-b' + i).setAttribute('cy', 398 - ((t * (40 + i * 7) + i * 23) % 76));
  q('k-steam').setAttribute('opacity', clamp((S.water - 55) / 45, 0, 0.9));
  q('k-steam').setAttribute('transform', `translate(0 ${-((t * 14) % 14)})`);
  const tt = S.toaster;
  q('k-bread').setAttribute('transform', `translate(0 ${tt.on ? 48 : 0})`);
  q('k-breadShape').setAttribute('fill', mix(tt.kind === 'wheat' ? '#C8925A' : '#F7E7C4', '#7A3E16', tt.toast / 1.3));
  q('k-lever').setAttribute('y', tt.on ? 430 : 382);
  const cg = clamp((tt.elem - 90) / 500, 0, 1), cc = mix('#5A1E22', '#FF8C42', cg);
  document.querySelectorAll('.k-coil').forEach(e => e.setAttribute('fill', cc));
  // living room
  q('l-sp').textContent = S.setpoint > 0 ? S.setpoint + '°' : STR.off.toUpperCase();
  q('l-flight').setAttribute('fill', S.furnace ? '#FF8C42' : S.ac ? '#4EA8DE' : '#ADB5BD');
  const vd = S.vent - S.air.living; q('l-wisps').setAttribute('opacity', clamp(Math.abs(vd) / (vd > 0 ? 18 : 6), 0, 0.9));
  document.querySelectorAll('.l-wisp').forEach(e => e.setAttribute('stroke', vd >= 0 ? '#FF8C42' : '#4EA8DE'));
  q('l-wispsMove').setAttribute('transform', `translate(0 ${-((t * 30) % 36)})`);
  for (let i = 1; i <= 3; i++) q('l-log' + i).style.display = S.logs >= i ? '' : 'none';
  const fh = clamp((S.fire - 60) / 740, 0, 1);
  q('l-flames').setAttribute('transform', `translate(290 ${626 - (S.logs >= 2 ? 16 : 0)}) scale(${0.5 + 0.6 * fh} ${fh * (1 + 0.08 * Math.sin(t * 13))})`);
  q('l-glow').setAttribute('opacity', 0.32 * fh);
  q('l-zzz').textContent = S.catD > 30 ? STR.purr : 'z z z';
  q('l-zzz').setAttribute('y', 572 - 4 * Math.sin(t * 2));
  // house
  q('h-smoke').setAttribute('opacity', S.logs ? 0.9 : 0);
  q('h-smoke').setAttribute('transform', `translate(0 ${-((t * 10) % 12)})`);
  if (!$('houseView').hidden && S.outside <= 0) for (const f of snowEls) {
    f.y += f.v * dt; if (f.y > 600) f.y = -10;
    f.el.setAttribute('cx', f.x + 10 * Math.sin(t + f.w)); f.el.setAttribute('cy', f.y);
  }
  // sunroom
  document.querySelectorAll('.s-slat').forEach(e => e.style.display = S.blinds && +e.dataset.i > 1 ? 'none' : '');
  q('s-beam').setAttribute('opacity', S.blinds ? 0.32 : 0);
  q('s-matLight').setAttribute('fill', S.matSet ? '#FF8C42' : '#ADB5BD');
  q('s-tankLoop').setAttribute('opacity', clamp((S.tankH - S.tank) / 8, 0, 0.9)); q('s-tankDash').setAttribute('stroke-dashoffset', (-t * 30) % 16);
  q('s-tankLight').setAttribute('fill', S.tankOn ? '#FF8C42' : '#ADB5BD');
  q('s-tankH').setAttribute('fill', mix('#ADB5BD', '#FF8C42', (S.tankH - S.tank) / 20));
  // bathroom
  q('b-water').setAttribute('opacity', S.shower ? 1 : 0);
  document.querySelectorAll('.b-drop').forEach(e => e.setAttribute('stroke-dashoffset', -t * 70));
  q('b-steam').setAttribute('opacity', 0.85 * S.steam); q('b-steam').setAttribute('transform', `translate(0 ${-((t * 20) % 40)})`);
  const bb = clamp((S.bulbB - 40) / 280, 0, 1); q('b-bulb').setAttribute('fill', mix('#E8E8E8', '#FF8C42', bb)); q('b-glow').setAttribute('opacity', 0.28 * bb);
  q('b-tap').setAttribute('opacity', S.faucet ? 1 : 0); q('b-tap').setAttribute('stroke', ['#4EA8DE', '#4EA8DE', '#9B5DE5', '#E63946'][S.faucet]); q('b-tap').setAttribute('stroke-dashoffset', -t * 60);
  // bedroom
  q('d-wisps').setAttribute('opacity', clamp((S.heaterT - S.air.bedroom) / 25, 0, 0.9)); q('d-wisps').setAttribute('transform', `translate(0 ${-((t * 26) % 36)})`);
  q('d-hlight').setAttribute('fill', S.heater ? '#FF8C42' : '#ADB5BD');
  q('d-cocoa').setAttribute('opacity', S.mug ? 1 : 0);
  const db = clamp((S.bulbD - 40) / 200, 0, 1); q('d-bulb').setAttribute('fill', mix('#E8E8E8', '#FFD23F', db)); q('d-glow').setAttribute('opacity', 0.3 * db);
  // front entrance
  q('e-doorClosed').style.display = S.door ? 'none' : ''; q('e-doorOpen').style.display = S.door ? '' : 'none';
  const dd = S.air.entrance - S.outside;
  q('e-warmOut').setAttribute('opacity', S.door && dd > 3 ? clamp(dd / 20, 0.3, 0.9) : 0); q('e-warmOutMove').setAttribute('transform', `translate(${-((t * 40) % 80)} 0)`);
  q('e-snowIn').setAttribute('opacity', S.door && S.outside <= 0 ? 1 : 0);
  if (S.door && S.outside <= 0) document.querySelectorAll('.e-flake').forEach((e, i) => e.setAttribute('cx', 150 + ((t * (60 + i * 9) + i * 70) % 520)));
  const winter = S.outside <= 2; q('e-outGround').setAttribute('fill', winter ? '#F4F8FB' : '#8AC926');
  q('e-outSnow').style.display = S.outside <= 0 ? '' : 'none'; q('e-winSnow').style.display = S.outside <= 0 ? '' : 'none';
  q('e-drops').setAttribute('opacity', S.glassIn >= 0 ? S.cond : 0); q('e-frost').setAttribute('opacity', S.glassIn < 0 ? S.cond : 0);
  const sh = clamp((S.coilE - 60) / 340, 0, 1); document.querySelectorAll('.e-coil').forEach(e => e.setAttribute('fill', mix('#5A1E22', '#FF8C42', sh)));
  q('e-hglow').setAttribute('opacity', 0.3 * sh); q('e-hlight').setAttribute('fill', S.spaceHeater ? '#FF8C42' : '#6C757D');
  document.querySelectorAll('.e-mitD').forEach(e => e.setAttribute('fill', mix('#495057', '#1B1E22', S.wetA)));     // wet wool looks darker
  document.querySelectorAll('.e-mitW').forEach(e => e.setAttribute('fill', mix('#FFFFFF', '#C9D3DD', S.wetB)));
  document.querySelectorAll('.e-drip').forEach(e => { const k = +e.dataset.k; e.setAttribute('cy', 554 + ((t * 60 + k * 31) % 80)); e.style.display = S['wet' + e.dataset.m] > 0.35 ? '' : 'none'; });
  q('e-vapor').setAttribute('opacity', S.spaceHeater && S.wet > 0.02 ? 0.8 : 0); q('e-vapor').setAttribute('transform', `translate(0 ${-((t * 22) % 28)})`);
  // attic
  const atticSig = String(S.bayMat);     // (only touch the picture when something changed)
  if (atticSig !== updateVisuals.attic) { updateVisuals.attic = atticSig;
    for (const el of document.querySelectorAll('.a-bay')) el.setAttribute('fill', BAY_COL[S.bayMat]);
    for (let m = 1; m < 4; m++) q('a-tex' + m).style.display = S.bayMat === m ? '' : 'none';
  }
  q('l-poker').setAttribute('transform', S.pokerIn ? 'translate(300 604) rotate(-36)' : 'translate(462 632) rotate(-90)');
}

// ---------------------------------------------------------------- the close-up's Start button and timer (time since Start, real time)
const fmtClock = s => { const h = Math.floor(s / 3600), m = Math.floor((s - h * 3600) / 60), sec = Math.floor(s - h * 3600 - m * 60);
  return h ? `${h}:${m < 10 ? '0' : ''}${m}:${sec < 10 ? '0' : ''}${sec}` : `${m}:${sec < 10 ? '0' : ''}${sec}`; };
function renderClock() { $('cuClock').textContent = fmtClock(cu.time || 0); }
function renderGo() { $('cuGo').textContent = cu.paused ? STR.resume : STR.pause; $('cuGo').classList.toggle('paused', !!cu.paused); $('cuGo').disabled = !cu.started;
  $('cuZero').textContent = STR.tReset; renderEnd(); lockCtrl(); }
// once the timer has started, a line under it says when this run will end (close-ups with no clear end show nothing)
// the small pop-up that says the run is complete (it shows when a run ends and everything pauses; OK, Resume, Reset or leaving hides it)
function showDone(on) { const d = $('cuDone'); if (!d) return; if (on) { $('cuDoneR').textContent = cu.sc.doneText ? cu.sc.doneText() : ''; $('cuDoneR').hidden = !cu.sc.doneText; $('cuDoneS').textContent = STR.doneS; $('cuDoneOk').textContent = STR.doneOk; } d.hidden = !on; if (on) $('cuDoneOk').focus(); }
$('cuDoneOk').onclick = () => showDone(false);
function renderEnd() { const t = cu.item && cu.started && cu.sc.endText ? cu.sc.endText() : ''; if ($('cuEnd').textContent !== t) $('cuEnd').textContent = t; $('cuEnd').hidden = !t; }
$('cuGo').onclick = () => { if (!cu.started) return; cu.paused = !cu.paused; if (!cu.paused) showDone(false); renderGo(); };      // Pause: everything frozen in place; Resume carries on
$('cuZero').onclick = () => $('cuReset').click();                                                // Reset: the object and the timer back to the start
const timer = { t: 0, on: false }, renderTimer = () => {};      // (the old tool-bar timer is gone)

// ---------------------------------------------------------------- main loop
let last = performance.now(), slow = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  // (in a close-up, time only passes once a control has started it, and stands still while paused)
  const go = !cu.item || (cu.started && !cu.paused);
  SIM.step(S, go ? dt * TS : 0);
  updateVisuals(now / 1000, dt);
  drawCloseup(dt, go);
  slow += dt;
  if (slow > 0.25) { slow = 0; if (heatcam) paintHeat(); updatePins(); refreshCloseupText(); }
  requestAnimationFrame(frame);
}
// ---------------------------------------------------------------- languages
const deepMerge = (b, o) => { const r = { ...b }; for (const k in o) r[k] = o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) && b[k] && typeof b[k] === 'object' ? deepMerge(b[k], o[k]) : o[k]; return r; };
function setLang(code) {
  const lang = I18N[code] ? code : 'en';
  STR = lang === 'en' ? I18N.en : deepMerge(I18N.en, I18N[lang]);
  const rtl = lang === 'ar';
  $('app').dir = rtl ? 'rtl' : 'ltr'; document.documentElement.lang = lang; cx.direction = rtl ? 'rtl' : 'ltr';
  $('lang').value = lang;
  applyText(); hideHover(); $('thermoTip').hidden = true;
  if (room) $('roomTitle').textContent = STR.rooms[room];
  if (!$('modal').hidden) closeModal();
  if (cu.item) {
    if (!$('cuDone').hidden) showDone(true);     // (the end pop-up changes language too)
    $('cuTitle').textContent = STR.items[cu.item];
    setScale(); cuRenderCtrl();
  }
  fitSide();
}
$('lang').innerHTML = LANGS.map(([c, n]) => `<option value="${c}">${n}</option>`).join('');
$('lang').addEventListener('change', e => setLang(e.target.value));
applyText(); setOutside(-10); updateToolbelt();
requestAnimationFrame(frame);
// test hook: run the game forward quickly (simulation + close-up), collecting the close-up's temperature rows
function advance(sec, every = 0.1, dt = 1 / 60, ts = TS) {
  const out = []; let next = 0, t = 0; const keep = TS; TS = ts;
  for (let i = 0; i < Math.round(sec / dt); i++) {
    if (cu.item && (!cu.started || cu.paused) && !cu.clockDone) { cu.started = true; cu.paused = false; renderGo(); }     // (advancing time means the experiment is running, until its end)
    SIM.step(S, dt * TS); drawCloseup(dt); t += dt;
    if (t >= next - 1e-9) { next += every; out.push({ t: +t.toFixed(3), rows: cu.sc ? cu.sc.temps().map(r => +r[1].toFixed(3)) : [] }); }
  }
  TS = keep; return out;
}
// (a link ending in #pan, #pot, ... opens that close-up straight away: handy for reviewing them one at a time)
function openFromHash() { const it = (location.hash || '').slice(1); if (!ITEMS[it]) return;
  if (cu.item) closeCloseup(); enterRoom(ITEMS[it].room); setTimeout(() => openCloseup(it), 700); }
setTimeout(openFromHash, 300);
window.addEventListener('hashchange', openFromHash);      // (changing #pan to #pot in the link opens the new close-up without reloading)
window.__PH = { get STR() { return STR; }, FONTS, setLeak: v => WALL_LEAK = v, setFurnQ: v => FURN_Q = v, setPokerG: v => POKER_G = v, setFog: v => FOG_RATE = v, setBB: (g, r, j, ri) => { BB_GLASS = g; BB_ROOM = r; if (j) BB_JET = j; if (ri) BB_RISE = ri; }, S, SIM, SCENES, advance, timer, thermos, setSpeed: v => setSpeed(v), get TS() { return TS; }, DOTLOG, enterRoom, exitRoom, openCloseup, closeCloseup, cu, setLang: c => setLang(c) };
})();
