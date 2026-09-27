/**
 * M1 — Light and Darkness Ritual: shared ids, filters, prompt titles and small helpers.
 * Prompt titles are exported so the M1 AI (src/opponents/m1_ladr) can answer them by title; keep them stable.
 */
import { getCard, inArchetype, mentions } from '../../../../cards';
import type { CardData } from '../../../../cards/types';
import type { GameEvent, GameState, PlayerId } from '../../../types';
import { effectsOf, type Ctx } from '../../types';
import { continuousOf } from '../../../continuous';
import { levelOf, inMonsterZone, placeSpellTrap, log, freeMainZones, fieldMonsters, allFieldCards, other } from '../../../state';

export const LADR = 'Light and Darkness Ritual';

export const ID = {
  BLS: 'black-luster-soldier-soldier-of-light-and-darkness',
  MODC: 'magician-of-dark-chaos-black-chaos',
  BC: 'black-chaos',
  GRIFFOH: 'griffoh',
  SKULL: 'skull-archfiend-of-chaos',
  CELTIC: 'celtic-mystic',
  SOULS: 'magicians-souls',
  DIABELL: 'diabellstar-the-black-witch',
  LADR: 'light-and-darkness-ritual',
  HALLOWED: 'the-hallowed-azamina',
  DECEPTION: 'deception-of-the-sinful-spoils',
  WANTED: 'wanted-seeker-of-sinful-spoils',
  RAGGED: 'ragged-records-of-rites',
  FV: 'the-fallen-and-the-virtuous',
  MS: 'mind-shuffle',
  DMOD: 'dark-magician-of-destruction',
  MU: 'azamina-mu-rcielago',
  ILIA: 'azamina-ilia-silvia',
  ALBION: 'albion-the-branded-dragon',
  ECCLESIA: 'ecclesia-and-the-dark-dragon',
  ANIMA: 'relinquished-anima',
  FIREWALL: 'firewall-dragon',
  ACCESS: 'accesscode-talker',
  SELENE: 'selene-queen-of-the-master-magicians',
  ZENNA: 'zennas-deceiving-doll-maidens',
  CHARMER: 'charmer-quartet-in-bloom',
  DHARC: 'dharc-the-dark-charmer-gloomy',
  ABAO: 'a-bao-a-qu-the-lightless-shadow',
} as const;

/** Effect ids (the AI finds its moves by these). */
export const E = {
  blsBanish: 'm1-bls-banish',
  blsAttack: 'm1-bls-second-attack',
  modcAdd: 'm1-modc-add',
  modcBanish: 'm1-modc-banish',
  bcPlace: 'm1-black-chaos-place',
  bcBanish: 'm1-black-chaos-banish',
  bcProc: 'm1-black-chaos-proc',
  griffoh: 'm1-griffoh',
  skullRevive: 'm1-skull-revive',
  skullSearch: 'm1-skull-search',
  celticDraw: 'm1-celtic-draw',
  celticTribute: 'm1-celtic-tribute',
  soulsDraw: 'm1-souls-draw',
  soulsSummon: 'm1-souls-summon',
  diabellProc: 'm1-diabellstar-proc',
  diabellSet: 'm1-diabellstar-set',
  diabellRevive: 'm1-diabellstar-revive',
  ladrRitual: 'm1-ladr-ritual',
  ladrRecycle: 'm1-ladr-recycle',
  hallowedSummon: 'm1-hallowed-summon',
  hallowedRecycle: 'm1-hallowed-recycle',
  deceptionActivate: 'm1-deception-activate',
  deceptionSearch: 'm1-deception-search',
  deceptionDrain: 'm1-deception-drain',
  deceptionReset: 'm1-deception-reset',
  wantedAdd: 'm1-wanted-add',
  wantedRecycle: 'm1-wanted-recycle',
  raggedSearch: 'm1-ragged-search',
  raggedReturn: 'm1-ragged-return',
  fv: 'm1-fallen-virtuous',
  msActivate: 'm1-ms-activate',
  msSearch: 'm1-ms-search',
  msSwap: 'm1-ms-swap',
  dmodProc: 'm1-dmod-proc',
  dmodSearch: 'm1-dmod-search',
  muSearch: 'm1-mu-search',
  muDestroyed: 'm1-mu-destroyed',
  iliaNegate: 'm1-ilia-negate',
  iliaDestroyed: 'm1-ilia-destroyed',
  albionFusion: 'm1-albion-fusion',
  albionBranded: 'm1-albion-branded',
  ecclesiaSummon: 'm1-ecclesia-summon',
  ecclesiaShuffle: 'm1-ecclesia-shuffle',
  firewallBounce: 'm1-firewall-bounce',
  firewallSummon: 'm1-firewall-summon',
  accessAtk: 'm1-access-atk',
  accessDestroy: 'm1-access-destroy',
  seleneCounters: 'm1-selene-counters',
  seleneSummon: 'm1-selene-summon',
  zennaSend: 'm1-zenna-send',
  zennaReturn: 'm1-zenna-return',
  charmerRevive: 'm1-charmer-revive',
  dharcSummon: 'm1-dharc-summon',
  dharcSearch: 'm1-dharc-search',
  abaoQuick: 'm1-abao-quick',
  abaoDraw: 'm1-abao-draw',
} as const;

