/**
 * M3 Elfnote AI — read-only helpers over the game state (what is where, which once-per-turn effects are spent,
 * how valuable/threatening a card or Chain Link is). No state is mutated here.
 */
import { getCard } from '../../cards';
import type { CardData } from '../../cards/types';
import type { CardInstance, ChainLink, GameState, PlayerId } from '../../engine/types';
import type { LegalMove } from '../../engine/legal';
import { getEffect } from '../../engine/effects/types';
import {
  currentAtk, currentDef, faceUpMonsters, fieldMonsters, allFieldCards, spellTrapsControlled, hoptKey, other, inMonsterZone, levelOf, hasLevel,
  isTunerNow, raceOf, freeMainZones, freeSpellTrapZones, controlsNoCards,
} from '../../engine/state';
import { effectsNegated } from '../../engine/continuous';
import { P, linkThreat as primiteLinkThreat } from '../primite';

/** Card ids (kept in sync with src/engine/effects/opp/m3_elfnote/util.ts; not imported to keep module load order free). */
export const ID = {
  lucina: 'elfnote-lucina', tinia: 'elfnote-tinia', regina: 'elfnote-regina', fortuna: 'elfnote-fortuna', epp: 'elfnote-power-patron',
  vidolium: 'vidolium-the-unstable-power-patron-of-unity', junoldo: 'junoldo-the-shadespirit-power-patron', medius: 'medius-the-pure',
  harmonia: 'fydraulis-harmonia', welcome: 'elfnotes-welcome-home', rhapsodia: 'elfnotes-rhapsodia-of-madness',
  terminus: 'prohibited-power-patron-portal-terminus', june: 'elfnote-june-pride', strelitzia: 'elfnote-seraphim-strelitzia',
  blackRose: 'black-rose-dragon', crystalWing: 'crystal-wing-synchro-dragon', stardust: 'stardust-dragon', accel: 'accel-synchro-stardust-dragon',
  pegasus: 'wind-pegasus-ignister', malong: 'golden-cloud-beast-malong', archethys: 'ravenous-crocodragon-archethys',
  junora: 'junora-the-power-patron-of-tuning', librarian: 'tg-hyper-librarian', chaosAngel: 'chaos-angel', b2b: 'kewl-tune-b2b',
  dawn: 'fa-dawn-dragster', arcanite: 'arcanite-magician', santa: 'santa-claws', illusionGate: 'illusion-gate', sloth: 'pot-of-sloth',
} as const;
export const CENTER = 2;

// ---------------------------------------------------------------------------------------------------------------- names/cards
export const dataOf = (s: GameState, uid: string): CardData => getCard(s.cards[uid].cardId);
export const nameOf = (s: GameState, uid: string) => dataOf(s, uid).name;
export const isElfnoteCard = (d: CardData) => d.name.includes('Elfnote') || d.id === ID.junoldo;
export const isElfnoteMonster = (d: CardData) => d.cardType === 'monster' && isElfnoteCard(d);
export const isPP = (d: CardData) => d.name.includes('Power Patron');
export const isCenter = (c: CardInstance) => c.loc.zone === 'mmz' && c.loc.index === CENTER;

// ---------------------------------------------------------------------------------------------------------------- zones
export const hand = (s: GameState, p: PlayerId) => s.players[p].hand;
export const handIds = (s: GameState, p: PlayerId) => s.players[p].hand.map((u) => s.cards[u].cardId);
export const inHand = (s: GameState, p: PlayerId, id: string) => s.players[p].hand.find((u) => s.cards[u].cardId === id);
export const countHand = (s: GameState, p: PlayerId, id: string) => s.players[p].hand.filter((u) => s.cards[u].cardId === id).length;
export const inDeck = (s: GameState, p: PlayerId, id: string) => s.players[p].deck.some((u) => s.cards[u].cardId === id);
export const inGY = (s: GameState, p: PlayerId, id: string) => s.players[p].gy.find((u) => s.cards[u].cardId === id);
export const inExtra = (s: GameState, p: PlayerId, id: string) => s.players[p].extra.find((u) => s.cards[u].cardId === id && !s.cards[u].faceUp);
/** Face-up monsters of this card id that I control (not negated unless asked). */
export const onField = (s: GameState, p: PlayerId, id: string, evenNegated = false) => faceUpMonsters(s, p).filter((m) => m.cardId === id && (evenNegated || !effectsNegated(s, m)));
export const stFaceUp = (s: GameState, p: PlayerId, id: string) => s.players[p].stz.map((u) => (u ? s.cards[u] : null)).filter((c): c is CardInstance => !!c && c.faceUp && c.cardId === id);
export const center = (s: GameState, p: PlayerId): CardInstance | null => { const u = s.players[p].mmz[CENTER]; return u ? s.cards[u] : null; };
export const centerFree = (s: GameState, p: PlayerId) => s.players[p].mmz[CENTER] === null;
export const freeMMZ = (s: GameState, p: PlayerId) => freeMainZones(s, p).length;
export const freeSTZ = (s: GameState, p: PlayerId) => freeSpellTrapZones(s, p);
export const whUp = (s: GameState, p: PlayerId) => stFaceUp(s, p, ID.welcome).length > 0;
export const rhapUp = (s: GameState, p: PlayerId) => stFaceUp(s, p, ID.rhapsodia).length > 0;
export const noCards = (s: GameState, p: PlayerId) => controlsNoCards(s, p);

