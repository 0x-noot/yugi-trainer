/**
 * M4 Sky Striker — Lite opponent (docs/PRIMITE_PLAN.md §3). Effects: ./effects.ts. Map: work/meta/M4_map.md.
 */
import { metaDeck } from '../../../cards/decks';
import type { GameState, PlayerId } from '../../../engine/types';
import { fieldMonsters, currentAtk, inMonsterZone } from '../../../engine/state';
import { createLiteAI, killable, byEffect, normalSummon, extraSummon, when, inHand, onField, oppBoard, bestTargets, threat, type LiteSpec, type Rule } from '../ai';
import { applySide, vsPrimite, type LiteOpponent, type LiteLine } from '../module';
import { M4, T4 } from './effects';
import { inZone, summonedThisTurn, faceUpOf } from '../common';

const noMMZ = (s: GameState, p: PlayerId) => s.players[p].mmz.every((u) => u === null);
const zeroOut = (s: GameState, p: PlayerId) => s.emz.some((u) => u && s.cards[u].controller === p && s.cards[u].cardId.startsWith('sky-striker-ace'));
const rayeAvailable = (s: GameState, p: PlayerId) => inHand(s, p, M4.RAYE) || onField(s, p, M4.RAYE);
const FODDER = ['radiant-typhoon-vision', 'sky-striker-mecha-shark-cannon', 'triple-tactics-talent', 'forbidden-crown', 'sky-striker-special-maneuver-lemnisgate', 'called-by-the-grave', 'mystical-space-typhoon'];

