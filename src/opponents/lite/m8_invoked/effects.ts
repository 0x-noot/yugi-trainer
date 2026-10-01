/**
 * M8 Invoked — Lite card effects (see ../common.ts for the Lite contract).
 * Implemented: Aleister the Invoker (Invocation search), Aleister the Reminiscent (hand Summon + search), Aiwass (search
 * + extra Normal Summon; GY revive + Fusion), Virakam (hand Summon + Set a Spell), Crowley, Invocation, Invocation -
 * "Sword", Sacred Spirit Sword Aiwass, Magical Meltdown (search; its Fusion activations cannot be negated), Invoked Sorath (revive + GY Fusion), Baybarron
 * (search), Mechaba (negate + banish), Augoeides (destroy), Aleister the Invoker of Madness (name + search). Fusion
 * bodies: Oceanus, Elysium, Caliga, Raidjin.
 * Not simulated: Meltdown's "no activations when a monster is Fusion Summoned this way", Elysium/Oceanus/Baybarron GY effects,
 * Virakam's negate, Sorcerer of the Swamp, Artemis, Endymion, Gamma Summon.
 */
import { getCard, inArchetype } from '../../../cards';
import type { CardData } from '../../../cards/types';
import { addFromDeck, targetFrom, setFromDeck } from '../../../engine/effects/helpers';
import { specialSummon, negateLink } from '../../../engine/commands';
import { log, other, toGY, toDeck, toHand, shuffleDeck, isOnField, inMonsterZone, freeMainZones, levelOf, banish, raceOf, attributeOf } from '../../../engine/state';
import type { GameState, PlayerId } from '../../../engine/types';
import type { Ctx } from '../../../engine/effects/types';
import { liteCard, inZone, optsOf, cd, top, fusionPlans, chooseAndFuse, monstersOf, faceUpOf, destroyWith, banishWith, type FusionPlan } from '../common';
import { assign, attrIs, kindIs, any, nameHas } from '../shared';

export const M8 = {
  INVOKER: 'aleister-the-invoker', REMINISCENT: 'aleister-the-reminiscent', AIWASS: 'aiwass-divine-spirit-of-the-law', VIRAKAM: 'virakam-the-divine-spirit-of-artifice',
  CROWLEY: 'crowley-the-gifted-magistus', SWAMP: 'sorcerer-of-the-swamp', INVOCATION: 'invocation', SWORD: 'invocation-sword', SACRED: 'sacred-spirit-sword-aiwass',
  MELTDOWN: 'magical-meltdown', SUPER: 'super-polymerization', AEON: 'hyperinvoked-aeon', SORATH: 'invoked-sorath', BAYBARRON: 'invoked-baybarron', OCEANUS: 'invoked-oceanus',
  ELYSIUM: 'invoked-elysium', AUGOEIDES: 'invoked-augoeides', MECHABA: 'invoked-mechaba', CALIGA: 'invoked-caliga', RAIDJIN: 'invoked-raidjin', MADNESS: 'aleister-the-invoker-of-madness',
  SPLK: 'sp-little-knight',
} as const;
export const T8 = {
  invoker: 'Aleister the Invoker: add "Invocation"?',
  remTarget: 'Aleister the Reminiscent: target which Spellcaster or Fusion Monster?',
  remCost: 'Aleister the Reminiscent: banish which "Invoked" monster from your Extra Deck (cost)?',
  remAdd: 'Aleister the Reminiscent: add which "Invocation" card?',
  aiwassAdd: 'Aiwass: add which "Aleister" monster?',
  aiwassFuse: 'Aiwass: Fusion Summon 1 "Invoked" monster (hand/field)?',
  virakamSet: 'Virakam: Set which "Invocation" card?',
  invocation: 'Invocation: Fusion Summon',
  sword: 'Invocation - "Sword": Fusion Summon',
  swordGy: 'Invocation - "Sword" (GY): add which card from your GY?',
  sacredSS: 'Sacred Spirit Sword Aiwass: Special Summon Aiwass from your Deck or GY',
  sacredSend: 'Sacred Spirit Sword Aiwass: send or banish which "Aleister" monster?',
  sacredHow: 'Sacred Spirit Sword Aiwass: send it to the GY or banish it?',
  meltdown: 'Magical Meltdown: add "Aleister the Invoker"?',
  sorathRevive: 'Invoked Sorath: Special Summon which Level 6 or lower monster from a GY?',
  sorathFuse: 'Invoked Sorath (GY): Fusion Summon an "Invoked" monster',
  baybarron: 'Invoked Baybarron: add which card?',
  baybarronBanish: 'Invoked Baybarron: banish 1 monster from either GY?',
  mechabaCost: 'Invoked Mechaba: send which card from your hand (same type, cost)?',
  augoeides: 'Invoked Augoeides: destroy which monster?',
  madness: 'Aleister the Invoker of Madness: discard 1 card to add "Invocation"?',
  crowleyFuse: 'Crowley: Fusion Summon a "Magistus" or "Invoked" monster?',
};

