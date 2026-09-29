/**
 * M8 Invoked — Lite opponent (docs/PRIMITE_PLAN.md §3). Effects: ./effects.ts. Map: work/meta/M8_map.md.
 */
import { metaDeck } from '../../../cards/decks';
import type { GameState, PlayerId, Prompt } from '../../../engine/types';
import { fieldMonsters } from '../../../engine/state';
import { createLiteAI, planByPref, byEffect, normalSummon, extraSummon, when, inHand, onField, inGY, bestTargets, threat, type LiteSpec, type Rule } from '../ai';
import { applySide, vsPrimite, type LiteOpponent, type LiteLine } from '../module';
import { M8, T8, m8Helpers } from './effects';
import { faceUpOf, monstersOf } from '../common';

const oppMons = (s: GameState, p: PlayerId) => fieldMonsters(s, p === 0 ? 1 : 0).length;
const aleisterInHand = (s: GameState, p: PlayerId) => inHand(s, p, M8.REMINISCENT) || inHand(s, p, M8.INVOKER);
const main: Rule[] = [
  byEffect('m8-meltdown'),
  byEffect('m8-sacred-ss'),
  // Aiwass: search an Aleister (from the field: extra Normal Summon).
  when((c) => onField(c.s, c.p, M8.AIWASS) || !aleisterInHand(c.s, c.p), byEffect('m8-aiwass-search')),
  when((c) => !c.s.players[c.p].normalSummonUsed, normalSummon(M8.REMINISCENT)),
  when((c) => !c.s.players[c.p].normalSummonUsed, normalSummon(M8.INVOKER)),
  // First Fusion: "Sword" (Reminiscent + banished Aiwass → Sorath), or Invocation from the hand.
  byEffect('m8-sword'),
  byEffect('m8-sword-gy'),
  byEffect('m8-rem-summon'),
  when((c) => onField(c.s, c.p, M8.SORATH), extraSummon(M8.MADNESS, 'link')),
  byEffect('m8-sorath-gy'),
  byEffect('m8-virakam-summon'),
  byEffect('m8-invocation'),
  byEffect('m8-invocation-gy'),
  // Going second: Super Polymerization fuses your monsters with an Aleister.
  when((c) => c.breaking && oppMons(c.s, c.p) >= 1, byEffect('lite-superpoly')),
  when((c) => c.breaking, byEffect('m8-sorath-revive')),
  // S:P Little Knight from two spare bodies (banish on Link Summon with an Extra Deck material).
  when((c) => monstersOf(c.s, c.p).length >= 3 || (c.breaking && monstersOf(c.s, c.p).length >= 2), extraSummon(M8.SPLK, 'link')),
];
const respond: Rule[] = [
  // Mechaba negates your key activations (when it holds the matching card type).
  (c) => (c.oppLink && (threat(c.s, c.oppLink.uid) >= 55 || c.oppLink.tags.some((t) => t === 'negate' || t === 'destroy' || t === 'banish' || t === 'search')) ? c.moves.find((m) => m.effect?.id === 'm8-mechaba') : null),
  // A Set "Sword" on your turn: Fusion Summon (Hyperinvoked Aeon if possible).
  (c) => (c.s.turnPlayer !== c.p && !c.oppLink && faceUpOf(c.s, c.opp).some((u) => threat(c.s, u) >= 60) ? c.moves.find((m) => m.effect?.id === 'm8-sword') : null),
];
const planPref = (ids: string[]) => planByPref(ids, VALUE8);
const pickId = (s: GameState, pr: Prompt, ids: string[]) => { for (const id of ids) { const o = pr.options.find((x) => x.uid && s.cards[x.uid].cardId === id); if (o) return o.value; } return undefined; };
const VALUE8: Record<string, number> = {
    [M8.REMINISCENT]: 85, [M8.INVOKER]: 70, [M8.AIWASS]: 80, [M8.VIRAKAM]: 60, [M8.CROWLEY]: 55, [M8.SWAMP]: 30, [M8.INVOCATION]: 75, [M8.SWORD]: 85, [M8.SACRED]: 90,
    [M8.MELTDOWN]: 60, [M8.SUPER]: 60, 'mulcharmy-fuwalos': 20, 'mulcharmy-purulia': 20, 'ash-blossom-and-joyous-spring': 65, 'droll-and-lock-bird': 40, 'called-by-the-grave': 40, 'terraforming': 50, 'crossout-designator': 45,
};
const spec: LiteSpec = {
  aiId: 'm8-invoked-lite',
  main, respond,
  answers: {
    [T8.aiwassAdd]: (s, p, pr) => pickId(s, pr, inHand(s, p, M8.REMINISCENT) ? [M8.INVOKER, M8.REMINISCENT] : [M8.REMINISCENT, M8.INVOKER]),
    [T8.remAdd]: (s, p, pr) => pickId(s, pr, inHand(s, p, M8.SWORD) ? [M8.INVOCATION, M8.SACRED, M8.SWORD] : [M8.SWORD, M8.INVOCATION, M8.SACRED]),
    [T8.remCost]: (s, _p, pr) => pickId(s, pr, [M8.OCEANUS, M8.CALIGA, M8.RAIDJIN, M8.ELYSIUM]),
    [T8.sword]: planPref([M8.AEON, M8.SORATH, M8.MECHABA, M8.BAYBARRON, M8.AUGOEIDES, M8.OCEANUS]),
    [T8.invocation]: planPref([M8.MECHABA, M8.AEON, M8.BAYBARRON, M8.AUGOEIDES, M8.OCEANUS, M8.SORATH]),
    [T8.sorathFuse]: planPref([M8.BAYBARRON, M8.MECHABA, M8.AEON, M8.OCEANUS]),
    [T8.aiwassFuse]: (s, p, pr) => planPref([M8.MECHABA, M8.AEON])(s, p, pr) ?? null,
    [T8.crowleyFuse]: planPref([M8.MECHABA, M8.BAYBARRON, M8.SORATH]),
    'Super Polymerization: Fusion Summon': planPref([M8.AEON, M8.ELYSIUM, M8.BAYBARRON, M8.MECHABA, M8.OCEANUS, M8.AUGOEIDES, M8.CALIGA, M8.RAIDJIN]),
    [T8.swordGy]: (s, p, pr) => pickId(s, pr, inHand(s, p, M8.REMINISCENT) ? [M8.INVOCATION, M8.INVOKER] : [M8.REMINISCENT, M8.INVOKER, M8.INVOCATION]),
    [T8.remTarget]: (s, p, pr) => pr.options.find((o) => o.uid && s.cards[o.uid].controller === p)?.value,
    [T8.madness]: (s, p, pr) => { const low = pr.options.filter((o) => o.uid && ['mulcharmy-fuwalos', 'mulcharmy-purulia', 'droll-and-lock-bird', 'sorcerer-of-the-swamp'].includes(s.cards[o.uid].cardId)); return low[0]?.value ?? (inHand(s, p, M8.INVOCATION) ? null : pr.options.find((o) => o.uid && s.cards[o.uid].cardId !== M8.VIRAKAM)?.value ?? null); },
    [T8.sacredHow]: () => 'banish',
    [T8.baybarronBanish]: (s, p, pr) => bestTargets(s, pr.options.filter((o) => o.uid).map((o) => o.uid!), p, 'banish')[0] ?? null,
    [T8.mechabaCost]: (s, _p, pr) => pr.options.slice().sort((a, b) => ((['mulcharmy-fuwalos', 'mulcharmy-purulia', 'droll-and-lock-bird'].includes(s.cards[a.uid!].cardId) ? 0 : 1) - (['mulcharmy-fuwalos', 'mulcharmy-purulia', 'droll-and-lock-bird'].includes(s.cards[b.uid!].cardId) ? 0 : 1)))[0].value,
  },
  declineTrigger: (s, p, id) => (id === 'm8-madness-search' && inHand(s, p, M8.INVOCATION) && inGY(s, p, M8.INVOCATION)),
  setIds: [M8.SWORD, M8.INVOCATION, 'crossout-designator', 'called-by-the-grave', 'super-polymerization', 'harpies-feather-duster', 'gamma-summon', 'dimensional-fissure', 'triple-tactics-talent'],
  value: VALUE8,

  prefer: [M8.MECHABA, M8.AEON, M8.BAYBARRON, M8.SORATH, M8.REMINISCENT, M8.AIWASS, M8.SWORD],
  beaters: [M8.REMINISCENT, M8.INVOKER, M8.CROWLEY],
};

