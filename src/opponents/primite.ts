/**
 * What every opponent AI (Full M1–M3, Lite M4–M8) knows about the user's deck, Primite Traps (docs/PRIMITE_PLAN.md §3).
 *
 * Modest, public-information heuristics only (the AIs never look at face-down cards, the hand or the Deck order):
 *  - threat values of Primite Traps' face-up cards and of its Chain Links (0–100 scale; each AI rescales);
 *  - "live" Set Spells/Traps (could be activated now: Torrential Tribute / Bottomless Trap Hole after a Summon, Storming
 *    Mirror Force / Magic Cylinder at an attack declaration, Book of Moon / Primite Drillbeam as quick removal);
 *  - the Number 41: Bagooska Defense lock (activated effects of monsters in Defense Position are negated, and every
 *    monster is in Defense Position, so the AI cannot attack): remove Bagooska first, do not feed effects into the lock;
 *  - Mask of Restrict (no Tributes: Ritual Summons must banish from the GY);
 *  - attack declarations into live Set cards: never walk into a lethal Magic Cylinder, attack with the least valuable
 *    monster first (bait Storming Mirror Force / Magic Cylinder with the smallest body).
 */
import { getCard } from '../cards';
import type { CardInstance, ChainLink, GameState, PlayerId } from '../engine/types';
import type { LegalMove } from '../engine/legal';
import { allFieldCards, currentAtk, faceUpMonsters, inMonsterZone, other, spellTrapsControlled } from '../engine/state';
import { effectsNegated } from '../engine/continuous';
import { isMonsterEffect } from '../engine/commands';

// ------------------------------------------------------------------------------------------------ card ids
export const P = {
  BAGOOSKA: 'number-41-bagooska-the-terribly-tired-tapir',
  CASTEL: 'castel-the-skyblaster-musketeer',
  ELDLICH: 'eldlich-the-golden-lord',
  ZEUS: 'divine-arsenal-aa-zeus-sky-thunder',
  ARC_REBELLION: 'arc-rebellion-xyz-dragon',
  ABSOLUTE: 'odd-eyes-absolute-dragon',
  REBELLION: 'odd-eyes-rebellion-dragon',
  ARC_PENDULUM: 'odd-eyes-arc-pendulum-dragon',
  MASK: 'mask-of-restrict',
  SWORDS: 'swords-of-revealing-light',
  LODE: 'primite-lordly-lode',
  PALEOZOIC: 'paleozoic-olenoides',
} as const;

/** Threat of a FACE-UP Primite Traps card on the field (0–100). */
const CARD_THREAT: Record<string, number> = {
  [P.BAGOOSKA]: 70, // 95 in Defense Position (the lock), see cardThreat
  [P.ZEUS]: 85, [P.ARC_REBELLION]: 80, [P.ABSOLUTE]: 75, [P.REBELLION]: 70, [P.ELDLICH]: 75, [P.CASTEL]: 70,
  'a-bao-a-qu-the-lightless-shadow': 70, 'sp-little-knight': 65, 'time-thief-redoer': 55, 'raiders-knight': 50,
  'number-60-dugares-the-timeless': 45, 'daigusto-emeral': 45, 'ip-masquerena': 45, [P.ARC_PENDULUM]: 55, 'dark-magician': 45,
  [P.PALEOZOIC]: 40,
  [P.SWORDS]: 90, [P.MASK]: 70, [P.LODE]: 60, 'skull-invitation': 55, 'call-of-the-haunted': 40,
};
/** Threat of a Primite Traps Chain Link (0–100): how much it hurts the AI if it resolves. */
const LINK_THREAT: Record<string, number> = {
  // removal and board wipes
  'torrential-tribute': 90, 'bottomless-trap-hole': 80, 'storming-mirror-force': 85, 'magic-cylinder': 80, 'ring-of-destruction': 75,
  'drillbeam-activate': 85, 'book-of-moon': 70, 'eldlich-send': 85, drnm: 85, 'dark-hole': 85, 'galaxy-cyclone': 55, 'galaxy-cyclone-gy': 50,
  mst: 50, 'paleozoic-destroy': 60, 'castel-facedown': 75, 'castel-shuffle': 80, 'zeus-wipe': 95, 'zeus-alt': 70, 'rebellion-wipe': 90,
  'arc-rebellion-effect': 80, 'absolute-negate': 70, 'sp-banish': 65, 'sp-quick': 65, 'roar-gy': 55,
  // the engine and its bodies
  'lode-activate': 45, 'lode-summon': 50, 'roar-activate': 45, 'eldlich-return': 60, 'call-of-the-haunted': 45, 'paleozoic-summon': 35,
  'raiders-rankup': 55, 'absolute-gy': 50, 'zeus-attach': 40, 'emeral-effect': 35, 'redoer-quick': 45, 'dugares-effect': 40,
  'masquerena-link': 50, prosperity: 40, ttt: 50,
  // floodgates and hand traps
  'swords-of-revealing-light': 80, 'mask-of-restrict': 70, 'black-goat-trap': 60, 'black-goat-gy': 55, 'skull-invitation-activate': 50,
  ash: 60, imperm: 60, veiler: 55, droll: 50, nibiru: 85, 'called-by': 45, crossout: 50, 'dd-crow': 45,
};

