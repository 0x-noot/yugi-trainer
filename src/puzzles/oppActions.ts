/**
 * The opponent's scripted actions used by the Gotcha Gym, the Ground School / Academy tables, the Judge Trainer's
 * "can I respond?" drills and the Core Lines Lab (see actions.ts for how a scripted action works).
 * Each one is faithful to the official text of the card (quoted in the label) as far as the drill needs it.
 */
import '../engine';
import type { Ctx } from '../engine/effects/types';
import { named, setFromDeck, specialSummonToken } from '../engine/effects/helpers';
import { rememberTarget, sameTarget } from '../engine/effects/generic/handtraps';
import { beginSummon } from '../engine/commands';
import { banish, log, placeMonster, toGY, freeMainZones, currentName } from '../engine/state';
import type { GameState } from '../engine/types';
import { action, addNamed, both, selfBanish, selfToExtra, selfToGY, ssNamed } from './actions';
import { cardIdOf, FILLER } from './board';
import type { ScriptStep } from './drill';

export const oppUid = (s: GameState, name: string, zone: 'hand' | 'deck' | 'gy' | 'extra' | 'banished') => s.players[1][zone].find((u) => s.cards[u].cardId === cardIdOf(name));
export const discardFiller = (ctx: Ctx) => { const u = ctx.s.players[ctx.player].hand.find((x) => ctx.s.cards[x].cardId === FILLER); if (u) toGY(ctx.s, u, { byPlayer: ctx.player }); };
export const discardNamed = (name: string) => (ctx: Ctx) => { const u = oppUid(ctx.s, name, 'hand'); if (u) { toGY(ctx.s, u, { byPlayer: ctx.player }); log(ctx.s, `Discard ${name}`); } };
export const myStz = (s: GameState) => s.players[0].stz.filter((u): u is string => !!u);

