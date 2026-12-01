# Text fits, in the languages with the longest words (worked out from the text itself) and Arabic (right to left):
# the top bar, every close-up's title, controls, end line, labels on the picture and the end pop-up, and the room buttons.
import asyncio, json, os, subprocess
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); URL = 'file://' + os.path.join(HERE, 'particle-house.html')
# the three languages whose text is longest overall, plus Arabic
LENS = json.loads(subprocess.run(['node', '-e', """const fs = require('fs'); let src = fs.readFileSync('i18n.js', 'utf8'); for (const f of fs.readdirSync('lang')) src += fs.readFileSync('lang/' + f, 'utf8');
  const I = new Function(src + '; return I18N;')(); const len = o => Object.values(o).reduce((n, v) => n + (typeof v === 'string' ? v.length : Array.isArray(v) ? v.join('').length : typeof v === 'object' ? len(v) : 0), 0);
  console.log(JSON.stringify(Object.fromEntries(Object.entries(I).map(([l, o]) => [l, len(o)]))));"""], capture_output=True, text=True, cwd=HERE).stdout)
import sys
LANGS = sorted(LENS) if '--all' in sys.argv else sorted((l for l in LENS if l != 'ar'), key=lambda l: -LENS[l])[:3] + ['ar']
CHECK = """(() => { const STR = __PH.STR, out = [], side = document.querySelector('.cuSide'), cv = document.getElementById('cuCanvas');
  if (side.scrollHeight > 580) out.push('side panel too tall ' + side.scrollHeight);
  for (const e of side.querySelectorAll('button, select, h3, .cuEnd')) if (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2) out.push('cut off: ' + e.textContent.trim().slice(0, 40));
  for (const e of side.querySelectorAll('.cuRun .btn, #cuCtrl button')) if (e.getClientRects().length && e.offsetHeight > 52) out.push('button text wraps: ' + e.textContent.trim().slice(0, 40));
  const t = document.getElementById('cuTitle').getBoundingClientRect(), bk = document.querySelector('.cuBtns').getBoundingClientRect();
  if (t.right > bk.left && t.left < bk.right && t.bottom > bk.top) out.push('title runs into the buttons');
  const panel = document.getElementById('cuPanel').getBoundingClientRect(), s = side.getBoundingClientRect(); if (s.right > panel.right - 4 || s.left < panel.left + 4) out.push('side panel outside the window');
  // labels on the picture: each one must fit inside the picture
  const x = cv.getContext('2d'); x.font = `800 15px ${__PH.FONTS}`;
  for (const [txt, mat, px] of (__PH.DOTLOG.lastPills || [])) { const w = Math.max(x.measureText(txt).width, mat ? x.measureText(STR.mat[mat] || '').width * 13 / 15 : 0) + 26; if (w > 708) out.push('label wider than the picture: ' + txt); }     // (a label near an edge is moved in to fit, so only its width matters)
  // the end pop-up, filled with this close-up's own end
  const d = document.getElementById('cuDone'); if (__PH.cu.sc.doneText) { document.getElementById('cuDoneR').textContent = __PH.cu.sc.doneText(); document.getElementById('cuDoneS').textContent = STR.doneS;
    document.getElementById('cuDoneOk').textContent = STR.doneOk; d.hidden = false; const r = d.getBoundingClientRect(), c = cv.getBoundingClientRect();
    if (r.top < c.top || r.bottom > c.bottom) out.push('end pop-up taller than the picture'); d.hidden = true; }
  return out; })()"""
async def main():
    problems = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 768}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(400)
        items = await pg.evaluate("Object.keys(__PH.SCENES)"); rooms = await pg.evaluate("(() => { const o = {}; for (const g of document.querySelectorAll('[data-item]')) { const r = g.closest('[id^=room-]'); if (r) o[g.dataset.item] = r.id.slice(5); } return o; })()")
        for lang in LANGS:
            await pg.select_option('#lang', lang); await pg.wait_for_timeout(100)
            tb = await pg.evaluate("(() => { const a = document.getElementById('toolbar').getBoundingClientRect(), b = document.querySelector('.tb-right').getBoundingClientRect(); return a.right < b.left || b.right < a.left; })()")
            if not tb: problems.append((lang, 'the tools run into the language menu'))
            for it in items:
                await pg.evaluate(f"__PH.enterRoom('{rooms[it]}')"); await pg.wait_for_timeout(450)
                nav = await pg.evaluate("(() => { const a = document.getElementById('roomNav').getBoundingClientRect(), b = document.getElementById('btnRoomReset').getBoundingClientRect(); return a.right < b.left || b.right < a.left; })()")
                if not nav: problems.append((lang, rooms[it], 'room buttons overlap'))
                await pg.evaluate(f"__PH.openCloseup('{it}')"); await pg.wait_for_timeout(250)
                # (the labels as drawn in one frame, and the end line as shown once a run starts)
                await pg.evaluate("__PH.DOTLOG.full = true; __PH.DOTLOG.on = true; __PH.advance(0.05); __PH.DOTLOG.on = false; __PH.DOTLOG.full = false")
                out = await pg.evaluate(CHECK)
                await pg.evaluate("__PH.cu.started = true; document.getElementById('cuEnd').textContent = __PH.cu.sc.endText ? __PH.cu.sc.endText() : ''; document.getElementById('cuGo').textContent = __PH.STR.resume")
                out += [o for o in await pg.evaluate(CHECK) if 'cut off' in o or 'too tall' in o]
                if out: problems.append((lang, it, sorted(set(out))))
                await pg.evaluate("__PH.cu.started = false; __PH.closeCloseup(); __PH.exitRoom()"); await pg.wait_for_timeout(420)
        await b.close()
    print('languages checked:', LANGS)
    print(json.dumps(problems, ensure_ascii=False, indent=1)); print('ERRORS', errs[:3])
    print('ALL TEXT FITS' if not problems and not errs else f'{len(problems)} PROBLEMS')
asyncio.run(main())
