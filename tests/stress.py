# A student who doesn't follow the script: pausing and resuming, leaving mid-run and coming back, switching language mid-run and
# at the end, pressing Resume after the end, thermometers across a Reset, and opening every close-up three times without reloading.
import asyncio, os, json
from playwright.async_api import async_playwright
URL = 'file://' + os.path.join(os.path.dirname(os.path.abspath(__file__)), 'particle-house.html')
res = []
def ok(c, m): res.append(('ok   ' if c else 'FAIL ') + m); print(res[-1], flush=True)
ST = """(() => { const c = [...document.querySelectorAll('#cuCtrl button, #cuCtrl select')]; return { t: __PH.cu.time || 0, started: !!__PH.cu.started, paused: !!__PH.cu.paused,
  done: !!__PH.cu.clockDone, n: c.length, locked: c.length > 0 && c.every(e => e.disabled), free: c.every(e => !e.disabled), pop: !document.getElementById('cuDone').hidden,
  why: document.getElementById('cuDoneR').textContent, end: document.getElementById('cuEnd').textContent, go: document.getElementById('cuGo').disabled,
  temps: __PH.cu.sc.temps().map(r => Math.round(r[1] * 10) / 10) }; })()"""
RUN = "(() => { while (!__PH.cu.clockDone && __PH.cu.time < 900) __PH.advance(2, 999, 1 / 20, 5); })()"
async def fresh(pg, it): await pg.goto('about:blank'); await pg.goto(URL + '#' + it); await pg.wait_for_timeout(1300)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 768}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        # Pause before the start does nothing; Pause mid-run freezes the timer and every temperature; Resume carries on
        await fresh(pg, 'pot'); s0 = await pg.evaluate(ST)
        await pg.click('#cuCtrl button[data-act=stoveOn][data-v="2"]'); await pg.evaluate("__PH.advance(10)")
        await pg.click('#cuGo'); a = await pg.evaluate(ST); await pg.wait_for_timeout(1500); b_ = await pg.evaluate(ST)
        await pg.click('#cuGo'); await pg.wait_for_timeout(1500); c = await pg.evaluate(ST)
        ok(s0['go'] and a['paused'] and a['t'] == b_['t'] and a['temps'] == b_['temps'] and not c['paused'] and c['t'] > b_['t'],
           f"Pause is greyed out before the start; Pause freezes the timer ({a['t']:.1f} → {b_['t']:.1f} s) and temperatures; Resume carries on ({c['t']:.1f} s)")
        # leaving mid-run and coming back: a fresh start
        for it, click in [('boottray', 'button[data-act=traySet][data-v="1"]'), ('roofbays', 'button[data-act=atticDay][data-v="1"]'), ('iceblocks', 'button[data-act=icePlace]')]:
            await fresh(pg, it); s0 = await pg.evaluate(ST)
            if it == 'roofbays': await pg.click('#cuCtrl ' + click); click = 'button[data-act=bayPick][data-v="0"]'
            await pg.click('#cuCtrl ' + click); await pg.evaluate("__PH.advance(15)")
            await pg.click('#cuBack'); await pg.wait_for_timeout(300); await pg.evaluate(f"__PH.openCloseup('{it}')"); await pg.wait_for_timeout(500); s1 = await pg.evaluate(ST)
            moved = [(x, y) for x, y in zip(s0['temps'], s1['temps']) if abs(x - y) > 0.5]
            ok(s1['t'] == 0 and not s1['started'] and s1['free'] and not moved, f"{it}: leaving mid-run and coming back starts fresh (timer {s1['t']}, controls free {s1['free']}, temperatures changed {moved[:3]})")
        # switching language mid-run: the run carries on, controls stay locked, the end line changes language; at the end the pop-up does too
        await fresh(pg, 'furnace'); await pg.click('#cuCtrl button[data-act=spSet][data-v="0"]'); await pg.evaluate("__PH.advance(10)")
        e0 = (await pg.evaluate(ST))['end']; await pg.select_option('#lang', 'fr'); await pg.wait_for_timeout(1200); s1 = await pg.evaluate(ST)
        ok(s1['started'] and s1['locked'] and s1['end'] != e0 and s1['end'] == await pg.evaluate("__PH.STR.ends.room(26)") and s1['t'] > 50,
           f"switching language mid-run: still running ({s1['t']:.0f} s), controls locked, end line now {s1['end']!r}")
        await pg.evaluate(RUN); w0 = (await pg.evaluate(ST))['why']; await pg.select_option('#lang', 'uk'); await pg.wait_for_timeout(300); s2 = await pg.evaluate(ST)
        want = await pg.evaluate("__PH.STR.done.room(26)")
        ok(s2['pop'] and s2['why'] == want and s2['why'] != w0, f"switching language at the end: the pop-up changes language too ({w0!r} → {s2['why']!r})")
        await pg.select_option('#lang', 'en')
        # Resume after the end: the pop-up goes, the timer stays at the end, no second pop-up, controls stay gone; Reset still works
        await fresh(pg, 'pan'); await pg.click('#cuCtrl button[data-act=stoveOn][data-v="2"]'); await pg.evaluate(RUN); e = await pg.evaluate(ST)
        await pg.click('#cuGo'); await pg.wait_for_timeout(2000); r1 = await pg.evaluate(ST)
        await pg.click('#cuZero'); await pg.wait_for_timeout(200); r2 = await pg.evaluate(ST)
        ok(e['done'] and not r1['pop'] and not r1['paused'] and r1['t'] == e['t'] and r1['n'] == 0 and r2['t'] == 0 and r2['free'],
           f"Resume after the end: pop-up gone, timer stays at {r1['t']:.0f} s, no new pop-up, controls stay gone; Reset brings them back")
        # thermometers across a Reset: they stay where they were put and read the restarted close-up
        await fresh(pg, 'pot'); await pg.click('#cuCtrl button[data-act=stoveOn][data-v="2"]'); await pg.evaluate("__PH.advance(40)")
        bx = await pg.evaluate("(()=>{const c=document.getElementById('cuCanvas'), r=c.getBoundingClientRect(), k=r.width/c.offsetWidth; return [r.left+c.clientLeft*k, r.top+c.clientTop*k, c.clientWidth*k, c.clientHeight*k]})()")
        for x, y in [(360, 440), (360, 200)]:
            await pg.click('#toolThermo'); await pg.mouse.click(bx[0] + x * bx[2] / 720, bx[1] + y * bx[3] / 566)
        await pg.wait_for_timeout(600); hot = await pg.evaluate("__PH.thermos.map(t => Math.round(t.T))")
        await pg.click('#cuZero'); await pg.wait_for_timeout(3000); cold = await pg.evaluate("__PH.thermos.map(t => Math.round(t.T))")
        ok(len(cold) == 2 and max(hot) > 40 and max(cold) < 30, f"thermometers stay through Reset and read the restarted pot (before {hot} °C, after {cold} °C)")
        # every close-up opened three times in a row without reloading the page: each time a fresh start, and no errors
        await pg.goto('about:blank'); await pg.goto(URL); await pg.wait_for_timeout(500)
        items = await pg.evaluate("Object.keys(__PH.SCENES)"); rooms = await pg.evaluate("(() => { const o = {}; for (const g of document.querySelectorAll('[data-item]')) { const r = g.closest('[id^=room-]'); if (r) o[g.dataset.item] = r.id.slice(5); } return o; })()")
        first, bad = {}, []
        for rnd in range(3):
            for it in items:
                await pg.evaluate(f"__PH.enterRoom('{rooms[it]}')"); await pg.wait_for_timeout(420); await pg.evaluate(f"__PH.openCloseup('{it}')"); await pg.wait_for_timeout(150)
                s = await pg.evaluate(ST); first.setdefault(it, s['temps'])
                if s['t'] != 0 or s['started'] or not s['free'] or any(abs(x - y) > 0.5 for x, y in zip(first[it], s['temps'])): bad.append(f"{it} (time {rnd + 1}): {s['temps']} vs {first[it]}")
                btn = await pg.query_selector('#cuCtrl button:not([disabled])')
                if btn: await btn.click(); await pg.evaluate("__PH.advance(3)")      # (start something, then leave mid-run)
                await pg.click('#cuBack'); await pg.wait_for_timeout(80); await pg.evaluate("__PH.exitRoom()"); await pg.wait_for_timeout(420)
        ok(not bad, f"every close-up opened 3 times without reloading starts fresh each time {bad[:4]}")
        ok(not errs, f"no page errors {errs[:3]}")
        await b.close()
    bad = [r for r in res if r.startswith('FAIL')]
    print(f"\n{len(res) - len(bad)} ok, {len(bad)} FAILED" if bad else f"\nALL {len(res)} PASSED")
asyncio.run(main())