export const A = {
  mindShuffleSearch: action({
    id: 'mind-shuffle-search', card: 'Mind Shuffle', kind: 'quick', from: ['field'], tags: ['search'],
    label: 'Add 1 monster that mentions "Light and Darkness Ritual" from your Deck to your hand (Skull Archfiend of Chaos), then discard 1 card',
    resolve: both(addNamed('Skull Archfiend of Chaos'), discardNamed('Skull Archfiend of Chaos')),
  }),
  skullGY: action({
    id: 'skull-archfiend-gy', card: 'Skull Archfiend of Chaos', kind: 'quick', from: ['gy'], tags: ['search'],
    label: 'Sent to the GY: send "Light and Darkness Ritual" from your Deck to the GY (cost); add 1 Ritual Monster named on it (Magician of Dark Chaos) from your Deck',
    activate: (ctx) => { const u = oppUid(ctx.s, 'Light and Darkness Ritual', 'deck'); if (u) toGY(ctx.s, u, { byPlayer: ctx.player }); },
    resolve: addNamed('Magician of Dark Chaos - Black Chaos'),
  }),
  griffohSet: action({
    id: 'griffoh-set', card: 'Griffoh', kind: 'quick', from: ['hand'], tags: ['setFromDeck'],
    label: '(Quick Effect) Discard this card: Set 1 Quick-Play Spell or Trap that mentions "Light and Darkness Ritual" from your Deck (Mind Shuffle); it can be activated this turn',
    activate: selfToGY,
    resolve: (ctx) => { setFromDeck(ctx, named('Mind Shuffle'), 'Set "Mind Shuffle" from your Deck', { canActivateThisTurn: true }); },
  }),
  recoSearch: action({ id: 'reco-search', card: 'Kewl Tune Reco', kind: 'ignition', from: ['field'], tags: ['search'], label: 'Normal/Special Summoned: add 1 "Kewl Tune" monster from your Deck (Kewl Tune Mix)', resolve: addNamed('Kewl Tune Mix') }),
  reginaSummon: action({
    id: 'regina-summon', card: 'Elfnote Regina', kind: 'ignition', from: ['field'], tags: ['specialSummon', 'ssFromDeck'],
    label: 'Normal/Special Summoned to the center Main Monster Zone: Special Summon 1 "Elfnote" monster from your Deck, except "Elfnote Regina" (Elfnote Tinia)',
    resolve: ssNamed('Elfnote Tinia', 'deck'),
  }),
  cueSummon: action({ id: 'cue-summon', card: 'Kewl Tune Cue', kind: 'ignition', from: ['field'], tags: ['specialSummon', 'ssFromDeck'], label: 'Normal Summoned: Special Summon 1 Tuner from your Deck (Kewl Tune Reco)', resolve: ssNamed('Kewl Tune Reco', 'deck') }),
  aiwassSearch: action({
    id: 'aiwass-search', card: 'Aiwass, Divine Spirit of the Law', kind: 'ignition', from: ['field'], tags: ['search'],
    label: 'Banish this card from the field (cost): add 1 "Aleister" monster from your Deck (Aleister the Reminiscent), then you can Normal Summon 1 Spellcaster',
    activate: selfBanish, resolve: addNamed('Aleister the Reminiscent'),
  }),
  coulomb: action({
    id: 'coulomb-token', card: 'Hideout in the Sky, Coulomb', kind: 'ignition', from: ['field'], tags: ['specialSummon', 'search'],
    label: 'Main Phase: Special Summon 1 "Mech Beast Token" to your opponent\'s field, and if you do, add 1 "Blitzclique" monster from your Deck (Emi Blitzclique)',
    resolve: (ctx) => { if (specialSummonToken(ctx, 'mech-beast-token', { toOpponent: true })) addNamed('Emi Blitzclique')(ctx); },
  }),
  /** Invocation - "Sword" under Magical Meltdown: Aleister the Reminiscent + banished Aiwass (WIND) → Invoked Sorath. */
  swordSorath: action({
    id: 'sword-sorath', card: 'Invocation - "Sword"', kind: 'spell', from: ['hand'], speed: 2, tags: ['fusionSummon', 'specialSummon'],
    label: 'Fusion Summon 1 Fusion Monster using monsters you control; for an "Invoked", also return banished monsters to the GY as material (Aleister the Reminiscent + banished Aiwass → Invoked Sorath)',
    resolve: (ctx) => {
      const s = ctx.s;
      const rem = s.players[1].mmz.find((u) => u && s.cards[u].cardId === cardIdOf('Aleister the Reminiscent'));
      const aiwass = oppUid(s, 'Aiwass, Divine Spirit of the Law', 'banished');
      if (!rem || !aiwass) { log(s, 'Invocation - "Sword": no materials, nothing happens'); return; }
      toGY(s, rem, { byPlayer: 1, asMaterial: 'fusion' }); toGY(s, aiwass, { byPlayer: 1, asMaterial: 'fusion' });
      ssNamed('Invoked Sorath', 'extra', 'attack', 'fusion')(ctx);
    },
  }),
  surgeSearch: action({
    id: 'surge-search', card: 'Surge Blitzclique', kind: 'ignition', from: ['field'], tags: ['search'],
    label: 'Another card was destroyed by a card effect (Emi\'s destruction chain): add 1 "Blitzclique" monster from your Deck, except "Surge Blitzclique" (Whisker Blitzclique)',
    resolve: addNamed('Whisker Blitzclique'),
  }),
  aluberSearch: action({ id: 'aluber-search', card: 'Aluber the Jester of Despia', kind: 'ignition', from: ['field'], tags: ['search'], label: 'Normal/Special Summoned: add 1 "Branded" Spell/Trap from your Deck (Branded Fusion)', resolve: addNamed('Branded Fusion') }),
  brandedFusion: action({
    id: 'branded-fusion', card: 'Branded Fusion', kind: 'spell', from: ['hand'], tags: ['fusionSummon', 'specialSummon', 'sendDeckToGY'],
    label: 'Fusion Summon 1 Fusion Monster that mentions "Fallen of Albaz" (Albion the Branded Dragon) using 2 monsters from your hand, Deck or field',
    resolve: both((ctx) => { const u = oppUid(ctx.s, 'Fallen of Albaz', 'deck'); if (u) toGY(ctx.s, u, { byPlayer: ctx.player, asMaterial: 'fusion' }); }, ssNamed('Albion the Branded Dragon', 'extra')),
  }),
  rayeZero: action({
    id: 'raye-zero', card: 'Sky Striker Ace - Raye', kind: 'quick', from: ['field'], tags: ['specialSummon'],
    label: '(Quick Effect) Tribute this card (cost): Special Summon 1 "Sky Striker Ace" monster from your Extra Deck (Sky Striker Ace = Zero)',
    activate: selfToGY, resolve: ssNamed('Sky Striker Ace = Zero', 'extra'),
  }),
  welcomeHome: action({
    id: 'welcome-home', card: 'Elfnotes: Welcome Home', kind: 'ignition', from: ['field'], tags: ['specialSummon', 'ssFromDeck'],
    label: 'Send 1 monster from your hand to the GY (cost): Special Summon 1 "Elfnote" monster from your Deck in Defense Position (Elfnote Power Patron)',
    activate: discardFiller, resolve: ssNamed('Elfnote Power Patron', 'deck', 'defense'),
  }),
  ladr: action({
    id: 'ladr-ritual', card: 'Light and Darkness Ritual', kind: 'spell', from: ['hand'], tags: ['ritualSummon', 'specialSummon'],
    label: 'Ritual Summon "Black Luster Soldier - Soldier of Light and Darkness" (Tributes / GY banish of Level 8+)',
    resolve: both(discardFiller, ssNamed('Black Luster Soldier - Soldier of Light and Darkness', 'hand', 'attack', 'ritual')),
  }),
  meltdown: action({ id: 'meltdown', card: 'Magical Meltdown', kind: 'spell', from: ['hand'], tags: ['search'], label: 'Activate: you can add 1 "Aleister the Invoker" from your Deck to your hand', resolve: addNamed('Aleister the Invoker') }),
  blsBanish: action({
    id: 'bls-banish', card: 'Black Luster Soldier - Soldier of Light and Darkness', kind: 'ignition', from: ['field'], tags: ['banish'],
    label: 'Special Summoned: target 1 card your opponent controls (your Set Verdict of Anubis); banish it',
    activate: (ctx) => { const t = myStz(ctx.s).find((u) => ctx.s.cards[u].cardId === 'verdict-of-anubis') ?? myStz(ctx.s)[0]; if (t) { ctx.link!.targets.push(t); rememberTarget(ctx, t); ctx.data.t = t; } },
    resolve: (ctx) => { const t = ctx.data.t as string | undefined; if (t && sameTarget(ctx, t)) banish(ctx.s, t, { byPlayer: ctx.player }); },
  }),
  lucinaSearch: action({ id: 'lucina-search', card: 'Elfnote Lucina', kind: 'ignition', from: ['field'], tags: ['search'], label: 'Main Phase: add 1 "Elfnote" monster from your Deck, except "Elfnote Lucina" (Elfnote Regina)', resolve: addNamed('Elfnote Regina') }),
  eppLevelUp: action({
    id: 'epp-level', card: 'Elfnote Power Patron', kind: 'quick', from: ['field'], tags: ['specialSummon', 'synchroSummon'],
    label: '(Quick Effect) Target the monster in your center zone (Elfnote Regina): Level +3, then Synchro Summon 1 "Elfnote" Synchro Monster (Elfnote June Pride)',
    activate: (ctx) => { const t = ctx.s.players[1].mmz[2]; if (t) { ctx.link!.targets.push(t); rememberTarget(ctx, t); } },
    resolve: (ctx) => {
      const s = ctx.s; const reg = s.players[1].mmz[2];
      if (reg) toGY(s, reg, { byPlayer: 1, asMaterial: 'synchro' });
      toGY(s, ctx.card.uid, { byPlayer: 1, asMaterial: 'synchro' });
      ssNamed('Elfnote June Pride', 'extra', 'attack', 'synchro')(ctx);
    },
  }),
  junePride: action({
    id: 'june-pride', card: 'Elfnote June Pride', kind: 'quick', from: ['field'], tags: ['specialSummon', 'ssFromDeck', 'ssFromGY'],
    label: '(Quick Effect, center zone) Return this card to the Extra Deck, and if you do, Special Summon up to 1 "Elfnote" monster each from your hand, Deck and GY',
    resolve: both(selfToExtra, ssNamed('Elfnote Tinia', 'deck')),
  }),
  evenlyMatched: action({
    id: 'evenly-matched', card: 'Evenly Matched', kind: 'trap', from: ['set'], tags: ['banish'],
    label: 'End of the Battle Phase, your opponent controls more cards: they banish cards from their field face-down until they control as many as you',
    resolve: (ctx) => {
      const s = ctx.s;
      const theirs = [...s.players[1].mmz, ...s.players[1].stz, s.players[1].field].filter((u): u is string => !!u && u !== ctx.card.uid).length;
      const mine = [...s.players[0].mmz, ...s.emz.filter((u) => u && s.cards[u].controller === 0), ...s.players[0].stz, s.players[0].field].filter((u): u is string => !!u);
      const excess = mine.length - theirs;
      if (excess <= 0) return;
      const keep = ctx.chooseMany<string>(`Evenly Matched: choose the ${theirs} card(s) you keep; the rest are banished face-down`, mine.map((u) => ({ label: namesOf(s, u), value: u, uid: u })), theirs, theirs, { player: 0 });
      for (const u of mine) if (!keep.includes(u)) banish(s, u, { faceUp: false, byPlayer: 1 });
    },
  }),
  blackChaosBanish: action({
    id: 'black-chaos-banish', card: 'Black Chaos', kind: 'ignition', from: ['field'], tags: ['banish'],
    label: 'Once per turn, during your Main Phase: banish 2 cards your opponent controls',
    resolve: (ctx) => { for (const u of myStz(ctx.s).slice(0, 2)) banish(ctx.s, u, { byPlayer: 1 }); },
  }),
  wantedSearch: action({ id: 'wanted-search', card: 'WANTED: Seeker of Sinful Spoils', kind: 'spell', from: ['hand'], tags: ['search'], label: 'Add 1 "Diabellstar the Black Witch" (or a card that mentions it) from your Deck to your hand', resolve: addNamed('Diabellstar the Black Witch') }),
  remixEffect: action({ id: 'remix-effect', card: 'Kewl Tune Remix', kind: 'ignition', from: ['field'], tags: [], label: 'A monster effect (Inspector Boarder counts it)', resolve: (ctx) => log(ctx.s, 'Kewl Tune Remix\'s effect resolves') }),
};
export function namesOf(s: GameState, u: string): string { return currentName(s, u); }

