import { cp, mkdir, readFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const source = resolve(root, 'academy');
const output = resolve(root, 'dist');
const files = [
  'index.html', 'style.css', 'app.js', 'curriculum.js',
  'deck.json', 'passcodes.json', 'dueling-nexus.ydk',
  'deck-list.md', 'START_HERE.md', 'COACH_SETUP.md',
];

const deck = JSON.parse(await readFile(resolve(source, 'deck.json'), 'utf8'));
const totals = ['main', 'extra', 'side'].map(zone =>
  Object.values(deck[zone]).reduce((sum, count) => sum + count, 0));
if (totals.join('/') !== '40/15/15') {
  throw new Error(`Expected 40/15/15, got ${totals.join('/')}`);
}

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const file of files) await cp(resolve(source, file), resolve(output, file));
console.log(`Built Lunalight Academy (${totals.join('/')}) with ${files.length} files.`);
