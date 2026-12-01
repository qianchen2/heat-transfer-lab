# Frame rate in every close-up on a slow computer (the CPU slowed 4x, like a low-power Chromebook), with its first setting running.
# 20 frames a second or more is smooth enough to follow the particles.
import asyncio, os
from playwright.async_api import async_playwright
URL = 'file://' + os.path.join(os.path.dirname(os.path.abspath(__file__)), 'particle-house.html')
FPS = "new Promise(r => { let n = 0; const t0 = performance.now(); const tick = () => { n++; if (performance.now() - t0 < 2500) requestAnimationFrame(tick); else r(Math.round(n / ((performance.now() - t0) / 1000))); }; requestAnimationFrame(tick); })"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 768}); await pg.goto(URL); await pg.wait_for_timeout(500)
        items = await pg.evaluate("Object.keys(__PH.SCENES)"); rooms = await pg.evaluate("(() => { const o = {}; for (const g of document.querySelectorAll('[data-item]')) { const r = g.closest('[id^=room-]'); if (r) o[g.dataset.item] = r.id.slice(5); } return o; })()")
        cdp = await pg.context.new_cdp_session(pg); await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
        out = [('house', await pg.evaluate(FPS))]
        for it in items:
            await pg.evaluate(f"__PH.enterRoom('{rooms[it]}')"); await pg.wait_for_timeout(600); await pg.evaluate(f"__PH.openCloseup('{it}')"); await pg.wait_for_timeout(300)
            if it == 'roofbays': await pg.click('#cuCtrl button[data-act=atticDay][data-v="1"]')
            btn = await pg.query_selector('#cuCtrl button:not([disabled])' if it != 'roofbays' else '#cuCtrl button[data-act=bayPick][data-v="0"]')
            if btn: await btn.click()
            await pg.wait_for_timeout(2500); out.append((it, await pg.evaluate(FPS)))
            await pg.evaluate("__PH.closeCloseup(); __PH.exitRoom()"); await pg.wait_for_timeout(450)
        await b.close()
    slow = [o for o in out if o[1] < 20]
    print(('ok   ' if not slow else 'FAIL ') + f"frames per second with the CPU slowed 4x (20 or more needed): " + ', '.join(f'{n} {f}' for n, f in out))
    print('ALL PASSED' if not slow else f'{len(slow)} TOO SLOW')
asyncio.run(main())
