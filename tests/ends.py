# End-of-run test: for every close-up and every setting a student can choose, as a student would do it:
#   before: the timer is at 0 and the controls work · choosing: the timer starts, every control locks, the end line shows
#   the run reaches its end within 3 real minutes with Speed up (15 game minutes) · then: everything pauses, the pop-up names
#   the end, the controls are gone · Reset: timer at 0, controls back and unlocked, the pop-up gone, every temperature back to the start.
#   python3 ends.py              -> every setting of every close-up
#   python3 ends.py --one        -> only the slowest setting of each close-up (a quick check)
#   python3 ends.py pan pot ...  -> just these close-ups (every setting)
#   --twice   every setting twice: the end time must repeat (within 10% or half a game minute, 6 real seconds) and the results must be in order both times
#   --langs   each run in a different language (all 8 take turns), so the game is run in every language
# After the runs of a close-up, its results must be in the order the physics says (RESULTS below): e.g. a higher stove setting cooks the
# egg sooner, the black mitten ends warmer than the white one, the empty roof bay changes the attic air most.
import asyncio, json, sys
from playwright.async_api import async_playwright
URL = 'file:///home/claude/game/particle-house.html'
B = lambda a, v=0: f'button[data-act={a}][data-v="{v}"]'
SEL = lambda a, v: f'SEL:select[data-act={a}]={v}'
# each close-up: its room, then its settings, slowest first; a setting is the list of things a student clicks or chooses
RUNS = {
 'pan': ('kitchen', [[B('stoveOn', v)] for v in (0, 1, 2)]), 'pot': ('kitchen', [[B('stoveOn', v)] for v in (0, 1, 2)]),
 'toaster': ('kitchen', [['button[data-act=push]'], [B('bread', 1), 'button[data-act=push]']]),
 'furnace': ('living', [[B('spSet', v)] for v in (2, 1, 0)]), 'fireplace': ('living', [[B('fireLight')]]), 'poker': ('living', [[B('logsSet', v)] for v in (0, 1, 2)]),
 'seedmat': ('sunroom', [[B('matOn', v)] for v in (0, 1, 2)]), 'cushions': ('sunroom', [[B('blinds')]]),
 'tank': ('sunroom', [[B('tankSize', v), B('tankheat')] for v in (2, 1, 0)]),
 'shower': ('bathroom', [[B('shower', v)] for v in (1, 2, 3)]), 'heatlamp': ('bathroom', [[B('heatlamp')]]), 'sink': ('bathroom', [[B('faucet', v)] for v in (2, 0, 1)]),
 'mug': ('bedroom', [[B('mug', v)] for v in (0, 1, 2)]), 'baseboard': ('bedroom', [[B('bbPos', v)] for v in (0, 1)]), 'lamp': ('bedroom', [[B('bedlamp')]]),
 'door': ('entrance', [[B('doorFor', v)] for v in (2, 1, 0)]), 'boottray': ('entrance', [[B('traySet', v)] for v in (0, 1, 2)]), 'spaceheater': ('entrance', [[B('heaterOn')]]),
 'roofbays': ('attic', [[B('atticDay', d), B('bayPick', b)] for d in (0, 1) for b in (2, 1, 0)]),
 'iceblocks': ('attic', [[SEL('iceA', 0), SEL('iceB', 5), B('icePlace')], [SEL('iceA', 2), SEL('iceB', 3), B('icePlace')]]),
}
CAP = 15 * 60          # game seconds: 3 real minutes with Speed up
# what each run ends with (read from the close-up at its end) and the order those results must be in, for the settings in RUNS order
row = lambda name: f"(__PH.cu.sc.temps().find(r => r[0] === '{name}') || [0, NaN])[1]"
dec = lambda v: all(a > b for a, b in zip(v, v[1:])); inc = lambda v: all(a < b for a, b in zip(v, v[1:]))
RESULTS = {
 'pan': (None, lambda t, r: dec(t), 'a higher stove setting cooks the egg white sooner'),
 'pot': (None, lambda t, r: dec(t), 'a higher stove setting boils the water sooner'),
 'toaster': (None, lambda t, r: t[1] < t[0], 'whole wheat (darker) toasts sooner than white'),
 'furnace': (None, lambda t, r: dec(t), 'a higher thermostat setting takes longer to reach'),
 'fireplace': (f"[{row('blackCat')}, {row('whiteCat')}]", lambda t, r: r[0][0] > r[0][1], 'the black cat ends warmer than the white cat'),
 'poker': (row('pokerMid'), lambda t, r: inc(r), 'more logs: the poker gets hotter'),
 'seedmat': (None, lambda t, r: dec(t), 'a hotter mat warms the top of the soil sooner'),
 'cushions': (f"[{row('blackCush')}, {row('whiteCush')}]", lambda t, r: r[0][0] > r[0][1], 'the black cushion ends warmer'),
 'tank': (None, lambda t, r: dec(t), 'a smaller tank (7, 5, 3 L) reaches 40 °C sooner'),
 'shower': (None, lambda t, r: dec(t), 'hotter water fogs the mirror sooner'),
 'heatlamp': (f"[{row('darkTowel')}, {row('whiteTowel')}]", lambda t, r: r[0][0] > r[0][1], 'the dark towel ends warmer'),
 'sink': (row('sinkWater'), lambda t, r: r[0] > r[2] > r[1], 'hot water ends warmest, then warm, then cold'),
 'mug': (row('mugOut'), lambda t, r: inc(r), 'a hotter drink makes a hotter mug'),
 'lamp': (f"[{row('darkPillow')}, {row('lightPillow')}]", lambda t, r: r[0][0] > r[0][1], 'the dark pillowcase ends warmer'),
 'door': (row('hallAir'), lambda t, r: inc(r), 'the longer the door is open (3, 2, 1 min), the colder the hallway'),
 'boottray': (None, lambda t, r: dec(t), 'a hotter tray melts the snow sooner'),
 'spaceheater': (f"[{row('mitBlack')}, {row('mitWhite')}]", lambda t, r: r[0][0] > r[0][1], 'the black mitten ends warmer'),
 'roofbays': (row('atticAir'), lambda t, r: r[0] > r[1] > r[2] and r[3] < r[4] < r[5], 'on both days the empty bay changes the attic air most, then fibreglass, then foam'),
 'iceblocks': ("__PH.S.iceB.map(b => 1 - b.ice / __PH.SIM.ICE_G)", lambda t, r: all(x[0] > x[1] for x in r), 'the metal block melts more of its ice than the non-metal one'),
}
LANGS = ['en', 'fr', 'es', 'ar', 'zh', 'pa', 'tl', 'uk']
STATE = """(() => { const c = [...document.querySelectorAll('#cuCtrl button, #cuCtrl select')];
  return { t: __PH.cu.time || 0, started: !!__PH.cu.started, done: !!__PH.cu.clockDone, paused: !!__PH.cu.paused, n: c.length, locked: c.length > 0 && c.every(e => e.disabled),
    free: c.every(e => !e.disabled), endLine: !document.getElementById('cuEnd').hidden, pop: !document.getElementById('cuDone').hidden, why: document.getElementById('cuDoneR').textContent }; })()"""
