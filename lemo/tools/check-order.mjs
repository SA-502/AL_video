// Parallel rendering starts every machine in the middle of the film, so a frame must depend on t only.
// Draws a set of moments in order, then again in a shuffled order, and reports the moments that came out different.
//   LIB=<lemo-opuscar clone> node lemo/tools/check-order.mjs <film dir> [moments=46] [offset 0..1=.5]
import path from 'path'; import crypto from 'crypto'; import { pathToFileURL } from 'url';
const [dir, n = '46', off = '.5'] = process.argv.slice(2);
if (!dir || !process.env.LIB) { console.error('usage: LIB=<lemo> node check-order.mjs <film dir> [moments] [offset]'); process.exit(2); }
const { openDemo, closeServer } = await import(pathToFileURL(path.join(path.resolve(process.env.LIB), 'core/render/page.mjs')).href);
const { browser, page } = await openDemo(path.resolve(dir), { w: 270, h: 480, q: 'ssaa=1&noao' }); page.setDefaultTimeout(0);
const D = await page.evaluate(() => window.DUR), N = +n, T = Array.from({ length: N }, (_, i) => Math.round((i + +off) * D / N * 24) / 24);
const hash = async t => { await page.evaluate(t => window.render(t), t); return crypto.createHash('md5').update(await page.screenshot({ type: 'png', timeout: 0 })).digest('hex'); };
const first = new Map(); for (const t of T) first.set(t, await hash(t));
const bad = []; for (const t of T.map((t, i) => [((i + 1) * 7919) % 101, t]).sort((a, b) => a[0] - b[0]).map(x => x[1])) if (await hash(t) !== first.get(t)) bad.push(t.toFixed(2));
console.log(`checked ${N} moments, order-dependent: ${bad.length} ${bad.join(' ')}`); await browser.close(); closeServer(); process.exit(bad.length ? 1 : 0);
