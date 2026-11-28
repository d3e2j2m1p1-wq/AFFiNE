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
console.log(`rebrand: ${changed} interface strings now say ClassMap Notes`);
