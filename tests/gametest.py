# House-level checks for the final build (the close-ups themselves are covered by ends.py and suite_ui.py):
# rooms and their objects, every close-up opens, Speed and the thermometer tool, leaving and resetting, Start over, touch,
# a small window, speed on a slow computer, no page errors.
import asyncio, json, os
from playwright.async_api import async_playwright
URL = 'file://' + os.path.join(os.path.dirname(os.path.abspath(__file__)), 'particle-house.html')
res = []
def ok(c, m): res.append(('PASS' if c else 'FAIL') + ' ' + m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 768}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(400)
        counts = await pg.evaluate("""(() => { const o = {}; for (const r of ['kitchen','living','entrance','bathroom','bedroom','sunroom','attic']) { const g = document.getElementById('room-' + r);
          o[r] = new Set([...g.querySelectorAll('[data-item]')].map(e => e.dataset.item)).size; } return o; })()""")
        ok(all(v >= (2 if r == 'attic' else 3) for r, v in counts.items()), f'every room has at least 3 objects to click (the attic 2): {counts}')
        ok(await pg.evaluate("__PH.TS") == 5 and await pg.evaluate("document.getElementById('toolThermo').disabled"), 'the game starts at Speed ×5; the thermometer is greyed out outside the close-ups')
        # every close-up opens from its room, at Speed ×5, with the thermometer available; Speed toggles; leaving puts the outside back to −10 °C
        items = await pg.evaluate("Object.keys(__PH.SCENES)"); rooms = await pg.evaluate("(() => { const o = {}; for (const g of document.querySelectorAll('[data-item]')) { const r = g.closest('[id^=room-]'); if (r) o[g.dataset.item] = r.id.slice(5); } return o; })()")
        bad = []
        for it in items:
            if it not in rooms: bad.append(it + ': no object in any room'); continue
            await pg.evaluate(f"__PH.enterRoom('{rooms[it]}')"); await pg.wait_for_timeout(450)
            await pg.evaluate("__PH.setSpeed(false)"); await pg.evaluate(f"__PH.openCloseup('{it}')"); await pg.wait_for_timeout(150)
            st = await pg.evaluate("[__PH.cu.item, __PH.TS, document.getElementById('toolThermo').disabled]")
            await pg.click('#toolFast'); s1 = await pg.evaluate("__PH.TS"); await pg.click('#toolFast'); s2 = await pg.evaluate("__PH.TS")
            if st != [it, 5, False] or (s1, s2) != (1, 5): bad.append(f'{it}: {st} speed {s1}/{s2}')
            await pg.evaluate("__PH.S.outside = 30"); await pg.click('#cuBack'); await pg.wait_for_timeout(80)
            if await pg.evaluate("__PH.S.outside") != -10: bad.append(f'{it}: leaving did not put the outside back to −10 °C')
            await pg.evaluate("__PH.exitRoom()"); await pg.wait_for_timeout(420)
        ok(not bad, f'all {len(items)} close-ups open from their rooms at Speed ×5 with the thermometer ready; Speed toggles; leaving resets the outside {bad}')
        # leaving a close-up switches its object off and resets it (only one object runs at a time)
        await pg.evaluate("__PH.enterRoom('kitchen')"); await pg.wait_for_timeout(450); await pg.evaluate("__PH.openCloseup('pot')"); await pg.wait_for_timeout(150)
        await pg.click('#cuCtrl button[data-act=stoveOn][data-v="2"]'); await pg.evaluate("__PH.advance(1)")
        on = await pg.evaluate("[__PH.S.potStove, Math.round(__PH.S.potBurner)]"); await pg.click('#cuBack'); await pg.wait_for_timeout(100)
        off = await pg.evaluate("[__PH.S.potStove, Math.round(__PH.S.potBurner), Math.round(__PH.S.air.kitchen)]")
        ok(on[0] == 3 and off[0] == 0 and off[1] == off[2], f'leaving a close-up switches its object off and resets it (stove {on} -> {off[:2]})')
        await pg.evaluate("__PH.exitRoom()"); await pg.wait_for_timeout(450)
        # Start room over resets only that room; Start over asks first, then resets the whole house
        await pg.evaluate("Object.assign(__PH.S, {door: true, spaceHeater: true, stove: 3, blinds: true}); __PH.S.air.entrance = 2")
        await pg.evaluate("__PH.enterRoom('entrance')"); await pg.wait_for_timeout(520); await pg.click('#btnRoomReset')
        r = await pg.evaluate("[__PH.S.door, __PH.S.spaceHeater, __PH.S.air.entrance, __PH.S.stove]")
        ok(r[:2] == [False, False] and abs(r[2] - 18) < 0.05 and r[3] == 3, f'Start room over resets only this room {r}')
        await pg.evaluate("__PH.exitRoom()"); await pg.wait_for_timeout(430)
        await pg.click('#btnStartOver'); await pg.wait_for_timeout(100)
        q = await pg.evaluate("!document.getElementById('modal').hidden"); await pg.click('#btnYes'); await pg.wait_for_timeout(100)
        st = await pg.evaluate("[__PH.S.stove, __PH.S.blinds, __PH.S.outside]")
        ok(q and st == [0, False, -10], f'Start over asks first, then resets the whole house {st}')
        # touch: tap a room, then an object, then a control
        ctx = await b.new_context(viewport={'width': 1366, 'height': 768}, has_touch=True); tp = await ctx.new_page(); await tp.goto(URL); await tp.wait_for_timeout(400)
        await tp.tap('.slotHit[data-room=entrance]'); await tp.wait_for_timeout(600)
        R = lambda x, y: (29.5 + x * 1307 / 1300, 64 + y * 704 / 700)
        await tp.touchscreen.tap(*R(245, 400)); await tp.wait_for_timeout(400)
        opened = await tp.evaluate("__PH.cu.item"); await tp.tap('#cuCtrl button[data-act=doorFor][data-v="0"]')
        ok(opened == 'door' and await tp.evaluate("__PH.S.door"), 'touch: tapping a room, an object and a control works')
        await tp.set_viewport_size({'width': 1280, 'height': 650}); await tp.wait_for_timeout(200)
        box = await tp.evaluate("(() => { const r = document.getElementById('app').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })()")
        ok(box[0] >= -1 and box[1] >= -1 and box[2] <= 1281 and box[3] <= 651, f'the game scales down to fit a smaller window {[round(v) for v in box]}')
        # speed with the CPU slowed 4x (a low-power Chromebook); 20 frames a second or more is smooth enough to follow the particles
        # (on this test machine the published v14 game itself measures about 22 fps in its busiest close-up at this setting)
        cdp = await pg.context.new_cdp_session(pg); await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
        fps = lambda: pg.evaluate("new Promise(r => { let n = 0; const t0 = performance.now(); const tick = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(tick); else r(Math.round(n / ((performance.now() - t0) / 1000))); }; requestAnimationFrame(tick); })")
        out = [('house', await fps())]
        await pg.evaluate("__PH.enterRoom('kitchen')"); await pg.wait_for_timeout(600); await pg.evaluate("__PH.openCloseup('pot')"); await pg.wait_for_timeout(300)
        await pg.click('#cuCtrl button[data-act=stoveOn][data-v="2"]'); await pg.evaluate("__PH.advance(60)"); out.append(('pot close-up, hot', await fps()))
        await pg.evaluate("__PH.closeCloseup(); __PH.exitRoom()"); await pg.wait_for_timeout(500); await pg.evaluate("__PH.enterRoom('bathroom')"); await pg.wait_for_timeout(600)
        await pg.evaluate("__PH.openCloseup('shower')"); await pg.wait_for_timeout(300); await pg.click('#cuCtrl button[data-act=shower][data-v="3"]'); await pg.evaluate("__PH.advance(20)"); out.append(('shower close-up', await fps()))
        ok(all(v >= 20 for _, v in out), f'smooth with the CPU slowed 4x (frames per second): {out}')
        ok(not errs, f'no errors in the page {errs[:3]}')
        print('\n'.join(res)); await b.close()
asyncio.run(main())