TEMPS = "__PH.cu.sc.temps().map(r => [r[0], Math.round(r[1] * 10) / 10])"     # (every temperature the close-up keeps track of)
RUN = f"""(() => {{ while (!__PH.cu.clockDone && __PH.cu.time < {CAP}) __PH.advance(2, 999, 1 / 30, 5); return __PH.cu.time; }})()"""
async def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]; one = '--one' in sys.argv; twice = '--twice' in sys.argv; langs = '--langs' in sys.argv; nrun = 0
    names = args or list(RUNS); res = []; times = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 768}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        for it in names:
            room, sets = RUNS[it]; times[it] = []; passes = []
            for rep_ in range(2 if twice else 1):
              tl, rl = [], []
              for steps in (sets[:1] if one else sets):
                await pg.goto('about:blank'); await pg.goto(URL + '#' + it); await pg.wait_for_timeout(1300)     # (a fresh page: changing only the #name keeps the house as it was)
                if langs: await pg.select_option('#lang', LANGS[nrun % len(LANGS)]); await pg.wait_for_timeout(80)
                nrun += 1
                st0 = await pg.evaluate(STATE); probs = []; T0 = await pg.evaluate(TEMPS)
                if st0['t'] != 0 or st0['started'] or not st0['free']: probs.append('not at 0 with free controls before starting')
                for k, a in enumerate(steps):
                    if a.startswith('SEL:'): sel, v = a[4:].rsplit('=', 1); await pg.select_option('#cuCtrl ' + sel, v)
                    else: await pg.click('#cuCtrl ' + a)
                    if k < len(steps) - 1 and (await pg.evaluate("__PH.cu.started")): probs.append(f'started before the last choice ({a})')
                st1 = await pg.evaluate(STATE)
                if not st1['started'] or not st1['locked'] or not st1['endLine']: probs.append(f"after choosing: started {st1['started']}, locked {st1['locked']}, end line {st1['endLine']}")
                t = await pg.evaluate(RUN); st2 = await pg.evaluate(STATE)
                tl.append(t / 60); rl.append(await pg.evaluate(RESULTS[it][0]) if it in RESULTS and RESULTS[it][0] else None)
                if not st2['done']: probs.append(f'no end after {CAP // 60} game minutes')
                elif not (st2['paused'] and st2['pop'] and st2['why'] and st2['n'] == 0): probs.append(f"at the end: paused {st2['paused']}, pop-up {st2['pop']} ({st2['why']!r}), controls left {st2['n']}")
                await pg.click('#cuZero'); await pg.wait_for_timeout(80); st3 = await pg.evaluate(STATE)
                if st3['t'] != 0 or st3['started'] or not st3['free'] or st3['pop'] or st3['n'] == 0: probs.append('Reset did not bring back the start')
                await pg.wait_for_timeout(300); T3 = await pg.evaluate(TEMPS)
                moved = [f'{a[0]} {a[1]} → {b[1]}' for a, b in zip(T0, T3) if abs(a[1] - b[1]) > 0.5]
                if moved: probs.append('after Reset not back to the starting temperatures: ' + ', '.join(moved[:4]))
                label = ' + '.join(x.split('data-act=')[1].split(']')[0] + ('=' + x.split('"')[1] if '"' in x else '') if 'data-act' in x else x for x in steps)
                times[it].append(round(t / 60, 1))
                res.append(('FAIL ' if probs else 'ok   ') + f"{it} [{label}]: {'ended at ' + str(round(t / 60, 1)) + ' game min (' + str(round(t / 300, 1)) + ' real)' if st2['done'] else 'no end'}" + (' — ' + '; '.join(probs) if probs else ''))
                print(res[-1], flush=True)
              passes.append((tl, rl))
              if it in RESULTS and not one:
                  good = RESULTS[it][1](tl, rl); shown = [round(x, 1) for x in tl] if RESULTS[it][0] is None else [[round(v, 1) for v in x] if isinstance(x, list) else round(x, 1) for x in rl]
                  res.append(('ok   ' if good else 'FAIL ') + f"{it} results in order{' (pass ' + str(rep_ + 1) + ')' if twice else ''}: {RESULTS[it][2]} {shown}"); print(res[-1], flush=True)
            if twice and len(passes) == 2:
                tol = 0.10
                off = [(round(a, 1), round(b, 1)) for a, b in zip(passes[0][0], passes[1][0]) if abs(a - b) > max(tol * a, 0.5)]
                res.append(('FAIL ' if off else 'ok   ') + f"{it} repeats: end times the same both times (within {int(tol * 100)}% or half a game minute)" + (f' — differ: {off}' if off else '')); print(res[-1], flush=True)
        res.append(('FAIL ' if errs else 'ok   ') + f'page errors: {errs[:3] or "none"}')
        await b.close()
    bad = [r for r in res if r.startswith('FAIL')]
    print(f"\n{len(res) - len(bad)} ok, {len(bad)} FAILED" if bad else f"\nALL {len(res)} PASSED")
    sys.exit(1 if bad else 0)
asyncio.run(main())
