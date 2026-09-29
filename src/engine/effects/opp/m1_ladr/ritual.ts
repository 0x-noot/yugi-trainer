/**
 * M1 — the Light and Darkness Ritual engine: Black Luster Soldier - Soldier of Light and Darkness, Magician of Dark
 * Chaos - Black Chaos, Black Chaos, Griffoh, Skull Archfiend of Chaos, Celtic Mystic, Light and Darkness Ritual,
 * Ragged Records of Rites, Mind Shuffle. Texts: src/cards/cardData.ts (official). Each effect quotes the clause it models.
 */
import { getCard, isExtraDeckCard, mentions } from '../../../../cards';
import { register, setSupport, type EffectDef } from '../../types';
import { targetFrom, opts, listCards, uniqueByCard, addFromDeck, addFromZone, discard, reveal, hasTarget, canAffect, setFromDeck, targetable } from '../../helpers';
import { rememberTarget, sameTarget } from '../../generic/handtraps';
import { registerContinuous, registerSummonCondition, summonForbidden, tributeForbidden, type ContinuousDef } from '../../../continuous';
import { registerProcedure, ritualMaterialPool, runMaterialHooks, subsets, type RitualOptions } from '../../../summon';
import { specialSummon } from '../../../commands';
import {
  log, other, toGY, toHand, toDeck, banish, shuffleDeck, allFieldCards, fieldMonsters, faceUpMonsters, freeMainZones, freeSpellTrapZones,
  isOnField, inMonsterZone, levelOf, hasLevel, currentName, isSpellTrapNow, draw, placeMonster, markSummon, shieldNextDamage,
} from '../../../state';
import type { GameState, PlayerId, ChainLink } from '../../../types';
import {
  ID, E, T, claimed, mentionsLadr, isMonsterData, isRitualSpell, isRitualMonster, cd, isSpecialKind, ritualSpellInGY, griffohLevel, placeFaceUp,
} from './common';

const top = (s: GameState): ChainLink | undefined => s.chain[s.chain.length - 1];
const oppCardUids = (s: GameState, p: PlayerId) => allFieldCards(s, other(p)).map((c) => c.uid);

/** "Unaffected by your opponent's activated effects, unless they target this card" (Black Luster Soldier, Magician of Dark Chaos). */
function unaffectedUnlessTargeted(id: string, cardId: string): ContinuousDef {
  return {
    id, cardId, where: 'monsterZone', label: "Unaffected by your opponent's activated effects, unless they target this card",
    unaffected: (_s, self, t, src) => t.uid === self.uid && src.player !== self.controller && src.activated && !src.targets,
  };
}

