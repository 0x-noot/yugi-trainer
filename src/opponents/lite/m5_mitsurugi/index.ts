/**
 * M5 Mitsurugi — Lite opponent (docs/PRIMITE_PLAN.md §3). Effects: ./effects.ts. Map: work/meta/M5_map.md.
 */
import { metaDeck } from '../../../cards/decks';
import type { GameState, PlayerId } from '../../../engine/types';
import { fieldMonsters } from '../../../engine/state';
import { createLiteAI, byEffect, normalSummon, procedure, when, inHand, onField, oppBoard, threat, type LiteSpec, type Rule } from '../ai';
import { applySide, vsPrimite, type LiteOpponent, type LiteLine } from '../module';
import { M5, T5, m5Helpers } from './effects';
import { inZone, faceUpOf } from '../common';

const ritualInHand = (s: GameState, p: PlayerId) => [M5.HABAKIRI, M5.MURAKUMO, M5.FUTSU].some((id) => inHand(s, p, id));
const murakumoOnField = (s: GameState, p: PlayerId) => onField(s, p, M5.MURAKUMO);
const oppMonsters = (s: GameState, p: PlayerId) => fieldMonsters(s, p === 0 ? 1 : 0).length;

const main: Rule[] = [
  byEffect('m5-prep'),
  byEffect('prosperity'),
  when((c) => !c.s.players[c.p].normalSummonUsed, normalSummon(M5.ARAMASA)),
  byEffect('m5-habakiri-reveal'),
  when((c) => !c.s.players[c.p].normalSummonUsed, normalSummon(M5.SAJI)),
  when((c) => !c.s.players[c.p].normalSummonUsed, normalSummon(M5.KUSANAGI)),
  // Ritual Summons: from the hand (Tributing Murakumo from the Deck triggers its search + revive), else from the Deck.
  byEffect('m5-ritual-hand'),
  byEffect('m5-ritual-deck'),
  byEffect('m5-mirror'),
  // Going second: Wousu Tributes your best monster; Super Polymerization fuses your monsters.
  when((c) => c.breaking && faceUpOf(c.s, c.opp).some((u) => threat(c.s, u) >= 80), procedure('m5-wousu-proc')),
  when((c) => c.breaking && oppMonsters(c.s, c.p) >= 1, byEffect('lite-superpoly')),
  // Prayers on our turn only when breaking with Murakumo to Tribute (wipe on the revive).
  when((c) => c.breaking && oppMonsters(c.s, c.p) >= 2 && murakumoOnField(c.s, c.p), byEffect('m5-prayers')),
];
const respond: Rule[] = [
  // Soft negate on your valuable plays.
  (c) => (c.oppLink && threat(c.s, c.oppLink.uid) >= 50 || c.oppLink?.tags.some((t) => t === 'search' || t === 'specialSummon' || t === 'destroy' || t === 'banish' || t === 'negate') ? c.moves.find((m) => m.effect?.id === 'm5-murakumo-negate') : null),
  // Great Purification: negate + destroy your key activations (Tributing Murakumo searches and revives it: wipe).
  (c) => (c.oppLink && (threat(c.s, c.oppLink.uid) >= 60 || c.oppLink.tags.some((t) => t === 'destroy' || t === 'banish' || t === 'negate')) ? c.moves.find((m) => m.effect?.id === 'm5-purification') : null),
  // Prayers on your turn: Tribute Murakumo → search + revive → destroy all your monsters.
  (c) => (c.s.turnPlayer !== c.p && c.s.window?.kind !== 'summon' && oppMonsters(c.s, c.p) >= 1 && murakumoOnField(c.s, c.p) && !c.oppLink ? c.moves.find((m) => m.effect?.id === 'm5-prayers') : null),
];
const spec: LiteSpec = {
  aiId: 'm5-mitsurugi-lite',
  main, respond,
  answers: {
    [T5.aramasa]: (s, p, pr) => pickId(s, pr, ritualInHand(s, p) ? [M5.SAJI, M5.MURAKUMO, M5.FUTSU] : [M5.HABAKIRI, M5.MURAKUMO, M5.SAJI]),
    [T5.saji]: (s, p, pr) => pickId(s, pr, inHand(s, p, M5.RITUAL) ? [M5.PURIFICATION, M5.PRAYERS, M5.MIRROR, M5.RITUAL] : [M5.RITUAL, M5.PURIFICATION, M5.PRAYERS, M5.MIRROR]),
    [T5.ritualAdd]: (s, p, pr) => pickId(s, pr, [M5.PURIFICATION, M5.PRAYERS, M5.RITUAL, M5.SAJI, M5.ARAMASA].filter((id) => !(id === M5.RITUAL && inHand(s, p, M5.RITUAL)))),
    [T5.ritualRevive]: () => true,
    [T5.habakiriSS]: (s, p, pr) => pickId(s, pr, inHand(s, p, M5.RITUAL) ? [M5.ARAMASA, M5.SAJI, M5.KUSANAGI] : [M5.SAJI, M5.ARAMASA, M5.KUSANAGI]),
    [T5.habakiriTrib]: (s, p, pr) => pickId(s, pr, [M5.ARAMASA, M5.KUSANAGI, M5.SAJI]),
    [T5.prepSpell]: (s, p, pr) => pickId(s, pr, inHand(s, p, M5.RITUAL) ? [M5.MIRROR, M5.RITUAL] : [M5.RITUAL, M5.MIRROR]),
    [T5.prepMonster]: (s, p, pr) => pickId(s, pr, s.players[p].flags.duelMem.m5HabakiriReveal ? [M5.MURAKUMO, M5.FUTSU, M5.HABAKIRI] : [M5.HABAKIRI, M5.MURAKUMO, M5.FUTSU]),
    [T5.ritualPlan]: (s, _p, pr) => {
      // Best: a plan that Tributes Ame no Murakumo (or another Mitsurugi Ritual) — its Tributed trigger searches and revives it.
      const score = (v: { r: string; t: string[] }) => (v.t.some((u) => s.cards[u].cardId === M5.MURAKUMO) ? -100 : 0) + (v.t.some((u) => [M5.HABAKIRI, M5.FUTSU].includes(s.cards[u].cardId as never)) ? -50 : 0) + v.t.length * 5 - (s.cards[v.r].cardId === M5.MURAKUMO ? 20 : 0);
      return pr.options.slice().sort((a, b) => score(a.value as never) - score(b.value as never))[0].value;
    },
    [T5.prayersTrib]: (s, p, pr) => {
      const mur = pr.options.find((o) => o.uid && s.cards[o.uid].cardId === M5.MURAKUMO);
      if (mur && oppMonsters(s, p) >= 1) return mur.value;
      return null;
    },
    [T5.prayersAdd]: (s, _p, pr) => pickId(s, pr, [M5.ARAMASA, M5.SAJI, M5.HABAKIRI, M5.MURAKUMO]),
    [T5.purification]: (s, _p, pr) => pickId(s, pr, [M5.MURAKUMO, M5.HABAKIRI, M5.FUTSU]),
  },
  declineTrigger: (s, p, id) => id === 'm5-futsu-revive' && inZone(s, p, 'gy', (d) => d.monsterType === 'Reptile').length === 0,
  setIds: [M5.PURIFICATION, M5.IMPULSE, M5.PRAYERS, 'solemn-accusation', 'dominus-spark', 'evenly-matched', 'different-dimension-ground', 'triple-tactics-thrust'],
  value: {
    [M5.ARAMASA]: 85, [M5.SAJI]: 70, [M5.KUSANAGI]: 55, [M5.HABAKIRI]: 80, [M5.MURAKUMO]: 90, [M5.FUTSU]: 70, [M5.WOUSU]: 50, [M5.RITUAL]: 80, [M5.MIRROR]: 60,
    [M5.PREP]: 85, [M5.PRAYERS]: 75, [M5.PURIFICATION]: 80, [M5.RAGGED]: 50, [M5.IMPULSE]: 75, 'mulcharmy-fuwalos': 20, 'ash-blossom-and-joyous-spring': 65,
    'super-polymerization': 55, 'pot-of-prosperity': 45, 'triple-tactics-talent': 40, 'called-by-the-grave': 40, 'droll-and-lock-bird': 45,
  },
  prefer: [M5.HABAKIRI, M5.MURAKUMO, M5.FUTSU, M5.SAJI, M5.ARAMASA, 'the-dragon-that-devours-the-dogma', 'mudragon-of-the-swamp', 'garura-wings-of-resonant-life', 'starving-venom-fusion-dragon'],
  dominusFromHand: { impulse: true },
  beaters: [M5.KUSANAGI, M5.SAJI, M5.ARAMASA],
};
function pickId(s: GameState, pr: { options: { value: unknown; uid?: string }[] }, ids: string[]): unknown {
  for (const id of ids) { const o = pr.options.find((x) => x.uid && s.cards[x.uid].cardId === id); if (o) return o.value; }
  return undefined;
}