const isAleisterName = (s: GameState, u: string) => { const c = s.cards[u]; const d = getCard(c.cardId); return d.name.includes('Aleister') || (c.cardId === M8.CROWLEY && inMonsterZone(c) && c.faceUp); };
const isInvoker = (s: GameState, u: string) => { const c = s.cards[u]; return c.cardId === M8.INVOKER || (c.cardId === M8.MADNESS && (isOnField(c) || c.loc.zone === 'gy')) || (c.cardId === M8.CROWLEY && inMonsterZone(c) && c.faceUp); };
const isInvokedD = (d: CardData) => inArchetype(d.name, 'Invoked') || d.id === M8.AEON;
const invocationD = (d: CardData) => d.cardType === 'spell' && (d.name.startsWith('Invocation') || !!d.mentions?.includes('Invocation'));
const aleisterMonD = (d: CardData) => d.cardType === 'monster' && d.name.includes('Aleister') && d.monsterKind !== 'link';
const spellcasterOrFusionOnField = (s: GameState) => [...faceUpOf(s, 0), ...faceUpOf(s, 1)].filter((u) => raceOf(s, u) === 'Spellcaster' || kindIs('fusion')(s, u));
const mode = (s: GameState) => (u: string): 'send' | 'banish' => { const z = s.cards[u].loc.zone; return z === 'hand' || z === 'banished' ? 'send' : 'banish'; };

// ---------------------------------------------------------------------------------------------- Fusion requirements
const aleisterPlus = (p2: (s: GameState, u: string) => boolean) => (s: GameState, u: string[]) => assign(s, u, [isAleisterName, p2]);
const invokerPlus = (p2: (s: GameState, u: string) => boolean) => (s: GameState, u: string[]) => assign(s, u, [isInvoker, p2]);
const fromExtraMon = (s: GameState, u: string) => { const c = s.cards[u]; return inMonsterZone(c) ? !!c.fromExtra : ['fusion', 'synchro', 'xyz', 'link'].includes(getCard(c.cardId).monsterKind ?? ''); };

