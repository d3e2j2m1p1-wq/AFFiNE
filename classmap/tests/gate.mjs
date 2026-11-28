// ClassMap Notes gate test, run on every build before deploying.
// Fails if: the app doesn't open at /notes, a notebook doesn't survive a reload, it doesn't open
// offline, the page crashes, or anything tries to reach another site (the CSP blocks it; we fail on the attempt).
// usage: node gate.mjs [base url]   (default http://localhost:8788)
import { chromium } from 'playwright';

const BASE = process.argv[2] || 'http://localhost:8788';
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US', acceptDownloads: true });
// report every request the CSP blocks, whatever its kind (fetch, image, font, frame…)
await ctx.addInitScript(() => document.addEventListener('securitypolicyviolation', e =>
  console.warn('Refused to load ' + e.blockedURI + ' (' + e.violatedDirective + ')')));
const p = await ctx.newPage();
p.setDefaultTimeout(60000);

const problems = [];
const host = new URL(BASE).host;
ctx.on('request', r => {
  const u = new URL(r.url());
  if (/^https?:$/.test(u.protocol) && u.host !== host) problems.push('request to another site: ' + u.origin + u.pathname);
});
p.on('console', m => { if (/Refused to|Content Security Policy/i.test(m.text())) problems.push('blocked: ' + m.text().slice(0, 200)); });
p.on('pageerror', e => problems.push('page crash: ' + e.message.slice(0, 200)));
let failed = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) failed++; };

// 1. opens and lands in a notebook on this device
await p.goto(BASE + '/notes/');
await p.waitForURL(/\/notes\/workspace\//, { timeout: 90000 });
await p.waitForSelector('affine-page-root, .affine-page-root, [data-block-id]');
check(true, 'opens at /notes in a local notebook');
await p.waitForTimeout(3000);
check((await p.getByText('Templates', { exact: true }).count()) > 0, 'teacher templates are added to the notebook');

// 2. a typed page survives a reload
const word = 'Gate' + Date.now();
await p.locator('[data-testid="sidebar-new-page-button"]').click();
await p.waitForTimeout(2000);
await p.locator('doc-title [contenteditable], .doc-title-container [contenteditable]').first().click();
await p.keyboard.type(word);
await p.waitForTimeout(2000);
const docUrl = p.url();
await p.reload();
await p.waitForTimeout(6000);
check((await p.locator(`text=${word}`).count()) > 0, 'a new page survives a reload');

// 3. whiteboard opens and takes a pen stroke
await p.locator('[data-testid="switch-edgeless-mode-button"]').click();
await p.waitForTimeout(3000);
await p.keyboard.press('p');
await p.mouse.move(500, 400); await p.mouse.down();
for (let i = 0; i < 20; i++) await p.mouse.move(500 + i * 12, 400 + Math.sin(i / 3) * 50, { steps: 2 });
await p.mouse.up();
await p.waitForTimeout(1500);
check((await p.locator('edgeless-toolbar-widget, .edgeless-toolbar-container, affine-edgeless-root').count()) > 0, 'whiteboard opens');

// 4. a full backup downloads
await p.locator('[data-testid="slider-bar-workspace-setting-button"]').click();
await p.waitForTimeout(800);
await p.getByText('Storage', { exact: true }).click();
const download = p.waitForEvent('download', { timeout: 60000 });
await p.locator('[data-testid="cm-backup-button"]').click();
check(/^ClassMap Notes backup/.test((await download).suggestedFilename()), 'Back up everything downloads a backup file');
await p.keyboard.press('Escape');
await p.goto(docUrl);
await p.waitForTimeout(4000);

// 5. offline after the first visit
await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 120000 });
await p.waitForTimeout(5000);
await ctx.setOffline(true);
await p.goto(docUrl).catch(() => {});
await p.waitForTimeout(8000);
check((await p.locator(`text=${word}`).count().catch(() => 0)) > 0, 'opens offline after a first visit');
await ctx.setOffline(false);

check(problems.length === 0, 'nothing tried to leave the device, no crashes' + (problems.length ? '\n  ' + [...new Set(problems)].slice(0, 10).join('\n  ') : ''));
await b.close();
process.exit(failed ? 1 : 0);