const lines: LiteLine[] = [
  {
    id: 'M5-A', name: 'Aramasa → Habakiri → Saji → Mitsurugi Ritual (Tribute Murakumo from the Deck)', needs: [M5.ARAMASA],
    steps: [
      { text: 'Normal Summon Aramasa: add Ame no Habakiri.', answers: ['Ash Blossom', 'Infinite Impermanence', 'Primite Roar\'s GY effect (a Normal Summon)'] },
      { text: 'Reveal Habakiri (once per Duel): Special Summon Saji from the Deck, then Tribute Aramasa; Saji adds Mitsurugi Ritual.', answers: ['Ash Blossom (then Habakiri\'s reveal is gone for the Duel)', 'Infinite Impermanence on Saji'] },
      { text: 'Mitsurugi Ritual: Ritual Summon Habakiri from the hand by Tributing Ame no Murakumo from the Deck.', answers: ['Mask of Restrict (side): no Tributes, no Ritual Summon', 'Bottomless Trap Hole / Torrential Tribute on Habakiri once it is Summoned'] },
      { text: 'Murakumo (Tributed): add Mitsurugi Great Purification, then Special Summon itself (its Summon destroys all your monsters).', answers: ['Ash Blossom', 'Bottomless Trap Hole on Murakumo (3200 ATK)'] },
      { text: 'Set Great Purification.', answers: [] },
    ],
    endBoard: { monsters: ['Ame no Murakumo no Mitsurugi', 'Ame no Habakiri no Mitsurugi', 'Mitsurugi no Mikoto, Saji'], spellTraps: ['Mitsurugi Great Purification (Set)'], hand: 'hand traps / Dominus Impulse' },
  },
  {
    id: 'M5-B', name: 'Pre-Preparation of Rites (Normal Summon free)', needs: [M5.PREP],
    steps: [
      { text: 'Pre-Preparation adds a Ritual Spell + Habakiri.', answers: ['Ash Blossom', 'Droll & Lock Bird (the second add)'] },
      { text: 'Habakiri reveal → Aramasa from the Deck, Tribute it (Aramasa searches), Normal Summon Saji → Mitsurugi Ritual → Murakumo line as A.', answers: ['Ash Blossom', 'Mask of Restrict (side)', 'Bottomless Trap Hole / Torrential Tribute after the Summons'] },
    ],
    endBoard: { monsters: ['Ame no Murakumo no Mitsurugi', 'Ame no Habakiri no Mitsurugi', 'Mitsurugi no Mikoto, Saji'], spellTraps: ['Mitsurugi Great Purification (Set)'], hand: 'Mirror + hand traps' },
  },
];

