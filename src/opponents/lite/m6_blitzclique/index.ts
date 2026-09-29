/**
 * M6 Blitzclique — Lite opponent (docs/PRIMITE_PLAN.md §3). Effects: ./effects.ts. Map: work/meta/M6_map.md.
 */
import { metaDeck } from '../../../cards/decks';
import type { GameState, PlayerId, Prompt } from '../../../engine/types';
import { createLiteAI, byEffect, normalSummon, when, inHand, onField, bestTargets, threat, killable, type LiteSpec, type Rule } from '../ai';
import { applySide, vsPrimite, type LiteOpponent, type LiteLine } from '../module';
import { M6, T6, m6Helpers } from './effects';
import { faceUpOf } from '../common';

const isMon = (s: GameState) => (u: string) => s.cards[u].loc.zone === 'mmz' || s.cards[u].loc.zone === 'emz';
const canKillMonster = (s: GameState, p: PlayerId) => killable(s, p, isMon(s)).length > 0;
const canKillST = (s: GameState, p: PlayerId) => killable(s, p, (u) => !isMon(s)(u) || !!s.cards[u].trapMonster).length > 0;
const spentOwn = (s: GameState, p: PlayerId) => onField(s, p, M6.COULOMB) && s.players[p].hopt.includes('Hideout in the Sky, Coulomb::m6-coulomb-search');
const main: Rule[] = [
  byEffect('extravagance'),
  byEffect('prosperity'),
  // Field Spell first (Line 1), then Normal Summon Surge.
  byEffect('m6-coulomb-activate'),
  when((c) => !c.s.players[c.p].normalSummonUsed, normalSummon(M6.SURGE)),
  byEffect('m6-coulomb-search'),
  // Reveals: destroy YOUR cards first when you have some (going second); otherwise their own spent cards.
  when((c) => canKillMonster(c.s, c.p), byEffect('m6-surge-reveal')),
  when((c) => canKillST(c.s, c.p) || spentOwn(c.s, c.p), byEffect('m6-grain-reveal')),
  byEffect('m6-whisker-hand'),
  // Breakaway: place Alternator (Line 2) or destroy (going second).
  when((c) => killable(c.s, c.p).length > 0, byEffect('m6-breakaway-destroy')),
  byEffect('m6-breakaway-place'),
  byEffect('m6-alternator-search'),
  byEffect('m6-alternator-gy'),
  when((c) => killable(c.s, c.p, (u) => c.s.cards[u].faceUp).length > 0, byEffect('m1-fallen-virtuous')),
  when((c) => !c.s.players[c.p].normalSummonUsed, normalSummon(M6.GRAIN)),
  when((c) => !c.s.players[c.p].normalSummonUsed, normalSummon(M6.CRACKLE)),
];
const respond: Rule[] = [
  // Whisker negates your on-field / GY monster effects.
  (c) => (c.oppLink && c.oppLink.monsterEffect && c.oppLink.fromZone !== 'hand' ? c.moves.find((m) => m.effect?.id === 'm6-whisker-negate') : null),
  (c) => (c.oppLink && c.oppLink.monsterEffect ? c.moves.find((m) => m.effect?.id === 'm6-crackle') : null),
  // On your turn: Breakaway destroys your best card.
  (c) => (c.s.turnPlayer !== c.p && !c.oppLink && faceUpOf(c.s, c.opp).some((u) => threat(c.s, u) >= 80) ? c.moves.find((m) => m.effect?.id === 'm6-breakaway-destroy') : null),
];
const oppCardFirst = (s: GameState, p: PlayerId, pr: Prompt) => {
  const opp = pr.options.filter((o) => o.uid && s.cards[o.uid].controller !== p).map((o) => o.uid!);
  const kill = killable(s, p).filter((u) => opp.includes(u));
  if (kill.length) return bestTargets(s, kill, p, 'destroy')[0];
  // Nothing of yours can be destroyed: a spent card of theirs (a used Field Spell / face-up Continuous Trap) keeps the chain going.
  const own = pr.options.filter((o) => o.uid && s.cards[o.uid].controller === p).map((o) => o.uid!);
  const spent = own.find((u) => s.cards[u].cardId === M6.COULOMB) ?? own.find((u) => s.cards[u].cardId === M6.ALTERNATOR && s.cards[u].faceUp);
  return spent ?? (opp.length ? bestTargets(s, opp, p, 'destroy')[0] : own[own.length - 1]);
};
const pickId = (s: GameState, pr: Prompt, ids: string[]) => { for (const id of ids) { const o = pr.options.find((x) => x.uid && s.cards[x.uid].cardId === id); if (o) return o.value; } return undefined; };
const spec: LiteSpec = {
  aiId: 'm6-blitzclique-lite',
  main, respond,
  answers: {
    [T6.reveal]: oppCardFirst,
    [T6.breakTarget]: oppCardFirst,
    [T6.ssThunder]: (s, _p, pr) => pickId(s, pr, [M6.WHISKER, M6.EMI, M6.SURGE, M6.GRAIN, M6.CRACKLE]),
    [T6.surgeAdd]: (s, p, pr) => pickId(s, pr, inHand(s, p, M6.WHISKER) ? [M6.EMI, M6.GRAIN, M6.CRACKLE] : [M6.WHISKER, M6.EMI, M6.GRAIN]),
    [T6.coulombAdd]: (s, _p, pr) => pickId(s, pr, [M6.EMI, M6.WHISKER, M6.GRAIN]),
    [T6.grainAdd]: (s, _p, pr) => pickId(s, pr, [M6.BREAKAWAY, M6.COULOMB]),
    [T6.altAdd]: (s, _p, pr) => pickId(s, pr, [M6.EMI, M6.WHISKER, M6.SURGE]),
    [T6.altGy]: (s, _p, pr) => pickId(s, pr, [M6.COULOMB, M6.BREAKAWAY]),
    [T6.whiskerDestroy]: (s, p, pr) => {
      const opp = pr.options.filter((o) => o.uid && s.cards[o.uid].controller !== p).map((o) => o.uid!);
      return bestTargets(s, opp, p, 'destroy').slice(0, pr.max);
    },
  },
  setIds: [M6.BREAKAWAY, M6.ALTERNATOR, M6.PURGE, 'the-fallen-and-the-virtuous', 'called-by-the-grave', 'solemn-accusation', 'blitzclique-return-stroke', 'blitzclique-steppleader'],
  value: {
    [M6.SURGE]: 80, [M6.WHISKER]: 90, [M6.GRAIN]: 65, [M6.EMI]: 70, [M6.CRACKLE]: 60, [M6.COULOMB]: 85, [M6.BREAKAWAY]: 80, [M6.ALTERNATOR]: 70, [M6.PURGE]: 75,
    'mulcharmy-fuwalos': 20, 'ash-blossom-and-joyous-spring': 65, 'droll-and-lock-bird': 45, 'pot-of-prosperity': 45, 'pot-of-extravagance': 40, 'the-fallen-and-the-virtuous': 60, 'called-by-the-grave': 40,
  },
  prefer: [M6.WHISKER, M6.EMI, M6.SURGE, M6.GRAIN, M6.COULOMB, M6.BREAKAWAY, M6.ALTERNATOR],
  dominusFromHand: { purge: true, impulse: true },
  beaters: [M6.SURGE, M6.GRAIN, M6.CRACKLE],
};