/** Prompt titles (the AI answers by title). */
export const T = {
  blsTarget: 'Black Luster Soldier: target 1 card your opponent controls (banish it)',
  modcAdd: 'Magician of Dark Chaos: add 1 Spell from your GY to your hand',
  modcTarget: 'Magician of Dark Chaos: target 1 card your opponent controls (banish it face-down)',
  bcCost: 'Black Chaos: shuffle 1 Spellcaster or Warrior Ritual Monster from your hand or GY into the Deck',
  bcPlace: 'Black Chaos: place 1 Continuous Trap that mentions "Light and Darkness Ritual" face-up on your field',
  bcBanish: 'Black Chaos: banish 2 cards your opponent controls',
  griffohMode: 'Griffoh: activate 1 of these effects',
  griffohSet: 'Griffoh: Set 1 Quick-Play Spell or Trap that mentions "Light and Darkness Ritual" from your Deck',
  skullMention: 'Skull Archfiend of Chaos: target 1 card that mentions "Light and Darkness Ritual" in the GYs / face-up banishment (1st of 3 targets)',
  skullTargets: 'Skull Archfiend of Chaos: target 2 other cards in the GYs / face-up banishment',
  ladrRitual: 'Light and Darkness Ritual: Ritual Summon which monster?',
  ladrTributes: 'Light and Darkness Ritual: choose the Tributes (hand/field) and/or GY monsters to banish (total Levels 8 or more)',
  skullCost: 'Skull Archfiend of Chaos: send 1 Ritual Spell from your hand or Deck to the GY (cost)',
  skullAdd: 'Skull Archfiend of Chaos: add 1 Ritual Monster named on that Ritual Spell from your Deck',
  celticDraw: 'Celtic Mystic: you revealed a card that mentions "Light and Darkness Ritual". Draw 3, then discard 2?',
  celticDiscard: 'Celtic Mystic: discard 2 cards',
  celticSummon: 'Celtic Mystic: Special Summon 1 Ritual Monster that mentions "Light and Darkness Ritual" from your hand',
  soulsDrawCost: "Magicians' Souls: send up to 2 Spells/Traps from your hand and/or field to the GY (cost)",
  soulsCost: "Magicians' Souls: send 1 Level 6 or higher Spellcaster monster from your Deck to the GY (cost)",
  soulsMode: "Magicians' Souls: activate 1 of these effects",
  soulsDM: "Magicians' Souls: you can Special Summon 1 \"Dark Magician\" or \"Dark Magician Girl\" from your GY",
  diabellCost: 'Diabellstar the Black Witch: send 1 card from your hand or field to the GY (cost)',
  diabellSet: 'Diabellstar the Black Witch: Set 1 "Sinful Spoils" Spell/Trap from your Deck',
  diabellReviveSend: 'Diabellstar the Black Witch: send 1 card from your hand or field to the GY',
  ladrRecycle: 'Light and Darkness Ritual: add 1 card that mentions "Light and Darkness Ritual" from your GY (together with this card)',
  hallowedReveal: 'The Hallowed Azamina: reveal 1 "Azamina" Fusion Monster in your Extra Deck',
  hallowedSend: 'The Hallowed Azamina: send "Sinful Spoils" card(s) from your hand and/or field to the GY',
  hallowedTarget: 'The Hallowed Azamina: target 1 "Azamina" monster you control or in your GY (shuffle it into the Deck)',
  deceptionTribute: 'Deception of the Sinful Spoils: Tribute 1 monster from your hand or field (cost)',
  deceptionAdd: 'Deception of the Sinful Spoils: add 1 "Azamina" card from your Deck',
  wantedAdd: 'WANTED: Seeker of Sinful Spoils: add 1 "Diabellstar" monster from your Deck or GY',
  wantedTarget: 'WANTED: Seeker of Sinful Spoils: target 1 "Sinful Spoils" Spell/Trap in your GY or banishment',
  raggedReveal: 'Ragged Records of Rites: reveal 1 Ritual Spell from your hand or Deck',
  raggedAdd: 'Ragged Records of Rites: add 1 monster that mentions the revealed Ritual Spell from your Deck',
  fvMode: 'The Fallen & The Virtuous: activate 1 of these effects',
  fvCost: 'The Fallen & The Virtuous: send 1 monster that mentions "Fallen of Albaz" from your Extra Deck to the GY (cost)',
  fvTarget: 'The Fallen & The Virtuous: target 1 face-up card on the field (destroy it)',
  fvRevive: 'The Fallen & The Virtuous: target 1 monster in either GY (Special Summon it to your field)',
  msAdd: 'Mind Shuffle: add 1 monster that mentions "Light and Darkness Ritual" from your Deck',
  msDiscard: 'Mind Shuffle: discard 1 card',
  msReturn: 'Mind Shuffle: return 1 Level 7 or higher monster you control to the hand (cost)',
  msSummon: 'Mind Shuffle: Special Summon 1 monster that mentions "Light and Darkness Ritual" from your hand (different name)',
  dmodCost: 'Dark Magician of Destruction: banish 1 Level 6 or higher DARK Spellcaster monster you control (material)',
  dmodAdd: 'Dark Magician of Destruction: add 1 "Dark Magician" or 1 card that mentions it from your Deck',
  muSearch: 'Azamina Mu Rcielago: add 1 "Azamina" or "Sinful Spoils" card from your Deck',
  muDestroyed: 'Azamina Mu Rcielago: add 1 "Sinful Spoils" Spell from your Deck',
  iliaDestroyed: 'Azamina Ilia Silvia: add 1 "Sinful Spoils" Trap from your Deck',
  albionBranded: 'Albion the Branded Dragon: choose 1 "Branded" Spell/Trap in your Deck',
  albionHow: 'Albion the Branded Dragon: add it to your hand or Set it?',
  ecclesiaSummon: 'Ecclesia and the Dark Dragon: Special Summon 1 "Fallen of Albaz" or 1 Level 4 or lower monster that mentions it',
  ecclesiaTargets: 'Ecclesia and the Dark Dragon: target 1 Level 8 Fusion Monster in your GY/banishment and 1 card on the field',
  firewallTargets: 'Firewall Dragon: target monsters on the field and/or in the GYs (return them to the hand)',
  firewallSummon: 'Firewall Dragon: Special Summon 1 Cyberse monster from your hand',
  accessAtk: 'Accesscode Talker: target 1 Link Monster used as its material',
  accessCost: 'Accesscode Talker: banish 1 Link Monster from your field or GY (cost)',
  accessDestroy: 'Accesscode Talker: destroy 1 card your opponent controls',
  seleneSummon: 'Selene, Queen of the Master Magicians: Special Summon 1 Spellcaster monster from your hand or GY (Defense Position)',
  seleneZone: 'Selene, Queen of the Master Magicians: choose a zone it points to',
  zennaSend: "Zenna's Deceiving Doll Maidens: send 1 monster from your Deck (or Extra Deck) to the GY",
  zennaAdd: "Zenna's Deceiving Doll Maidens: add 1 monster from your GY to your hand",
  charmerTargets: 'Charmer Quartet in Bloom: target 1 monster in your GY (1st of 2)',
  charmerSecond: 'Charmer Quartet in Bloom: target the 2nd monster (same Attribute and different Type, or same Type and different Attribute)',
  dharcTarget: 'Dharc the Dark Charmer, Gloomy: target 1 DARK monster in your opponent\'s GY',
  dharcZone: 'Dharc the Dark Charmer, Gloomy: choose a zone it points to',
  dharcSearch: 'Dharc the Dark Charmer, Gloomy: add 1 DARK monster with 1500 or less DEF from your Deck',
  abaoDiscard: 'A Bao A Qu: discard 1 card (cost)',
  abaoMode: 'A Bao A Qu: activate 1 of these effects',
  abaoDestroy: 'A Bao A Qu: destroy 1 card on the field',
  abaoRevive: 'A Bao A Qu: Special Summon 1 LIGHT or DARK monster from your GY',
  abaoBottom: 'A Bao A Qu: place cards from your hand on the bottom of the Deck',
} as const;

