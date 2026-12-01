import * as THREE from "three";

/**
 * Procedural surface textures for the "studio" look (no image files, no network).
 * Deterministic (seeded PRNG): every render machine draws exactly the same pixels,
 * which matters for the parallel GitHub render (chunks must match at the seams).
 */

const mulberry = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const cache = new Map<string, THREE.Texture>();

const make = (
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number, rnd: () => number) => void,
  opts: { repeat?: [number, number]; srgb?: boolean; seed?: number } = {},
) => {
  const id = `${key}:${opts.repeat?.join("x") ?? ""}`;
  const hit = cache.get(id);
  if (hit) return hit;
  let base = cache.get(`${key}:base`) as THREE.CanvasTexture | undefined;
  if (!base) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    draw(ctx, w, h, mulberry(opts.seed ?? 7));
    base = new THREE.CanvasTexture(c);
    base.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    base.wrapS = THREE.RepeatWrapping;
    base.wrapT = THREE.RepeatWrapping;
    base.anisotropy = 8;
    cache.set(`${key}:base`, base);
  }
  if (!opts.repeat) return base;
  const t = base.clone();
  t.repeat.set(opts.repeat[0], opts.repeat[1]);
  t.needsUpdate = true;
  cache.set(id, t);
  return t;
};

/** Soft blotchy noise in [lo, hi] grey, drawn as many blurred dots (cheap fake value noise). */
const blotches = (ctx: CanvasRenderingContext2D, w: number, h: number, rnd: () => number, n: number, r: [number, number], alpha: number, dark = true) => {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const rad = r[0] + rnd() * (r[1] - r[0]);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const c = dark ? "0,0,0" : "255,255,255";
    g.addColorStop(0, `rgba(${c},${alpha * rnd()})`);
    g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g;
    // draw wrapped so the texture tiles
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) ctx.fillRect(x - rad + dx, y - rad + dy, rad * 2, rad * 2);
  }
};

const grain = (ctx: CanvasRenderingContext2D, w: number, h: number, rnd: () => number, amount: number) => {
  const img = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = (rnd() - 0.5) * amount;
    img.data[i] += v;
    img.data[i + 1] += v;
    img.data[i + 2] += v;
  }
  ctx.putImageData(img, 0, 0);
};

/** Exterior plaster (لياسة): near-white, multiplies the wall colour. */
export const stucco = (repeat: [number, number] = [1, 1]) =>
  make(
    "stucco",
    512,
    512,
    (ctx, w, h, rnd) => {
      ctx.fillStyle = "#f6f6f6";
      ctx.fillRect(0, 0, w, h);
      blotches(ctx, w, h, rnd, 260, [10, 60], 0.05);
      blotches(ctx, w, h, rnd, 120, [8, 40], 0.06, false);
      grain(ctx, w, h, rnd, 18);
    },
    { repeat, seed: 11 },
  );

/** Same plaster as a bump map (relief). */
export const stuccoBump = (repeat: [number, number] = [1, 1]) =>
  make(
    "stuccoBump",
    256,
    256,
    (ctx, w, h, rnd) => {
      ctx.fillStyle = "#808080";
      ctx.fillRect(0, 0, w, h);
      grain(ctx, w, h, rnd, 90);
      blotches(ctx, w, h, rnd, 80, [4, 16], 0.25);
    },
    { repeat, srgb: false, seed: 12 },
  );

/** Flat concrete roof with screed joints and weathering. */
export const roofConcrete = (repeat: [number, number] = [1, 1]) =>
  make(
    "roof",
    1024,
    1024,
    (ctx, w, h, rnd) => {
      ctx.fillStyle = "#eeeeec";
      ctx.fillRect(0, 0, w, h);
      blotches(ctx, w, h, rnd, 220, [20, 120], 0.07);
      blotches(ctx, w, h, rnd, 60, [10, 50], 0.05, false);
      grain(ctx, w, h, rnd, 22);
      // 4 × 4 screed slabs per tile
      ctx.strokeStyle = "rgba(0,0,0,0.16)";
      ctx.lineWidth = 3;
      for (let i = 0; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo((i * w) / 4, 0);
        ctx.lineTo((i * w) / 4, h);
        ctx.moveTo(0, (i * h) / 4);
        ctx.lineTo(w, (i * h) / 4);
        ctx.stroke();
      }
    },
    { repeat, seed: 21 },
  );