// ---------------------------------------------------------------------------------------------- Main Deck monsters
liteCard({ cardId: M8.INVOKER, note: 'Normal Summoned: add "Invocation". Its hand Quick Effect (+1000 ATK) is not simulated.', effects: [{
  id: 'm8-invoker-search', cardId: M8.INVOKER, label: 'Normal Summoned or flipped face-up: add 1 "Invocation" from your Deck', kind: 'trigger', from: ['field'], opt: 'none', tags: ['search'], speed: 1,
  trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && (ev.kind === 'normal' || ev.kind === 'flip'),
  condition: (s, _c, p) => inZone(s, p, 'deck', (d) => d.id === M8.INVOCATION).length > 0,
  resolve: (ctx) => { addFromDeck(ctx, (d) => d.id === M8.INVOCATION, T8.invoker); },
}] });
const remAddPool = (s: GameState, p: PlayerId) => inZone(s, p, 'deck', invocationD, true);
liteCard({ cardId: M8.REMINISCENT, note: 'Hand Summon (target a Spellcaster/Fusion: +1000 ATK) and Summon search (banish an "Invoked" from the Extra Deck as cost).', effects: [
  {
    id: 'm8-rem-summon', cardId: M8.REMINISCENT, label: 'Target 1 Spellcaster or Fusion Monster on the field; Special Summon this card from your hand, and if you do, the target gains 1000 ATK', kind: 'ignition', from: ['hand'], opt: 'hard', optKey: 'rem-1',
    tags: ['specialSummon'], speed: 1,
    condition: (s, _c, p) => freeMainZones(s, p).length > 0 && spellcasterOrFusionOnField(s).length > 0,
    activate: (ctx) => { ctx.data.t = targetFrom(ctx, spellcasterOrFusionOnField(ctx.s), T8.remTarget); },
    resolve: (ctx) => { if (ctx.card.loc.zone === 'hand' && specialSummon(ctx, ctx.card.uid, {})) { const t = ctx.data.t as string; const c = ctx.s.cards[t]; if (c && inMonsterZone(c) && c.faceUp) c.atkMod += 1000; } },
  },
  {
    id: 'm8-rem-search', cardId: M8.REMINISCENT, label: 'Normal/Special Summoned or flipped: banish 1 "Invoked" monster from your Extra Deck; add 1 "Invocation", or a Spell that mentions it, from your Deck', kind: 'trigger', from: ['field'], opt: 'hard', optKey: 'rem-2',
    tags: ['search'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid,
    condition: (s, _c, p) => inZone(s, p, 'extra', isInvokedD).length > 0 && remAddPool(s, p).length > 0,
    activate: (ctx) => { const u = ctx.choose<string>(T8.remCost, optsOf(ctx.s, inZone(ctx.s, ctx.player, 'extra', isInvokedD, true))); banish(ctx.s, u, { byPlayer: ctx.player }); },
    resolve: (ctx) => { addFromDeck(ctx, invocationD, T8.remAdd); },
  },
] });
const aiwassFusePlans = (s: GameState, p: PlayerId, max = 12) => fusionPlans(s, p, { pool: [...s.players[p].hand, ...monstersOf(s, p)], filter: isInvokedD, maxPlans: max });
liteCard({ cardId: M8.AIWASS, note: 'Banish itself: add an "Aleister" monster (from the field: an extra Normal Summon). GY: revive when your face-up Fusion Monster is sent to the GY, then you can Fusion Summon an "Invoked".', effects: [
  {
    id: 'm8-aiwass-search', cardId: M8.AIWASS, label: 'Banish this card from your hand or field; add 1 "Aleister" monster from your Deck (from the field: then you can Normal Summon 1 Spellcaster)', kind: 'ignition', from: ['hand', 'field'], opt: 'hard', optKey: 'aiwass-1',
    tags: ['search'], speed: 1,
    condition: (s, _c, p) => inZone(s, p, 'deck', aleisterMonD).length > 0,
    rule: 'Aiwass is banished as the COST: Infinite Impermanence and Effect Veiler have nothing to target. Dominus Purge / Ash on the search stop the combo.',
    activate: (ctx) => { ctx.data.field = inMonsterZone(ctx.card); banish(ctx.s, ctx.card.uid, { byPlayer: ctx.player }); },
    resolve: (ctx) => {
      addFromDeck(ctx, aleisterMonD, T8.aiwassAdd);
      if (ctx.data.field && ctx.s.players[ctx.player].normalSummonUsed) { ctx.s.players[ctx.player].normalSummonUsed = false; log(ctx.s, 'Aiwass: an additional Normal Summon (Spellcaster) is available'); }
    },
  },
  {
    id: 'm8-aiwass-revive', cardId: M8.AIWASS, label: 'A face-up Fusion Monster you control was sent to the GY (not by battle): Special Summon this card from your GY, then you can Fusion Summon 1 "Invoked" monster (hand/field)', kind: 'trigger', from: ['gy'], opt: 'hard', optKey: 'aiwass-2',
    tags: ['specialSummon', 'ssFromGY', 'fusionSummon'], speed: 1,
    trigger: (ev, c, s) => {
      if (ev.t !== 'toGY' || !ev.fromField || ev.player !== c.owner || ev.uid === c.uid) return false;
      if (getCard(s.cards[ev.uid].cardId).monsterKind !== 'fusion') return false;
      const i = s.events.lastIndexOf(ev); const prev = i > 0 ? s.events[i - 1] : undefined;
      return !(prev && prev.t === 'destroy' && prev.uid === ev.uid && prev.by === 'battle');
    },
    condition: (s, _c, p) => freeMainZones(s, p).length > 0,
    resolve: (ctx) => {
      if (ctx.card.loc.zone !== 'gy' || !specialSummon(ctx, ctx.card.uid, {})) return;
      const plans = aiwassFusePlans(ctx.s, ctx.player);
      if (!plans.length) return;
      const pick = ctx.choose<FusionPlan | null>(T8.aiwassFuse, [...plans.map((pl) => ({ label: `${cd(ctx.s, pl.f).name} (${pl.m.map((m) => cd(ctx.s, m).name).join(' + ')})`, value: pl, uid: pl.f })), { label: 'Do not', value: null }]);
      if (pick) chooseAndFuse(ctx, T8.aiwassFuse, [pick], () => 'send');
    },
  },
] });
liteCard({ cardId: M8.VIRAKAM, note: 'Hand Summon (an "Aleister" in your field/GY) + Set an "Invocation" Spell from the Deck. Its Quick negate is not simulated.', effects: [
  {
    id: 'm8-virakam-summon', cardId: M8.VIRAKAM, label: 'You have an "Aleister" monster in your field or GY: Special Summon this card from your hand', kind: 'ignition', from: ['hand'], opt: 'hard', optKey: 'virakam-1',
    tags: ['specialSummon'], speed: 1,
    condition: (s, _c, p) => freeMainZones(s, p).length > 0 && [...monstersOf(s, p), ...s.players[p].gy].some((u) => isAleisterName(s, u)),
    resolve: (ctx) => { if (ctx.card.loc.zone === 'hand') specialSummon(ctx, ctx.card.uid, {}); },
  },
  {
    id: 'm8-virakam-set', cardId: M8.VIRAKAM, label: 'Special Summoned: Set 1 "Invocation", or 1 Spell that mentions it, from your Deck', kind: 'trigger', from: ['field'], opt: 'hard', optKey: 'virakam-2',
    tags: ['setFromDeck'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind !== 'normal' && ev.kind !== 'tribute' && ev.kind !== 'flip',
    condition: (s, _c, p) => inZone(s, p, 'deck', invocationD).length > 0,
    rule: 'A Set, not a search: Ash Blossom and Dominus Purge cannot stop it.',
    resolve: (ctx) => { setFromDeck(ctx, invocationD, T8.virakamSet); },
  },
] });
const crowleyPlans = (s: GameState, p: PlayerId, max = 12) => fusionPlans(s, p, { pool: [...s.players[p].hand, ...monstersOf(s, p)], filter: (d) => isInvokedD(d) || d.name.includes('Magistus'), maxPlans: max });
liteCard({ cardId: M8.CROWLEY, note: 'Special Summons itself when added (not drawn); Summoned: Fusion Summon an "Invoked"/"Magistus" (hand/field). Treated as "Aleister the Invoker" as face-up material.', effects: [
  {
    id: 'm8-crowley-ss', cardId: M8.CROWLEY, label: 'Added to your hand (not by drawing): Special Summon it', kind: 'trigger', from: ['hand'], opt: 'hard', optKey: 'crowley-1', tags: ['specialSummon'], speed: 1,
    trigger: (ev, c) => ev.t === 'toHand' && ev.uid === c.uid,
    condition: (s, _c, p) => freeMainZones(s, p).length > 0,
    resolve: (ctx) => { if (ctx.card.loc.zone === 'hand') specialSummon(ctx, ctx.card.uid, {}); },
  },
  {
    id: 'm8-crowley-fuse', cardId: M8.CROWLEY, label: 'Normal or Special Summoned: Fusion Summon 1 "Magistus" or "Invoked" Fusion Monster using monsters from your hand or field', kind: 'trigger', from: ['field'], opt: 'hard', optKey: 'crowley-2', tags: ['fusionSummon', 'specialSummon'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind !== 'flip',
    condition: (s, _c, p) => crowleyPlans(s, p, 1).length > 0,
    resolve: (ctx) => { chooseAndFuse(ctx, T8.crowleyFuse, crowleyPlans(ctx.s, ctx.player), () => 'send'); },
  },
] });

// ---------------------------------------------------------------------------------------------- Spells
function invocationPlans(s: GameState, p: PlayerId, max = 12): FusionPlan[] {
  const hand = s.players[p].hand.filter((u) => cd(s, u).cardType === 'monster');
  const wide = [...hand, ...monstersOf(s, p), ...s.players[0].gy, ...s.players[1].gy];
  return [...fusionPlans(s, p, { pool: wide, filter: isInvokedD, maxPlans: max }), ...fusionPlans(s, p, { pool: hand, filter: (d) => !isInvokedD(d), maxPlans: max })].slice(0, max);
}
function swordPlans(s: GameState, p: PlayerId, max = 12): FusionPlan[] {
  const banished = [...s.players[0].banished, ...s.players[1].banished].filter((u) => s.cards[u].faceUp && cd(s, u).cardType === 'monster');
  return [...fusionPlans(s, p, { pool: [...monstersOf(s, p), ...banished], filter: isInvokedD, maxPlans: max }), ...fusionPlans(s, p, { pool: monstersOf(s, p), filter: (d) => !isInvokedD(d), maxPlans: max })].slice(0, max);
}
const invokedTargetsBanished = (s: GameState, p: PlayerId) => s.players[p].banished.filter((u) => s.cards[u].faceUp && s.cards[u].cardId === M8.INVOKER);
liteCard({ cardId: M8.INVOCATION, note: 'Fusion from the hand (an "Invoked" can also banish materials from your field / either GY); GY recursion of a banished Aleister the Invoker.', effects: [
  {
    id: 'm8-invocation', cardId: M8.INVOCATION, label: 'Fusion Summon 1 Fusion Monster using monsters from your hand (for an "Invoked": also banish monsters from your field and/or either GY)', kind: 'spell', from: ['hand', 'set'], opt: 'none',
    tags: ['fusionSummon', 'specialSummon'], speed: 1,
    condition: (s, _c, p) => invocationPlans(s, p, 1).length > 0,
    rule: 'Under Magical Meltdown its activation cannot be negated (Verdict / Solemn Warning fail); Dominus Impulse negates the effect either way.',
    resolve: (ctx) => { chooseAndFuse(ctx, T8.invocation, invocationPlans(ctx.s, ctx.player), mode(ctx.s)); },
  },
  {
    id: 'm8-invocation-gy', cardId: M8.INVOCATION, label: 'Target 1 of your banished "Aleister the Invoker"; shuffle this card from your GY into the Deck, and if you do, add that card to your hand', kind: 'ignition', from: ['gy'], opt: 'hard',
    tags: ['gyToHand'], speed: 1,
    condition: (s, _c, p) => invokedTargetsBanished(s, p).length > 0,
    activate: (ctx) => { ctx.data.t = targetFrom(ctx, invokedTargetsBanished(ctx.s, ctx.player), 'Invocation: add which banished "Aleister the Invoker"?'); },
    resolve: (ctx) => { if (ctx.card.loc.zone !== 'gy') return; toDeck(ctx.s, ctx.card.uid); shuffleDeck(ctx.s, ctx.player); const t = ctx.data.t as string; if (ctx.s.cards[t]?.loc.zone === 'banished') toHand(ctx.s, t); },
  },
] });
const swordGyTargets = (s: GameState, p: PlayerId) => inZone(s, p, 'gy', (d) => aleisterMonD(d) || d.id === M8.INVOCATION);
liteCard({ cardId: M8.SWORD, note: 'Quick-Play Fusion with monsters you control (an "Invoked" can also use banished monsters); GY: shuffle itself to add an Aleister/Invocation.', effects: [
  {
    id: 'm8-sword', cardId: M8.SWORD, label: 'Fusion Summon 1 Fusion Monster using monsters you control (for an "Invoked": also return monsters from any banishment to the GY as material)', kind: 'spell', from: ['hand', 'set'], opt: 'none',
    tags: ['fusionSummon', 'specialSummon'], speed: 2,
    condition: (s, _c, p) => swordPlans(s, p, 1).length > 0,
    rule: 'A Quick-Play: the Set "Sword" makes Hyperinvoked Aeon on your turn (banish cards, face-down included).',
    resolve: (ctx) => { chooseAndFuse(ctx, T8.sword, swordPlans(ctx.s, ctx.player), () => 'send'); },
  },
  {
    id: 'm8-sword-gy', cardId: M8.SWORD, label: 'Main Phase, in your GY: target 1 "Aleister" monster or "Invocation" in your GY; shuffle this card into the Deck, and if you do, add that target to your hand', kind: 'ignition', from: ['gy'], opt: 'hard',
    tags: ['gyToHand'], speed: 1,
    condition: (s, _c, p) => swordGyTargets(s, p).length > 0,
    activate: (ctx) => { ctx.data.t = targetFrom(ctx, swordGyTargets(ctx.s, ctx.player), T8.swordGy); },
    resolve: (ctx) => { if (ctx.card.loc.zone !== 'gy') return; toDeck(ctx.s, ctx.card.uid); shuffleDeck(ctx.s, ctx.player); const t = ctx.data.t as string; if (ctx.s.cards[t]?.loc.zone === 'gy') { toHand(ctx.s, t); log(ctx.s, `Added ${cd(ctx.s, t).name} from the GY`); } },
  },
] });
const aiwassSources = (s: GameState, p: PlayerId) => [...inZone(s, p, 'deck', (d) => d.id === M8.AIWASS), ...inZone(s, p, 'gy', (d) => d.id === M8.AIWASS)];
liteCard({ cardId: M8.SACRED, note: 'Modes 1–2 (Special Summon Aiwass from Deck/GY; send or banish an "Aleister" from the Deck). Its attack restriction and Extra Deck mode are not simulated.', effects: [
  {
    id: 'm8-sacred-ss', cardId: M8.SACRED, label: 'Special Summon 1 "Aiwass, Divine Spirit of the Law" from your Deck or GY', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true,
    tags: ['specialSummon', 'ssFromDeck', 'ssFromGY'], speed: 1,
    condition: (s, _c, p) => freeMainZones(s, p).length > 0 && aiwassSources(s, p).length > 0,
    rule: 'It Special Summons from the Deck: Ash Blossom, Dominus Impulse, Solemn Warning and Verdict of Anubis all answer it.',
    resolve: (ctx) => { const u = aiwassSources(ctx.s, ctx.player)[0]; if (u && freeMainZones(ctx.s, ctx.player).length) specialSummon(ctx, u, {}); },
  },
  {
    id: 'm8-sacred-send', cardId: M8.SACRED, label: 'Take 1 "Aleister" monster from your Deck, and either send it to the GY or banish it', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true,
    tags: ['sendDeckToGY'], speed: 1,
    condition: (s, _c, p) => inZone(s, p, 'deck', aleisterMonD).length > 0,
    resolve: (ctx) => {
      const pool = inZone(ctx.s, ctx.player, 'deck', aleisterMonD, true); if (!pool.length) return;
      const u = ctx.choose<string>(T8.sacredSend, optsOf(ctx.s, pool));
      const how = ctx.choose<string>(T8.sacredHow, [{ label: 'Banish it', value: 'banish' }, { label: 'Send it to the GY', value: 'gy' }]);
      if (how === 'banish') banish(ctx.s, u, { byPlayer: ctx.player }); else toGY(ctx.s, u, { byEffect: true, byPlayer: ctx.player });
    },
  },
] });
liteCard({ cardId: M8.MELTDOWN, note: 'Activation search; "the activation of your cards and effects that Fusion Summon cannot be negated" (their effects can still be negated). The "no activations when a monster is Fusion Summoned this way" clause is not simulated.', effects: [{
  id: 'm8-meltdown', cardId: M8.MELTDOWN, label: 'Activate (Field Spell): you can add 1 "Aleister the Invoker" from your Deck', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true,
  tags: ['search'], speed: 1,
  rule: 'While it is face-up, Verdict of Anubis and Solemn Warning cannot negate the activation of their Fusion Summon cards/effects; Dominus Impulse negates the EFFECT (QA 23472).',
  resolve: (ctx) => { addFromDeck(ctx, (d) => d.id === M8.INVOKER, T8.meltdown, true); },
}], continuous: [{
  id: 'm8-meltdown-protect', cardId: M8.MELTDOWN, where: 'fieldZone',
  label: 'The activation of your cards and effects that include an effect that Fusion Summons a Fusion Monster cannot be negated.',
  protectActivation: (_s, self, link) => link.controller === self.controller && link.tags.includes('fusionSummon'),
}] });

// ---------------------------------------------------------------------------------------------- Extra Deck
const sorathTargets = (s: GameState) => [...s.players[0].gy, ...s.players[1].gy].filter((u) => { const d = cd(s, u); return d.cardType === 'monster' && d.level !== undefined && d.level <= 6; });
const sorathGyPlans = (s: GameState, p: PlayerId, self: string, max = 12) => fusionPlans(s, p, { pool: [self, ...monstersOf(s, p), ...s.players[p].gy.filter((u) => u !== self)], filter: isInvokedD, must: self, maxPlans: max });
liteCard({ cardId: M8.SORATH, note: 'Main Phase Quick Effect revive (Level 6 or lower, from either GY, negated, in Defense); GY Fusion of an "Invoked" by banishing itself + materials.',
  fusion: { text: '1 "Aleister" monster + 1 FIRE or WIND monster', min: 2, max: 2, check: aleisterPlus(attrIs('FIRE', 'WIND')) },
  effects: [
    {
      id: 'm8-sorath-revive', cardId: M8.SORATH, label: 'Main Phase (Quick Effect): target 1 Level 6 or lower monster in either GY; Special Summon it to your field in Defense Position, but negate its effects', kind: 'quick', from: ['field'], opt: 'hard', optKey: 'sorath-1',
      tags: ['specialSummon', 'ssFromGY'], speed: 2, phases: ['main1', 'main2'],
      condition: (s, _c, p) => freeMainZones(s, p).length > 0 && sorathTargets(s).length > 0,
      activate: (ctx) => { ctx.data.t = targetFrom(ctx, sorathTargets(ctx.s), T8.sorathRevive); },
      resolve: (ctx) => { const t = ctx.data.t as string; if (ctx.s.cards[t]?.loc.zone === 'gy') specialSummon(ctx, t, { position: 'defense', negate: true }); },
    },
    {
      id: 'm8-sorath-gy', cardId: M8.SORATH, label: 'In your GY: Fusion Summon 1 "Invoked" Fusion Monster by banishing this card and monsters from your field or GY as material', kind: 'ignition', from: ['gy'], opt: 'hard', optKey: 'sorath-2',
      tags: ['fusionSummon', 'specialSummon', 'banishFromGY'], speed: 1,
      condition: (s, c, p) => sorathGyPlans(s, p, c.uid, 1).length > 0,
      resolve: (ctx) => { if (ctx.card.loc.zone === 'gy') chooseAndFuse(ctx, T8.sorathFuse, sorathGyPlans(ctx.s, ctx.player, ctx.card.uid), () => 'banish'); },
    },
  ],
});
const baybarronAdd = (s: GameState, p: PlayerId) => inZone(s, p, 'deck', (d) => d.id === M8.VIRAKAM || d.id === 'gamma-summon', true);
liteCard({ cardId: M8.BAYBARRON, note: 'Special Summoned: add Virakam or Gamma Summon, then banish 1 monster from either GY. Its GY ATK drop is not simulated.',
  fusion: { text: '1 "Aleister" monster + 1 LIGHT or EARTH monster', min: 2, max: 2, check: aleisterPlus(attrIs('LIGHT', 'EARTH')) },
  effects: [{
    id: 'm8-baybarron', cardId: M8.BAYBARRON, label: 'Special Summoned: add 1 "Virakam, the Divine Spirit of Artifice" or "Gamma Summon" from your Deck, then you can banish 1 monster from either GY', kind: 'trigger', from: ['field'], opt: 'hard',
    tags: ['search', 'banishFromGY'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind !== 'normal' && ev.kind !== 'tribute' && ev.kind !== 'flip',
    condition: (s, _c, p) => baybarronAdd(s, p).length > 0,
    resolve: (ctx) => {
      const got = addFromDeck(ctx, (d) => d.id === M8.VIRAKAM || d.id === 'gamma-summon', T8.baybarron);
      if (!got) return;
      const s = ctx.s; const opp = other(ctx.player);
      const pool = s.players[opp].gy.filter((u) => cd(s, u).cardType === 'monster');
      if (!pool.length) return;
      const u = ctx.choose<string | null>(T8.baybarronBanish, [...optsOf(s, pool), { label: 'Do not banish', value: null }]);
      if (u) banishWith(ctx, u);
    },
  }],
});
const mechabaTarget = (s: GameState, p: PlayerId) => { const l = top(s); return l && !l.negated && l.controller !== p && ((l.cardActivation && l.cardType !== 'monster') || l.monsterEffect) ? l : undefined; };
const mechabaCosts = (s: GameState, p: PlayerId, type: string) => s.players[p].hand.filter((u) => cd(s, u).cardType === type);
liteCard({ cardId: M8.MECHABA, note: 'Once per turn: send the same card type from the hand; negate a Spell/Trap Card or monster effect activation and banish it.',
  fusion: { text: '"Aleister the Invoker" + 1 LIGHT monster', min: 2, max: 2, check: invokerPlus(attrIs('LIGHT')) },
  effects: [{
    id: 'm8-mechaba', cardId: M8.MECHABA, label: 'When a Spell/Trap Card or monster effect is activated: send the same type of card from your hand to the GY; negate the activation, and if you do, banish that card', kind: 'quick', from: ['field'], opt: 'soft',
    tags: ['negate', 'banish'], speed: 2,
    condition: (s, _c, p) => { const l = mechabaTarget(s, p); return !!l && mechabaCosts(s, p, l.cardType).length > 0; },
    rule: 'Its cost must match the card type: holding only monsters, it can negate only monster effects.',
    activate: (ctx) => {
      const l = mechabaTarget(ctx.s, ctx.player)!;
      ctx.data.link = l.id; ctx.data.uid = l.uid; ctx.data.entry = l.entryId;
      const u = ctx.choose<string>(T8.mechabaCost, optsOf(ctx.s, mechabaCosts(ctx.s, ctx.player, l.cardType)));
      toGY(ctx.s, u, { byPlayer: ctx.player });
    },
    resolve: (ctx) => {
      const s = ctx.s; const l = s.chain.find((x) => x.id === ctx.data.link);
      if (!l || l.negated) return;
      negateLink(s, l.id, 'Invoked Mechaba', 'activation');
      const u = ctx.data.uid as string; const c = s.cards[u];
      if (c && (isOnField(c) ? c.entryId === ctx.data.entry : c.loc.zone === 'gy' || c.loc.zone === 'hand')) banishWith(ctx, u);
    },
  }],
});
const augoeidesTargets = (s: GameState, p: PlayerId) => monstersOf(s, other(p));
liteCard({ cardId: M8.AUGOEIDES, note: 'Special Summoned (or a monster Special Summoned to your field): destroy 1 of your monsters. Its ATK gain is not simulated.',
  fusion: { text: '"Aleister the Invoker" + 1 Fusion Monster', min: 2, max: 2, check: invokerPlus(kindIs('fusion')) },
  effects: [{
    id: 'm8-augoeides', cardId: M8.AUGOEIDES, label: 'This card, or a monster to your opponent\'s field, is Special Summoned: target 1 monster your opponent controls; destroy it', kind: 'trigger', from: ['field'], opt: 'hard',
    tags: ['destroy'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.kind !== 'normal' && ev.kind !== 'tribute' && ev.kind !== 'flip' && (ev.uid === c.uid || ev.player !== c.controller),
    condition: (s, _c, p) => augoeidesTargets(s, p).length > 0,
    activate: (ctx) => { ctx.data.t = targetFrom(ctx, augoeidesTargets(ctx.s, ctx.player), T8.augoeides); },
    resolve: (ctx) => { const t = ctx.data.t as string; if (ctx.s.cards[t] && inMonsterZone(ctx.s.cards[t])) destroyWith(ctx, t); },
  }],
});
liteCard({ cardId: M8.OCEANUS, note: 'Fusion body (no attack lock, no banish-instead, no GY direct attack).', fusion: { text: '1 "Aleister" monster + 1 DARK or WATER monster', min: 2, max: 2, check: aleisterPlus(attrIs('DARK', 'WATER')) } });
liteCard({ cardId: M8.ELYSIUM, note: 'Fusion body (no Attribute banish).', fusion: { text: '1 "Invoked" monster + 1 monster that was Special Summoned from the Extra Deck', min: 2, max: 2, check: (s, u) => assign(s, u, [(st, x) => isInvokedD(cd(st, x)), fromExtraMon]) } });
liteCard({ cardId: M8.CALIGA, note: 'Fusion body (no activation lock).', fusion: { text: '"Aleister the Invoker" + 1 DARK monster', min: 2, max: 2, check: invokerPlus(attrIs('DARK')) } });
liteCard({ cardId: M8.RAIDJIN, note: 'Fusion body (no position change).', fusion: { text: '"Aleister the Invoker" + 1 WIND monster', min: 2, max: 2, check: invokerPlus(attrIs('WIND')) } });
const madnessOk = (s: GameState, p: PlayerId) => inZone(s, p, 'deck', (d) => d.id === M8.INVOCATION).length > 0 && s.players[p].hand.length > 0;
liteCard({ cardId: M8.MADNESS, note: 'Its name becomes "Aleister the Invoker" on the field/in the GY; when a monster is Fusion Summoned: discard 1, add "Invocation". Its float is not simulated.',
  link: { text: '2 monsters with different Types and different Attributes', min: 2, max: 2, check: (s, u) => raceOf(s, u[0]) !== raceOf(s, u[1]) && attributeOf(s, u[0]) !== attributeOf(s, u[1]) },
  continuous: [
    { id: 'm8-madness-name-f', cardId: M8.MADNESS, where: 'monsterZone', unnegatable: true, nameOf: () => 'Aleister the Invoker' },
    { id: 'm8-madness-name-g', cardId: M8.MADNESS, where: 'gy', unnegatable: true, nameOf: () => 'Aleister the Invoker' },
  ],
  effects: [{
    id: 'm8-madness-search', cardId: M8.MADNESS, label: 'A monster is Fusion Summoned while you control this card: you can discard 1 card, and if you do, add 1 "Invocation" from your Deck', kind: 'trigger', from: ['field'], opt: 'hard',
    tags: ['search'], speed: 1,
    trigger: (ev) => ev.t === 'summon' && ev.kind === 'fusion',
    condition: (s, _c, p) => madnessOk(s, p),
    resolve: (ctx) => {
      const s = ctx.s; const hand = s.players[ctx.player].hand;
      if (!hand.length) return;
      const u = ctx.choose<string | null>(T8.madness, [...optsOf(s, hand), { label: 'Do not', value: null }]);
      if (!u) return;
      toGY(s, u, { byEffect: true, byPlayer: ctx.player });
      addFromDeck(ctx, (d) => d.id === M8.INVOCATION, 'Add "Invocation"');
    },
  }],
});

export const invokedIds = M8;
export const m8Helpers = { invocationPlans, swordPlans, sorathGyPlans, aiwassFusePlans, isInvoker, isAleisterName, levelOf, any, nameHas };
export type { Ctx };
