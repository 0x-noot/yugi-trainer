/**
 * M1 AI — board evaluation: how much the AI values keeping its own cards, how threatening each opposing card is,
 * how dangerous an opposing Chain Link is, and the cheapest Tribute set for Light and Darkness Ritual.
 * Pure functions of the state: the AI stays deterministic.
 */
import { getCard } from '../../cards';
import type { ChainLink, GameState, PlayerId } from '../../engine/types';
import { allFieldCards, currentAtk, currentDef, hoptKey, isOnField, levelOf, hasLevel, inMonsterZone } from '../../engine/state';
import { subsets } from '../../engine/summon';
import { M1_IDS as ID, M1_EFFECTS as E } from '../../engine/effects/opp/m1_ladr';

export const MULCHARMY = ['mulcharmy-fuwalos', 'mulcharmy-purulia', 'mulcharmy-meowls'];

/** Hard once-per-turn key used by the engine ("Card Name::effectId"). */
export function hoptUsed(s: GameState, p: PlayerId, cardId: string, effectId: string): boolean {
  return s.players[p].hopt.includes(hoptKey(getCard(cardId).name, effectId));
}
export function procUsed(s: GameState, p: PlayerId, cardId: string, procId: string): boolean {
  return s.players[p].hopt.includes(hoptKey(getCard(cardId).name, `proc:${procId}`));
}
export const count = (s: GameState, p: PlayerId, zone: 'hand' | 'deck' | 'gy' | 'banished' | 'extra', id: string) => s.players[p][zone].filter((u) => s.cards[u].cardId === id).length;
export const onFieldIds = (s: GameState, p: PlayerId) => allFieldCards(s, p).filter((c) => c.faceUp).map((c) => c.cardId);

/** Can Skull's GY trigger still fetch a Ritual Monster (unused, Ritual Spell in hand/Deck, Ritual Monster in Deck)? */
export function skullSearchLive(s: GameState, p: PlayerId): boolean {
  if (hoptUsed(s, p, ID.SKULL, E.skullSearch)) return false;
  const ladr = count(s, p, 'deck', ID.LADR) + count(s, p, 'hand', ID.LADR) > 0;
  return ladr && (count(s, p, 'deck', ID.BLS) + count(s, p, 'deck', ID.MODC) > 0);
}

const BASE: Record<string, number> = {
  [ID.BLS]: 90, [ID.MODC]: 90, [ID.BC]: 80, [ID.LADR]: 80, [ID.MS]: 85, [ID.GRIFFOH]: 70, [ID.SKULL]: 50, [ID.RAGGED]: 65, [ID.DIABELL]: 45,
  [ID.WANTED]: 40, [ID.DECEPTION]: 40, [ID.HALLOWED]: 40, [ID.CELTIC]: 30, [ID.SOULS]: 25, [ID.FV]: 60, [ID.ILIA]: 70, [ID.MU]: 55, [ID.DMOD]: 55,
  'called-by-the-grave': 45, 'ash-blossom-and-joyous-spring': 55, 'droll-and-lock-bird': 45, 'dominus-impulse': 50, 'mulcharmy-fuwalos': 40,
  'mulcharmy-purulia': 40, 'harpies-feather-duster': 70, 'solemn-judgment': 55, 'solemn-accusation': 55, 'evenly-matched': 55,
  'ghost-ogre-and-snow-rabbit': 45, 'ghost-belle-and-haunted-mansion': 45, 'triple-tactics-talent': 45, 'the-winged-dragon-of-ra-sphere-mode': 30,
  'sp-little-knight': 55, 'cross-sheep': 30,
};

/** How much `me` wants to keep this card (hand or field). Negative = would rather see it in the GY. */
export function ownValue(s: GameState, me: PlayerId, uid: string): number {
  const c = s.cards[uid];
  const id = c.cardId;
  const d = getCard(id);
  let v = BASE[id] ?? (d.cardType === 'monster' ? 20 + Math.floor((d.atk ?? 0) / 150) : 35);
  const controls = allFieldCards(s, me).length > 0;
  if (MULCHARMY.includes(id) && (controls || s.turnPlayer === me)) v = 10;
  // Prompts during a Chain resolution show the pre-resolution state: a card just added may still be listed in the Deck.
  if (c.loc.zone === 'hand' || c.loc.zone === 'deck') {
    if (id === ID.SKULL && skullSearchLive(s, me)) v = -20;
    if (id === ID.GRIFFOH && hoptUsed(s, me, ID.GRIFFOH, E.griffoh) && !(count(s, me, 'hand', ID.LADR) + count(s, me, 'gy', ID.LADR))) v = 30;
    const same = s.players[me].hand.filter((u) => s.cards[u].cardId === id);
    if (same.indexOf(uid) > 0) v -= 20;
  }
  if (isOnField(c)) {
    if (id === ID.DIABELL && hoptUsed(s, me, ID.DIABELL, E.diabellSet)) v = 25;
    if (id === ID.DECEPTION && hoptUsed(s, me, ID.DECEPTION, E.deceptionSearch)) v = 15;
    if (id === ID.CELTIC) v = 20;
    if (d.monsterKind === 'link' || d.monsterKind === 'fusion') v = Math.max(v, 30);
  }
  return v;
}