const lines: LiteLine[] = [
  {
    id: 'M8-A', name: 'Sacred Spirit Sword Aiwass → Aiwass → Reminiscent → "Sword" → Mechaba', needs: [M8.SACRED],
    steps: [
      { text: 'Sacred Spirit Sword Aiwass: Special Summon Aiwass from the Deck.', answers: ['Ash Blossom'] },
      { text: 'Aiwass banishes itself (cost): add Aleister the Reminiscent; Normal Summon it.', answers: ['Ash Blossom (Aiwass is already gone: the combo dies)', 'Primite Roar\'s GY effect on the Normal Summon'] },
      { text: 'Reminiscent banishes an Invoked from the Extra Deck (cost): add Invocation - "Sword".', answers: ['Ash Blossom', 'Infinite Impermanence', 'Droll & Lock Bird (the second add)'] },
      { text: '"Sword": Reminiscent + banished Aiwass → Invoked Sorath; "Sword" (GY) returns Reminiscent; Reminiscent Special Summons itself.', answers: ['Bottomless Trap Hole / Torrential Tribute on Sorath after the Summon'] },
      { text: 'Link Summon Aleister the Invoker of Madness; Aiwass revives; Sorath (GY) → Baybarron → Virakam → Set "Sword" → Invocation → Invoked Mechaba.', answers: ['Called by the Grave / D.D. Crow (side) on the GY plays', 'Bottomless Trap Hole on Mechaba (2500 ATK)'] },
    ],
    endBoard: { monsters: ['Invoked Mechaba', 'S:P Little Knight / Aiwass'], spellTraps: ['Invocation - "Sword" (Set)'], hand: 'hand traps' },
  },
];