// ---------------------------------------------------------------------------------------------------------------
export const mentionsLadr = (d: CardData): boolean => mentions(d, LADR);
export const isMonsterData = (d: CardData): boolean => d.cardType === 'monster';
export const isRitualSpell = (d: CardData): boolean => d.cardType === 'spell' && d.spellKind === 'ritual';
export const isRitualMonster = (d: CardData): boolean => d.cardType === 'monster' && d.monsterKind === 'ritual';
export const isSinfulSpoils = (d: CardData): boolean => inArchetype(d.name, 'Sinful Spoils');
export const isAzamina = (d: CardData): boolean => inArchetype(d.name, 'Azamina');
/** The Fallen & The Virtuous is "always treated as a Branded card". */
export const isBranded = (d: CardData): boolean => inArchetype(d.name, 'Branded') || d.id === ID.FV;
export const cd = (s: GameState, uid: string): CardData => getCard(s.cards[uid].cardId);

/** "Special Summoned" in a summon event (everything except Normal/Tribute/Flip). */
export function isSpecialKind(kind: string): boolean { return kind !== 'normal' && kind !== 'tribute' && kind !== 'flip'; }

/** Does the player have a Ritual Spell in their GY (Black Chaos's protection)? */
export function ritualSpellInGY(s: GameState, p: PlayerId): boolean {
  return s.players[p].gy.some((u) => isRitualSpell(cd(s, u)));
}

