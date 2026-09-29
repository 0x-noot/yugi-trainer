#!/usr/bin/env node
/**
 * Generates src/cards/cardData.ts and src/cards/deckData.ts from the ygo-meta-breaker research data.
 *
 *   node scripts/build-card-data.mjs            (default source: ~/ygo-meta-breaker, or $YGO_DATA)
 *
 * Inputs (all read-only):
 *   data/tagged.json                         official card texts + stats (id, name, type, frame, race, attribute, level, linkval, atk, def, desc)
 *   data/raw/cardinfo.json                   YGOPRODeck dump: Link Arrows, Konami ids, type lines (Tuner/Flip/…)
 *   data/konami_tcg_list_2026-09-21.json     Forbidden & Limited list effective 2026-09-21 (keyed by passcode)
 *   deliverables/collection_deck/primite_traps.json   the Primite Traps list (Main 40 / Extra 15 / Side 15), by card name
 *   deliverables/collection_deck/collection.json      the player's collection (card name -> copies owned)
 *   data/meta_field.json                     M1..M8 representative lists (passcodes) + field shares
 *   work/meta/M{1..8}_map.md §2              post-list rebuild (encoded below as REBUILD deltas; the names are also scanned)
 *
 * Card ids are kebab-case slugs of the card name (stable across runs). Text is never edited.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.env.YGO_DATA ?? path.join(os.homedir(), 'ygo-meta-breaker');
const read = (p) => JSON.parse(fs.readFileSync(path.join(SRC, p), 'utf8'));

const tagged = read('data/tagged.json');
const cardinfo = read('data/raw/cardinfo.json');
const fl = read('data/konami_tcg_list_2026-09-21.json');
const primite = read('deliverables/collection_deck/primite_traps.json');
const collection = read('deliverables/collection_deck/collection.json');
const meta = read('data/meta_field.json');

const byName = new Map();
const byPass = new Map();
for (const c of tagged) {
  byName.set(c.name, c);
  for (const id of [c.id, ...(c.alt_ids ?? [])]) byPass.set(id, c);
}
const infoByName = new Map();
for (const c of cardinfo.data ?? cardinfo) infoByName.set(c.name, c);
/** A card outside the legal pool (tagged.json) but in the full dump (e.g. an owned card): same shape as a tagged.json entry. */
function fromCardinfo(name) {
  const c = infoByName.get(name);
  if (!c) return undefined;
  return { id: c.id, name: c.name, type: c.type, frame: c.frameType, race: c.race, attribute: c.attribute ?? null, level: c.level ?? null, linkval: c.linkval ?? null, scale: c.scale ?? null, atk: c.atk ?? null, def: c.def ?? null, desc: c.desc, archetype: c.archetype, alt_ids: [c.id] };
}

