"""Fetch & prepare REAL elevation + satellite imagery + baked golden-hour shadows
for the Battle of Yarmouk 3D Map Explainer film.

Sources (both free & licence-clean, credited in CREDITS):
  - Elevation + bathymetry: AWS Terrain Tiles (Terrarium PNG, SRTM/GMTED/ETOPO)
  - Imagery: EOX Sentinel-2 cloudless 2016 (CC BY 4.0)

Generates compact, Git-friendly assets inside lemo/yarmouk/assets/:
  - height.bin, albedo.jpg, shadow.png, water.png, meta.json          (battlefield high-res)
  - wide_height.bin, wide_albedo.jpg, wide_shadow.png, wide_water.png, wide_meta.json (Levant + Iraq)

Usage:
  /home/antigravity/lemo-opuscar/.venv/bin/python lemo/yarmouk/tools/fetch_and_prep.py lemo/yarmouk
"""
import datetime, io, json, math, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
from scipy import ndimage

Image.MAX_IMAGE_PIXELS = None
D = sys.argv[1]
RAW = os.path.join(D, 'raw')
OUT = os.path.join(D, 'assets')
os.makedirs(RAW, exist_ok=True)
os.makedirs(OUT, exist_ok=True)
UA = {'User-Agent': 'AL_video-yarmouk-doc/1.0 (historical documentary)'}
LOG = open(os.path.join(RAW, 'manifest.jsonl'), 'a')

def tile_xy(lon, lat, z):
    n = 2 ** z
    x = (lon + 180.0) / 360.0 * n
    y = (1.0 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2.0 * n
    return x, y

def merc_px(lon, lat, z):
    x, y = tile_xy(lon, lat, z)
    return x * 256.0, y * 256.0

def get(url):
    for k in range(5):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=60) as r:
                b = r.read()
            LOG.write(json.dumps({'url': url, 'bytes': len(b), 'date': datetime.date.today().isoformat()}) + '\n')
            return b
        except Exception as e:
            if k == 4:
                raise
            time.sleep(1.5 + 2.5 * k)

