// Writes the film's burned-in subtitles as an .srt (from window.SUBS on the page): LIB=<lemo> node dump-subs.mjs <film> <out.srt> [--size 1080x1920]
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const [dir, out] = process.argv.slice(2), i = process.argv.indexOf('--size'), [W, H] = (i > 0 ? process.argv[i + 1] : '1080x1920').split('x').map(Number);
const { openDemo, closeServer } = await import(pathToFileURL(path.join(process.env.LIB, 'core/render/page.mjs')).href);
const { browser, page } = await openDemo(path.resolve(dir), { w: W, h: H, q: 'noao&ssaa=1' });
const subs = await page.evaluate(() => window.SUBS || []);
const ts = s => { const ms = Math.round(s * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
fs.writeFileSync(out, subs.map((s, k) => `${k + 1}\n${ts(s.t0)} --> ${ts(s.t1)}\n${s.text}\n`).join('\n'));
console.log(`${subs.length} subtitles → ${out}`);
await browser.close(); closeServer();