const lines: LiteLine[] = [
  {
    id: 'M6-1', name: 'Coulomb + Surge', needs: [M6.COULOMB, M6.SURGE],
    steps: [
      { text: 'Activate Hideout in the Sky, Coulomb (Field Spell); Normal Summon Surge.', answers: ['Primite Roar\'s GY effect (a Normal Summon)', 'Torrential Tribute after the Summon'] },
      { text: 'Coulomb Special Summons a Mech Beast Token to your field and adds Emi.', answers: ['Ash Blossom'] },
      { text: 'Emi (added to the hand): destroy 1 card, Special Summon a Thunder from the hand; Surge searches Whisker.', answers: ['Ash Blossom / Infinite Impermanence on Surge', 'Bottomless Trap Hole on the Thunder'] },
      { text: 'Whisker (hand, Quick Effect): Special Summon Thunders from the hand, destroy up to that many cards.', answers: ['Torrential Tribute after the Summons', 'the Bagooska Defense lock (the AI removes Bagooska first)'] },
    ],
    endBoard: { monsters: ['Whisker Blitzclique', 'Surge Blitzclique', 'Emi Blitzclique'], spellTraps: ['Blitzclique Alternator (Set) if found'], hand: 'hand traps / Dominus Purge' },
  },
  {
    id: 'M6-2', name: 'Blitzclique - Breakaway', needs: [M6.BREAKAWAY],
    steps: [
      { text: 'Breakaway places Blitzclique Alternator from the Deck (a placement: not a search).', answers: ['Mystical Space Typhoon (side) / Paleozoic Olenoides on the Set Breakaway'] },
      { text: 'Alternator shuffles a spare Blitzclique card, adds Emi.', answers: ['Ash Blossom'] },
      { text: 'Emi destroys a card and Special Summons a Thunder; Breakaway/Coulomb return from the GY.', answers: ['Bottomless Trap Hole / Torrential Tribute after the Summon', 'Called by the Grave'] },
    ],
    endBoard: { monsters: ['Emi Blitzclique', 'Surge Blitzclique'], spellTraps: ['Blitzclique - Breakaway (Set)', 'Blitzclique Alternator'], hand: '3 cards' },
  },
];