export const opponent: LiteOpponent = {
  id: 'M8',
  ai: createLiteAI(spec),
  createAI: () => createLiteAI(spec),
  fidelity: 'lite',
  deck: metaDeck('M8').deck,
  notes: 'Invoked (Lite): real card data; simplified effects with correct tags on the Aleisters, Aiwass, Virakam, Invocation/"Sword", Sacred Spirit Sword, Sorath, Baybarron, Mechaba, Augoeides, Madness and Super Polymerization. Magical Meltdown makes their Fusion card activations unnegatable (engine flag).',
  lines,
  goingSecond: [
    'Mulcharmys / Ash / Droll / Crossout Designator on your plays (Lordly Lode).',
    'Super Polymerization fuses 1–2 of your monsters with an Aleister (Baybarron takes an EARTH monster; nobody can respond): it gets past Eldlich and the Bagooska lock.',
    'Hyperinvoked Aeon banishes cards (face-down included); Augoeides destroys; S:P Little Knight banishes. Mechaba negates your Drillbeam / Book of Moon / Trap activations.',
    'Into your Set cards the smallest monster attacks first, never into a lethal Magic Cylinder.',
  ],
  endBoard: { monsters: [M8.MECHABA], spellTraps: [M8.SWORD] },
  sidePlan: (vsDeck, opts = {}) => {
    if (!vsPrimite(vsDeck)) return applySide('M8', [], [], 'No change.');
    return opts.goingFirst
      ? applySide('M8', [{ card: 'ghost-ogre-and-snow-rabbit', count: 3, why: 'Destroys Lordly Lode (its Summon effect) or Castel when they activate.' }, { card: 'ghost-belle-and-haunted-mansion', count: 2, why: 'Eldlich\'s GY return, Paleozoic Olenoides, Call of the Haunted.' }],
        [{ card: 'mulcharmy-fuwalos', count: 3, why: 'Primite Traps Special Summons 1–2 times a turn.' }, { card: 'mulcharmy-purulia', count: 2, why: 'Dead once they keep Set cards.' }], 'Going first vs Primite Traps: Ghost Ogre/Belle in, Mulcharmys out.')
      : applySide('M8', [{ card: 'harpies-feather-duster', count: 1, why: 'Destroys all Set Traps.' }, { card: 'ghost-ogre-and-snow-rabbit', count: 2, why: 'Lordly Lode, Castel.' }, { card: 'pot-of-sloth', count: 2, why: 'Draws off their Set-heavy board.' }],
        [{ card: 'mulcharmy-fuwalos', count: 3, why: 'Weak against a Trap deck.' }, { card: 'mulcharmy-purulia', count: 2, why: 'Weak against a Trap deck.' }], 'Going second vs Primite Traps: Harpie\'s, Ghost Ogre, Pot of Sloth in; Mulcharmys out.');
  },
  prefersFirst: true,
};
export { m8Helpers };