export const opponent: LiteOpponent = {
  id: 'M5',
  ai: createLiteAI(spec),
  createAI: () => createLiteAI(spec),
  fidelity: 'lite',
  deck: metaDeck('M5').deck,
  notes: 'Mitsurugi (Lite): real card data; simplified effects with correct tags on the Level 4 searchers, the three Ritual Monsters (Tributed search + revive, Murakumo\'s wipe and soft negate), both Ritual Spells, Pre-Preparation, Prayers and Great Purification.',
  lines,
  goingSecond: [
    'Hand traps and 3 Dominus Impulse on your turn (on Lordly Lode\'s Summon effect; from the hand it costs Mitsurugi nothing: its monsters are DARK).',
    'Any Special Summon of Ame no Murakumo destroys all your monsters (Ritual Spell, Prayers Tributing it, Great Purification\'s cost); a Defense-Position Bagooska goes with them.',
    'Mitsurugi no Miko, Wousu Tributes your best monster (Eldlich, Bagooska); Super Polymerization fuses your monsters (no responses).',
    'Beat down with Murakumo 3200 / Habakiri 2400 (your monsters lose 800 ATK); the smallest attacks first into your Set cards.',
    'Under Mask of Restrict nothing is Tributed: no Ritual Summons, no Wousu, no Great Purification.',
  ],
  endBoard: { monsters: [M5.MURAKUMO, M5.HABAKIRI, M5.SAJI], spellTraps: [M5.PURIFICATION] },
  sidePlan: (vsDeck, opts = {}) => {
    if (!vsPrimite(vsDeck)) return applySide('M5', [], [], 'No change.');
    return opts.goingFirst
      ? applySide('M5', [{ card: 'solemn-accusation', count: 2, why: 'Negates Torrential Tribute, Mask of Restrict or Dark Ruler No More (usable the turn it is Set by revealing another Trap).' }, { card: 'artifact-lancea', count: 1, why: 'No banishing on your turn: Primite Drillbeam and Bottomless Trap Hole cannot banish.' }],
        [{ card: 'mulcharmy-fuwalos', count: 3, why: 'Primite Traps Special Summons 1–2 times a turn.' }], 'Going first vs Primite Traps: Solemn Accusation + Lancea in, Fuwalos out.')
      : applySide('M5', [{ card: 'evenly-matched', count: 3, why: 'Primite Traps keeps many Set cards on the field.' }],
        [{ card: 'mulcharmy-fuwalos', count: 3, why: 'Weak against a Trap deck.' }], 'Going second vs Primite Traps: Evenly Matched in, Fuwalos out.');
  },
  prefersFirst: true,
};
export { oppBoard, m5Helpers };