const main: Rule[] = [
  byEffect('desires'),
  // Get Raye: Engage! / Reinforcement of the Army.
  when((c) => !rayeAvailable(c.s, c.p) && !zeroOut(c.s, c.p), byEffect('m4-rota')),
  when((c) => !zeroOut(c.s, c.p) || !c.breaking, byEffect('m4-engage')),
  // Raye → Zero.
  when((c) => noMMZ(c.s, c.p) && !zeroOut(c.s, c.p), normalSummon(M4.RAYE)),
  byEffect('m4-raye-summon'),
  // Going second: Zero's Quick Effect right away (Raye + Roze, destroy 1), then a Link breaker.
  when((c) => c.breaking, byEffect('m4-zero-quick')),
  when((c) => c.breaking, extraSummon(M4.AZALEA, 'link')),
  when((c) => c.breaking, extraSummon(M4.ZEKE, 'link')),
  when((c) => c.breaking, byEffect('m4-widow', (_m, c) => faceUpOf(c.s, c.opp).some((u) => threat(c.s, u) >= 60))),
  when((c) => killable(c.s, c.p, (u) => c.s.cards[u].faceUp).length > 0, byEffect('m1-fallen-virtuous')),
  // Linkage! loop when there is no Raye: Set fodder first.
  when((c) => !zeroOut(c.s, c.p) && inHand(c.s, c.p, M4.LINKAGE) && c.s.players[c.p].stz.every((u) => u === null) && !rayeAvailable(c.s, c.p),
    (c) => c.moves.find((m) => m.kind === 'set' && m.cmd.type === 'setSpellTrap' && FODDER.includes(c.s.cards[m.uid!].cardId))),
  when((c) => !zeroOut(c.s, c.p) || c.s.emz.some((u) => u && c.s.cards[u].cardId === M4.KAGARI && c.s.cards[u].controller === c.p), byEffect('m4-linkage', (_m, c) => !summonedThisTurn(c.s, c.p, M4.ZERO))),
];
const respond: Rule[] = [
  // Zero dodges removal (its Tribute is a cost) and destroys 1 card on your turn.
  (c) => {
    const l = c.oppLink; if (!l) return null;
    const zero = c.s.emz.find((u) => u && c.s.cards[u].cardId === M4.ZERO && c.s.cards[u].controller === c.p);
    if (!zero) return null;
    if (l.targets.includes(zero) || l.tags.includes('destroy') || threat(c.s, l.uid) >= 84) return c.moves.find((m) => m.effect?.id === 'm4-zero-quick');
    return null;
  },
  // Widow Anchor on your best face-up Effect Monster during your turn.
  (c) => (c.s.turnPlayer !== c.p && noMMZ(c.s, c.p) && faceUpOf(c.s, c.opp).some((u) => threat(c.s, u) >= 85) ? c.moves.find((m) => m.effect?.id === 'm4-widow') : null),
];
const prefZero = (s: GameState, p: PlayerId, pr: { options: { value: unknown; uid?: string }[] }) => {
  const z = pr.options.find((o) => o.uid && s.cards[o.uid].cardId === M4.ZERO && !summonedThisTurn(s, p, M4.ZERO));
  return (z ?? pr.options.find((o) => o.uid && s.cards[o.uid].cardId === M4.KAGARI) ?? pr.options[0]).value;
};
const spec: LiteSpec = {
  aiId: 'm4-skystriker-lite',
  main, respond,
  answers: {
    [T4.engage]: (s, p, pr) => {
      const want = !rayeAvailable(s, p) && !zeroOut(s, p) ? [M4.RAYE, M4.LINKAGE, M4.WIDOW] : [M4.WIDOW, M4.LINKAGE, M4.RAYE, M4.ROZE];
      for (const id of want) { const o = pr.options.find((x) => x.uid && s.cards[x.uid].cardId === id); if (o) return o.value; }
      return undefined;
    },
    [T4.zeroAdd]: (s, _p, pr) => (pr.options.find((o) => o.uid && s.cards[o.uid].cardId === M4.ENGAGE && s.cards[o.uid].loc.zone === 'deck') ?? pr.options.find((o) => o.uid && s.cards[o.uid].cardId === M4.WIDOW) ?? pr.options[0]).value,
    [T4.raye]: prefZero,
    [T4.linkSummon]: prefZero,
    [T4.linkSend]: (s, p, pr) => {
      const emz = pr.options.find((o) => o.uid && inMonsterZone(s.cards[o.uid]) && s.cards[o.uid].cardId === M4.KAGARI);
      if (emz && !summonedThisTurn(s, p, M4.ZERO)) return emz.value;
      return pr.options.find((o) => o.uid && !inMonsterZone(s.cards[o.uid]))?.value;
    },
    [T4.zeroDestroy]: (s, p, pr) => {
      const opp = pr.options.filter((o) => o.uid && s.cards[o.uid].controller !== p).map((o) => o.uid!);
      const best = bestTargets(s, opp, p, 'destroy')[0];
      return best ?? null;
    },
    [T4.widowSteal]: () => true,
  },
  declineTrigger: (s, p, id) => (id === 'm4-zero-add' && oppBoard(s, p) && fieldMonsters(s, p).length <= 1 && s.turnPlayer === p && inZone(s, p, 'deck', (d) => d.id === M4.RAYE || d.id === M4.ROZE).length > 0) || (id === 'm4-roze-summon' && !oppBoard(s, p)),
  setIds: [M4.WIDOW, M4.LINKAGE, 'the-fallen-and-the-virtuous', 'mystical-space-typhoon', 'forbidden-crown', 'sky-striker-mecha-shark-cannon', 'called-by-the-grave', 'solemn-accusation', 'solemn-judgment', 'evenly-matched'],
  value: {
    [M4.RAYE]: 85, [M4.ROZE]: 55, [M4.ENGAGE]: 75, [M4.LINKAGE]: 80, [M4.WIDOW]: 85, [M4.LEMNIS]: 30, 'sky-striker-mecha-shark-cannon': 35, 'radiant-typhoon-vision': 30,
    'forbidden-crown': 40, 'the-fallen-and-the-virtuous': 65, 'pot-of-desires': 50, 'mystical-space-typhoon': 55, 'triple-tactics-talent': 45, 'ash-blossom-and-joyous-spring': 60,
    'ghost-ogre-and-snow-rabbit': 50, 'ghost-belle-and-haunted-mansion': 40, 'droll-and-lock-bird': 45, [M4.ROTA]: 40, 'called-by-the-grave': 40,
  },
  prefer: [M4.ZERO, M4.RAYE, M4.ENGAGE, M4.WIDOW, M4.LINKAGE, M4.KAGARI, M4.AZALEA, M4.ZEKE],
  beaters: [M4.RAYE, M4.ROZE],
};

