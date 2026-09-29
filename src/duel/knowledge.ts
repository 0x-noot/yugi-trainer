/**
 * What the coach and the post-game review know about each matchup, from the Primite Traps side of the table
 * (src/content/matchups.ts): their bosses (the monsters the play guide names in `saveRemoval` / `dangerCards`), which of
 * your removal the guide saves for them, and a few ids of your own cards. Pure, cached per opponent.
 */
import { getCard, findCardByName } from '../cards';
import type { MetaDeckId } from '../cards/decks';
import { MATCHUPS } from '../content/matchups';
import type { GameState, PlayerId } from '../engine/types';
import { currentAtk, originalAtk } from '../engine/state';
import { opponentInfo } from './opponents';

/** Your Primite Traps cards (ids) the coach and the review reason about. */
export const MY = {
  LODE: 'primite-lordly-lode',
  ROAR: 'primite-roar',
  DRILLBEAM: 'primite-drillbeam',
  ARC: 'odd-eyes-arc-pendulum-dragon',
  ELDLICH: 'eldlich-the-golden-lord',
  BAGOOSKA: 'number-41-bagooska-the-terribly-tired-tapir',
  CASTEL: 'castel-the-skyblaster-musketeer',
  TORRENTIAL: 'torrential-tribute',
  BOTTOMLESS: 'bottomless-trap-hole',
  SMF: 'storming-mirror-force',
  CYLINDER: 'magic-cylinder',
  RING: 'ring-of-destruction',
  BOOK: 'book-of-moon',
  DRNM: 'dark-ruler-no-more',
  COTH: 'call-of-the-haunted',
} as const;

/** Your effects that remove one card (the ones the guide tells you to save for the boss). */
export const SPOT_REMOVAL: Record<string, string> = {
  'drillbeam-activate': MY.DRILLBEAM,
  'book-of-moon': MY.BOOK,
  'eldlich-send': MY.ELDLICH,
  'bottomless-trap-hole': MY.BOTTOMLESS,
  'magic-cylinder': MY.CYLINDER,
  'ring-of-destruction': MY.RING,
};
/** Hand traps and the like: "hold them for the right card". */
export const HAND_TRAPS = new Set(['ash', 'imperm', 'veiler', 'called-by', 'crossout', 'droll', 'dd-crow']);

export interface MatchupKnow {
  opp: MetaDeckId;
  name: string;
  /** Card ids of their bosses (named by the guide's saveRemoval / dangerCards, monsters of their deck). */
  bosses: Set<string>;
  /** Your card id → why the guide saves it (saveRemoval). */
  save: Map<string, string>;
}

const cache = new Map<string, MatchupKnow>();
/** The guide's knowledge for this opponent (empty sets if the matchup is unknown). */
export function matchupKnow(opp: MetaDeckId): MatchupKnow {
  const hit = cache.get(opp);
  if (hit) return hit;
  const entry = MATCHUPS.find((m) => m.id === opp);
  const bosses = new Set<string>();
  const save = new Map<string, string>();
  if (entry) {
    let deckIds: string[] = [];
    try { const d = opponentInfo(opp).deck; deckIds = [...Object.keys(d.main), ...Object.keys(d.extra)]; } catch { deckIds = []; }
    const monsters = deckIds.filter((id) => getCard(id).cardType === 'monster');
    const texts = (entry.saveRemoval ?? []).map((x) => x.why);
    for (const id of monsters) { const n = getCard(id).name; if (texts.some((t) => t.includes(n))) bosses.add(id); }
    for (const d of entry.dangerCards) { const c = findCardByName(d.card); if (c && c.cardType === 'monster') bosses.add(c.id); }
    for (const x of entry.saveRemoval ?? []) { const c = findCardByName(x.card); if (c) save.set(c.id, x.why); }
  }
  const k: MatchupKnow = { opp, name: entry?.name ?? opp, bosses, save };
  cache.set(opp, k);
  return k;
}

/**
 * How much of a "boss" this monster is: 2 = a boss the guide names for this matchup, 1 = a big monster (original ATK
 * 2500+, or 2800+ now), 0 = a small body.
 */
export function bossLevel(s: GameState, uid: string, know?: MatchupKnow): 0 | 1 | 2 {
  const c = s.cards[uid];
  if (!c) return 0;
  if (know?.bosses.has(c.cardId)) return 2;
  const d = getCard(c.cardId);
  if (d.cardType !== 'monster') return 0;
  const onField = c.loc.zone === 'mmz' || c.loc.zone === 'emz';
  return originalAtk(s, uid) >= 2500 || (onField && currentAtk(s, uid) >= 2800) ? 1 : 0;
}
/** Their face-up monsters that are bosses (level ≥ 1), best first. */
export function bossesOnField(s: GameState, opp: PlayerId, know?: MatchupKnow): string[] {
  const out: { uid: string; lv: number; atk: number }[] = [];
  for (const u of [...s.players[opp].mmz, ...s.emz]) {
    if (!u) continue;
    const c = s.cards[u];
    if (!c || c.controller !== opp || !c.faceUp) continue;
    const lv = bossLevel(s, u, know);
    if (lv > 0) out.push({ uid: u, lv, atk: currentAtk(s, u) });
  }
  return out.sort((a, b) => b.lv - a.lv || b.atk - a.atk).map((x) => x.uid);
}
/** "The guide saves X: <why>" (null if the guide does not save this card in this matchup). */
export function saveNote(know: MatchupKnow | undefined, cardId: string): string | null {
  const why = know?.save.get(cardId);
  return why ? `The guide saves ${getCard(cardId).name} in this matchup: ${why}` : null;
}
