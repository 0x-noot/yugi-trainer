/**
 * M7 Despia Branded — Lite opponent (docs/PRIMITE_PLAN.md §3). Effects: ./effects.ts + ./sideCards.ts. Map: work/meta/M7_map.md.
 */
import { metaDeck } from '../../../cards/decks';
import type { GameState, PlayerId, Prompt } from '../../../engine/types';
import { fieldMonsters } from '../../../engine/state';
import { createLiteAI, planByPref, killable, byEffect, normalSummon, extraSummon, procedure, when, inHand, onField, bestTargets, threat, type LiteSpec, type Rule } from '../ai';
import { applySide, vsPrimite, type LiteOpponent, type LiteLine } from '../module';
import { M7, T7, m7Helpers } from './effects';
import './sideCards';
import { faceUpOf, monstersOf } from '../common';

const oppMons = (s: GameState, p: PlayerId) => fieldMonsters(s, p === 0 ? 1 : 0).length;
const aluberUsed = (s: GameState, p: PlayerId) => s.players[p].hopt.includes('Aluber the Jester of Despia::m7-aluber-search');
const main: Rule[] = [
  // Line A: Aluber → Branded Fusion → Lubellion → Mirrorjade.
  when((c) => !c.s.players[c.p].normalSummonUsed, normalSummon(M7.ALUBER)),
  // Branded Opening: fetch Aluber (no Aluber yet), or Guiding Quem in Defense before Branded Fusion (Line A+).
  when((c) => !c.s.players[c.p].activatedNames.includes('Branded Fusion') && ((!inHand(c.s, c.p, M7.ALUBER) && !onField(c.s, c.p, M7.ALUBER) && !aluberUsed(c.s, c.p)) || (onField(c.s, c.p, M7.ALUBER) && inHand(c.s, c.p, M7.BFUSION))), byEffect('m7-opening')),
  byEffect('m7-branded-fusion'),
  // Line B: Fallen of the White Dragon → Incredible Ecclesia → The Three Champions → Cartesia.
  byEffect('m7-white-summon'),
  extraSummon(M7.CHAMPIONS, 'synchro'),
  byEffect('m7-cartesia-summon'),
  byEffect('m7-nadir'),
  // Going second: Fallen of Albaz fuses with your monsters; Super Polymerization; Mirrorjade; F&V; Champions negate.
  when((c) => c.breaking && oppMons(c.s, c.p) >= 1 && !c.s.players[c.p].normalSummonUsed, normalSummon(M7.ALBAZ)),
  when((c) => c.breaking && oppMons(c.s, c.p) >= 1, byEffect('lite-superpoly')),
  when((c) => c.breaking, byEffect('m7-mirrorjade-banish', (_m, c) => monstersOf(c.s, c.opp).length > 0)),
  when((c) => killable(c.s, c.p, (u) => c.s.cards[u].faceUp).length > 0, byEffect('m1-fallen-virtuous')),
  when((c) => c.breaking, byEffect('m7-champions-negate')),
  when((c) => c.breaking, byEffect('m7-forbidden-droplet')),
  when((c) => c.breaking && oppMons(c.s, c.p) > monstersOf(c.s, c.p).length, procedure('m7-incredible-proc')),
  // Cartesia's Quick Fusion only for a (first) Mirrorjade.
  when((c) => !onField(c.s, c.p, M7.MIRRORJADE) && m7Helpers.cartesiaPlans(c.s, c.p).some((pl) => c.s.cards[pl.f].cardId === M7.MIRRORJADE), byEffect('m7-cartesia-fuse')),
];
const respond: Rule[] = [
  // Mirrorjade banishes your best monster on your turn.
  (c) => (c.s.turnPlayer !== c.p && faceUpOf(c.s, c.opp).some((u) => threat(c.s, u) >= 60) ? c.moves.find((m) => m.effect?.id === 'm7-mirrorjade-banish') : null),
  (c) => (c.oppLink ? c.moves.find((m) => m.effect?.id === 'm7-retribution') : null),
  // Cartesia's Quick Fusion on your Main Phase.
  (c) => (c.s.turnPlayer !== c.p && !onField(c.s, c.p, M7.MIRRORJADE) && m7Helpers.cartesiaPlans(c.s, c.p).some((pl) => c.s.cards[pl.f].cardId === M7.MIRRORJADE) ? c.moves.find((m) => m.effect?.id === 'm7-cartesia-fuse') : null),
  (c) => (c.s.turnPlayer !== c.p && c.oppLink?.tags.includes('search') ? c.moves.find((m) => m.effect?.id === 'm7-mistaken-arrest') : null),
];
const pickId = (s: GameState, pr: Prompt, ids: string[]) => { for (const id of ids) { const o = pr.options.find((x) => x.uid && s.cards[x.uid].cardId === id); if (o) return o.value; } return undefined; };
const planPref = (ids: string[]) => planByPref(ids, VALUE7);
const VALUE7: Record<string, number> = {
    [M7.ALUBER]: 85, [M7.WHITE]: 80, [M7.ALBAZ]: 70, [M7.CARTESIA]: 65, [M7.QUEM]: 60, [M7.INCREDIBLE]: 60, [M7.DOGMATIKA]: 45, [M7.SHROUDED]: 40,
    [M7.BFUSION]: 90, [M7.OPENING]: 80, [M7.HIGH]: 40, [M7.NADIR]: 55, [M7.FV]: 65, [M7.SUPER]: 60, [M7.RETRIBUTION]: 70,
    'mulcharmy-fuwalos': 20, 'mulcharmy-purulia': 20, 'ash-blossom-and-joyous-spring': 65, 'droll-and-lock-bird': 45, 'tri-brigade-springans-kitt': 30, 'tri-brigade-mercourier': 30, 'bystial-magnamhut': 35,
};
const spec: LiteSpec = {
  aiId: 'm7-despia-lite',
  main, respond,
  answers: {
    [T7.aluber]: (s, p, pr) => pickId(s, pr, inHand(s, p, M7.BFUSION) ? [M7.OPENING, M7.BFUSION, M7.RETRIBUTION] : [M7.BFUSION, M7.OPENING, M7.RETRIBUTION]),
    [T7.bfusion]: planPref([M7.LUBELLION, M7.ALBION, M7.QUAERITIS, M7.TITANIKLAD]),
    [T7.lubFuse]: planPref([M7.MIRRORJADE, M7.TITANIKLAD, M7.ALBION]),
    [T7.albazFuse]: planPref([M7.MIRRORJADE, M7.DOGMA, M7.TITANIKLAD, M7.ALBION, M7.RINDBRUMM, M7.BORRELOAD]),
    [T7.cartesiaFuse]: planPref([M7.MIRRORJADE, M7.DOGMA, M7.TITANIKLAD, M7.GRANGUIGNOL]),
    'Super Polymerization: Fusion Summon': planPref([M7.MIRRORJADE, M7.DOGMA, M7.TITANIKLAD, M7.ALBION, M7.QUAERITIS, M7.BORRELOAD, M7.MIXOUSIA, M7.RINDBRUMM, M7.GRANGUIGNOL]),
    [T7.openingTake]: (s, p, pr) => pickId(s, pr, inHand(s, p, M7.ALUBER) || onField(s, p, M7.ALUBER) ? [M7.QUEM, M7.ALUBER] : [M7.ALUBER, M7.QUEM]),
    [T7.openingHow]: (s, p) => (!s.players[p].normalSummonUsed && !onField(s, p, M7.ALUBER) ? 'add' : 'ss'),
    [T7.quemSend]: (s, _p, pr) => pickId(s, pr, [M7.ALBAZ, M7.WHITE, M7.SHROUDED]),
    [T7.whiteCost]: (s, _p, pr) => pickId(s, pr, [M7.TITANIKLAD, M7.GRANGUIGNOL, M7.RINDBRUMM, M7.ALBION]),
    [T7.whiteEcclesia]: (s, _p, pr) => pickId(s, pr, [M7.INCREDIBLE, M7.DOGMATIKA]),
    [T7.champions]: (s, _p, pr) => pickId(s, pr, [M7.CARTESIA, M7.QUEM, M7.INCREDIBLE]),
    [T7.mjCost]: (s, _p, pr) => pickId(s, pr, [M7.RINDBRUMM, M7.GRANGUIGNOL, M7.TITANIKLAD, M7.ALBION, M7.QUAERITIS]),
    [T7.mjBanish]: (s, p, pr) => bestTargets(s, pr.options.filter((o) => o.uid && s.cards[o.uid].controller !== p).map((o) => o.uid!), p, 'banish')[0] ?? pr.options[0].value,
    [T7.titanikladHow]: () => 'ss',
    [T7.nadirSend]: (s, _p, pr) => pickId(s, pr, [M7.TITANIKLAD, M7.MIRRORJADE, M7.ALBION]),
  },
  setIds: [M7.RETRIBUTION, M7.OPENING, M7.FV, 'super-polymerization', 'mistaken-arrest', 'forbidden-droplet', 'infinite-impermanence', 'evenly-matched', 'solemn-judgment', 'branded-in-high-spirits'],
  value: VALUE7,

  prefer: [M7.MIRRORJADE, M7.LUBELLION, M7.CARTESIA, M7.INCREDIBLE, M7.ALBAZ, M7.BFUSION, M7.QUEM],
  beaters: [M7.ALUBER, M7.ALBAZ, M7.WHITE],
};