export const opponent: LiteOpponent = {
  id: 'M6',
  ai: createLiteAI(spec),
  createAI: () => createLiteAI(spec),
  fidelity: 'lite',
  deck: metaDeck('M6').deck,
  notes: 'Blitzclique (Lite): real card data; simplified effects with correct tags on every Blitzclique card, Coulomb (with the real Mech Beast Token) and Breakaway.',
  lines,
  goingSecond: [
    'Mulcharmy / Ash / Droll / 3 Dominus Purge on your searches (Lordly Lode; Purge from the hand costs them nothing: EARTH Thunders).',
    'Destruction avalanche: Surge (monster) and Grain (Spell/Trap) reveals, Emi, Whisker (up to 3), Breakaway, The Fallen & The Virtuous: a Defense-Position Bagooska and your Set cards first.',
    '"Destroy it, and if you do" fails on protected cards (Eldlich after its GY return): no Summon follows.',
    'Into your Set cards the smallest Thunder attacks first, never into a lethal Magic Cylinder.',
  ],
  endBoard: { monsters: [M6.WHISKER, M6.SURGE, M6.EMI], spellTraps: [] },
  sidePlan: (vsDeck, opts = {}) => {
    if (!vsPrimite(vsDeck)) return applySide('M6', [], [], 'No change.');
    return opts.goingFirst
      ? applySide('M6', [{ card: 'solemn-accusation', count: 2, why: 'Negates Torrential Tribute, Dark Ruler No More or Primite Drillbeam.' }, { card: 'blitzclique-return-stroke', count: 1, why: 'Protects the Blitzclique monsters from Dark Hole / Torrential Tribute destruction.' }],
        [{ card: 'mulcharmy-fuwalos', count: 3, why: 'Primite Traps Special Summons 1–2 times a turn.' }], 'Going first vs Primite Traps: Accusations + Return Stroke in, Fuwalos out.')
      : applySide('M6', [{ card: 'lava-golem', count: 2, why: 'Tributes 2 protected monsters (Eldlich, Bagooska); not under Mask of Restrict.' }, { card: 'pot-of-sloth', count: 1, why: 'Draws off their Set-heavy board.' }],
        [{ card: 'mulcharmy-fuwalos', count: 3, why: 'Weak against a Trap deck.' }], 'Going second vs Primite Traps: Lava Golem + Pot of Sloth in, Fuwalos out.');
  },
  prefersFirst: true,
};
export { m6Helpers };