// ---------------------------------------------------------------- Black Luster Soldier - Soldier of Light and Darkness
registerContinuous([
  unaffectedUnlessTargeted('m1-bls-unaffected', ID.BLS),
  { id: 'm1-bls-battle', cardId: ID.BLS, where: 'monsterZone', label: 'Cannot be destroyed by battle', cannotBeDestroyed: (_s, self, t, by) => t.uid === self.uid && by === 'battle' },
]);
const bls: EffectDef[] = [
  {
    id: E.blsBanish, cardId: ID.BLS, label: 'Special Summoned: target 1 card your opponent controls; banish it', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['banish'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && isSpecialKind(ev.kind),
    condition: (s, c, p) => hasTarget(s, p, c.uid, oppCardUids(s, p)),
    rule: 'Any Special Summon counts (Ritual Summon, Mind Shuffle\'s swap on your turn). It TARGETS: answer it with an effect that negates it, or accept the banish.',
    activate: (ctx) => { const t = targetFrom(ctx, oppCardUids(ctx.s, ctx.player), T.blsTarget); rememberTarget(ctx, t); ctx.data.target = t; },
    resolve: (ctx) => {
      const t = ctx.data.target as string;
      if (!sameTarget(ctx, t)) { log(ctx.s, 'Black Luster Soldier: the target is gone'); return; }
      if (!canAffect(ctx, t, true)) { log(ctx.s, `${currentName(ctx.s, t)} is unaffected`); return; }
      banish(ctx.s, t, { byPlayer: ctx.player });
    },
  },
  {
    id: E.blsAttack, cardId: ID.BLS, label: "Destroyed an opponent's monster by battle: gain 1500 ATK and make a second attack in a row", kind: 'trigger', from: ['field'], opt: 'hard', tags: [], speed: 1,
    trigger: (ev, c, s) => ev.t === 'battleResult' && (ev.attacker === c.uid || ev.target === c.uid) && ev.destroyed.some((u) => u !== c.uid && s.cards[u]?.owner !== c.controller),
    resolve: (ctx) => {
      const c = ctx.card;
      if (!inMonsterZone(c) || !c.faceUp) return;
      c.permAtkMod = (c.permAtkMod ?? 0) + 1500;
      c.mem = { ...(c.mem ?? {}), extraAttacks: Number(c.mem?.extraAttacks ?? 0) + 1 };
      log(ctx.s, 'Black Luster Soldier gains 1500 ATK and can make a second attack');
    },
  },
];

// ---------------------------------------------------------------- Magician of Dark Chaos - Black Chaos
registerContinuous([
  unaffectedUnlessTargeted('m1-modc-unaffected', ID.MODC),
  {
    id: 'm1-modc-protect', cardId: ID.MODC, where: 'monsterZone', label: "Spells/Traps you control cannot be destroyed, or banished, by your opponent's card effects",
    cannotBeDestroyed: (s, self, t, by, src) => by === 'effect' && !!src && src.player !== self.controller && t.controller === self.controller && isOnField(t) && isSpellTrapNow(s, t.uid),
    cannotBeBanished: (s, self, t, src) => src.player !== self.controller && t.controller === self.controller && isOnField(t) && isSpellTrapNow(s, t.uid),
  },
]);
const modc: EffectDef[] = [
  {
    id: E.modcAdd, cardId: ID.MODC, label: 'Special Summoned: add 1 Spell from your GY to your hand', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['gyToHand'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && isSpecialKind(ev.kind),
    condition: (s, _c, p) => s.players[p].gy.some((u) => cd(s, u).cardType === 'spell'),
    resolve: (ctx) => { addFromZone(ctx, 'gy', (d) => d.cardType === 'spell', T.modcAdd); },
  },
  {
    id: E.modcBanish, cardId: ID.MODC, label: 'Target 1 card your opponent controls; banish it face-down', kind: 'ignition', from: ['field'], opt: 'hard', tags: ['banish'], speed: 1,
    condition: (s, c, p) => hasTarget(s, p, c.uid, oppCardUids(s, p)),
    activate: (ctx) => { const t = targetFrom(ctx, oppCardUids(ctx.s, ctx.player), T.modcTarget); rememberTarget(ctx, t); ctx.data.target = t; },
    resolve: (ctx) => {
      const t = ctx.data.target as string;
      if (!sameTarget(ctx, t)) return;
      if (!canAffect(ctx, t, true)) { log(ctx.s, `${currentName(ctx.s, t)} is unaffected`); return; }
      banish(ctx.s, t, { faceUp: false, byPlayer: ctx.player });
    },
  },
];

// ---------------------------------------------------------------- Light and Darkness Ritual
export function ladrOptions(effectCard: string): RitualOptions {
  return { ritual: (d) => d.id === ID.BLS || d.id === ID.MODC, mode: 'atLeast', tribute: { hand: true, field: true }, gyBanish: true, levelFor: griffohLevel, effectCard };
}
/** Cheap feasibility test (the full enumeration of Tribute sets only runs when the Spell resolves). */
export function ladrCanSummon(s: GameState, p: PlayerId, ladrUid: string): boolean {
  const o = ladrOptions(ladrUid);
  const rituals = uniqueByCard(s, s.players[p].hand.filter((u) => u !== ladrUid && (s.cards[u].cardId === ID.BLS || s.cards[u].cardId === ID.MODC)));
  for (const r of rituals) {
    if (summonForbidden(s, p, s.cards[r].cardId, 'ritual', true)) continue;
    const pool = ritualMaterialPool(s, p, o, r);
    const total = pool.reduce((a, m) => a + griffohLevel(s, m.uid, r), 0);
    if (total >= 8 && (freeMainZones(s, p).length > 0 || pool.some((m) => m.from === 'field'))) return true;
  }
  return false;
}
/**
 * Every legal Tribute set for a Light and Darkness Ritual Summon of `ritualUid` ("equal or exceed": no superfluous
 * material), up to 5 cards, simplest first. Offered as a single choice so any answer is legal.
 */
export function ladrTributeSets(s: GameState, p: PlayerId, ritualUid: string, ladrUid: string): string[][] {
  const pool = ritualMaterialPool(s, p, ladrOptions(ladrUid), ritualUid);
  const target = levelOf(s, ritualUid);
  const lv = (u: string) => griffohLevel(s, u, ritualUid);
  const zoneFree = freeMainZones(s, p).length > 0;
  const out: string[][] = [];
  for (const combo of subsets(pool.map((m) => m.uid), 1, Math.min(5, pool.length))) {
    const total = combo.reduce((a, u) => a + lv(u), 0);
    if (total < target || combo.some((u) => total - lv(u) >= target)) continue;
    if (!zoneFree && !combo.some((u) => inMonsterZone(s.cards[u]))) continue;
    out.push(combo);
    if (out.length >= 300) break;
  }
  const gyCount = (c: string[]) => c.filter((u) => s.cards[u].loc.zone === 'gy').length;
  return out.sort((a, b) => a.length - b.length || gyCount(b) - gyCount(a)).slice(0, 30);
}
/** Ritual Summon by Light and Darkness Ritual (the engine's procedure with Griffoh's Tribute clause and a set-based prompt). */
function ladrRitualSummon(ctx: Parameters<EffectDef['resolve']>[0]): void {
  const s = ctx.s; const p = ctx.player;
  const rituals = uniqueByCard(s, s.players[p].hand.filter((u) => (s.cards[u].cardId === ID.BLS || s.cards[u].cardId === ID.MODC)
    && !summonForbidden(s, p, s.cards[u].cardId, 'ritual', true) && ladrTributeSets(s, p, u, ctx.card.uid).length > 0));
  if (!rituals.length) { log(s, 'Light and Darkness Ritual: no Ritual Monster can be Ritual Summoned now'); return; }
  const r = ctx.choose<string>(T.ladrRitual, opts(s, rituals, () => ({ group: 'hand' })));
  const sets = ladrTributeSets(s, p, r, ctx.card.uid);
  const where = (u: string) => (s.cards[u].loc.zone === 'gy' ? 'GY, banish' : inMonsterZone(s.cards[u]) ? 'field' : 'hand');
  const pick = ctx.choose<string[]>(T.ladrTributes, sets.map((set) => ({ label: set.map((u) => `${cd(s, u).name} [${where(u)}]`).join(' + '), value: set })));
  for (const u of pick) {
    if (s.cards[u].loc.zone === 'gy') banish(s, u, { effectCard: ctx.card.uid, byPlayer: p });
    else toGY(s, u, { byEffect: true, asMaterial: 'ritual', effectCard: ctx.card.uid, byPlayer: p });
  }
  const zone = ctx.chooseZone({ fromExtra: false, needsLink: false });
  const c = s.cards[r];
  c.controller = p;
  c.summonMaterials = pick.map((u) => s.cards[u].cardId);
  placeMonster(s, r, zone, 'attack');
  runMaterialHooks(s, r, c.summonMaterials, 'ritual');
  markSummon(s, r, 'ritual', p, 'hand');
  log(s, `Ritual Summon ${cd(s, r).name}${pick.length === 1 && s.cards[pick[0]].cardId === ID.GRIFFOH ? ' (Griffoh is the entire Tribute)' : ''}`);
}
const ladr: EffectDef[] = [
  {
    id: E.ladrRitual, cardId: ID.LADR, label: 'Ritual Summon "Magician of Dark Chaos - Black Chaos" or "Black Luster Soldier - Soldier of Light and Darkness" from your hand (Tribute from hand/field and/or banish from your GY, total Levels 8 or more)', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['specialSummon', 'ritualSummon'], speed: 1,
    condition: (s, c, p) => ladrCanSummon(s, p, c.uid),
    rule: 'The Ritual Summon happens when the Spell resolves (the Tributes are part of the effect): if the Spell is negated nothing is Tributed. Griffoh alone can be the entire Tribute. Under Mask of Restrict nothing can be Tributed: only monsters banished from the GY can pay (a judge call, RULES_SCOPE §4). The Summoned Ritual Monster is unaffected by your untargeted activated effects (Torrential Tribute, Bottomless Trap Hole): answer it with Primite Drillbeam, Book of Moon or Eldlich.',
    resolve: (ctx) => { ladrRitualSummon(ctx); },
  },
  {
    id: E.ladrRecycle, cardId: ID.LADR, label: 'In the GY: add this card and 1 card that mentions "Light and Darkness Ritual" from your GY to your hand', kind: 'ignition', from: ['gy'], opt: 'hard', tags: ['gyToHand'], speed: 1,
    condition: (s, c, p) => s.players[p].gy.some((u) => u !== c.uid && mentionsLadr(cd(s, u))),
    rule: 'Not a target: both cards are chosen when it resolves. It also takes this Ritual Spell OUT of the GY (Black Chaos loses its protection until a Ritual Spell is back in the GY).',
    resolve: (ctx) => {
      const s = ctx.s;
      if (ctx.card.loc.zone !== 'gy') return;
      const cands = uniqueByCard(s, listCards(s, ctx.player, 'gy', mentionsLadr).filter((u) => u !== ctx.card.uid));
      if (!cands.length) { log(s, 'No other card that mentions "Light and Darkness Ritual" in the GY'); return; }
      const u = ctx.choose<string>(T.ladrRecycle, opts(s, cands));
      toHand(s, ctx.card.uid); toHand(s, u);
      log(s, `Added Light and Darkness Ritual and ${cd(s, u).name} from the GY to the hand`);
    },
  },
];

// ---------------------------------------------------------------- Ragged Records of Rites
function raggedSpells(s: GameState, p: PlayerId, self: string): string[] {
  const deck = s.players[p].deck;
  const spells = [...uniqueByCard(s, s.players[p].hand.filter((u) => u !== self && isRitualSpell(cd(s, u)))), ...uniqueByCard(s, deck.filter((u) => isRitualSpell(cd(s, u))))];
  return spells.filter((u) => deck.some((m) => isMonsterData(cd(s, m)) && mentions(cd(s, m), cd(s, u).name)));
}
function ritualLeftField(ev: Parameters<NonNullable<EffectDef['trigger']>>[0], owner: PlayerId, s: GameState): boolean {
  let uid: string;
  if (ev.t === 'toGY') { if (!ev.fromField || !ev.byEffect || ev.asMaterial) return false; uid = ev.uid; }
  else if (ev.t === 'banished' || ev.t === 'toHand' || ev.t === 'toDeck' || ev.t === 'toExtra') { if (ev.from !== 'mmz' && ev.from !== 'emz') return false; uid = ev.uid; }
  else return false;
  const c = s.cards[uid];
  return !!c && c.owner === owner && isRitualMonster(getCard(c.cardId));
}
const ragged: EffectDef[] = [
  {
    id: E.raggedSearch, cardId: ID.RAGGED, label: 'Reveal 1 Ritual Spell from your hand or Deck; add 1 monster that mentions it from your Deck to your hand', kind: 'spell', from: ['hand', 'set'], opt: 'hard', tags: ['search'], speed: 1,
    condition: (s, c, p) => !s.players[p].flags.noAddFromDeck && raggedSpells(s, p, c.uid).length > 0,
    rule: 'A search (Ash Blossom). It is usually the FIRST card added from the Deck in a turn, so Droll & Lock Bird cannot stop it — Droll only stops the adds after it.',
    resolve: (ctx) => {
      const s = ctx.s;
      const spells = raggedSpells(s, ctx.player, ctx.card.uid);
      if (!spells.length) { log(s, 'Ragged Records of Rites: no Ritual Spell with a matching monster'); return; }
      const r = ctx.choose<string>(T.raggedReveal, opts(s, spells, (u) => ({ group: s.cards[u].loc.zone })));
      reveal(ctx, [r]);
      const name = cd(s, r).name;
      addFromDeck(ctx, (d) => d.cardType === 'monster' && mentions(d, name), T.raggedAdd);
    },
  },
  {
    id: E.raggedReturn, cardId: ID.RAGGED, label: 'A face-up Ritual Monster you control left the field by card effect (and you control no face-up non-Ritual monsters): add this card from your GY to your hand', kind: 'trigger', from: ['gy'], opt: 'hard', tags: ['gyToHand'], speed: 1,
    trigger: (ev, c, s) => ritualLeftField(ev, c.owner, s),
    condition: (s, _c, p) => s.battle?.stage !== 'damage' && !faceUpMonsters(s, p).some((m) => !isRitualMonster(getCard(m.cardId)) || !!m.trapMonster),
    resolve: (ctx) => { if (ctx.card.loc.zone === 'gy') { toHand(ctx.s, ctx.card.uid); log(ctx.s, 'Ragged Records of Rites returns to the hand'); } },
  },
];

// ---------------------------------------------------------------- Black Chaos
const bcCostPool = (s: GameState, p: PlayerId) => [...s.players[p].hand, ...s.players[p].gy].filter((u) => {
  const d = cd(s, u);
  return isRitualMonster(d) && (d.monsterType === 'Spellcaster' || d.monsterType === 'Warrior');
});
const bcPlaceCands = (s: GameState, p: PlayerId) => [...uniqueByCard(s, s.players[p].deck), ...uniqueByCard(s, s.players[p].gy)].filter((u) => {
  const d = cd(s, u);
  return d.cardType === 'trap' && d.trapKind === 'continuous' && mentionsLadr(d);
});
registerProcedure([{
  id: E.bcProc, cardId: ID.BC, label: 'Special Summon from your hand by shuffling 1 Spellcaster or Warrior Ritual Monster from your hand or GY into the Deck', from: ['hand'], kind: 'special', oncePerTurn: true,
  condition: (s, p) => bcCostPool(s, p).length > 0 && freeMainZones(s, p).length > 0,
  perform: (ctx) => {
    const s = ctx.s;
    const pool = bcCostPool(s, ctx.player);
    const u = ctx.choose<string>(T.bcCost, opts(s, pool, (x) => ({ group: s.cards[x].loc.zone })));
    const from = s.cards[u].loc.zone;
    toDeck(s, u); shuffleDeck(s, ctx.player);
    log(s, `Shuffled ${cd(s, u).name} from the ${from === 'gy' ? 'GY' : 'hand'} into the Deck (cost of Black Chaos)`);
    return {};
  },
}]);
registerSummonCondition(ID.BC, (_s, _p, _id, _kind, byEffect) => (byEffect ? 'Black Chaos must be Special Summoned from the hand by its own procedure' : null));
registerContinuous([{
  id: 'm1-black-chaos-unaffected', cardId: ID.BC, where: 'monsterZone', label: "While you have a Ritual Spell in your GY: unaffected by your opponent's activated effects (targeting or not)",
  active: (s, self) => ritualSpellInGY(s, self.controller),
  unaffected: (_s, self, t, src) => t.uid === self.uid && src.player !== self.controller && src.activated,
}]);
const blackChaos: EffectDef[] = [
  {
    id: E.bcPlace, cardId: ID.BC, label: 'Discard this card: place 1 Continuous Trap that mentions "Light and Darkness Ritual" from your Deck or GY face-up on your field', kind: 'ignition', from: ['hand'], opt: 'none', tags: [], speed: 1,
    condition: (s, _c, p) => freeSpellTrapZones(s, p) > 0 && bcPlaceCands(s, p).length > 0,
    rule: 'Placing Mind Shuffle face-up is NOT an activation: nothing that answers a Trap Card activation can answer it. Its effects are still activations once it is on the field.',
    activate: (ctx) => { toGY(ctx.s, ctx.card.uid, { byPlayer: ctx.player }); log(ctx.s, 'Black Chaos is discarded (cost)'); },
    resolve: (ctx) => {
      const s = ctx.s;
      if (freeSpellTrapZones(s, ctx.player) === 0) { log(s, 'No free Spell & Trap Zone'); return; }
      const cands = bcPlaceCands(s, ctx.player);
      if (!cands.length) return;
      const u = ctx.choose<string>(T.bcPlace, opts(s, cands, (x) => ({ group: s.cards[x].loc.zone })));
      placeFaceUp(ctx, u);
    },
  },
  {
    id: E.bcBanish, cardId: ID.BC, label: 'Once per turn, Main Phase: banish 2 cards your opponent controls', kind: 'ignition', from: ['field'], opt: 'soft', tags: ['banish'], speed: 1,
    condition: (s, _c, p) => allFieldCards(s, other(p)).length >= 2,
    rule: 'Does not target: it goes through "cannot be targeted" and hits face-down cards. "Cannot be destroyed" (Eldlich, Primite Roar\'s battle protection) does not stop a banish.',
    resolve: (ctx) => {
      const cands = oppCardUids(ctx.s, ctx.player).filter((u) => canAffect(ctx, u));
      if (!cands.length) return;
      const n = Math.min(2, cands.length);
      const picks = ctx.chooseMany<string>(T.bcBanish, opts(ctx.s, cands), n, n);
      for (const u of picks) banish(ctx.s, u, { byPlayer: ctx.player });
    },
  },
];

// ---------------------------------------------------------------- Griffoh
const griffohSetFilter = (d: ReturnType<typeof getCard>) => ((d.cardType === 'spell' && d.spellKind === 'quick-play') || d.cardType === 'trap') && mentionsLadr(d);
const griffoh: EffectDef = {
  id: E.griffoh, cardId: ID.GRIFFOH, label: 'Quick Effect: discard this card, then Set 1 Quick-Play Spell/Trap that mentions "Light and Darkness Ritual" from your Deck (it can be activated this turn), or make the next damage you take this turn 0', kind: 'quick', from: ['hand'], opt: 'hard', tags: (ctx) => (ctx.data.mode === 'set' ? ['setFromDeck'] : []), speed: 2,
  rule: 'Setting Mind Shuffle is not adding it: Ash Blossom and Droll & Lock Bird cannot stop it. Discarding Griffoh is the cost. In the hand or on the field Griffoh can also be the ENTIRE Tribute for a Level 8 Ritual Summon (Light and Darkness Ritual).',
  activate: (ctx) => {
    const s = ctx.s;
    toGY(s, ctx.card.uid, { byPlayer: ctx.player });
    log(s, 'Griffoh is discarded (cost)');
    const modes: { label: string; value: string }[] = [];
    if (freeSpellTrapZones(s, ctx.player) > 0 && listCards(s, ctx.player, 'deck', griffohSetFilter).length) modes.push({ label: 'Set 1 Quick-Play Spell or Trap that mentions "Light and Darkness Ritual" from your Deck (it can be activated this turn)', value: 'set' });
    modes.push({ label: 'The next battle or effect damage you take this turn becomes 0', value: 'damage' });
    ctx.data.mode = ctx.choose<string>(T.griffohMode, modes);
  },
  resolve: (ctx) => {
    if (ctx.data.mode === 'set') { setFromDeck(ctx, griffohSetFilter, T.griffohSet, { canActivateThisTurn: true }); return; }
    shieldNextDamage(ctx.s, ctx.player);
    log(ctx.s, 'Griffoh: the next battle or effect damage you take this turn becomes 0');
  },
};

// ---------------------------------------------------------------- Skull Archfiend of Chaos
const skullPool = (s: GameState, self: string) => [0, 1].flatMap((p) => [...s.players[p as PlayerId].gy, ...s.players[p as PlayerId].banished.filter((u) => s.cards[u].faceUp)]).filter((u) => u !== self);
const skullSpells = (s: GameState, p: PlayerId) => {
  const deck = s.players[p].deck;
  const named = (spell: string) => (getCard(s.cards[spell].cardId).mentions ?? []);
  const ok = (u: string) => isRitualSpell(cd(s, u)) && deck.some((m) => isRitualMonster(cd(s, m)) && named(u).includes(cd(s, m).name));
  return [...uniqueByCard(s, s.players[p].hand.filter(ok)), ...uniqueByCard(s, deck.filter(ok))];
};
const skull: EffectDef[] = [
  {
    id: E.skullRevive, cardId: ID.SKULL, label: 'Hand or GY: target 3 other cards in the GYs/face-up banishment (including 1 that mentions "Light and Darkness Ritual"); place them on the bottom of the Deck, and if you do, Special Summon this card', kind: 'ignition', from: ['hand', 'gy'], opt: 'hard',
    tags: (ctx) => (ctx.link?.fromZone === 'gy' ? ['specialSummon', 'ssFromGY', 'gyToHand'] : ['specialSummon', 'gyToHand']), speed: 1,
    condition: (s, c, p) => {
      if (freeMainZones(s, p).length === 0) return false;
      const pool = targetable({ s, player: p, card: c }, skullPool(s, c.uid));
      return pool.length >= 3 && pool.some((u) => mentionsLadr(cd(s, u)));
    },
    activate: (ctx) => {
      const s = ctx.s;
      const pool = targetable(ctx, skullPool(s, ctx.card.uid));
      const group = (u: string) => ({ group: `${s.cards[u].owner === ctx.player ? 'your' : "opponent's"} ${s.cards[u].loc.zone === 'gy' ? 'GY' : 'banishment'}` });
      const first = ctx.choose<string>(T.skullMention, opts(s, pool.filter((u) => mentionsLadr(cd(s, u))), group));
      const rest = ctx.chooseMany<string>(T.skullTargets, opts(s, pool.filter((u) => u !== first), group), 2, 2);
      const picks = [first, ...rest];
      ctx.link!.targets.push(...picks);
      for (const u of picks) ctx.data[`zone:${u}`] = s.cards[u].loc.zone;
    },
    resolve: (ctx) => {
      const s = ctx.s;
      let placed = 0;
      for (const u of ctx.link!.targets) {
        const c = s.cards[u];
        if (!c || c.loc.zone !== ctx.data[`zone:${u}`]) continue;
        toDeck(s, u, false); placed++;
      }
      log(s, `Skull Archfiend of Chaos placed ${placed} card(s) on the bottom of the Deck`);
      if (!placed) return;
      const z = ctx.card.loc.zone;
      if (z !== 'hand' && z !== 'gy') return;
      specialSummon(ctx, ctx.card.uid, {});
    },
  },
  {
    id: E.skullSearch, cardId: ID.SKULL, label: 'Sent to the GY: send 1 Ritual Spell from your hand or Deck to the GY (cost); add 1 Ritual Monster named on it from your Deck', kind: 'trigger', from: ['gy'], opt: 'hard', tags: ['search'], speed: 1,
    trigger: (ev, c) => ev.t === 'toGY' && ev.uid === c.uid,
    condition: (s, _c, p) => skullSpells(s, p).length > 0,
    rule: 'Sending the Ritual Spell is the COST: if Ash Blossom negates the add, Light and Darkness Ritual still lands in the GY (Black Chaos\'s protection, the Ritual Spell\'s GY effect).',
    activate: (ctx) => {
      const s = ctx.s;
      const cands = skullSpells(s, ctx.player);
      const u = ctx.choose<string>(T.skullCost, opts(s, cands, (x) => ({ group: s.cards[x].loc.zone })));
      const from = s.cards[u].loc.zone;
      ctx.data.names = getCard(s.cards[u].cardId).mentions ?? [];
      toGY(s, u, { byPlayer: ctx.player });
      log(s, `Sent ${cd(s, u).name} from the ${from === 'deck' ? 'Deck' : 'hand'} to the GY (cost)`);
    },
    resolve: (ctx) => {
      const names = (ctx.data.names as string[]) ?? [];
      addFromDeck(ctx, (d) => isRitualMonster(d) && names.includes(d.name), T.skullAdd);
    },
  },
];

// ---------------------------------------------------------------- Celtic Mystic
const celticLimit = (where: ContinuousDef['where']): ContinuousDef => ({
  id: `m1-celtic-ed-limit-${where}`, cardId: ID.CELTIC, where, faceDownToo: true, unnegatable: true,
  label: 'After drawing with Celtic Mystic: only 1 Special Summon from the Extra Deck for the rest of this turn',
  forbidSummon: (s, self, player, cardId) => {
    if (self.owner !== player || s.players[player].flags.turnMem.celticEdLimit !== s.turn) return null;
    if (!isExtraDeckCard(getCard(cardId))) return null;
    return (s.players[player].flags.extraDeckSummonsByTurn[s.turn] ?? 0) >= 1 ? 'Celtic Mystic: you can only Special Summon once from the Extra Deck this turn' : null;
  },
});
registerContinuous([celticLimit('field'), celticLimit('hand'), celticLimit('gy'), celticLimit('banished')]);
const celticRituals = (s: GameState, p: PlayerId) => s.players[p].hand.filter((u) => { const d = cd(s, u); return isRitualMonster(d) && mentionsLadr(d); });
const celtic: EffectDef[] = [
  {
    id: E.celticDraw, cardId: ID.CELTIC, label: 'Normal/Special Summoned: reveal your hand; if it has a card that mentions "Light and Darkness Ritual", draw 3 then discard 2 (then only 1 Special Summon from the Extra Deck this turn)', kind: 'trigger', from: ['field'], opt: 'hard', tags: ['draw'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind !== 'flip',
    resolve: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      const hand = s.players[p].hand.slice();
      if (!hand.length) return;
      reveal(ctx, hand);
      if (!hand.some((u) => mentionsLadr(cd(s, u)))) { log(s, 'Celtic Mystic: no card that mentions "Light and Darkness Ritual" was revealed'); return; }
      if (s.players[p].flags.noEffectDraw) return;
      const go = ctx.choose<boolean>(T.celticDraw, [{ label: 'Draw 3, then discard 2', value: true }, { label: 'Do not draw', value: false }]);
      if (!go) return;
      draw(s, p, 3);
      s.players[p].flags.turnMem.celticEdLimit = s.turn;
      const h = s.players[p].hand.slice();
      const n = Math.min(2, h.length);
      if (!n) return;
      const picks = ctx.chooseMany<string>(T.celticDiscard, opts(s, h), n, n);
      for (const u of picks) toGY(s, u, { byEffect: true, byPlayer: p });
      log(s, `Celtic Mystic: discarded ${picks.map((u) => cd(s, u).name).join(', ')}`);
    },
  },
  {
    id: E.celticTribute, cardId: ID.CELTIC, label: 'Tribute this card: Special Summon 1 Ritual Monster that mentions "Light and Darkness Ritual" from your hand', kind: 'ignition', from: ['field'], opt: 'hard', tags: ['specialSummon'], speed: 1,
    condition: (s, _c, p) => celticRituals(s, p).length > 0 && !tributeForbidden(s, p),
    activate: (ctx) => { toGY(ctx.s, ctx.card.uid, { asMaterial: 'tribute', byPlayer: ctx.player }); },
    resolve: (ctx) => {
      const s = ctx.s;
      const cands = uniqueByCard(s, celticRituals(s, ctx.player));
      if (!cands.length || !freeMainZones(s, ctx.player).length) return;
      const u = ctx.choose<string>(T.celticSummon, opts(s, cands));
      specialSummon(ctx, u, {});
    },
  },
];

// ---------------------------------------------------------------- Mind Shuffle
/** "You cannot activate these effects of "Mind Shuffle" in the same Chain." */
const msEffectInChain = (s: GameState) => s.chain.some((l) => l.cardId === ID.MS && !l.cardActivation);
const msAddable = (s: GameState, p: PlayerId) => s.players[p].deck.some((u) => { const d = cd(s, u); return d.cardType === 'monster' && mentionsLadr(d); });
/** Level 7+ monsters that can be returned for a swap (a partner with a different name must be in the hand, and a zone must be free after the return). */
export function msReturnable(s: GameState, p: PlayerId): string[] {
  const handMentions = s.players[p].hand.filter((u) => { const d = cd(s, u); return d.cardType === 'monster' && mentionsLadr(d); });
  return fieldMonsters(s, p).filter((m) => {
    if (!hasLevel(s, m.uid) || levelOf(s, m.uid) < 7) return false;
    const nm = currentName(s, m.uid);
    if (!handMentions.some((u) => cd(s, u).name !== nm)) return false;
    return m.loc.zone === 'mmz' || freeMainZones(s, p).length > 0;
  }).map((m) => m.uid);
}
const mindShuffle: EffectDef[] = [
  {
    id: E.msActivate, cardId: ID.MS, label: 'Activate (Continuous Trap)', kind: 'trap', from: ['set'], opt: 'none', tags: [], speed: 2,
    rule: 'Activating the Set card is a Trap Card activation (Mystical Space Typhoon / Paleozoic Olenoides can destroy it in response). Its two effects are separate activations of a face-up Trap afterwards.',
    resolve: (ctx) => { log(ctx.s, 'Mind Shuffle is face-up'); },
  },
  {
    id: E.msSearch, cardId: ID.MS, label: 'Add 1 monster that mentions "Light and Darkness Ritual" from your Deck to your hand, then discard 1 card', kind: 'quick', from: ['field'], opt: 'hard', tags: ['search'], speed: 2,
    condition: (s, c, p) => c.loc.zone === 'stz' && !msEffectInChain(s) && !s.chain.some((l) => l.uid === c.uid) && !s.players[p].flags.noAddFromDeck && msAddable(s, p),
    rule: 'An effect of a face-up Continuous Trap: Ash Blossom negates it (not a card activation). Destroying Mind Shuffle in response does not stop the search. Once per turn, on EITHER player\'s turn.',
    resolve: (ctx) => {
      const u = addFromDeck(ctx, (d) => d.cardType === 'monster' && mentionsLadr(d), T.msAdd);
      if (!u) return;
      if (ctx.s.players[ctx.player].hand.length) discard(ctx, 1, true, () => true, T.msDiscard);
    },
  },
  {
    id: E.msSwap, cardId: ID.MS, label: 'When your opponent activates a card or effect: return 1 Level 7+ monster you control to the hand; Special Summon 1 monster that mentions "Light and Darkness Ritual" with a different name from your hand (ignoring its Summoning conditions)', kind: 'quick', from: ['field'], opt: 'none', tags: ['specialSummon'], speed: 2,
    condition: (s, c, p) => {
      const l = top(s);
      if (!l || l.controller === p || c.loc.zone !== 'stz') return false;
      if (msEffectInChain(s) || s.chain.some((x) => x.uid === c.uid)) return false;
      return msReturnable(s, p).length > 0;
    },
    rule: 'Returning the monster is the cost: it dodges a removal aimed at it, then the Summoned Black Luster Soldier banishes 1 of your cards. The Black Luster Soldier it Summons arrives before your removal resolves: against a wipe (Torrential Tribute, Dark Ruler No More) the swap saves nothing.',
    activate: (ctx) => {
      const s = ctx.s;
      const cands = msReturnable(s, ctx.player);
      const u = ctx.choose<string>(T.msReturn, opts(s, cands));
      ctx.data.returnedName = currentName(s, u);
      toHand(s, u);
      log(s, `${ctx.data.returnedName} is returned to the hand (cost)`);
    },
    resolve: (ctx) => {
      const s = ctx.s;
      const nm = ctx.data.returnedName as string;
      const cands = uniqueByCard(s, s.players[ctx.player].hand.filter((u) => { const d = cd(s, u); return d.cardType === 'monster' && mentionsLadr(d) && d.name !== nm; }));
      if (!cands.length || !freeMainZones(s, ctx.player).length) { log(s, 'Mind Shuffle: nothing to Special Summon'); return; }
      const u = ctx.choose<string>(T.msSummon, opts(s, cands));
      specialSummon(ctx, u, { ignoreConditions: true });
    },
  },
];

register([...bls, ...modc, ...ladr, ...blackChaos, griffoh, ...skull, ...celtic, ...mindShuffle]);
const raggedMine = !claimed(ID.RAGGED);
if (raggedMine) register(ragged);

setSupport(ID.BLS, 'full', 'Unaffected by your non-targeting activated effects, battle-indestructible, banish on Special Summon, +1500 ATK and a second attack after destroying a monster by battle (modelled as 1 extra attack this turn).');
setSupport(ID.MODC, 'full', 'Unaffected clause, Spell add, face-down banish, and its Spell/Trap protection (not destroyed or banished by your opponent\'s card effects).');
setSupport(ID.BC, 'full', 'Own-procedure Special Summon (an inherent Summon: Bottomless Trap Hole / Torrential Tribute answer it once it succeeds, if no Ritual Spell is in its controller\'s GY yet), "place" Mind Shuffle (not an activation), unaffected while a Ritual Spell is in its controller\'s GY, non-targeting banish of 2.');
setSupport(ID.GRIFFOH, 'full', 'Set mode, the one-shot damage shield (the next battle or effect damage this turn becomes 0) and the Ritual Tribute substitute (Light and Darkness Ritual).');
setSupport(ID.SKULL, 'full');
setSupport(ID.CELTIC, 'partial', 'Both effects implemented; the "only 1 Special Summon from the Extra Deck" restriction is tracked while Celtic Mystic is in the hand, field, GY or face-up banishment (not if it was shuffled into the Deck).');
setSupport(ID.LADR, 'full', 'Ritual Summon (Tributes from hand/field and/or GY banish; Griffoh as the entire Tribute) and the GY recursion.');
if (raggedMine) setSupport(ID.RAGGED, 'full');
setSupport(ID.MS, 'full', 'Search (either turn) and swap ("When your opponent activates a card or effect"); both effects cannot be activated in the same Chain.');