const lines: LiteLine[] = [
  {
    id: 'M7-A', name: 'Aluber → Branded Fusion → Lubellion → Mirrorjade', needs: [M7.ALUBER, M7.OPENING],
    steps: [
      { text: 'Normal Summon Aluber (or Branded Opening fetches it): add Branded Fusion.', answers: ['Ash Blossom', 'Infinite Impermanence', 'Primite Roar\'s GY effect (a Normal Summon)'] },
      { text: 'Branded Fusion: Lubellion (Aluber + Fallen of Albaz from the Deck).', answers: ['Ash Blossom (it sends from the Deck)'] },
      { text: 'Lubellion (Fusion Summoned): discard 1, Fusion Summon Mirrorjade by shuffling Lubellion + Albaz.', answers: ['Infinite Impermanence (destroying Lubellion does NOT stop it)', 'Bottomless Trap Hole on Lubellion / Mirrorjade after the Summon'] },
    ],
    endBoard: { monsters: ['Mirrorjade the Iceblade Dragon'], spellTraps: [], hand: '3 cards' },
  },
  {
    id: 'M7-B', name: 'Fallen of the White Dragon → Incredible Ecclesia → The Three Champions → Cartesia', needs: [M7.WHITE],
    steps: [
      { text: 'Fallen of the White Dragon sends Titaniklad (cost) and Special Summons itself; it Special Summons Incredible Ecclesia from the Deck.', answers: ['Ash Blossom', 'Bottomless Trap Hole on the White Dragon'] },
      { text: 'Synchro Summon The Three Champions of Swordsoul: add Blazing Cartesia; Cartesia Special Summons itself.', answers: ['Torrential Tribute after the Synchro Summon', 'Ash Blossom'] },
      { text: 'End Phase: Titaniklad (GY) Special Summons Fallen of Albaz from the Deck.', answers: ['Ash Blossom', 'Called by the Grave on Titaniklad'] },
    ],
    endBoard: { monsters: ['The Three Champions of Swordsoul', 'Blazing Cartesia, the Virtuous', 'Fallen of Albaz'], spellTraps: [], hand: 'hand traps' },
  },
];

