#!/usr/bin/env node
/**
 * Downloads the card scan and the cropped artwork of every card in src/cards/cardData.ts from the YGOPRODeck image CDN
 * into public/cards/<passcode>.jpg and public/art/<passcode>.jpg. Polite: sequential requests with a small delay,
 * existing files are skipped. `--prune` deletes images of cards that are no longer in the data set.
 *
 *   node scripts/fetch-card-images.mjs [--prune] [--delay=150]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const prune = args.includes('--prune');
const delay = Number((args.find((a) => a.startsWith('--delay=')) ?? '--delay=150').split('=')[1]);
const src = fs.readFileSync(path.join(ROOT, 'src/cards/cardData.ts'), 'utf8');
const passcodes = [...new Set([...src.matchAll(/"passcode": (\d+)/g)].map((m) => Number(m[1])).filter((n) => n > 0))];
const targets = [
  { dir: path.join(ROOT, 'public/cards'), url: (id) => `https://images.ygoprodeck.com/images/cards/${id}.jpg` },
  { dir: path.join(ROOT, 'public/art'), url: (id) => `https://images.ygoprodeck.com/images/cards_cropped/${id}.jpg` },
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let fetched = 0, skipped = 0, failed = 0, removed = 0;
for (const t of targets) {
  fs.mkdirSync(t.dir, { recursive: true });
  if (prune) {
    const keep = new Set(passcodes.map((p) => `${p}.jpg`));
    for (const f of fs.readdirSync(t.dir)) if (f.endsWith('.jpg') && !keep.has(f)) { fs.unlinkSync(path.join(t.dir, f)); removed++; }
  }
  for (const id of passcodes) {
    const file = path.join(t.dir, `${id}.jpg`);
    if (fs.existsSync(file) && fs.statSync(file).size > 0) { skipped++; continue; }
    try {
      const res = await fetch(t.url(id), { headers: { 'User-Agent': 'duel-flight-school/0.3 (personal study tool)' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      fetched++;
    } catch (e) {
      failed++;
      console.warn(`failed ${t.url(id)}: ${e.message}`);
    }
    await sleep(delay);
  }
}
console.log(`images: fetched ${fetched}, skipped ${skipped}, failed ${failed}, pruned ${removed} (${passcodes.length} cards)`);