export function slug(name) {
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[:'"!?.,]/g, '')
    .replace(/[☆★]/g, ' ')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// ---------------------------------------------------------------------------------------------
// Which cards
// ---------------------------------------------------------------------------------------------
/** Common hand traps / generic staples the opponents and the Judge Trainer talk about. Forbidden cards are skipped automatically. */
const STAPLES = [
  'Ash Blossom & Joyous Spring', 'Effect Veiler', 'Infinite Impermanence', 'Droll & Lock Bird', 'Nibiru, the Primal Being',
  'Mulcharmy Fuwalos', 'Mulcharmy Purulia', 'Mulcharmy Meowls', 'Ghost Ogre & Snow Rabbit', 'Ghost Belle & Haunted Mansion',
  'Ghost Mourner & Moonlit Chill', 'D.D. Crow', 'Bystial Magnamhut', 'Bystial Druiswurm', 'Bystial Saronir',
  'Called by the Grave', 'Crossout Designator', 'Artifact Lancea', 'Dominus Purge',
  'Dominus Impulse', 'Dominus Spark', "Harpie's Feather Duster", 'Lightning Storm', 'Evenly Matched',
  'Triple Tactics Talent', 'Triple Tactics Thrust', 'Pot of Prosperity', 'Pot of Desires', 'Solemn Judgment', 'Solemn Strike',
  'Solemn Warning', 'Solemn Accusation', 'Forbidden Droplet', 'Cosmic Cyclone', 'Mystical Space Typhoon', 'Dark Ruler No More',
  'Skill Drain', 'Lava Golem', 'Kaiser Colosseum', 'Dark Hole', 'Book of Moon', 'Torrential Tribute', 'Bottomless Trap Hole',
  'Call of the Haunted', 'Magic Cylinder', 'Galaxy Cyclone',
];
/** Post-list rebuild deltas from work/meta/M*_map.md §2 (the recommended change, not the alternatives). */
const REBUILD = {
  M1: { extra: ['+A Bao A Qu, the Lightless Shadow'], side: ['+Evenly Matched'] },
  M2: { main: ['+Pot of Prosperity', '+JJ "Kewl Tune"', '+Over Tuning'] },
  M3: { main: ['+Medius the Pure', '+Elfnotes: Welcome Home', '+Bystial Magnamhut', '+Effect Veiler'], extra: ['+Arcanite Magician'] },
  M4: {},
  M5: { main: ['+Droll & Lock Bird'], side: ['-Droll & Lock Bird', '+Different Dimension Ground'] },
  M6: { main: ['+Called by the Grave'], extra: ['+Psychic End Punisher'] },
  M7: { main: ['+Fallen of the White Dragon'] },
  M8: { main: ['+Crossout Designator'] },
};
/** Substrings of other names in the maps' prose ("Firewall/Accesscode" means Firewall Dragon). */
const MAP_SCAN_IGNORE = new Set(['Firewall']);
/** Engine-only tokens (not in the text dump). */
const TOKENS = [
  { id: 'primal-being-token', name: 'Primal Being Token', attribute: 'LIGHT', monsterType: 'Rock', level: 11, atk: 0, def: 0, text: 'Token (Special Summoned by Nibiru, the Primal Being). Its ATK/DEF become the combined original ATK/DEF of the Tributed monsters.' },
  { id: 'mech-beast-token', name: 'Mech Beast Token', attribute: 'EARTH', monsterType: 'Machine', level: 6, atk: 2000, def: 2000, text: 'Token (Special Summoned to the opponent\'s field by Hideout in the Sky, Coulomb). Machine/EARTH/Level 6/ATK 2000/DEF 2000.' },
];

const wanted = new Map(); // name -> Set(deck tags)
const want = (name, tag) => {
  if (!byName.has(name)) {
    const c = fromCardinfo(name);
    if (!c) throw new Error(`Card not in tagged.json or cardinfo.json: ${name}`);
    byName.set(name, c);
  }
  if (!wanted.has(name)) wanted.set(name, new Set());
  wanted.get(name).add(tag);
};
for (const zone of ['main', 'extra', 'side']) for (const n of Object.keys(primite[zone])) want(n, 'primite');
for (const n of Object.keys(collection)) want(n, 'owned');

const metaDecks = [];
meta.field.forEach((f, i) => {
  const id = `M${i + 1}`;
  const list = {};
  for (const zone of ['main', 'extra', 'side']) {
    list[zone] = {};
    for (const pc of f.list[zone]) {
      const c = byPass.get(pc);
      if (!c) throw new Error(`${id}: passcode ${pc} not in tagged.json`);
      want(c.name, id);
      list[zone][c.name] = (list[zone][c.name] ?? 0) + 1;
    }
  }
  // Post-list rebuild
  const rebuilt = JSON.parse(JSON.stringify(list));
  for (const [zone, deltas] of Object.entries(REBUILD[id] ?? {})) {
    for (const d of deltas) {
      const name = d.slice(1);
      want(name, id);
      if (d[0] === '+') rebuilt[zone][name] = (rebuilt[zone][name] ?? 0) + 1;
      else { rebuilt[zone][name] -= 1; if (rebuilt[zone][name] <= 0) delete rebuilt[zone][name]; }
    }
  }
  // Every card name mentioned in the map's §2 (alternatives included) becomes known data.
  const mapPath = path.join(SRC, `work/meta/${id}_map.md`);
  if (fs.existsSync(mapPath)) {
    const md = fs.readFileSync(mapPath, 'utf8');
    const m = md.match(/## 2\.[\s\S]*?(?=\n## 3\.)/);
    if (m) for (const [name, c] of byName) if (name.length >= 8 && !MAP_SCAN_IGNORE.has(name) && m[0].includes(name) && !c.type.includes('Skill')) want(name, `${id}-alt`);
  }
  metaDecks.push({ id, name: f.archetype, share: f.share, count: f.count, representative: f.representative, legalizedChanges: f.legalized_changes, list, rebuilt, usage: f.usage });
});
for (const n of STAPLES) if (byName.has(n)) want(n, 'staple');

// ---------------------------------------------------------------------------------------------
// F&L
// ---------------------------------------------------------------------------------------------
const flStatus = new Map();
for (const [pc, v] of Object.entries(fl)) flStatus.set(Number(pc), v.status);
function banStatus(c) {
  for (const id of [c.id, ...(c.alt_ids ?? [])]) {
    const st = flStatus.get(id);
    if (st === 'Forbidden') return 'forbidden';
    if (st === 'Limited') return 'limited';
    if (st === 'Semi-Limited') return 'semi-limited';
  }
  return null;
}
// drop Forbidden staples that only came in as generic data (keep them if a real list or the collection uses them)
for (const [name, tags] of [...wanted]) if (banStatus(byName.get(name)) === 'forbidden' && [...tags].every((t) => t === 'staple' || t.endsWith('-alt'))) wanted.delete(name);

// ---------------------------------------------------------------------------------------------
// Conversion
// ---------------------------------------------------------------------------------------------
function monsterKind(c) {
  const f = c.frame.replace('_pendulum', '');
  if (f === 'normal') return 'normal';
  if (f === 'effect') return 'effect';
  if (['fusion', 'xyz', 'link', 'synchro', 'ritual'].includes(f)) return f;
  if (f === 'token') return 'token';
  return 'effect';
}
const SPELL_KIND = { Normal: 'normal', 'Quick-Play': 'quick-play', Continuous: 'continuous', Field: 'field', Equip: 'equip', Ritual: 'ritual' };
const TRAP_KIND = { Normal: 'normal', Continuous: 'continuous', Counter: 'counter' };
function splitPendulum(desc) {
  const m = desc.match(/\[ Pendulum Effect \]\s*([\s\S]*?)\s*\[ (?:Monster Effect|Flavor Text) \]\s*([\s\S]*)$/);
  if (!m) return { text: desc.trim() };
  return { pendulumText: m[1].trim(), text: m[2].trim() };
}
function mentions(c, allNames) {
  const out = new Set();
  const re = /"+([^"]+?)"+/g;
  let m;
  while ((m = re.exec(c.desc))) {
    const n = m[1];
    if (n !== c.name && allNames.has(n)) out.add(n);
  }
  return [...out];
}
function trapMonster(c) {
  if (c.frame !== 'trap') return undefined;
  const m = c.desc.match(/Special Summon this card as an? (Normal|Effect) Monster \(([^)]+)\)/);
  if (!m) return undefined;
  const parts = m[2].split('/').map((x) => x.trim());
  const race = parts[0].replace(/-Type$/, '');
  const attribute = parts[1];
  const level = Number((parts[2].match(/\d+/) ?? ['0'])[0]);
  const atk = Number((parts[3].match(/\d+/) ?? ['0'])[0]);
  const def = Number((parts[4]?.match(/\d+/) ?? ['0'])[0]);
  return { kind: m[1].toLowerCase(), race, attribute, level, atk, def };
}
const allNames = new Set(byName.keys());
const ids = new Map();
const out = [];
const sortedNames = [...wanted.keys()].sort((a, b) => a.localeCompare(b));
for (const name of sortedNames) {
  const c = byName.get(name);
  const info = infoByName.get(name) ?? {};
  let id = slug(name);
  if (ids.has(id)) throw new Error(`slug collision: ${id} (${ids.get(id)} / ${name})`);
  ids.set(id, name);
  const isMonster = !['spell', 'trap'].includes(c.frame);
  const d = {
    id,
    name,
    konamiId: info.misc_info?.[0]?.konami_id ?? null,
    passcode: c.id,
    cardType: isMonster ? 'monster' : c.frame,
  };
  if (isMonster) {
    const typeline = info.typeline ?? [];
    d.monsterKind = monsterKind(c);
    d.isPendulum = c.frame.endsWith('_pendulum');
    d.isTuner = c.type.includes('Tuner') || typeline.includes('Tuner');
    const abil = ['Flip', 'Gemini', 'Spirit', 'Union', 'Toon'].filter((a) => c.type.includes(a) || typeline.includes(a));
    if (abil.length) d.abilities = abil;
    d.attribute = c.attribute;
    d.monsterType = c.race;
    if (d.monsterKind === 'xyz') d.rank = c.level;
    else if (d.monsterKind === 'link') { d.linkRating = c.linkval; d.linkArrows = info.linkmarkers ?? []; }
    else d.level = c.level;
    if (d.isPendulum) d.scale = c.scale;
    d.atk = c.atk;
    d.def = d.monsterKind === 'link' ? null : c.def;
  } else if (c.frame === 'spell') d.spellKind = SPELL_KIND[c.race];
  else d.trapKind = TRAP_KIND[c.race];
  const { text, pendulumText } = d.isPendulum ? splitPendulum(c.desc) : { text: c.desc.trim() };
  d.officialText = text.replace(/\r\n/g, '\n');
  if (pendulumText) d.pendulumText = pendulumText.replace(/\r\n/g, '\n');
  if (isMonster && ['fusion', 'xyz', 'link', 'synchro'].includes(d.monsterKind)) d.materials = d.officialText.split('\n')[0].trim();
  const tm = trapMonster(c);
  if (tm) d.trapMonster = tm;
  const men = mentions(c, allNames);
  if (men.length) d.mentions = men;
  d.textSource = tagged.some((x) => x.name === name) ? 'S14' : 'S14-dump';
  if (c.archetype) d.archetype = c.archetype;
  d.banStatus = banStatus(c);
  d.decks = [...wanted.get(name)].sort();
  out.push(d);
}
for (const t of TOKENS) {
  out.push({ id: t.id, name: t.name, konamiId: null, passcode: 0, cardType: 'monster', monsterKind: 'token', isPendulum: false, isTuner: false, attribute: t.attribute, monsterType: t.monsterType, level: t.level, atk: t.atk, def: t.def, officialText: t.text, textSource: 'engine', archetype: 'Token', banStatus: null, decks: ['token'] });
}

