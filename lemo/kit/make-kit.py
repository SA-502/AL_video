"""Pack a film for rendering on the owner's computers: python3 lemo/kit/make-kit.py <film> <out.zip> [laptop share 0..1]
With no share: a speed-test kit. With a share: also splits the frames laptop/office AT SHOT CUTS (two graphics cards never meet inside a shot)
into short pieces, and adds the two render files."""
import json, math, os, subprocess, sys, zipfile
film, out = sys.argv[1], sys.argv[2]; share = float(sys.argv[3]) if len(sys.argv) > 3 else None
here = os.path.dirname(os.path.abspath(__file__)); fd = os.path.join(here, '..', film)
tm = json.load(open(os.path.join(fd, 'timing.json'), encoding='utf-8')); FPS = 24; total = math.ceil(tm['dur'] * FPS)
plan = {'film': film, 'size': '1080x1920', 'fps': FPS, 'q': '', 'total': total, 'parts': {}, 'workers': {'laptop': 3, 'office': 1}}
if share is not None:
    cuts = [0] + [math.ceil((s['t0'] - .12) * FPS) for s in tm['scenes'][1:]] + [total]
    c = min(cuts[1:-1], key=lambda x: abs(x / total - share)) if share < 1 else total
    cutup = lambda a, b, n=48: [[x, min(x + n, b) - 1] for x in range(a, b, n)]
    plan['parts'] = {'laptop': cutup(0, c), 'office': cutup(c, total)} if c < total else {'laptop': cutup(0, total)}
bat = lambda args: ('@echo off\r\ncd /d "%~dp0"\r\nwhere node >nul 2>nul\r\nif errorlevel 1 (\r\n  echo Node.js is not installed. Install the LTS version from https://nodejs.org then run this file again.\r\n  start "" https://nodejs.org/en/download\r\n  pause\r\n  exit /b 1\r\n)\r\nnode kit.mjs ' + args + '\r\npause\r\n')
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    root = 'AL_render/'
    z.write(os.path.join(here, 'kit.mjs'), root + 'kit.mjs'); z.writestr(root + 'plan.json', json.dumps(plan)); z.writestr(root + '1-speed-test.bat', bat('test'))
    for r in plan['parts']: z.writestr(root + f'2-render-{r}.bat', bat('render ' + r))
    for d, _, fs_ in os.walk(fd):
        for f in fs_:
            rel = os.path.relpath(os.path.join(d, f), fd)
            if not rel.startswith(('out', 'stills')) and not f.endswith('.wav'): z.write(os.path.join(d, f), root + 'film/' + rel)
print(out, total, 'frames', {k: len(v) for k, v in plan['parts'].items()})