// ---------------------------------------------------------------------------------------------------------------- once per turn
export const used = (s: GameState, p: PlayerId, cardId: string, effId: string) => s.players[p].hopt.includes(hoptKey(getCard(cardId).name, effId));
export const procUsed = (s: GameState, p: PlayerId, cardId: string, procId: string) => s.players[p].hopt.includes(hoptKey(getCard(cardId).name, `proc:${procId}`));
/** Face-up Tuner I control that can still be a Synchro Material (EPP, Harmonia, Malong…). */
export const tuners = (s: GameState, p: PlayerId) => faceUpMonsters(s, p).filter((m) => hasLevel(s, m.uid) && isTunerNow(s, m.uid));
export const lv = (s: GameState, uid: string) => {
  const c = s.cards[uid];
  if (!hasLevel(s, uid)) return 0;
  const mods = (c.mem?.m3Lv as { d: number; turn: number | null }[] | undefined) ?? [];
  return Math.max(1, levelOf(s, uid) + mods.filter((m) => m.turn === null || m.turn === s.turn).reduce((a, m) => a + m.d, 0));
};
/** Center monster is a Level 6 non-Tuner Spellcaster (EPP +3 → June Pride). */
export const centerJuneReady = (s: GameState, p: PlayerId) => {
  const c = center(s, p);
  return !!c && c.faceUp && !isTunerNow(s, c.uid) && raceOf(s, c.uid) === 'Spellcaster' && lv(s, c.uid) === 6;
};

// ---------------------------------------------------------------------------------------------------------------- moves
export const actMove = (moves: LegalMove[], effId: string, uid?: string) => moves.find((m) => m.kind === 'activate' && m.effect?.id === effId && (!uid || m.uid === uid));
export const actMoveOfCard = (moves: LegalMove[], s: GameState, cardId: string, pred: (m: LegalMove) => boolean = () => true) => moves.find((m) => m.kind === 'activate' && m.uid && s.cards[m.uid].cardId === cardId && pred(m));
export const procMove = (moves: LegalMove[], procId: string) => moves.find((m) => m.kind === 'procedure' && (m.cmd as { procId: string }).procId === procId);
export const isMyTurn = (s: GameState, p: PlayerId) => s.turnPlayer === p;
export const isMain = (s: GameState) => s.phase === 'main1' || s.phase === 'main2';

