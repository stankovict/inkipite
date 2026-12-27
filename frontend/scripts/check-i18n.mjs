// Checks that every Serbian text the app translates has an English entry in src/app/i18n/en.ts.
// Keys are the Serbian texts themselves, so changing one comma in the code silently loses
// its English; this finds such texts before they reach the screen.
// Run: npm run check:i18n   (install.sh runs it too)
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('../src/app/', import.meta.url));

function filesIn(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

// keys of the EN dictionary: lines like   "tekst": "text",
const en = readFileSync(join(app, 'i18n/en.ts'), 'utf8');
const known = new Set([...en.matchAll(/^\s*"((?:[^"\\]|\\.)*)"\s*:/gm)].map((m) => JSON.parse(`"${m[1]}"`)));

// texts that go through translation: 'tekst' | t   and   t('tekst')
const patterns = [/'((?:[^'\\]|\\.)*)'\s*\|\s*t\b/g, /\bt\(\s*'((?:[^'\\]|\\.)*)'/g];
const missing = [];
for (const file of filesIn(app)) {
  if (!/\.(ts|html)$/.test(file) || file.endsWith('en.ts') || file.endsWith('.spec.ts')) {
    continue;
  }
  const source = readFileSync(file, 'utf8');
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const text = match[1].replace(/\\'/g, "'");
      if (!known.has(text)) {
        missing.push(`${relative(app, file)}: ${text}`);
      }
    }
  }
}

if (missing.length) {
  console.error(`No English for ${missing.length} text(s):`);
  for (const line of missing) {
    console.error('  ' + line);
  }
  process.exit(1);
}
console.log(`Every translated text has English (${known.size} entries).`);
