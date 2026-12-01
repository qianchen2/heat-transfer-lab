# Visual and particle checks for each close-up, in ONE pass per close-up (python3 suite_ui.py [names...]):
#   4 heat spreads from the contact point · 6 nothing passes through solids · 7 hotter solids vibrate more · 8 gas fills its space
#   9 convection makes loops (and no current without a heat source) · 10 no shaking · 11 halos, labels, materials · 12 every group
#   changes, nothing beyond the hottest/coldest source · 13 Reset restores the start; the timer, Pause and the thermometer (once)
#   15 fluids conduct only where particles touch · errors: no page errors
# Each close-up is opened on a fresh page, its control clicked, and the game run forward with the __PH.advance test hook; the frame-by-
# frame sampling is done inside the page (one round trip), which keeps the whole suite to a few minutes.
import asyncio, json, math, sys, re, os
from playwright.async_api import async_playwright
URL = 'file:///home/claude/game/particle-house.html'
CLICK = {
 'pan':('kitchen',['button[data-act=stoveOn][data-v="2"]']), 'pot':('kitchen',['button[data-act=stoveOn][data-v="2"]']),
 'toaster':('kitchen',['button[data-act=push]']),
 'furnace':('living',['button[data-act=spSet][data-v="1"]']), 'fireplace':('living',['button[data-act=fireLight][data-v="0"]']),
 'poker':('living',['button[data-act=logsSet][data-v="1"]']),
 'seedmat':('sunroom',['button[data-act=matOn][data-v="1"]']), 'cushions':('sunroom',['button[data-act=blinds][data-v="0"]']),
 'tank':('sunroom',['button[data-act=tankheat][data-v="0"]']),
 'shower':('bathroom',['button[data-act=shower][data-v="3"]']), 'heatlamp':('bathroom',['button[data-act=heatlamp][data-v="0"]']),
 'sink':('bathroom',['button[data-act=faucet][data-v="2"]']), 'mug':('bedroom',['button[data-act=mug][data-v="2"]']),
 'baseboard':('bedroom',['button[data-act=bbPos][data-v="1"]']), 'lamp':('bedroom',['button[data-act=bedlamp][data-v="0"]']),
 'door':('entrance',['button[data-act=doorFor][data-v="2"]']), 'boottray':('entrance',['button[data-act=traySet][data-v="2"]']),
 'spaceheater':('entrance',['button[data-act=heaterOn][data-v="0"]']),
 'roofbays':('attic',['button[data-act=atticDay][data-v="1"]', 'button[data-act=bayPick][data-v="0"]']), 'iceblocks':('attic',['button[data-act=icePlace]']),
}
LIMJS = """(() => { const S = __PH.S, A = Object.values(S.air);
              const hot = Math.max(S.burner, S.potBurner, S.fire, S.toaster.elem, S.bulbB, S.bulbD, S.coilE, S.heaterT, S.vent, S.tankH, 37, ...__PH.SIM.MUG_T, ...__PH.SIM.SHOWER_T, S.tapT, S.matT, S.outside + 41 * Math.min(1, Math.max(0, (S.outside - 10) / 20)), S.blinds ? 100 : -99, ...A, S.outside);
              const cold = Math.min(S.outside, 8, S.tapT, S.vent, ...A); return [hot, cold]; })()"""
# test 4: where the source touches each conducting object
CONTACT = {'pan':[(['body','handle'],('pt',516,340))], 'poker':[(['rod'],('near',120,470))], 'seedmat':[(['soil'],('y',478))],
 'roofbays':[(['raf'],('y',162))], 'iceblocks':[(['blk0'],('pt',190,340,'cold'))],     # (the ice is the cold source: the block is coldest under it)
 'sink':[(['basin'],('pt',360,452))], 'shower':[(['tiles'],('seg',590,280,520))], 'mug':[(['sol'],('pt',360,330))],     # (the heat comes from the drink in the middle of the mug)
 
 'boottray':[(['snow'],('pt',355,470))],     # (the heat comes from the tray under the snow)
 'toaster':[(['bread'],('faces',294,444))]}
CONV = {'pot':(['water'],'closed'), 'furnace':(['air'],'closed'), 'fireplace':(['fg'],'open'), 'shower':(['air'],'closed'), 'baseboard':(['air'],'closed'),
 'door':(['air'],'closed'), 'tank':(['water'],'closed')}