/** Asphalt: dark grey with aggregate speckle. */
export const asphalt = (repeat: [number, number] = [1, 1]) =>
  make(
    "asphalt",
    512,
    512,
    (ctx, w, h, rnd) => {
      ctx.fillStyle = "#c9c9c9";
      ctx.fillRect(0, 0, w, h);
      blotches(ctx, w, h, rnd, 90, [40, 140], 0.05);
      grain(ctx, w, h, rnd, 34);
      for (let i = 0; i < 1600; i++) {
        ctx.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.22)" : "rgba(0,0,0,0.2)";
        ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
      }
    },
    { repeat, seed: 31 },
  );

/** Interlocking pavers (بلاط الرصيف). */
export const pavers = (repeat: [number, number] = [1, 1]) =>
  make(
    "pavers",
    512,
    512,
    (ctx, w, h, rnd) => {
      ctx.fillStyle = "#e9e9e9";
      ctx.fillRect(0, 0, w, h);
      const n = 8;
      const s = w / n;
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const v = 225 + Math.floor(rnd() * 30);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          const off = j % 2 ? s / 2 : 0;
          ctx.fillRect(i * s + off + 2, j * s + 2, s - 4, s - 4);
          if (off) ctx.fillRect(-s / 2 + 2, j * s + 2, s / 2 - 4, s - 4);
        }
      }
      grain(ctx, w, h, rnd, 14);
    },
    { repeat, seed: 41 },
  );

/** Desert sand ground: soft ripples. */
export const sand = (repeat: [number, number] = [1, 1]) =>
  make(
    "sand",
    512,
    512,
    (ctx, w, h, rnd) => {
      ctx.fillStyle = "#f4f4f4";
      ctx.fillRect(0, 0, w, h);
      blotches(ctx, w, h, rnd, 90, [60, 200], 0.035);
      grain(ctx, w, h, rnd, 8);
    },
    { repeat, seed: 51 },
  );

/**
 * Monocrystalline panel face, 6 × 10 cells: near-black blue cells with chamfered corners,
 * 5 silver busbars, faint fingers, white backsheet gaps. Portrait: u across, v along the length.
 */
export const panelFace = () =>
  make(
    "panelFace",
    600,
    1000,
    (ctx, W, H, rnd) => {
      ctx.fillStyle = "#e8ebf0";
      ctx.fillRect(0, 0, W, H);
      const cols = 6;
      const rows = 10;
      const pad = 8;
      const gap = 5;
      const cw = (W - pad * 2 - gap * (cols - 1)) / cols;
      const ch = (H - pad * 2 - gap * (rows - 1)) / rows;
      const cut = cw * 0.12;
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const x = pad + i * (cw + gap);
          const y = pad + j * (ch + gap);
          const g = ctx.createLinearGradient(x, y, x + cw, y + ch);
          const tone = 0.9 + rnd() * 0.1;
          g.addColorStop(0, `rgb(${Math.round(28 * tone)},${Math.round(52 * tone)},${Math.round(104 * tone)})`);
          g.addColorStop(1, `rgb(${Math.round(18 * tone)},${Math.round(36 * tone)},${Math.round(80 * tone)})`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(x + cut, y);
          ctx.lineTo(x + cw - cut, y);
          ctx.lineTo(x + cw, y + cut);
          ctx.lineTo(x + cw, y + ch - cut);
          ctx.lineTo(x + cw - cut, y + ch);
          ctx.lineTo(x + cut, y + ch);
          ctx.lineTo(x, y + ch - cut);
          ctx.lineTo(x, y + cut);
          ctx.closePath();
          ctx.fill();
          // fingers
          ctx.strokeStyle = "rgba(170,190,220,0.12)";
          ctx.lineWidth = 1;
          for (let k = 1; k < 18; k++) {
            ctx.beginPath();
            ctx.moveTo(x + 2, y + (k * ch) / 18);
            ctx.lineTo(x + cw - 2, y + (k * ch) / 18);
            ctx.stroke();
          }
          // busbars
          ctx.fillStyle = "rgba(215,222,232,0.85)";
          for (let b = 1; b <= 5; b++) ctx.fillRect(x + (b * cw) / 6 - 0.8, y + 1, 1.6, ch - 2);
        }
      }
      // ribbon strips at the ends
      ctx.fillStyle = "#c9ced8";
      ctx.fillRect(pad, 2, W - pad * 2, 3);
      ctx.fillRect(pad, H - 5, W - pad * 2, 3);
    },
    { seed: 61 },
  );

