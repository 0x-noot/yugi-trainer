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
const OPP_BONUS: Record<string, number> = {
  'inspector-boarder': 4, 'divine-serpent-apophis': 3, 'the-man-with-the-mark': 2.5, 'primite-dragon-ether-beryl': 1, 'super-starslayer-ty-phon-sky-crisis': 3,
  'number-41-bagooska-the-terribly-tired-tapir': 3, 'evolzar-lars': 2, 'ancient-fairy-life-dragon': 2, 'time-thief-redoer': 2, 'sp-little-knight': 2,
  'ip-masquerena': 1, 'apophis-the-serpent': 1.5, 'apophis-the-swamp-deity': 2, 'embodiment-of-apophis': 1.5, 'anubis-the-last-judge': 2.5, 'merciless-scorpion-of-serket': 2,
  'treasures-of-the-kings': 3, 'temple-of-the-kings': 2.5, 'primite-lordly-lode': 2, 'anti-spell-fragrance': 3, 'number-60-dugares-the-timeless': 1.5,
};
/** Value of an opponent's card on the field (what removing / negating it is worth). */
export function oppCardValue(s: GameState, uid: string): number {
  const c = s.cards[uid];
  if (!c) return 0;
  if (!c.faceUp) return inMonsterZone(c) ? 1 : 2;
  const bonus = OPP_BONUS[c.cardId] ?? 0;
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
const THREAT_BY_EFFECT: Record<string, number> = {
  'treasures-activate': 4, 'treasures-search': 3, 'man-with-mark-take': 4, 'apophis-serpent-activate': 3, 'apophis-swamp-activate': 4, 'embodiment-activate': 3,
  'divine-serpent-destroy': 5, 'divine-serpent-set': 4, 'drillbeam-activate': 5, 'dominus-purge': 5, 'dominus-impulse': 5, 'dominus-spark': 5, 'dominus-spiral': 5,
  'songs-of-the-dominators': 5, 'verdict-of-anubis': 5, 'lode-activate': 3, 'lode-summon': 3, 'beryl-set': 3, 'beryl-tribute': 3, 'beryl-return': 2,
  'ash': 4, 'ghost-belle': 4, 'ghost-ogre': 4, 'veiler': 4, 'imperm': 4, 'psy-gamma': 4, 'psy-delta': 4, 'anubis-destroy': 4, 'serket-battle': 4,
  'sp-banish': 4, 'sp-quick': 4, 'typhon-bounce': 4, 'lars-negate': 4, 'redoer-quick': 3, 'called-by': 3, 'crossout': 3,
};
export function linkThreat(s: GameState, p: PlayerId, l: ChainLink): number {
  if (l.controller === p || l.negated) return 0;
  let t = THREAT_BY_EFFECT[l.effectId] ?? 1;
  if (l.tags.includes('negate') && s.chain.some((x) => x.controller === p && !x.negated)) t = Math.max(t, 5);
  if (l.tags.some((x) => x === 'destroy' || x === 'banish' || x === 'bounce')) t = Math.max(t, 3.5);
  if (l.tags.some((x) => x === 'search' || x === 'ssFromDeck' || x === 'specialSummon' || x === 'setFromDeck')) t = Math.max(t, 3);
  if (l.targets.some((u) => s.cards[u]?.controller === p)) t += 1;
  return t;
}
export const topLink = (s: GameState) => s.chain[s.chain.length - 1];
export const effectKind = (l: ChainLink) => getEffect(l.effectId).kind;
