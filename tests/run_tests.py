# One command for the tests, at three levels:
#   python3 run_tests.py quick              ~1½ min   after any change: physics checks + one run of every close-up to its end
#   python3 run_tests.py scene pan pot ...  ~1 min    after changing particular close-ups: their visual checks and every setting's end
#   python3 run_tests.py full               ~5 min    before publishing a review round
#   python3 run_tests.py final              ~25 min   before publishing the game: every setting twice in rotating languages, the house,
#                                                     unscripted student, frame rate, text fit in all 8 languages, translations
# What each part checks:
#   test_sim.js  (node, ~4 s)    each close-up's intended result and that every end the game waits for is reached; controls, resets,
#                                random play within real limits
#   ends.py      (browser)       the run as a student does it: start on the right control, controls lock, the end is reached within
#                                3 real minutes, everything pauses, the pop-up names the end, Reset restores the start
#   gametest.py  (browser)       the house: rooms, every close-up opens, Speed ×5, thermometer, Start over, touch, small window, slow computer
#   fitcheck.py  (browser)       text fits in the longest languages and Arabic · check_i18n.js: every language has every string
#   suite_ui.py  (browser)       particles: heat spreads from contacts, nothing passes through solids, hotter vibrates more, gas fills
#                                its space, convection loops, no shaking, halos/labels, Reset, timer/Pause, thermometer, no page errors
import subprocess, sys, time, json
mode, names = (sys.argv[1] if len(sys.argv) > 1 else 'quick'), sys.argv[2:]
def run(cmd):
    t = time.time(); p = subprocess.run(cmd, capture_output=True, text=True); out = p.stdout.strip().splitlines()
    return p.returncode, out, time.time() - t
subprocess.run(['python3', 'build.py'], capture_output=True)
report, ok_all = [], True
def part(label, cmd, parse=None):
    global ok_all
    code, out, secs = run(cmd)
    if parse: good, fails = parse(out)
    else: fails = [l for l in out if l.startswith('FAIL')]; good = code == 0 and not fails
    ok_all = ok_all and good
    report.append(f"{'PASS' if good else 'FAIL'}  {label} ({secs:.0f} s)" + ''.join('\n      ' + f for f in fails[:12]))
def ui(out):
    try: r = json.loads(out[-1])
    except Exception: return False, ['suite_ui did not finish: ' + (out[-1] if out else 'no output')]
    fails = [d for v in r.values() for d in v['details'] if d.startswith('FAIL')]
    return all(v['pass'] for v in r.values()), fails
part('physics (test_sim.js)', ['node', 'test_sim.js'])
if mode == 'quick': part('every close-up runs to its end (ends.py --one)', ['python3', 'ends.py', '--one'])
elif mode == 'scene':
    part(f"ends, every setting: {' '.join(names)}", ['python3', 'ends.py', *names])
    part(f"particles and visuals: {' '.join(names)}", ['python3', 'suite_ui.py', *names], ui)
else:
    if mode == 'final': part('ends, every setting twice, rotating languages, results in order', ['python3', 'ends.py', '--twice', '--langs'])
    else: part('ends, every setting of every close-up', ['python3', 'ends.py'])
    part('particles and visuals, every close-up', ['python3', 'suite_ui.py'], ui)
    if mode == 'final':
        part('every language has every string (check_i18n.js)', ['node', 'check_i18n.js'], lambda out: ('ALL LANGUAGES COMPLETE' in out[-1], [l for l in out if 'MISSING' in l or 'EXTRA' in l or 'EMPTY' in l]))
        part('the house (gametest.py)', ['python3', 'gametest.py'], lambda out: (not any(l.startswith('FAIL') for l in out) and len(out) > 5, [l for l in out if l.startswith('FAIL')]))
        part('unscripted student (stress.py)', ['python3', 'stress.py'])
        part('frame rate in every close-up, slow computer (perf.py)', ['python3', 'perf.py'])
        part('text fits, all 8 languages (fitcheck.py --all)', ['python3', 'fitcheck.py', '--all'], lambda out: ('ALL TEXT FITS' in out[-1], out[-8:-1] if 'ALL TEXT FITS' not in out[-1] else []))
print('\n'.join(report)); print('\nALL PASSED' if ok_all else '\nSOMETHING FAILED')
sys.exit(0 if ok_all else 1)