/** Is a Number 41: Bagooska in face-up Defense Position (effects not negated) on the field? Returns its uid. */
export function bagooskaLock(s: GameState): string | null {
  for (const p of [0, 1] as PlayerId[]) {
    for (const m of faceUpMonsters(s, p)) if (m.cardId === P.BAGOOSKA && m.position === 'defense' && !effectsNegated(s, m)) return m.uid;
  }
  return null;
}
/** Is Mask of Restrict face-up on the field (nobody can Tribute)? */
export function maskUp(s: GameState): boolean {
  return [0, 1].some((p) => spellTrapsControlled(s, p as PlayerId).some((c) => c.faceUp && c.cardId === P.MASK && !effectsNegated(s, c)));
}

/** Threat of an opposing card for the AI (0–100), or undefined when it is not a known Primite Traps card. */
export function cardThreat(s: GameState, uid: string): number | undefined {
  const c = s.cards[uid];
  if (!c || !c.faceUp) return undefined;
  if (c.cardId === P.BAGOOSKA) return c.position === 'defense' && !effectsNegated(s, c) ? 95 : 70;
  if (c.cardId === P.CASTEL) return c.materials.length >= 1 ? 70 : 35;
  if (c.cardId === 'call-of-the-haunted') return 40;
  return CARD_THREAT[c.cardId];
}
/** Threat of an opposing Chain Link (0–100), or undefined when it is not a known Primite Traps effect. */
export function linkThreat(l: ChainLink): number | undefined { return LINK_THREAT[l.effectId]; }

/** Set Spells/Traps of `p` that could be activated right now (not Set this turn). The AI never looks at what they are. */
export function liveSets(s: GameState, p: PlayerId): CardInstance[] {
  return spellTrapsControlled(s, p).filter((c) => !c.faceUp && !inMonsterZone(c) && (c.setTurn === undefined || c.setTurn < s.turn || c.canActivateSetTurn === s.turn));
}

/**
 * Would this activation of `me`'s own monster effect be negated by the Bagooska lock? (Its monster is face-up in a Main
 * Monster Zone and not a Link Monster: the lock has put it in Defense Position.) Continuous effects are not activations.
 */
export function lockedActivation(s: GameState, me: PlayerId, m: LegalMove): boolean {
  if (m.kind !== 'activate' || !m.uid || !m.effect) return false;
  if (!bagooskaLock(s)) return false;
  const c = s.cards[m.uid];
  if (!c || c.controller !== me || !inMonsterZone(c) || !c.faceUp) return false;
  if (getCard(c.cardId).monsterKind === 'link') return false;
  if (m.effect.kind === 'trigger' && m.effect.mandatory) return false;
  return isMonsterEffect(c.cardId, m.effect, c.loc.zone);
}
/** Drop the own-turn activations the Bagooska lock would negate (the cost would be paid for nothing). */
export function withoutLocked(s: GameState, me: PlayerId, moves: LegalMove[]): LegalMove[] {
  if (!bagooskaLock(s)) return moves;
  return moves.filter((m) => !lockedActivation(s, me, m));
}

/**
 * Attack-declaration risk (Storming Mirror Force, Magic Cylinder): the score adjustment for an attack by `attacker`.
 *  - `-Infinity` if the attack could be answered by a lethal Magic Cylinder (its ATK ≥ my LP, they have a live Set card)
 *    and the attack itself is not lethal;
 *  - otherwise a small penalty growing with the attacker's value while they have live Set cards, so the least valuable
 *    monster attacks first (it baits the attack traps).
 */
export function attackRisk(s: GameState, me: PlayerId, attacker: string, target: string | null, value: (uid: string) => number): number {
  const opp = other(me);
  const sets = liveSets(s, opp).length;
  if (!sets) return 0;
  const atk = currentAtk(s, attacker);
  const lethalForThem = target === null && atk >= s.players[opp].lp;
  if (!lethalForThem && atk >= s.players[me].lp) return -Infinity;
  return -Math.max(0, value(attacker));
}

/** A readable summary of what the AI sees (for README / debugging). */
export function primiteRead(s: GameState, me: PlayerId): { liveSets: number; bagooska: boolean; mask: boolean; oppCards: number } {
  const opp = other(me);
  return { liveSets: liveSets(s, opp).length, bagooska: !!bagooskaLock(s), mask: maskUp(s), oppCards: allFieldCards(s, opp).length };
}

/**
 * Side plans: which `vsDeck` values mean "the user's deck". The user always plays Primite Traps or an edit of it, so
 * everything that is not one of the eight meta deck ids counts as Primite Traps.
 */
export function vsPrimite(vsDeck: string): boolean { return !/^M[1-8]\b/.test(vsDeck.trim()); }