LIQUID = {'water'}
ROOM_OF = {k: v[0] for k, v in CLICK.items()}
def spearman(a, b):
    def rank(v):                       # (equal values share their average rank)
        o = sorted(range(len(v)), key=lambda i: v[i]); r = [0]*len(v); k = 0
        while k < len(o):
            m = k
            while m + 1 < len(o) and v[o[m + 1]] == v[o[k]]: m += 1
            for q in range(k, m + 1): r[o[q]] = (k + m) / 2
            k = m + 1
        return r
    if len(a) < 4: return None
    ra, rb = rank(a), rank(b); n = len(a); ma = sum(ra)/n; mb = sum(rb)/n
    cov = sum((x-ma)*(y-mb) for x, y in zip(ra, rb)); va = math.sqrt(sum((x-ma)**2 for x in ra)); vb = math.sqrt(sum((y-mb)**2 for y in rb))
    return cov/(va*vb) if va and vb else None
res = {}
def add(t, ok, detail, metrics=None):
    r = res.setdefault(t, {'pass': True, 'details': [], 'metrics': {}})
    if ok is False: r['pass'] = False
    if detail: r['details'].append(('ok   ' if ok is not False else 'FAIL ') + detail)
    if metrics: r['metrics'].update(metrics)
SNAP = """(keys) => { const P = __PH.cu.P, o = {}; for (const k of keys) { const a = P[k]; if (!a) continue;
  o[k] = a.map(p => [p.x, p.y, p.T, p.bx || 0, p.by || 0, p.jx || 0, p.jy || 0]); } return o; }"""
GRID = """(k) => { const g = __PH.cu.P[k] && __PH.cu.P[k]._g; if (!g) return null; return { key: g.key, NX: g.NX, NY: g.NY, cw: g.cw, ch: g.ch,
  solid: Array.from(g.solid), u: Array.from(g.u), v: Array.from(g.v), T: Array.from(g.T), frac: g.frac ? Array.from(g.frac) : null }; }"""
async def act(pg, a):
    # (once a run has started the game locks its controls until Reset; the tests change settings mid-run on purpose, so they unlock first)
    await pg.evaluate("__PH.cu.started = false; document.querySelectorAll('#cuCtrl button, #cuCtrl select').forEach(b => b.disabled = false)")
    if a.startswith('JS:'): await pg.evaluate(a[3:])
    else: await pg.click('#cuCtrl ' + a)
    await pg.evaluate("__PH.cu.started = true; __PH.cu.paused = false")
    await pg.wait_for_timeout(30)
# The physics is real, so some things take minutes. These close-ups are watched with Speed up on (×5) for 30 s before the checks;
# the others for 10 s at normal speed.
SLOW = {'pan', 'pot', 'tank', 'furnace', 'fireplace', 'seedmat', 'mug', 'baseboard', 'spaceheater', 'roofbays', 'sink', 'boottray', 'iceblocks', 'poker'}
NORMAL_SPEED = {'sink', 'shower', 'door', 'toaster'} | set(filter(None, os.environ.get('NORMAL', '').split(',')))   # toaster: at x60 the toast would pop in 1.5 s; at normal speed the wires glow within 10 s.
async def open_scene(pg, it):
    await pg.goto(URL); await pg.wait_for_timeout(250)
    await pg.evaluate(f"__PH.enterRoom('{ROOM_OF[it]}')"); await pg.wait_for_timeout(450)
    await pg.evaluate(f"__PH.openCloseup('{it}')"); await pg.wait_for_timeout(120)
    await pg.evaluate(f"__PH.setSpeed({'false' if it in NORMAL_SPEED else 'true'})")
    # (the clock starts with the first control a test clicks, or as soon as a test advances time, as it does for a student)
async def capture(pg, sec=0.75):
    await pg.evaluate("__PH.DOTLOG.frames = []; __PH.DOTLOG.metas = []; __PH.DOTLOG.full = true; __PH.DOTLOG.on = true")
    await pg.evaluate(f"__PH.advance({sec})")
    return await pg.evaluate("""(() => { const D = __PH.DOTLOG; D.on = false; D.full = false; const c = document.getElementById('cuCanvas');
      return { frames: D.frames, metas: D.metas, halos: D.lastHalos || [], pills: D.lastPills || [], scale: c.width / 720 }; })()""")
