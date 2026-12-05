// ClassMap Notes: puts our name in the app's interface text, in every language.
// Run from the repo root before building:  node classmap/rebrand.mjs
// Only the translated text changes (the values), never the keys the code looks them up by.
import fs from 'node:fs';
import path from 'node:path';

const dir = 'packages/frontend/i18n/src/resources';
let changed = 0;
for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) {
  const p = path.join(dir, file);
  const data = JSON.parse(fs.readFileSync(p, 'utf8'));
  for (const [key, value] of Object.entries(data)) {
    if (typeof value !== 'string' || !value.includes('AFFiNE')) continue;
    data[key] = value.replace(/AFFiNE/g, 'ClassMap Notes');
    changed++;
  }
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
}
if (!changed) { console.error('rebrand: no "AFFiNE" text found; has the i18n folder moved?'); process.exit(1); }
// Spanish for text the upstream translation hasn't reached yet (only where Spanish is missing)
const extra = JSON.parse(fs.readFileSync(new URL('./es-extra.json', import.meta.url), 'utf8'));
let added = 0;
for (const file of ['es.json', 'es-AR.json', 'es-CL.json']) {
  const p = path.join(dir, file);
  if (!fs.existsSync(p)) continue;
  const data = JSON.parse(fs.readFileSync(p, 'utf8'));
  for (const [key, value] of Object.entries(extra)) if (!(key in data)) { data[key] = value; added++; }
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
}
console.log(`rebrand: ${added} Spanish strings added`);
console.log(`rebrand: ${changed} interface strings now say ClassMap Notes`);

// "Edgeless" is AFFiNE's own word; ClassMap calls it the whiteboard (Spanish: pizarra)
const WORDS = {
  'en.json': [[/\bEdgeless\b/g, 'Whiteboard'], [/\bedgeless\b/g, 'whiteboard']],
  'es.json': [[/\b(?:modo )?(?:Edgeless|Sin bordes)\b/gi, 'pizarra']],
  'es-AR.json': [[/\b(?:modo )?(?:Edgeless|Sin bordes)\b/gi, 'pizarra']],
  'es-CL.json': [[/\b(?:modo )?(?:Edgeless|Sin bordes)\b/gi, 'pizarra']],
};
let renamed = 0;
for (const [file, rules] of Object.entries(WORDS)) {
  const p = path.join(dir, file);
  if (!fs.existsSync(p)) continue;
  const data = JSON.parse(fs.readFileSync(p, 'utf8'));
  for (const [key, value] of Object.entries(data)) {
    if (typeof value !== 'string') continue;
    let v = value;
    for (const [re, to] of rules) v = v.replace(re, to);
    // a sentence or label that now starts with "pizarra" gets its capital back
    if (v !== value) { data[key] = v.replace(/^pizarra/, 'Pizarra').replace(/([.:] )pizarra/g, '$1Pizarra'); renamed++; }
  }
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
}
console.log(`rebrand: ${renamed} "Edgeless" texts now say whiteboard`);

// Spanish wording fixed by hand (applied last, over the upstream text)
const fix = JSON.parse(fs.readFileSync(new URL('./es-fix.json', import.meta.url), 'utf8'));
for (const file of ['es.json', 'es-AR.json', 'es-CL.json']) {
  const p = path.join(dir, file);
  if (!fs.existsSync(p)) continue;
  const data = JSON.parse(fs.readFileSync(p, 'utf8'));
  Object.assign(data, fix);
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
}