// ---------------------------------------------------------------------------------------------------------------- values
/** Dead cards to pay costs with: Mulcharmys once I control cards, the Vidolium Pendulums. */
export const DEAD_IF_BOARD = ['mulcharmy-fuwalos', 'mulcharmy-purulia', 'mulcharmy-meowls'];
export const HANDTRAP_RANK: Record<string, number> = {
  'ash-blossom-and-joyous-spring': 9, 'ghost-ogre-and-snow-rabbit': 8, 'fydraulis-harmonia': 7, 'effect-veiler': 7, 'droll-and-lock-bird': 4,
  'ghost-belle-and-haunted-mansion': 3, 'nibiru-the-primal-being': 3, 'mulcharmy-fuwalos': 2, 'mulcharmy-purulia': 2, 'bystial-magnamhut': 5,
};
/** How much I want to keep a card in hand (lower = better cost/discard fodder). */
export function keepValue(s: GameState, p: PlayerId, uid: string): number {
  const d = dataOf(s, uid);
  if (DEAD_IF_BOARD.includes(d.id)) return allFieldCards(s, p).length > 0 || !isMyTurn(s, p) ? 0.5 : 2;
  if (d.id === ID.vidolium) return 1;
  if (d.id === ID.santa || d.id === ID.illusionGate || d.id === ID.sloth) return 3;
  if (HANDTRAP_RANK[d.id] !== undefined) return HANDTRAP_RANK[d.id];
  if (d.id === ID.regina) return 8;
  if (d.id === ID.epp) return 7;
  if (isElfnoteCard(d)) return 6;
  if (d.cardType === 'trap') return 6;
  return 4;
}
/** What an opposing Primite Traps card is worth beyond its ATK (the lock, the toolbox, the floodgates). */
const OPP_BONUS: Record<string, number> = {
  [P.BAGOOSKA]: 3, [P.CASTEL]: 3, [P.ZEUS]: 3, [P.ARC_REBELLION]: 2.5, [P.ABSOLUTE]: 2, [P.REBELLION]: 2, [P.ELDLICH]: 2,
  'a-bao-a-qu-the-lightless-shadow': 2, 'sp-little-knight': 2, 'time-thief-redoer': 1.5, 'number-60-dugares-the-timeless': 1, 'daigusto-emeral': 1,
  'raiders-knight': 1, 'ip-masquerena': 1, [P.PALEOZOIC]: 1, 'super-starslayer-ty-phon-sky-crisis': 3,
  [P.LODE]: 2, [P.SWORDS]: 3, [P.MASK]: 1.5, 'skull-invitation': 1.5, 'call-of-the-haunted': 1,
};
/** Value of an opponent's card on the field (what removing / negating it is worth). */
export function oppCardValue(s: GameState, uid: string): number {
  const c = s.cards[uid];
  if (!c) return 0;
  if (!c.faceUp) return inMonsterZone(c) ? 1 : 2;
  let bonus = OPP_BONUS[c.cardId] ?? 0;
  // The Bagooska Defense lock (negates Defense-Position monsters' activated effects, no attacks): remove it first.
  if (c.cardId === P.BAGOOSKA && c.position === 'defense') bonus += 1.5;
  // Castel needs materials for its face-down / shuffle effects.
  if (c.cardId === P.CASTEL && c.materials.length === 0) bonus = 0.5;
  if (inMonsterZone(c)) return currentAtk(s, uid) / 1000 + bonus + (effectsNegated(s, c) ? -1 : 0.5);
  return 1 + bonus + (effectsNegated(s, c) ? -1 : 0);
}
export function myMonsterValue(s: GameState, uid: string): number {
  const c = s.cards[uid];
  const base = Math.max(currentAtk(s, uid), c.position === 'defense' ? currentDef(s, uid) : 0) / 1000;
  const d = getCard(c.cardId);
  const bonus = [ID.crystalWing, ID.dawn, ID.chaosAngel].includes(d.id as never) ? 2 : d.id === ID.june ? 1.5 : isElfnoteMonster(d) ? 1 : d.monsterKind === 'synchro' ? 1 : 0;
  return base + bonus;
}
/** A simple board evaluation from `p`'s point of view. */
export function boardValue(s: GameState, p: PlayerId): number {
  const o = other(p);
  let v = 0;
  for (const m of fieldMonsters(s, p)) v += myMonsterValue(s, m.uid);
  v += spellTrapsControlled(s, p).length * 0.8 + s.players[p].hand.length * 0.4;
  for (const c of allFieldCards(s, o)) v -= oppCardValue(s, c.uid);
  v += (s.players[p].lp - s.players[o].lp) / 4000;
  return v;
}

// ---------------------------------------------------------------------------------------------------------------- threat of an opponent's Chain Link
/** Opposing Chain Links that are not Primite Traps effects (generic staples) on the 0–5 scale; Primite Traps' come from ../primite. */
const THREAT_BY_EFFECT: Record<string, number> = {
  'dominus-purge': 5, 'dominus-impulse': 5, 'dominus-spark': 5, 'ghost-belle': 4, 'ghost-ogre': 4, 'sp-banish': 4, 'sp-quick': 4, 'typhon-bounce': 4,
  harpies: 5, 'lightning-storm': 5, 'solemn-judgment': 5, 'solemn-warning': 5, 'solemn-strike': 4, 'solemn-accusation': 4,
};
export function linkThreat(s: GameState, p: PlayerId, l: ChainLink): number {
  if (l.controller === p || l.negated) return 0;
  const pt = primiteLinkThreat(l);
  let t = pt !== undefined ? pt / 20 : THREAT_BY_EFFECT[l.effectId] ?? 1;
  if (l.tags.includes('negate') && s.chain.some((x) => x.controller === p && !x.negated)) t = Math.max(t, 5);
  if (l.tags.some((x) => x === 'destroy' || x === 'banish' || x === 'bounce')) t = Math.max(t, 3.5);
  if (l.tags.some((x) => x === 'search' || x === 'ssFromDeck' || x === 'specialSummon' || x === 'setFromDeck')) t = Math.max(t, 3);
  if (l.targets.some((u) => s.cards[u]?.controller === p)) t += 1;
  return t;
}
export const topLink = (s: GameState) => s.chain[s.chain.length - 1];
export const effectKind = (l: ChainLink) => getEffect(l.effectId).kind;
