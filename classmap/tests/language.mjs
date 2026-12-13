// ClassMap Notes' starter pages follow the language. A new notebook gets a welcome page, a templates
// folder and four templates in the language that's on. Switching language later rewrites the ones
// still untouched in the new language (same pages); an edited one stays as it is.
// Needs the built site in classmap/site.   usage: node language.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
const PORT = 8793;
const BASE = `http://localhost:${PORT}`;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, BASE).pathname);
  let f = path.join(SITE, u);
  if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(SITE, 'notes', 'index.html');
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(PORT);

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
await ctx.addInitScript(() => {
  if (sessionStorage.getItem('t')) return;
  sessionStorage.setItem('t', '1');
  localStorage.setItem('cm-lang', 'es');                     // the notebook is first made in Spanish
});
const p = await ctx.newPage();
p.setDefaultTimeout(60000);
const problems = [];
p.on('pageerror', e => problems.push(e.message.slice(0, 200)));
let failed = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) failed++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 20000) {
  const t0 = Date.now();
  for (;;) {
    try { if (await fn()) return true; } catch { /* not yet */ }
    if (Date.now() - t0 > ms) return false;
    await wait(300);
  }
}
const allDocs = async () => {
  await p.goto(p.url().replace(/\/workspace\/([^/]+).*/, '/workspace/$1/all'));
  await p.waitForTimeout(2500);
};
// a page in the list with exactly this title (a page's preview text can mention other titles)
const titled = title => p.locator('[data-testid="doc-list-item"]').filter({ has: p.locator('[data-testid="doc-list-item-title"]', { hasText: new RegExp(`^\\s*${title}\\s*$`) }) });
const listed = title => titled(title).count().then(n => n > 0);
const sidebarHas = text => p.locator('nav, [data-testid="app-sidebar"]').getByText(text, { exact: true }).count().then(n => n > 0);

// 1. a new notebook, in Spanish
await p.goto(BASE + '/notes/');
await p.waitForURL(/\/notes\/workspace\//, { timeout: 90000 });
await p.waitForTimeout(4000);
await allDocs();
check(await until(() => listed('Plan de clase')), 'made in Spanish: "Plan de clase"');
check(await until(() => listed('Bienvenida a ClassMap Notes')), 'made in Spanish: the welcome page');
check(await until(() => sidebarHas('Plantillas')), 'made in Spanish: the "Plantillas" folder');
check(await until(() => sidebarHas('Mis notas')), 'made in Spanish: the notebook is "Mis notas"');

// 2. the teacher edits one template: it's theirs now
await titled('Plan para suplente').first().click();
await p.waitForTimeout(3000);
const lastLine = p.locator('.affine-page-viewport [contenteditable="true"] .inline-editor').last();
await lastLine.click();
await p.keyboard.press('End');
await p.keyboard.type(' Aula 12');
await p.waitForTimeout(2000);

// 3. switch to English: the untouched ones follow, the edited one stays
await p.evaluate(() => localStorage.setItem('cm-lang', 'en'));
await p.reload();
await p.waitForTimeout(6000);
await allDocs();
for (const t of ['Lesson plan', 'Weekly planner', 'KWL chart', 'Welcome to ClassMap Notes']) check(await until(() => listed(t)), `English: "${t}"`);
for (const t of ['Plan de clase', 'Planificador semanal', 'Tabla KWL', 'Bienvenida a ClassMap Notes']) check(!(await listed(t)), `no longer Spanish: "${t}"`);
check(await listed('Plan para suplente'), 'the edited template stays as the teacher left it');
check(!(await listed('Sub plan')), '…and isn\'t replaced');
check(await until(() => sidebarHas('Templates')), 'the folder is "Templates"');
check(await until(() => sidebarHas('My notes')), 'the notebook is "My notes"');
// the words inside follow too
await titled('Lesson plan').first().click();
await p.waitForTimeout(3000);
const body = await p.locator('.affine-page-viewport').innerText();
check(body.includes('Fill in what you need and delete the rest.'), 'the lesson plan\'s words are English');
check(!/Completa|Rellena|borra el resto/i.test(body), '…with no Spanish left in it');

// 4. and back to Spanish
await p.evaluate(() => localStorage.setItem('cm-lang', 'es'));
await p.reload();
await p.waitForTimeout(6000);
await allDocs();
check(await until(() => listed('Plan de clase')), 'back in Spanish: "Plan de clase"');
check(await until(() => listed('Bienvenida a ClassMap Notes')), 'back in Spanish: the welcome page');

check(problems.length === 0, 'no page errors' + (problems.length ? ': ' + problems.join(' | ') : ''));
await b.close();
server.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