/** Value of a monster in our GY when it would be banished as a Ritual Tribute (low = cheap). */
export function gyTributeCost(s: GameState, me: PlayerId, uid: string): number {
  const id = s.cards[uid].cardId;
  if (id === ID.BLS || id === ID.MODC) return 45; // Black Chaos's cost
  if (id === ID.GRIFFOH) return 20; // Light and Darkness Ritual recycles it
  if (id === ID.SKULL) return hoptUsed(s, me, ID.SKULL, E.skullRevive) ? 3 : 12;
  if (id === ID.DIABELL) return 10;
  return 4;
}

const THREAT: Record<string, number> = {
  'treasures-of-the-kings': 65, 'temple-of-the-kings': 60, 'the-man-with-the-mark': 70, 'inspector-boarder': 80, 'divine-serpent-apophis': 85,
  'apophis-the-swamp-deity': 50, 'apophis-the-serpent': 40, 'embodiment-of-apophis': 35, 'primite-dragon-ether-beryl': 45, 'primite-lordly-lode': 45,
  'super-starslayer-ty-phon-sky-crisis': 85, 'number-41-bagooska-the-terribly-tired-tapir': 70, 'evolzar-lars': 70, 'time-thief-redoer': 55,
  'ip-masquerena': 45, 'sp-little-knight': 55, 'link-spider': 30, 'silhouhatte-rabbit': 50, 'psy-framelord-lambda': 40, 'ancient-fairy-life-dragon': 45,
  'anubis-the-last-judge': 70, 'merciless-scorpion-of-serket': 70, 'artifact-lancea': 50, 'retaliating-c': 60, 'anti-spell-fragrance': 85,
};
/** How much `me` wants to remove this opposing card. */
export function threat(s: GameState, me: PlayerId, uid: string): number {
  const c = s.cards[uid];
  if (!c) return 0;
  const d = getCard(c.cardId);
  if (!c.faceUp) return inMonsterZone(c) ? 40 : c.loc.zone === 'field' ? 50 : 72;
  let v = THREAT[c.cardId] ?? (d.cardType === 'monster' ? 20 + Math.floor(currentAtk(s, uid) / 100) : 40);
  if (inMonsterZone(c) && c.trapMonster && v < 35) v = 35;
  if (c.controller === me) v = -100;
  return v;
}

const EFFECT_THREAT: Record<string, number> = {
  'treasures-activate': 50, 'treasures-search': 55, 'man-with-mark-take': 60, 'apophis-serpent-activate': 45, 'apophis-swamp-activate': 70,
  'embodiment-activate': 35, 'divine-serpent-set': 50, 'divine-serpent-destroy': 70, 'beryl-set': 45, 'beryl-tribute': 35, 'beryl-return': 30,
  'drillbeam-activate': 75, 'lode-activate': 40, 'lode-summon': 45, 'songs-of-the-dominators': 60, 'dominus-spark': 70, 'dominus-spiral': 65,
  'verdict-of-anubis': 90, prosperity: 45, extravagance: 35, terraforming: 45, 'anubis-search': 50, 'serket-search': 45, bifrost: 45, harpies: 75,
  'lightning-storm': 70, 'cosmic-cyclone': 55, mst: 50, drnm: 70, 'evenly-matched': 85, ttt: 50, nibiru: 80, 'masquerena-link': 55,
  'rabbit-set': 40, 'rabbit-destroy': 50, 'lars-negate': 60, 'typhon-bounce': 60, 'redoer-quick': 40, 'afld-draw': 30, 'sp-banish': 60, 'sp-quick': 60,
  'dugares-effect': 40, lancea: 60, 'temple-activate': 45, 'anubis-destroy': 65, 'serket-battle': 60, 'retaliating-c': 60,
};
const MY_LINK_VALUE: Record<string, number> = {
  [E.ladrRitual]: 90, [E.msSearch]: 80, [E.msActivate]: 80, [E.skullSearch]: 75, [E.raggedSearch]: 70, [E.griffoh]: 70, [E.bcPlace]: 75,
  [E.hallowedSummon]: 65, [E.deceptionSearch]: 55, [E.wantedAdd]: 45, [E.blsBanish]: 60, [E.modcAdd]: 40, [E.modcBanish]: 55, [E.bcBanish]: 70,
  [E.msSwap]: 70, [E.fv]: 50, [E.dmodSearch]: 35, [E.soulsSummon]: 30, [E.ladrRecycle]: 70, [E.celticDraw]: 45, harpies: 80,
};
export function myLinkValue(l: ChainLink): number { return MY_LINK_VALUE[l.effectId] ?? 40; }