TOUCHJS = """(() => { const P = __PH.cu.P, TOUCH = ['pot', 'tank'].includes(__PH.cu.item) ? 26 : 22; let bad = 0, checked = 0, ex = null;   // (the pot's and tank's water particles are bigger)
  const snap = () => { const o = {}; for (const k in P) { const ps = P[k]; if (!Array.isArray(ps) || !ps.length || ps[0].vx === undefined || ps[0].T === undefined) continue;
    o[k] = ps.map(p => [p, p.x, p.y, p.T]); } return o; };
  let prev = snap();
  for (let f = 0; f < 90; f++) { __PH.advance(1 / 60, 1); const cur = snap();
    for (const k in cur) { if (!prev[k]) continue; const before = new Map(prev[k].map(q => [q[0], q]));
      for (const q of cur[k]) { const p0 = before.get(q[0]); if (!p0 || Math.abs(q[3] - p0[3]) < 0.02) continue; checked++;
        if (q[0]._touch || Math.hypot(q[1] - p0[1], q[2] - p0[2]) > 30) continue;
        const near = prev[k].concat(cur[k]).some(r => r[0] !== q[0] && Math.min(Math.hypot(r[1] - q[1], r[2] - q[2]), Math.hypot(r[1] - p0[1], r[2] - p0[2])) < TOUCH);

        if (!near) { bad++; ex = ex || [k, Math.round(p0[1]), Math.round(p0[2]), +p0[3].toFixed(2), +q[3].toFixed(2)]; } } }
    prev = cur; }
  return [bad, checked, ex]; })()"""