export const opponent: LiteOpponent = {
  id: 'M7',
  ai: createLiteAI(spec),
  createAI: () => createLiteAI(spec),
  fidelity: 'lite',
  deck: metaDeck('M7').deck,
  notes: 'Despia Branded (Lite): real card data; simplified effects with correct tags on Aluber, the Albaz monsters, Branded Fusion/Opening, Lubellion, Mirrorjade, Titaniklad, Three Champions and Super Polymerization.',
  lines,
  goingSecond: [
    '11 hand traps on your turn (6 Mulcharmys, Ash, Droll).',
    'Fallen of Albaz / Super Polymerization fuse YOUR monsters away (no target, no destruction: it gets past Eldlich and a Bagooska lock; nobody can respond to Super Polymerization).',
    'Mirrorjade banishes a monster each turn (non-targeting); if your card removes it (Storming Mirror Force, Drillbeam), all your monsters are destroyed in the End Phase.',
    'The Fallen & The Virtuous destroys a face-up card; The Three Champions negate + destroy. Into your Set cards the smallest monster attacks first.',
  ],
  endBoard: { monsters: [M7.MIRRORJADE], spellTraps: [] },
  sidePlan: (vsDeck, opts = {}) => {
    if (!vsPrimite(vsDeck)) return applySide('M7', [], [], 'No change.');
    return opts.goingFirst
      ? applySide('M7', [{ card: 'mistaken-arrest', count: 3, why: 'Primite Lordly Lode and Pot of Prosperity add from the Deck.' }, { card: 'infinite-impermanence', count: 2, why: 'Stops Castel, Eldlich or a Bagooska lock.' }, { card: 'ghost-ogre-and-snow-rabbit', count: 1, why: 'Lordly Lode\'s Summon effect, Castel.' }],
        [{ card: 'mulcharmy-fuwalos', count: 3, why: 'Primite Traps Special Summons 1–2 times a turn.' }, { card: 'mulcharmy-purulia', count: 3, why: 'Dead once they keep Set cards.' }], 'Going first vs Primite Traps: Mistaken Arrest, Impermanence, Ghost Ogre in; Mulcharmys out.')
      : applySide('M7', [{ card: 'mistaken-arrest', count: 2, why: 'Stops Lordly Lode\'s search.' }, { card: 'forbidden-droplet', count: 2, why: 'Negates and halves their monsters (Eldlich, Bagooska).' }, { card: 'evenly-matched', count: 2, why: 'Primite Traps keeps many Set cards on the field.' }],
        [{ card: 'mulcharmy-fuwalos', count: 3, why: 'Weak against a Trap deck.' }, { card: 'mulcharmy-purulia', count: 3, why: 'Weak against a Trap deck.' }], 'Going second vs Primite Traps: Mistaken Arrest, Forbidden Droplet, Evenly Matched in; Mulcharmys out.');
  },
  prefersFirst: true,
};
export { m7Helpers };
