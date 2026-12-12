// ClassMap Notes on a phone (plan batch P4): one ClassMap button in a page's header instead of four,
// each of its items works, and the doc list fits the screen. A computer keeps the four buttons.
// Needs the built Notes site in classmap/site AND ClassMap's built site (for From ClassMap's /grab/),
// served together on one port as on classmap.dev.
// usage: node phone.mjs   (CLASSMAP_DIST=… if ClassMap-repo isn't next to this repo)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.join(HERE, '..', 'site');
const DIST = process.env.CLASSMAP_DIST || path.join(HERE, '..', '..', '..', 'ClassMap-repo', 'dist');
if (!fs.existsSync(path.join(DIST, 'grab', 'index.html'))) { console.error(`ClassMap's built site isn't at ${DIST} (run npm run build there, or set CLASSMAP_DIST)`); process.exit(1); }
const PORT = 8790;
const BASE = `http://localhost:${PORT}`;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webp': 'image/webp' };
const CSP = (fs.readFileSync(path.join(SITE, '_headers'), 'utf8').match(/Content-Security-Policy: (.*)/) || [])[1];
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, BASE).pathname);
  const notes = u.startsWith('/notes');
  const root = notes ? SITE : DIST;
  let f = path.join(root, u);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(root) || !fs.existsSync(f)) {
    if (!notes) { res.writeHead(404); res.end(); return; }
    f = path.join(SITE, 'notes', 'index.html');
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', ...(notes && CSP ? { 'Content-Security-Policy': CSP } : {}) });
  fs.createReadStream(f).pipe(res);
}).listen(PORT);

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
let failed = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) failed++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 15000) {
  const t0 = Date.now();
  for (;;) {
    try { if (await fn()) return true; } catch { /* not yet */ }
    if (Date.now() - t0 > ms) return false;
    await wait(250);
  }
}
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'en-US' };
async function open(opts, lang = 'en') {
  const ctx = await b.newContext(opts);
  await ctx.addInitScript(l => { if (!sessionStorage.getItem('t')) { sessionStorage.setItem('t', '1'); localStorage.setItem('cm-lang', l); } }, lang);
  const p = await ctx.newPage();
  p.setDefaultTimeout(60000);
  const problems = [];
  p.on('pageerror', e => problems.push(e.message.slice(0, 200)));
  await p.goto(BASE + '/notes/');
  await p.waitForSelector('[data-testid="cm-grab-button"]', { state: 'attached', timeout: 90000 });
  return { ctx, p, problems };
}
// Nothing on the page reaches past the screen's right edge (the phone would zoom out)
const fits = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const rightEdge = (p, sel) => p.evaluate(s => Math.max(0, ...[...document.querySelectorAll(s)].filter(e => e.getBoundingClientRect().width).map(e => e.getBoundingClientRect().right)), sel);