/** Griffoh: "If you Ritual Summon exactly 1 Level 8 Ritual Monster with a card effect that requires use of monsters, this card can be used as the entire Tribute." */
export function griffohLevel(s: GameState, uid: string, ritualUid: string): number {
  const c = s.cards[uid];
  if (c.cardId === ID.GRIFFOH && (c.loc.zone === 'hand' || inMonsterZone(c)) && levelOf(s, ritualUid) === 8) return 8;
  return levelOf(s, uid);
}

/** Place a Spell/Trap face-up on the field without activating it (Black Chaos: "place ... face-up on your field"). */
export function placeFaceUp(ctx: Ctx, uid: string): boolean {
  const s = ctx.s;
  const c = s.cards[uid];
  c.controller = ctx.player;
  placeSpellTrap(s, uid, true);
  log(s, `${getCard(c.cardId).name} is placed face-up on the field (not activated)`);
  return true;
}

/** Was a Spell/Trap Card activated (either player) this turn? (Dark Magician of Destruction's procedure.) */
export function spellActivatedThisTurn(s: GameState): boolean {
  for (let i = s.events.length - 1; i >= 0; i--) {
    const e = s.events[i];
    if (e.t === 'phase' && e.turn !== s.turn) return false;
    if (e.t === 'activate' && e.cardType === 'spell') return true;
  }
  return false;
}

/** The most recent event of `uid` that decides whether it was face-up in the Spell & Trap Zone when it was sent to the GY. */
export function sentFaceUpFromSpellTrapZoneThisTurn(s: GameState, uid: string): boolean {
  const c = s.cards[uid];
  if (!c || c.loc.zone !== 'gy' || c.sentToGYTurn !== s.turn) return false;
  let i = s.events.length - 1;
  for (; i >= 0; i--) { const e = s.events[i]; if (e.t === 'toGY' && e.uid === uid) break; }
  if (i < 0) return false;
  const sent = s.events[i] as Extract<GameEvent, { t: 'toGY' }>;
  if (sent.from !== 'stz') return false;
  for (let j = i - 1; j >= 0; j--) {
    const e = s.events[j];
    if (e.t === 'activate' && e.uid === uid && e.cardActivation) return true;
    if (e.t === 'set' && e.uid === uid) return false;
  }
  return false;
}

export function hasFreeMain(s: GameState, p: PlayerId): boolean { return freeMainZones(s, p).length > 0; }
export function oppFieldUids(s: GameState, p: PlayerId): string[] { return allFieldCards(s, other(p)).map((c) => c.uid); }
export function myMonsterUids(s: GameState, p: PlayerId): string[] { return fieldMonsters(s, p).map((m) => m.uid); }

/**
 * Cards shared with other opponent decks (The Fallen & The Virtuous, Albion, Ecclesia, Ragged Records, Dharc):
 * register them only if no other module did it first (convention agreed in docs/ENGINE_REQUESTS.md). Our ids start with "m1-".
 */
export function claimed(cardId: string): boolean {
  return effectsOf(cardId).some((e) => !e.id.startsWith('m1-')) || continuousOf(cardId).some((d) => !d.id.startsWith('m1-'));
}
