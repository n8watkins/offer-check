// Pre-push checks. Serves the repo root as a static site, then on every page at
// 1280px and 390px wide checks: no horizontal scroll, no link that wraps across
// lines, no console errors and no failed requests. On the Market pay page it
// repeats the checks for every city in the picker.
// Run: npm run check
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const PAGES = ['home', 'la-market', 'startups', 'contracts', 'jobs', 'notes'];
const WIDTHS = [1280, 390];

const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = normalize(join(ROOT, path === '/' ? 'index.html' : path));
    if (!file.startsWith(ROOT)) throw new Error('outside root');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const base = 'http://127.0.0.1:' + server.address().port + '/';

const failures = [];
const browser = await chromium.launch();

async function inspect(page, where) {
  const r = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const wrapped = [...document.querySelectorAll('a')]
      .filter(a => a.offsetParent !== null && a.textContent.trim())
      .filter(a => {
        const tops = new Set([...a.getClientRects()].filter(q => q.width > 0).map(q => Math.round(q.top)));
        return tops.size > 1;
      })
      .map(a => a.textContent.trim().slice(0, 60));
    return { vw, sw: document.documentElement.scrollWidth, wrapped };
  });
  if (r.sw !== r.vw) failures.push(where + ': horizontal scroll (scrollWidth ' + r.sw + ', viewport ' + r.vw + ')');
  for (const t of r.wrapped) failures.push(where + ': link wraps across lines: "' + t + '"');
}

for (const width of WIDTHS) {
  // 390px runs as a phone (touch, mobile viewport rules), so a missing viewport tag shows up as a failure.
  const phone = width < 600;
  const ctx = await browser.newContext({ viewport: { width, height: phone ? 844 : 900 }, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 3 : 1 });
  for (const name of PAGES) {
    const page = await ctx.newPage();
    const where = width + 'px #' + name;
    page.on('console', m => { if (m.type() === 'error') failures.push(where + ': console error: ' + m.text()); });
    page.on('pageerror', e => failures.push(where + ': page error: ' + e.message));
    page.on('requestfailed', q => failures.push(where + ': request failed: ' + q.url()));
    page.on('response', q => { if (q.status() >= 400) failures.push(where + ': HTTP ' + q.status() + ' ' + q.url()); });
    await page.goto(base + '#' + name, { waitUntil: 'networkidle' });
    await page.waitForSelector('#tocLinks a', { state: 'attached' });
    await page.evaluate(() => document.fonts.ready);
    await inspect(page, where);
    if (name === 'la-market') {
      const cities = await page.$$eval('#pkCity button:not([disabled])', b => b.map(x => x.dataset.c));
      if (!cities.length) failures.push(where + ': city picker has no cities');
      for (const c of cities) {
        await page.click('#pkCity button[data-c="' + c + '"]');
        await page.waitForFunction(id => document.querySelector('#pkCity button[aria-pressed="true"]')?.dataset.c === id, c);
        for (const sel of ['#pkInd', '#pkStack']) {
          const opts = await page.$$eval(sel + ' option', o => o.map(x => x.value));
          if (opts.length > 1) await page.selectOption(sel, opts[1]);
        }
        await inspect(page, where + ' (' + c + ')');
      }
    }
    await page.close();
  }
  await ctx.close();
}

await browser.close();
server.close();
if (failures.length) {
  console.error(failures.length + ' problem(s):\n' + failures.join('\n'));
  process.exit(1);
}
console.log('OK: ' + PAGES.length + ' pages at ' + WIDTHS.join('px and ') + 'px, no horizontal scroll, no wrapped links, no console errors.');