def mosaic(name, bbox, tmpl, z, ext):
    W, S, E, N = bbox
    dst = os.path.join(RAW, f'{name}_z{z}.{ext}')
    x0, y0 = tile_xy(W, N, z)
    x1, y1 = tile_xy(E, S, z)
    tx0, ty0, tx1, ty1 = int(x0), int(y0), int(x1), int(y1)
    meta = {'z': z, 'tx0': tx0, 'ty0': ty0, 'tx1': tx1, 'ty1': ty1}
    if not os.path.exists(dst):
        jobs = [(x, y) for y in range(ty0, ty1 + 1) for x in range(tx0, tx1 + 1)]
        print(f'  fetching {name} z{z}: {len(jobs)} tiles...', flush=True)
        def one(j):
            x, y = j
            return j, get(tmpl.format(z=z, x=x, y=y))
        im = Image.new('RGB', ((tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256))
        with ThreadPoolExecutor(8) as ex:
            for (x, y), b in ex.map(one, jobs):
                im.paste(Image.open(io.BytesIO(b)).convert('RGB'), ((x - tx0) * 256, (y - ty0) * 256))
        im.save(dst, quality=95) if ext == 'jpg' else im.save(dst)
    return meta

def grade_albedo(img_rgb, water_mask, hi, is_wide=False):
    a = np.asarray(img_rgb, np.float32) / 255.0
    lin = np.clip(a, 0, 1) ** 2.2
    # Deep, moody cinematic grade (inspired by Strait of Hormuz 3D Map Explainer):
    # matte warm bronze/terracotta desert so glowing tactical ribbons pop vividly!
    l = (lin * np.array([0.2126, 0.7152, 0.0722])).sum(-1, keepdims=True)
    L = l + (lin - l) * (0.76 if is_wide else 0.86)
    L = L * np.array([1.08, 0.94, 0.76])
    # Compress bright sand highlights strongly on wide regional map
    if is_wide:
        L = np.clip(L * 0.48, 0, 1) ** 1.08 * 0.88
    else:
        L = np.clip(L * 0.68, 0, 1) ** 1.12 * 0.96
    # Subtle depth/altitude contrast boost on terrain
    alt_mod = np.clip(0.88 + (hi / 2000.0) * 0.18, 0.82, 1.10)[..., None] if is_wide else np.clip(0.86 + ((hi + 250.0) / 1100.0) * 0.24, 0.80, 1.12)[..., None]
    L = np.clip(L * alt_mod, 0, 0.78)
    # Sea / lake depth shading (Sea of Galilee, Dead Sea, Mediterranean, Red Sea)
    deep = np.array([0.008, 0.028, 0.062])
    mid = np.array([0.015, 0.056, 0.095])
    teal = np.array([0.032, 0.145, 0.165])
    dist_land = ndimage.distance_transform_edt(water_mask)
    sh = np.exp(-dist_land / (7.0 if is_wide else 12.0))
    depth_est = np.clip(-hi, 0, 200) / 200.0
    dd = np.clip(depth_est + (1.0 - sh) * 0.5, 0, 1)[..., None]
    sea = mid * (1 - dd) + deep * dd
    s2sea = lin * np.array([0.5, 0.85, 0.95])
    shallow = 0.6 * teal + 0.4 * s2sea
    sea = sea * (1 - sh[..., None] * 0.82) + shallow * (sh[..., None] * 0.82)
    wm = ndimage.gaussian_filter(water_mask.astype(np.float32), 1.0)[..., None]
    alb = L * (1 - wm) + sea * wm
    return (np.clip(alb, 0, 1) ** (1 / 2.2) * 255 + 0.5).astype(np.uint8), (wm[..., 0] * 255).astype(np.uint8)

def bake_shadow(hg, width_km, height_km, ex, out_path, sun_vec=(-160.0, 58.0, 48.0), up=2, reach=25.0):
    sun = np.array(sun_vec, dtype=np.float32)
    hor = math.hypot(sun[0], sun[2])
    tan_el = sun[1] / hor
    dx, dz = sun[0] / hor, sun[2] / hor
    y = hg / 1000.0 * ex
    if up > 1:
        y = ndimage.zoom(y, up, order=1)
    H, Wd = y.shape
    kx = width_km / (Wd - 1)
    kz = height_km / (H - 1)
    step = min(kx, kz) * 0.75
    R, C = np.mgrid[0:H, 0:Wd].astype(np.float32)
    occ = np.zeros_like(y)
    d = step
    while d < reach:
        rr = R + dz * d / kz
        cc = C + dx * d / kx
        hs = ndimage.map_coordinates(y, [rr, cc], order=1, mode='nearest')
        ray = y + d * tan_el
        occ = np.maximum(occ, (hs - ray) / (0.015 + d * 0.035))
        d += step * (1.0 + d / 18.0)
    lit = np.clip(1.0 - occ, 0, 1)
    lit = lit * lit * (3.0 - 2.0 * lit)
    Image.fromarray((lit * 255 + 0.5).astype(np.uint8)).save(out_path)
    print(f'  baked {os.path.basename(out_path)}: {Wd}x{H} shadowed={(lit < 0.5).mean():.3f}')

def build_layer(prefix, bbox, tz, sz, max_img, gw, gh, ex, reach, is_wide=False):
    print(f'=== Building {prefix} layer {bbox} (terr z{tz}, s2 z{sz}) ===', flush=True)
    W, S, E, N = bbox
    tm = mosaic(f'{prefix}terr', bbox, 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', tz, 'png')
    sm = mosaic(f'{prefix}s2', bbox, 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg', sz, 'jpg')

    x0, y0 = merc_px(W, N, sz); x1, y1 = merc_px(E, S, sz)
    ox, oy = sm['tx0'] * 256, sm['ty0'] * 256
    img = Image.open(os.path.join(RAW, f'{prefix}s2_z{sz}.jpg')).convert('RGB').crop((int(x0 - ox), int(y0 - oy), int(x1 - ox), int(y1 - oy)))
    IW, IH = img.size
    if max(IW, IH) > max_img:
        sc = max_img / max(IW, IH)
        IW, IH = int(IW * sc), int(IH * sc)
        img = img.resize((IW, IH), Image.LANCZOS)

    tx0, ty0 = merc_px(W, N, tz); tx1, ty1 = merc_px(E, S, tz)
    tox, toy = tm['tx0'] * 256, tm['ty0'] * 256
    tarr = np.asarray(Image.open(os.path.join(RAW, f'{prefix}terr_z{tz}.png')).convert('RGB'), np.float64)
    h_raw = tarr[..., 0] * 256.0 + tarr[..., 1] + tarr[..., 2] / 256.0 - 32768.0
    ys = (np.arange(IH) + 0.5) / IH * (ty1 - ty0) + ty0 - toy - 0.5
    xs = (np.arange(IW) + 0.5) / IW * (tx1 - tx0) + tx0 - tox - 0.5
    X, Y = np.meshgrid(xs, ys)
    hi = ndimage.map_coordinates(h_raw, [Y, X], order=3, mode='nearest').astype(np.float32)

    a = np.asarray(img, np.float32) / 255.0
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    # Water detection: Mediterranean, Red Sea, Sea of Galilee (-210m), Dead Sea (-430m)
    if is_wide:
        water = ((b > r + 0.012) & (lum < 0.36) & (hi < 25)) | (hi <= -0.5)
        # Keep Dead Sea & Tiberias as water, keep dry Jordan Valley land as land
        water = (water & ((b > r + 0.01) | (hi < -380) | ((hi < -200) & (lum < 0.25))))
    else:
        water = (b > r + 0.015) & (lum < 0.33) & (hi < -180)
    water = ndimage.binary_opening(water, iterations=1)
    water = ndimage.binary_closing(water, iterations=2)
    lab, n = ndimage.label(water)
    sizes = ndimage.sum(water, lab, range(1, n + 1)) if n > 0 else np.array([])
    keep = np.zeros(n + 1, bool)
    if n > 0:
        keep[1:] = sizes > (1200 if is_wide else 600)
    water = keep[lab]

    alb8, wm8 = grade_albedo(img, water, hi, is_wide=is_wide)
    out_prefix = f'{prefix}_' if prefix else ''
    Image.fromarray(alb8).save(os.path.join(OUT, f'{out_prefix}albedo.jpg'), quality=88)
    Image.fromarray(wm8).resize((IW // 2, IH // 2), Image.LANCZOS).save(os.path.join(OUT, f'{out_prefix}water.png'))

    hg = np.asarray(Image.fromarray(hi).resize((gw, gh), Image.BILINEAR), np.float32)
    hg.astype('<f4').tofile(os.path.join(OUT, f'{out_prefix}height.bin'))

    latc = (S + N) / 2.0
    km_x = (E - W) * 111.32 * math.cos(math.radians(latc))
    km_y = (N - S) * 110.57
    bake_shadow(hg, km_x, km_y, ex, os.path.join(OUT, f'{out_prefix}shadow.png'),
                sun_vec=(-155.0, 52.0, 55.0), up=2, reach=reach)

    meta = {
        'GW': gw, 'GH': gh, 'IW': IW, 'IH': IH, 'bbox': [W, S, E, N],
        'merc': [x0, y0, x1, y1], 'width_km': round(km_x, 3), 'height_km': round(km_y, 3),
        'hmin': round(float(hg.min()), 1), 'hmax': round(float(hg.max()), 1), 'ex': ex,
        'z_terr': tz, 'z_s2': sz
    }
    json.dump(meta, open(os.path.join(OUT, f'{out_prefix}meta.json'), 'w'), indent=1)
    print(f'  saved {out_prefix}meta.json: {meta["width_km"]}x{meta["height_km"]} km, elev [{meta["hmin"]}, {meta["hmax"]}] m')

# 1. Wide Levant + Iraq + Samawah Desert regional map (for Samawah March, Damascus, Homs, Antioch, Jerusalem)
build_layer('wide', [33.5, 29.5, 46.0, 37.0], tz=7, sz=8, max_img=2048, gw=512, gh=360, ex=6.0, reach=120.0, is_wide=True)

# 2. High-detail Yarmouk Battlefield (Yarmouk gorge, Wadi al-Ruqqad, Wadi al-Allan, Jabiya, Yaqousa, Sea of Galilee)
build_layer('', [35.56, 32.60, 36.14, 33.04], tz=11, sz=12, max_img=2048, gw=512, gh=448, ex=3.2, reach=14.0, is_wide=False)

print('ALL TERRAIN ASSETS READY!')