/** How dangerous is this opposing Chain Link for `me`? */
export function linkThreat(s: GameState, me: PlayerId, l: ChainLink): number {
  let v = EFFECT_THREAT[l.effectId] ?? 20;
  const i = s.chain.findIndex((x) => x.id === l.id);
  const below = i > 0 ? s.chain[i - 1] : undefined;
  if (l.tags.includes('negate') && below && below.controller === me && !below.negated) v = Math.max(v, myLinkValue(below));
  if (l.data.mode === 'summon' && s.summoning && s.summoning.player === me) v = Math.max(v, ...s.summoning.uids.map((u) => ownValue(s, me, u)));
  for (const t of l.targets) {
    const tc = s.cards[t];
    if (tc && tc.controller === me && isOnField(tc)) v = Math.max(v, ownValue(s, me, t) + 5);
  }
  return v;
}

/** Monsters that are worth using as a body (not a boss) for Diabellstar / Dark Magician of Destruction costs. */
export const BOSSES: string[] = [ID.BLS, ID.MODC, ID.BC];

export interface TributeOption { uid: string; from: string }
/** Cheapest set of Light and Darkness Ritual Tributes (Levels ≥ 8, no superfluous material). */
export function bestRitualTributes(s: GameState, me: PlayerId, ritualLevel: number, options: TributeOption[]): { uids: string[]; cost: number } | null {
  const lv = (o: TributeOption) => {
    const c = s.cards[o.uid];
    if (c.cardId === ID.GRIFFOH && (o.from === 'hand' || o.from === 'field') && ritualLevel === 8) return 8;
    return hasLevel(s, o.uid) ? levelOf(s, o.uid) : 0;
  };
  const cost = (o: TributeOption) => {
    if (o.from === 'gy') return gyTributeCost(s, me, o.uid);
    const v = ownValue(s, me, o.uid);
    return o.from === 'field' ? v + 10 : v;
  };
  const griffoh = options.find((o) => s.cards[o.uid].cardId === ID.GRIFFOH && (o.from === 'hand' || o.from === 'field') && ritualLevel === 8);
  if (griffoh) return { uids: [griffoh.uid], cost: cost(griffoh) };
  const pool = options.filter((o) => lv(o) > 0).sort((a, b) => cost(a) - cost(b)).slice(0, 12);
  let best: { uids: string[]; cost: number } | null = null;
  for (const combo of subsets(pool, 1, Math.min(4, pool.length))) {
    const total = combo.reduce((a, o) => a + lv(o), 0);
    if (total < ritualLevel || combo.some((o) => total - lv(o) >= ritualLevel)) continue;
    const c = combo.reduce((a, o) => a + cost(o), 0);
    if (!best || c < best.cost) best = { uids: combo.map((o) => o.uid), cost: c };
  }
  return best;
}

/** Cost of a concrete Tribute set (cards in the hand/field are Tributed, GY monsters are banished). */
export function tributeSetCost(s: GameState, me: PlayerId, set: string[]): number {
  return set.reduce((a, u) => {
    const c = s.cards[u];
    if (c.loc.zone === 'gy') return a + gyTributeCost(s, me, u);
    return a + ownValue(s, me, u) + (inMonsterZone(c) ? 10 : 0);
  }, 0);
}

/** Score of an attack declaration for `me` (positive = worth doing). */
export function attackScore(s: GameState, me: PlayerId, attacker: string, target: string | null, indestructible: (uid: string) => boolean): number {
  const atk = currentAtk(s, attacker);
  if (target === null) return 1000 + atk;
  const t = s.cards[target];
  if (!t) return -1;
  const defending = t.position === 'defense';
  const val = !t.faceUp ? 1800 : defending ? currentDef(s, target) : currentAtk(s, target);
  if (atk > val) {
    const dmg = defending ? 0 : atk - val;
    if (!indestructible(target)) return 200 + threat(s, me, target) + dmg / 50;
    return dmg > 0 ? 50 + dmg / 50 : -5;
  }
  if (atk === val) return !defending && indestructible(attacker) && !indestructible(target) ? 150 : -10;
  const back = val - atk;
  if (indestructible(attacker) && back <= 500) return 1;
  return -100 - back;
}