/** Fine dust film (alpha): use as alphaMap-like map on a transparent layer over the glass. */
export const dustFilm = () =>
  make(
    "dust",
    512,
    768,
    (ctx, w, h, rnd) => {
      ctx.clearRect(0, 0, w, h);
      // heavier towards the low edge, where rain-less dust collects
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "rgba(200,166,118,0.45)");
      g.addColorStop(0.65, "rgba(200,166,118,0.3)");
      g.addColorStop(1, "rgba(190,150,100,0.85)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "destination-out";
      blotches(ctx, w, h, rnd, 320, [10, 60], 0.9);
      ctx.globalCompositeOperation = "source-over";
      for (let i = 0; i < 2500; i++) {
        ctx.fillStyle = `rgba(150,115,75,${0.25 + rnd() * 0.4})`;
        ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
      }
    },
    { seed: 71 },
  );

/** Soft-edged shadow band (alpha) for a part-shaded panel. */
export const softShadow = () =>
  make(
    "softShadow",
    256,
    16,
    (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.85, "rgba(255,255,255,1)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    {},
  );

/** Radial soft blob, for fake contact shadows / glows. */
export const softBlob = () =>
  make(
    "softBlob",
    128,
    128,
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    {},
  );

/** Palm frond (alpha): central rib with many leaflets. */
export const frond = () =>
  make(
    "frond",
    256,
    1024,
    (ctx, w, h, rnd) => {
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      for (let i = 0; i < 70; i++) {
        const t = i / 70;
        const y = h * 0.04 + t * h * 0.94;
        const len = (w / 2) * Math.sin(Math.PI * (0.15 + t * 0.85)) * (0.8 + rnd() * 0.2);
        for (const side of [-1, 1]) {
          ctx.strokeStyle = rnd() > 0.5 ? "#5c9a3a" : "#4a8530";
          ctx.lineWidth = 5 - t * 2.5;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(cx, y);
          ctx.quadraticCurveTo(cx + side * len * 0.5, y + 14, cx + side * len, y + 40 + t * 20);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = "#8a7a3a";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.stroke();
    },
    { seed: 81 },
  );

/** Palm trunk: stacked diamond leaf-scars. */
export const trunkBark = (repeat: [number, number] = [1, 1]) =>
  make(
    "trunk",
    256,
    256,
    (ctx, w, h, rnd) => {
      ctx.fillStyle = "#e6d3b8";
      ctx.fillRect(0, 0, w, h);
      const n = 6;
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const x = (i + (j % 2) * 0.5) * (w / n);
          const y = j * (h / n);
          ctx.fillStyle = `rgba(90,60,30,${0.25 + rnd() * 0.2})`;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + w / n / 2, y + h / n / 2);
          ctx.lineTo(x, y + h / n);
          ctx.lineTo(x - w / n / 2, y + h / n / 2);
          ctx.closePath();
          ctx.fill();
        }
      }
      grain(ctx, w, h, rnd, 30);
    },
    { repeat, seed: 91 },
  );

/** Brushed metal streaks (multiply map). */
export const brushed = (repeat: [number, number] = [1, 1]) =>
  make(
    "brushed",
    256,
    256,
    (ctx, w, h, rnd) => {
      ctx.fillStyle = "#f0f0f0";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 400; i++) {
        ctx.fillStyle = `rgba(0,0,0,${rnd() * 0.06})`;
        ctx.fillRect(0, rnd() * h, w, 1);
      }
    },
    { repeat, seed: 101 },
  );

/** Condenser coil fins (vertical thin lines) for the AC unit sides. */
export const fins = (repeat: [number, number] = [1, 1]) =>
  make(
    "fins",
    256,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = "#9aa3ad";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#6c7580";
      for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1.5, h);
    },
    { repeat, seed: 111 },
  );