const lines: LiteLine[] = [
  {
    id: 'M4-A', name: 'Raye → Sky Striker Ace = Zero (Engage! / Reinforcement find Raye)', needs: [M4.RAYE, M4.ENGAGE, M4.ROTA],
    steps: [
      { text: 'Engage! (or Reinforcement of the Army) adds Raye.', answers: ['Ash Blossom'] },
      { text: 'Normal Summon Raye.', answers: ['Primite Roar\'s GY effect (a Normal Summon)'] },
      { text: 'Raye Tributes itself (cost): Special Summon Zero to the Extra Monster Zone.', answers: ['Bottomless Trap Hole (Zero has 1500 ATK) / Torrential Tribute after the Summon', 'the Bagooska Defense lock: Raye\'s effect is negated (the AI does not use it)', 'Mask of Restrict (side): no Tribute, no Zero'] },
      { text: 'Zero adds Engage!; Engage! adds Widow Anchor / Linkage! (and draws with 3+ Spells in the GY).', answers: ['Ash Blossom', 'Droll & Lock Bird after the first add'] },
      { text: 'Set the Quick-Plays and pass.', answers: [] },
    ],
    endBoard: { monsters: ['Sky Striker Ace = Zero'], spellTraps: ['Sky Striker Mecha - Widow Anchor (Set)', 'Sky Striker Mobilize - Linkage! (Set)'], hand: 'hand traps' },
  },
  {
    id: 'M4-B', name: 'Linkage! loop (no Raye)', needs: [M4.LINKAGE],
    steps: [
      { text: 'Set a card as fodder; Linkage! sends it and Special Summons Zero (or Kagari → add Linkage! back → Linkage! again → Zero).', answers: ['Bottomless Trap Hole / Torrential Tribute after the Summon'] },
      { text: 'Zero searches.', answers: ['Ash Blossom'] },
    ],
    endBoard: { monsters: ['Sky Striker Ace = Zero'], spellTraps: [], hand: 'Quick-Plays + hand traps' },
  },
];

export const opponent: LiteOpponent = {
  id: 'M4',
  ai: createLiteAI(spec),
  createAI: () => createLiteAI(spec),
  fidelity: 'lite',
  deck: metaDeck('M4').deck,
  notes: 'Sky Striker (Lite): real card data; simplified effects with correct tags on Raye, Roze, Engage!, Linkage!, Widow Anchor, Zero, Kagari, Zeke, Azalea; the AI plays Raye → Zero going first and Zero\'s destroy + Link breakers going second.',
  lines,
  goingSecond: [
    'Normal Summon Raye → Zero, skip the search and use Zero\'s Quick Effect at once: Raye + Roze, destroy your best card (non-targeting; a Defense-Position Bagooska or your Set cards first).',
    'Link Summon Azalea (destroy 1, targeted) or Zeke (banish a face-up monster).',
    'Widow Anchor your Eldlich / AA-ZEUS / Arc Rebellion; The Fallen & The Virtuous and Mystical Space Typhoon on the rest.',
    'On your turn: Zero Tributes itself in response to removal aimed at it (Primite Drillbeam, Book of Moon, Eldlich) and destroys 1 card; Widow Anchor steals your best monster.',
  ],
  endBoard: { monsters: [M4.ZERO], spellTraps: [] },
  sidePlan: (vsDeck, opts = {}) => {
    if (!vsPrimite(vsDeck)) return applySide('M4', [], [], 'No change.');
    return opts.goingFirst
      ? applySide('M4', [{ card: 'solemn-accusation', count: 2, why: 'Negates Torrential Tribute / Dark Ruler No More / Primite Drillbeam (usable the turn it is Set by revealing another Trap).' }, { card: 'solemn-judgment', count: 1, why: 'Stops Dark Ruler No More or the Bagooska Xyz Summon.' }],
        [{ card: 'droll-and-lock-bird', count: 2, why: 'Primite Traps adds from the Deck once per turn.' }, { card: 'ghost-belle-and-haunted-mansion', count: 1, why: 'Few GY effects (Eldlich\'s return).' }], 'Going first vs Primite Traps: Solemns in, Droll and Ghost Belle out.')
      : applySide('M4', [{ card: 'evenly-matched', count: 3, why: 'Primite Traps keeps many Set cards on the field.' }, { card: 'pot-of-sloth', count: 1, why: 'Draws 1 per card they control.' }],
        [{ card: 'droll-and-lock-bird', count: 2, why: 'Weak against a Trap deck.' }, { card: 'ghost-belle-and-haunted-mansion', count: 1, why: 'Few GY effects.' }, { card: 'forbidden-crown', count: 1, why: 'Protection is less useful going second.' }], 'Going second vs Primite Traps: Evenly Matched and Pot of Sloth in.');
  },
  prefersFirst: false,
};
export { currentAtk };