const header = `// AUTO-GENERATED by scripts/build-card-data.mjs — do not hand-edit.\n// Source: ygo-meta-breaker data/tagged.json (official texts/stats), data/raw/cardinfo.json (Link Arrows, Konami ids),\n// data/konami_tcg_list_2026-09-21.json (F&L). See docs/SOURCES.md (S14). ${out.length} cards.\n`;
fs.writeFileSync(path.join(ROOT, 'src/cards/cardData.ts'), `${header}import type { CardData } from './types';\n\nexport const CARD_DATA: CardData[] = ${JSON.stringify(out, null, 1)};\n`);

// ---------------------------------------------------------------------------------------------
// Deck lists
// ---------------------------------------------------------------------------------------------
const toIds = (rec) => Object.fromEntries(Object.entries(rec).map(([n, k]) => [slug(n), k]));
const shareSum = metaDecks.reduce((a, m) => a + m.share, 0);
const deckOut = {
  primite: { name: 'Primite Traps', main: toIds(primite.main), extra: toIds(primite.extra), side: toIds(primite.side) },
  /** The player's collection: card id -> copies owned. */
  collection: Object.fromEntries(Object.entries(collection).map(([n, k]) => [slug(n), k]).sort(([a], [b]) => a.localeCompare(b))),
  meta: metaDecks.map((m) => ({
    id: m.id,
    name: m.name,
    /** share of all TCG top cuts (2026-07-28 → 2026-09-26) */
    share: m.share,
    /** share renormalized over the 8 modeled decks (work/meta/field_weights.md): use this to draw opponents */
    weight: Number((m.share / shareSum).toFixed(4)),
    topCutLists: m.count,
    representative: m.representative,
    legalizedChanges: m.legalizedChanges,
    list: { main: toIds(m.rebuilt.main), extra: toIds(m.rebuilt.extra), side: toIds(m.rebuilt.side) },
    representativeList: { main: toIds(m.list.main), extra: toIds(m.list.extra), side: toIds(m.list.side) },
    rebuild: REBUILD[m.id] ?? {},
  })),
};
fs.writeFileSync(
  path.join(ROOT, 'src/cards/deckData.ts'),
  `// AUTO-GENERATED by scripts/build-card-data.mjs — do not hand-edit.\n// Primite Traps + collection: deliverables/collection_deck/{primite_traps,collection}.json. Meta: data/meta_field.json (legalized representative lists) + the post-list\n// rebuild from work/meta/M*_map.md §2 applied as \`list\` (\`representativeList\` is the list before the rebuild).\n\nexport const DECK_DATA = ${JSON.stringify(deckOut, null, 1)} as const;\n`,
);
const counts = {};
for (const d of out) for (const t of d.decks) counts[t] = (counts[t] ?? 0) + 1;
console.log(`cards: ${out.length}`, counts);
for (const m of metaDecks) {
  const n = (z) => Object.values(m.rebuilt[z]).reduce((a, b) => a + b, 0);
  console.log(`${m.id} ${m.name}: main ${n('main')} extra ${n('extra')} side ${n('side')} (share ${(m.share * 100).toFixed(1)}%)`);
}