// ── A phone ──
{
  const { ctx, p, problems } = await open(PHONE);
  check(await p.locator('[data-testid="cm-phone-menu"]').isVisible(), 'a page: the ClassMap button shows');
  check(!(await p.locator('[data-testid="cm-grab-button"]').isVisible()) && !(await p.locator('[data-testid="cm-share-button"]').isVisible()),
    'a page: the four ClassMap buttons are folded away');
  check(await fits(p), 'a page: nothing past the screen edge');
  check(await rightEdge(p, '[data-testid="cm-phone-menu"]') <= 390, 'a page: the ClassMap button is on screen');

  await p.locator('[data-testid="cm-phone-menu"]').tap();
  const items = p.locator('.cm-hdr-pop [role="menuitem"]');
  await until(async () => (await items.count()) === 4);
  const labels = await items.allTextContents();
  check(labels.length === 4 && labels.every(Boolean), `the menu lists the four by name: ${labels.join(' | ')}`);
  const sizes = await items.evaluateAll(els => els.map(e => e.getBoundingClientRect().height));
  check(sizes.every(h => h >= 44), 'menu items are at least 44 px tall');
  check(await rightEdge(p, '.cm-hdr-pop') <= 390, 'the menu is on screen');
  await p.keyboard.press('Escape');
  check(await until(async () => (await items.count()) === 0, 3000), 'Escape closes the menu');

  // From ClassMap: the picker opens over the page
  await p.locator('[data-testid="cm-phone-menu"]').tap();
  await p.locator('.cm-hdr-pop [data-for="cm-grab-button"]').tap();
  check(await until(() => p.locator('[data-testid="cm-grab-frame"]').isVisible()), 'From ClassMap… opens the picker');
  const frame = p.frameLocator('[data-testid="cm-grab-frame"]');
  await frame.locator('.cm-grab').waitFor();
  await frame.locator('.cm-grab').press('Escape');
  check(await until(async () => (await p.locator('[data-testid="cm-grab-frame"]').count()) === 0), 'the picker closes');

  // Send or receive: its window
  await p.locator('[data-testid="cm-phone-menu"]').tap();
  await p.locator('.cm-hdr-pop [data-for="cm-share-button"]').tap();
  check(await until(() => p.locator('[data-testid="cm-share-receive"]').isVisible()), 'Send or receive opens its window');
  await p.keyboard.press('Escape');
  await until(async () => !(await p.locator('[data-testid="cm-share-receive"]').isVisible()), 5000);

  // Live: its window
  await p.locator('[data-testid="cm-phone-menu"]').tap();
  await p.locator('.cm-hdr-pop [data-for="cm-live-button"]').tap();
  check(await until(() => p.locator('[role="dialog"]').first().isVisible()), 'Live opens its window');
  await p.keyboard.press('Escape');
  await wait(500);

  // Make slides: ClassMap Slides opens in a new tab
  await p.locator('[data-testid="cm-phone-menu"]').tap();
  const tab = ctx.waitForEvent('page', { timeout: 20000 }).catch(() => null);
  await p.locator('.cm-hdr-pop [data-for="cm-slides-button"]').tap();
  const slides = await tab;
  check(!!slides && /\/slides\//.test(slides.url() || (await slides.waitForURL(/slides/).then(() => slides.url()).catch(() => ''))), 'Make slides opens ClassMap Slides');
  await slides?.close();

  // the doc list
  const ws = await p.evaluate(() => location.pathname.split('/')[3]);
  await p.goto(`${BASE}/notes/workspace/${ws}/all`);
  await p.waitForSelector('[data-testid="doc-list-item"]', { timeout: 60000 });
  await wait(800);
  check(await fits(p), 'the doc list: nothing past the screen edge');
  check(await rightEdge(p, '[data-testid="doc-list-operation-favorite"]') <= 390, 'the doc list: each row\'s star is on screen');
  check(await rightEdge(p, '[data-testid="new-page-button-trigger"]') <= 390, 'the doc list: New doc is on screen');
  check(problems.length === 0, 'no errors' + (problems.length ? ': ' + problems.join(' / ') : ''));
  await ctx.close();
}

// ── Spanish on a phone: the items carry the buttons' own Spanish names ──
{
  const { ctx, p } = await open(PHONE, 'es');
  await p.locator('[data-testid="cm-phone-menu"]').tap();
  const labels = await p.locator('.cm-hdr-pop [role="menuitem"]').allTextContents();
  check(labels.includes('Crear diapositivas con esta página'), `Spanish: ${labels.join(' | ')}`);
  check((await p.locator('[data-testid="cm-phone-menu"]').getAttribute('aria-label')).startsWith('ClassMap: traer'), 'Spanish: the button\'s name');
  await ctx.close();
}

// ── A computer: as before ──
{
  const { ctx, p } = await open({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
  check(!(await p.locator('[data-testid="cm-phone-menu"]').isVisible()), 'a computer: no ClassMap button');
  check(await p.locator('[data-testid="cm-grab-button"]').isVisible() && await p.locator('[data-testid="cm-share-button"]').isVisible(), 'a computer: the four buttons as before');
  await ctx.close();
}

await b.close();
server.close();
console.log(failed ? `${failed} check(s) failed` : 'All phone checks passed');
process.exit(failed ? 1 : 0);