/**
 * Super Polymerization: discard 1 (cost); Fusion Summon using monsters from EITHER field. "Neither player can activate
 * cards or effects in response to this card's activation" is the engine's `noResponses` flag: only passing is legal.
 * `theirs` + `yours` (monster names on the fields) → `fusion` (from their Extra Deck); without `fusion` it is only logged.
 */
export function superPolyAction(theirs: string, yours: string, fusion?: string) {
  return action({
    id: `super-poly-${cardIdOf(yours)}-${fusion ? cardIdOf(fusion) : 'log'}`, card: 'Super Polymerization', kind: 'spell', from: ['hand'], speed: 2, noResponses: true,
    tags: ['fusionSummon', 'specialSummon'],
    label: `Discard 1 card (cost); Fusion Summon using monsters from either field (${theirs} + your ${yours}${fusion ? ` → ${fusion}` : ''}). Neither player can respond to this activation`,
    activate: discardFiller,
    resolve: (ctx) => {
      const s = ctx.s;
      const onField = (name: string) => [...s.players[0].mmz, ...s.players[1].mmz, ...s.emz].find((u) => u && s.cards[u].cardId === cardIdOf(name));
      const a = onField(theirs), b = onField(yours);
      if (!fusion || !a || !b) { log(s, `Super Polymerization: ${theirs} + ${yours} are used as Fusion Material${fusion ? '' : ' (the Fusion Monster is not simulated in this drill)'}`); return; }
      toGY(s, a, { byPlayer: 1, asMaterial: 'fusion' }); toGY(s, b, { byPlayer: 1, asMaterial: 'fusion' });
      ssNamed(fusion, 'extra', 'attack', 'fusion')(ctx);
    },
  });
}

export const step = (id: string, a: ScriptStep['action'], when?: ScriptStep['when'], answers?: ScriptStep['answers']): ScriptStep => ({ id, action: a, when, answers });
export const moveStep = (id: string, move: string | RegExp, when?: ScriptStep['when']): ScriptStep => ({ id, move, when });

/** State hook: the opponent Special Summons a monster by its own procedure (inherent Summon waiting for your window). */
export function inherentSummon(s: GameState, name: string, cost: (s: GameState) => void, procedure: string, text: string, zoneIndex?: number) {
  const u = oppUid(s, name, 'hand');
  if (!u) throw new Error(`${name} not in the opponent's hand`);
  cost(s);
  const zone = zoneIndex !== undefined && s.players[1].mmz[zoneIndex] === null ? { zone: 'mmz' as const, index: zoneIndex } : freeMainZones(s, 1)[0];
  placeMonster(s, u, zone, 'attack', true);
  log(s, text);
  beginSummon(s, 1, [u], 'special', ['hand'], procedure);
}