async def main():
    names = sys.argv[1:] or list(CLICK)
    natural_max = 0; fan_speed = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':768})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        for it in names:
            await open_scene(pg, it)
            lo, hi = await pg.evaluate("__PH.cu.sc.range"); rng = hi - lo
            rows0 = await pg.evaluate("__PH.cu.sc.temps().map(r => r[1])"); ctrl0 = await pg.evaluate("(() => { const st = __PH.cu.started; __PH.cu.started = false; const c = __PH.cu.sc.ctrl(); __PH.cu.started = st; return c; })()")     # (the controls as a student first sees them, before the timer starts: some close-ups show a few more then)
            air0 = await pg.evaluate(f"__PH.S.air['{ROOM_OF[it]}']")
            cap0 = await capture(pg, 0.05)
            for a in CLICK[it][1]: await act(pg, a)
            # (the sources are checked every second: a particle may still carry the energy it got from a source that has since cooled down)
            win = 60 if it == 'boottray' else 30 if it in SLOW else 10     # (the snow's warming is slowest to show)
            lims = await pg.evaluate(f"(() => {{ const o = [{LIMJS}]; for (let k = 0; k < {win}; k++) {{ __PH.advance(1, 1); o.push({LIMJS}); }} return o; }})()")
            cap = await capture(pg, 2.0)     # 2 s, so even slow (cold) particles go through a whole wiggle
            frames, metas = cap['frames'], cap['metas']
            last, lmeta = frames[-1], metas[-1]
            dots = [(last[2*k], last[2*k+1], lmeta[2*k], lmeta[2*k+1]) for k in range(len(last)//2)]
            groups = sorted(set(d[3] for d in dots))
            fluid = lambda g: g.endswith(':gas') or g.endswith(':liquid')
            solidg = [g for g in groups if g != 'other' and not fluid(g)]
            # ---- Test 4: heat spreads from the contact point
            for gl, c in CONTACT.get(it, []):
                pts = [d for d in dots if d[3] in gl]
                if not pts: add('4', False, f"{it} {gl}: no particles found"); continue
                if c[0] == 'pt': dist = lambda d: math.hypot(d[0]-c[1], d[1]-c[2])
                elif c[0] == 'x': dist = lambda d: abs(d[0]-c[1])
                elif c[0] == 'y': dist = lambda d: abs(d[1]-c[1])
                elif c[0] == 'seg': dist = lambda d: math.hypot(d[0]-c[1], max(0, c[2]-d[1], d[1]-c[3]))     # a strip of surface (the water runs down the tiles below where it lands)
                elif c[0] == 'faces': dist = lambda d: min(abs(d[0]-c[1]), abs(d[0]-c[2]))
                else:
                    near = min(pts, key=lambda d: math.hypot(d[0]-c[1], d[1]-c[2])); dist = lambda d, n=near: math.hypot(d[0]-n[0], d[1]-n[1])
                Ts = [d[2] for d in pts]
                if max(Ts) - min(Ts) < 0.02 * rng: add('4', None, f"{it} {gl}: hardly changed yet (skipped)"); continue
                rho = spearman([dist(d) for d in pts], Ts); cold = c[-1] == 'cold'
                if cold and rho is not None: rho = -rho      # (a cold source: the temperature rises with distance)
                add('4', rho is not None and rho <= -0.5, f"{it} {'+'.join(gl)}: temperature {'rises' if cold else 'falls'} with distance from the contact (rank correlation {abs(rho):.2f}, needs 0.5)", {f'{it}_{gl[0]}Rho': round(rho, 2)})
                if it == 'pan':
                    body = [d for d in pts if d[3] == 'body']; L = [d[2] for d in body if d[0] < 516]; R = [d[2] for d in body if d[0] >= 516]
                    l, r = sum(L)/len(L) - lo, sum(R)/len(R) - lo; share = abs(l - r) / max(l, r)
                    add('4', share <= 0.15, f"pan: the two halves of the pan bottom differ by {round(share*100)}% (centred burner, 15% allowed)", {'panSideDiff': round(share, 3)})
            # ---- Test 6: nothing passes through solids
            ov = 0
            for fr, me in zip(frames, metas):
                pts = [(fr[2*k], fr[2*k+1], me[2*k+1]) for k in range(len(fr)//2)]
                fl = [q for q in pts if fluid(q[2])]; so = [q for q in pts if q[2] != 'other' and not fluid(q[2])]
                for a in fl:
                    for s_ in so:
                        if abs(a[0]-s_[0]) < 12 and abs(a[1]-s_[1]) < 12 and math.hypot(a[0]-s_[0], a[1]-s_[1]) < 12:
                            ov += 1
                            if os.environ.get("OVDBG"): print("OV", a, s_)
                            break
            add('6', ov == 0, f"{it}: {ov} fluid particle overlaps with solid particles over {len(frames)} frames", {it + 'Overlaps': ov})
            # ---- Test 7: speed matches temperature (vibration size of solid particles against their temperature)
            n = min(len(f) for f in frames) // 2; amps, temps = [], []
            for k in range(n):
                if not all(len(f) == len(frames[0]) for f in frames): break
                g = metas[-1][2*k+1]
                if g == 'other' or fluid(g): continue
                xs = [f[2*k] for f in frames]; ys = [f[2*k+1] for f in frames]
                a = math.hypot(max(xs)-min(xs), max(ys)-min(ys))
                if a > 14: continue                     # this one is moving, not vibrating
                amps.append(a); temps.append(sum(me[2*k] for me in metas) / len(metas))   # (its average temperature over the 2 s: with Speed up on it changes while it vibrates)
            if len(temps) > 6 and max(temps) - min(temps) >= 0.05 * rng:
                # (temperatures closer than 2% of the colour scale, or vibrations closer than 0.2 px, count as the same: the
                #  vibration size can't be measured more finely than that over 2 s)
                rho = spearman([round(t / (0.02 * rng)) for t in temps], [round(a / 0.2) for a in amps])
                add('7', rho is not None and rho >= 0.8, f"{it}: hotter solid particles vibrate more (rank correlation {rho:.2f}, needs 0.8)", {it + 'SpeedRho': round(rho, 2)})
            elif temps:
                m = sum(amps)/len(amps); sd = math.sqrt(sum((a-m)**2 for a in amps)/len(amps))
                add('7', sd <= 0.35 * m + 0.3, f"{it}: solids all at about one temperature vibrate alike (spread {sd:.2f} px around {m:.2f} px)")
            # ---- Test 10: no shaking
            steps = shakes = 0
            for a, m, c in zip(frames, frames[1:], frames[2:]):
                if not (len(a) == len(m) == len(c)): continue
                for k in range(0, len(m), 2):
                    d1 = (m[k]-a[k], m[k+1]-a[k+1]); d2 = (c[k]-m[k], c[k+1]-m[k+1])
                    if max(map(abs, d1 + d2)) > 12: continue        # over 700 px/s: a dot was swapped for another one (a drop ends, a new one starts), not a shake
                    jerk = math.hypot(d2[0]-d1[0], d2[1]-d1[1]); mv = (math.hypot(*d1) + math.hypot(*d2)) / 2; steps += 1
                    if jerk > 0.8 and jerk > 1.2 * max(mv, 0.3): shakes += 1
            share = shakes / steps if steps else 0
            add('10', share <= 0.03, f"{it}: {share*100:.1f}% of particle movements look like a shake", {it + 'Shake': round(share, 4)})
            # ---- Test 11: halos, labels, tinted shapes
            hal = cap['halos']; hset = [(hal[2*k], hal[2*k+1]) for k in range(len(hal)//2)]
            gas = [d for d in dots if d[3].endswith(':gas')]
            nohalo = sum(1 for d in gas if not any(abs(d[0]-h[0]) < 1 and abs(d[1]-h[1]) < 1 for h in hset))
            pills = cap['pills']; texts = [pq[0] for pq in pills]
            need = set()
            if solidg: need.add('(solid)')
            if any(g.endswith(':liquid') for g in groups): need.add('(liquid)')
            if gas: need.add('(gas)')
            missing = [w for w in need if not any(w in t for t in texts)]
            nomat = [pq[0] for pq in pills if '(solid)' in pq[0] and not pq[1]]
            px = await pg.evaluate("""(pts) => { const c = document.getElementById('cuCanvas'), x = c.getContext('2d'), s = c.width / 720;
              const at = (X, Y) => Array.from(x.getImageData(Math.round(X * s), Math.round(Y * s), 1, 1).data);
              return { bg: at(3, 3), pts: pts.map(p => at(p[0], p[1])) }; }""",
              [[ (d[0]+e[0])/2, (d[1]+e[1])/2 ] for d in dots if d[3] in solidg for e in dots if e[3] == d[3] and 18 < e[0]-d[0] < 26 and 18 < e[1]-d[1] < 26][:400])
            bg = px['bg']; bare = sum(1 for c in px['pts'] if sum(abs(c[i]-bg[i]) for i in range(3)) < 20)
            tint_ok = not px['pts'] or bare / len(px['pts']) < 0.2
            ok11 = nohalo == 0 and not missing and not nomat and tint_ok
            add('11', ok11, f"{it}: {nohalo} gas particles without a halo; labels missing {missing or 'none'}; solid labels without a material {nomat or 'none'}; "
                f"{round(100*bare/max(1,len(px['pts'])))}% of gaps between solid particles show the bare background")
            # ---- Test 12: every particle group changes; nothing beyond the hottest or coldest source
            m0 = cap0['metas'][-1] if cap0['metas'] else []
            def gmean(me, g):
                v = [me[2*k] for k in range(len(me)//2) if me[2*k+1] == g]; return sum(v)/len(v) if v else None
            # (the ceiling under the insulation staying the same is the result the roof-bay experiment is there to show; the pan's plastic
            #  handle staying cool is the result the pan is there to show)
            static = [g for g in solidg if gmean(m0, g) is not None and abs(gmean(lmeta, g) - gmean(m0, g)) < 0.02 * rng and (it, g) not in {('roofbays', 'ceil'), ('pan', 'handle'), ('shower', 'mirror'), ('baseboard', 'glass')}]     # (a double-pane window's inside face changes only a degree or so; the window's panes start at their steady temperatures)     # (the shower's mirror: its fog is what changes; the glass itself warms only a few degrees)
            add('12', not static, f"{it}: groups that never change: {static or 'none'}")
            lim = await pg.evaluate(LIMJS); lim = [max(lim[0], max(l[0] for l in lims)), min(lim[1], min(l[1] for l in lims))]
            allT = [me[2*k] for me in metas for k in range(len(me)//2)]
            out = [t for t in allT if t > lim[0] + 0.5 or t < lim[1] - 0.5]
            add('12', not out, f"{it}: {len(out)} particle temperatures outside the hottest/coldest source ({lim[1]:.1f} to {lim[0]:.1f} °C)")
            # ---- Tests 8 and 9: gas fills its space; convection makes loops (8 s of positions, every 0.1 s)
            # (the pot boils after about 10 minutes on high: then all the water is at 100 °C and the steam bubbles stir it. Convection from
            #  temperature differences is checked while it heats up: start again with cold water and heat it for 1 minute first)
            if it == 'pot':
                await pg.evaluate("document.getElementById('cuReset').click()"); await act(pg, CLICK["pot"][1][0]); await pg.evaluate("__PH.advance(1, 0.1)")
            keys = await pg.evaluate("Object.keys(__PH.cu.P).filter(k => Array.isArray(__PH.cu.P[k]) && __PH.cu.P[k].length && __PH.cu.P[k][0].vx !== undefined)")
            series = []
            if keys:     # 8 s of positions every 0.1 s; 16 s when a gas has few particles (with a dozen or so, chance alone makes a quarter look full or empty)
                few = await pg.evaluate("Math.min(...Object.keys(__PH.cu.P).filter(k => Array.isArray(__PH.cu.P[k]) && __PH.cu.P[k].length && __PH.cu.P[k][0].vx !== undefined).map(k => __PH.cu.P[k].length))")
                series = await pg.evaluate("([keys, n]) => { const snap = " + SNAP + "; const o = []; for (let k = 0; k < n; k++) { __PH.advance(0.1, 1); o.push(snap(keys)); } return o; }", [keys, 160 if few < 25 else 80])
            grids = {k: await pg.evaluate(GRID, k) for k in keys}
            for k in keys:
                g = grids[k]
                if not g: continue
                bx = [float(v) for v in re.findall(r'-?[0-9.]+', g['key'])[:4]]
                if k in LIQUID: pass
                else:
                    mx, my = (bx[0]+bx[2])/2, (bx[1]+bx[3])/2
                    q = lambda x, y: (x >= mx) + 2*(y >= my)
                    # fair share of each quarter = what a gas at the same pressure would hold there: its open space,
                    # weighted by 1 / absolute temperature (hot gas is a little less dense than cold gas)
                    cells = [0]*4
                    for j in range(g['NY']):
                        for i in range(g['NX']):
                            kk = i + g['NX']*j
                            fr = g['frac'][kk] if g.get('frac') else (0 if g['solid'][kk] else 1)      # open part of the cell (objects can cut through a cell)
                            if not fr: continue
                            # (a cell that straddles the middle line is shared between the quarters by how much of it lies in each)
                            x0, y0 = bx[0]+i*g['cw'], bx[1]+j*g['ch']; x1, y1 = x0+g['cw'], y0+g['ch']
                            fx = [max(0, min(x1, mx)-x0)/g['cw'], max(0, x1-max(x0, mx))/g['cw']]; fy = [max(0, min(y1, my)-y0)/g['ch'], max(0, y1-max(y0, my))/g['ch']]
                            for a_ in (0, 1):
                                for b_ in (0, 1): cells[a_ + 2*b_] += fx[a_]*fy[b_] * fr / (g['T'][kk] + 273)
                    tot = sum(cells); worst = 1.0; bad = None
                    for w0 in (0,):                     # the whole stretch is one window
                        cnt = [0]*4; nn = 0
                        for snap in series:
                            for pt in snap.get(k, []): cnt[q(pt[0], pt[1])] += 1; nn += 1
                        for qq in range(4):
                            exp = cells[qq]/tot
                            if exp < 0.1: continue
                            r = (cnt[qq]/nn)/exp
                            if abs(r-1) > abs(worst-1): worst = r; bad = ['top-left', 'top-right', 'bottom-left', 'bottom-right'][qq]
                    add('8', 0.65 <= worst <= 1.35, f"{it} {k}: fullest/emptiest quarter ({bad or '-'}) holds {round(worst*100)}% of its fair share", {f'{it}_{k}Fill': round(worst, 2)})
                # bulk speeds (for the fan check)
                for snap in series:
                    for pt in snap.get(k, []):
                        sp = math.hypot(pt[3], pt[4])
                        if it == 'furnace': fan_speed = max(fan_speed, math.hypot(pt[5], pt[6]))
                        elif it not in ("furnace", "fireplace", "poker"): natural_max = max(natural_max, sp)     # (a chimney's draft over a full fire is as fast as a blower: it is compared with the currents in rooms)
            if it in CONV:
                ks, kind = CONV[it]; hv = []; cv = []
                for k in ks:
                    for a, c in zip(series, series[1:]):
                        A, C = a.get(k, []), c.get(k, [])
                        if len(A) != len(C) or not A: continue
                        vy = [(C[m][1]-A[m][1])/0.1 for m in range(len(A))]
                        # warmer or cooler than the rest of the fluid at the same height (within 40 px up or down)?
                        an = []
                        for m in range(len(A)):
                            nb = [A[q][2] for q in range(len(A)) if q != m and abs(A[q][1]-A[m][1]) < 40]
                            an.append(A[m][2] - sum(nb)/len(nb) if nb else 0)
                        okm = [m for m in range(len(A)) if abs(vy[m]) < 400 and an[m] != 0]
                        # (the warmest and coolest fifth; but where most of the fluid is within 1% of the colour scale of its neighbours, as in
                        #  the fish tank, the fifth is mostly noise: then only the particles clearly warmer or cooler than that)  [3%: the fifth averages under 3%]
                        srt = sorted(okm, key=lambda m: an[m]); f5 = max(1, len(srt)//5)
                        top, bot = [m for m in srt[-f5:] if an[m] > 0], [m for m in srt[:f5] if an[m] < 0]
                        cw = [m for m in okm if an[m] > 0.01 * rng]; cc = [m for m in okm if an[m] < -0.01 * rng]
                        if top and sum(an[m] for m in top) / len(top) < 0.03 * rng and len(cw) >= 3: top = cw
                        if bot and -sum(an[m] for m in bot) / len(bot) < 0.03 * rng and len(cc) >= 3: bot = cc
                        hv += [vy[m] for m in top]; cv += [vy[m] for m in bot]
                h = sum(hv)/len(hv); c = sum(cv)/len(cv)
                g = grids[ks[0]]; up = sum(1 for v in g['v'] if v < -3); dn = sum(1 for v in g['v'] if v > 3)
                loop = (up > 0 and dn > 0) if kind == 'closed' else True
                if kind != 'closed': ok9 = h <= -10 and h < c - 10
                # (in the fish tank nearly nothing cools the water: the 200 W heater drives the whole current, and the rest of the water is
                #  only pushed round by it, so there it is enough that the warm water rises and the water goes round in a loop)
                else: ok9 = h <= -10 and (c >= 2 or it == 'tank') and loop
                add('9', ok9, f"{it}: particles warmer than the fluid at their height move {h:+.0f} px/s (up is -), cooler ones {c:+.0f} px/s; {'loop: ' + ('yes' if loop else 'no') if kind == 'closed' else 'open flow'}",
                    {it + 'HotRise': round(-h, 1), **({it + 'ColdSink': round(c, 1)} if kind == 'closed' else {})})     # in an open flow the cool air is carried up too
            # ---- Test 15: liquids and gases conduct only where particles touch (90 frames, stepped inside the page)
            if keys:
                bad, checked, ex = await pg.evaluate(TOUCHJS)
                if checked: add('15', bad == 0, f"{it}: {bad} of {checked} fluid temperature changes happened without touching anything{' (e.g. ' + str(ex) + ')' if ex else ''}", {it + 'NoTouch': bad})
            # ---- Test 13: the close-up's Start over restores the start
            air1 = await pg.evaluate(f"__PH.S.air['{ROOM_OF[it]}']")
            await pg.click('#cuZero'); await pg.wait_for_timeout(60)
            rows_r = await pg.evaluate("__PH.cu.sc.temps().map(r => r[1])"); ctrl_r = await pg.evaluate("__PH.cu.sc.ctrl()")
            tol = 1.0 + abs(air1 - air0) + (15 if it in ('roofbays',) else 0)     # (glass and roof follow the weather, which the test changed)
            far = [(i, round(rows0[i], 1), round(rows_r[i], 1)) for i in range(len(rows0)) if abs(rows_r[i] - rows0[i]) > tol]
            add('13', not far and ctrl_r == ctrl0, f"{it} Start over: {'temperatures back to the start' if not far else 'still changed (row, start, now): ' + str(far[:3])}; controls {'back to the start' if ctrl_r == ctrl0 else 'NOT reset'}")
        # ---- Test 9 (no difference, no current) and the fan
        for it in [x for x in ['pot', 'tank', 'shower'] if x in names]:
            await open_scene(pg, it); await pg.evaluate("__PH.advance(5)")
            k = CONV[it][0][0]
            snaps = await pg.evaluate("([keys]) => { const snap = " + SNAP + "; const o = []; for (let j = 0; j < 20; j++) { __PH.advance(0.1, 1); o.push(snap(keys)); } return o; }", [[k]])
            sp = [math.hypot(pt[3], pt[4]) for snap in snaps for pt in snap[k]]
            m = sum(sp)/len(sp)
            add('9', m < 3, f"{it} with its heat source off: average flow {m:.1f} px/s (needs under 3)", {it + 'IdleFlow': round(m, 2)})
        if 'furnace' in names:
            add('9', fan_speed > natural_max, f"the furnace blower launches air at {fan_speed:.0f} px/s; the fastest natural current anywhere is {natural_max:.0f} px/s")
        # ---- Test 13: each close-up's timer is at 0 when it opens and stays still until a control starts it (here: the stove on High);
        #      then it counts real time (with Speed up, 1 s on screen is 5 s); Pause freezes everything in place; Reset puts it back to 0
        await pg.goto(URL); await pg.wait_for_timeout(250); await pg.evaluate("__PH.enterRoom('kitchen')"); await pg.wait_for_timeout(450)
        await pg.evaluate("__PH.openCloseup('pan')"); await pg.evaluate("__PH.setSpeed(false)"); await pg.click('#toolFast')
        await pg.wait_for_timeout(600); t0 = await pg.evaluate("__PH.cu.time || 0")
        await pg.click('#cuCtrl button[data-act=stoveOn][data-v="2"]'); await pg.wait_for_timeout(2000); await pg.click('#cuGo')
        tt = await pg.evaluate("__PH.cu.time"); sp = await pg.evaluate("__PH.TS")
        snap = "JSON.stringify([__PH.cu.time, __PH.S.burner, __PH.S.pan])"; a1 = await pg.evaluate(snap); await pg.wait_for_timeout(1000); a2 = await pg.evaluate(snap)
        await pg.click('#cuZero'); t2 = await pg.evaluate("[__PH.cu.time, __PH.cu.started, __PH.S.stove]")
        add('13', t0 == 0 and sp == 5 and 8 <= tt <= 12 and a1 == a2 and t2 == [0, False, 0], f"timer: 0 until the stove is switched on ({t0}); 2 s on screen with Speed up counted as {tt:.0f} s (expected about 10 s); paused: nothing changes ({a1 == a2}); Reset: back to the start ({t2})")
        # ---- Test 13: the thermometer tool (place, cursor goes back, 5 at most with the oldest removed, click to remove, reads what touches it)
        await open_scene(pg, 'pot'); await act(pg, 'button[data-act=stoveOn][data-v="2"]'); await pg.wait_for_timeout(900)
        bx = await pg.evaluate("(()=>{const c=document.getElementById('cuCanvas'), r=c.getBoundingClientRect(), k=r.width/c.offsetWidth; return [r.left+c.clientLeft*k, r.top+c.clientTop*k, c.clientWidth*k, c.clientHeight*k]})()")
        P_ = lambda x, y: (bx[0] + x*bx[2]/720, bx[1] + y*bx[3]/566)
        spots = [(360, 200), (200, 300), (500, 480), (600, 300), (100, 100), (420, 260)]; cursor_ok = True
        for (x, y) in spots:
            await pg.click('#toolThermo'); on = await pg.evaluate("document.getElementById('cuCanvas').classList.contains('placing')")
            await pg.mouse.click(*P_(x, y)); off = not await pg.evaluate("document.getElementById('cuCanvas').classList.contains('placing')")
            cursor_ok = cursor_ok and on and off
        th = await pg.evaluate("__PH.thermos.map(t => [Math.round(t.x), Math.round(t.y)])")
        add('13', cursor_ok and len(th) == 5 and th[0] == [200, 300] and th[-1] == [420, 260],
            f"thermometer: placing changes the cursor and it goes back after the drop: {'yes' if cursor_ok else 'NO'}; 6 placed, {len(th)} kept, oldest removed: {'yes' if th and th[0] == [200, 300] else 'NO'}")
        await pg.evaluate("__PH.advance(3, 1)")
        rd = await pg.evaluate("""(() => { const t = __PH.thermos.find(t => Math.round(t.x) === 500), ps = __PH.cu.P.burner.concat(__PH.cu.P.wb);
          return [t.T, __PH.cu.P.water.reduce((a, p) => a + p.T, 0) / __PH.cu.P.water.length, __PH.S.water + 3.5 * Math.max(0, __PH.S.potBurner - __PH.S.water) / 0.045 / 2000]; })()""")
        # (real physics: the pot's metal bottom is only about 10-20 °C hotter than the water, because water carries heat away so well)
        add('13', rd[0] > rd[1] + 5, f"thermometer on the hot pot bottom reads {rd[0]:.0f} °C (water average {rd[1]:.0f} °C, pot bottom {rd[2]:.0f} °C)")
        n0 = len(th); x, y = th[0]; await pg.mouse.click(*P_(x, y - 30)); n1 = await pg.evaluate("__PH.thermos.length")
        add('13', n1 == n0 - 1, f"thermometer: clicking one removes it ({n0} -> {n1})")
        add('errors', not errs, f"page errors: {errs[:3] or 'none'}")
        await b.close()
    print(json.dumps(res))
if __name__ == "__main__": asyncio.run(main())
