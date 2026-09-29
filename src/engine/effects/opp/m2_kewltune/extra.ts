/** M2 Kewl Tune — Extra Deck: the Kewl Tune Synchro Tuners, Zalen, and the shared Synchros/Fusion of the list. */
import { getCard, inArchetype } from '../../../../cards';
import { register, setSupport, type EffectDef } from '../../types';
import { registerContinuous, tributeForbidden } from '../../../continuous';
import { registerSynchro } from '../../../summon';
import { registerDelayed } from '../../registry';
import { targetFrom, opts, hasTarget, destroyBy, negateCardEffects, addFromDeck, canAffect, setCard } from '../../helpers';
import { rememberTarget, sameTarget } from '../../generic/handtraps';
import {
  log, other, banish, toHand, toGY, toDeck, toExtraDeck, fieldMonsters, faceUpMonsters, allFieldCards, spellTrapsControlled, data, currentName,
  isTunerNow, inMonsterZone, shuffleDeck, destroy, freeMainZones, freeSpellTrapZones, originalAtk,
} from '../../../state';
import { sourceOf } from '../../../commands';
import type { GameState, PlayerId } from '../../../types';
import {
  B2B, CRACKLE, RS, REMIX, TRACK_MAKER, LOUDNESS_WAR, ZALEN, PEGASUS, MALONG, VISAS, ECCLESIA, ALBION, CUE, RECO, MIX, CLIP,
  REQ, top, isKewlTune, isKewlTuneMonster, sentAsSynchroMaterial, specialSummonedEv, lastSummonKind, hasTunerInFieldOrGY, tunersInGYs,
  offerSynchro, claimed, negateLinkThenDestroy, mentionsAlbaz, canSpecialSummonNow, summonTo,
} from './core';
import { MATERIAL_EFFECTS } from './monsters';

// ---------------------------------------------------------------------------------------------------------------
// Material requirements
// ---------------------------------------------------------------------------------------------------------------
registerSynchro(REMIX, REQ.namedPlusTuners('Kewl Tune Mix'));
registerSynchro(RS, REQ.namedPlusTuners('Kewl Tune Reco'));
registerSynchro(CRACKLE, REQ.namedPlusTuners('Kewl Tune Clip'));
registerSynchro(TRACK_MAKER, REQ.trackMaker);
registerSynchro(LOUDNESS_WAR, REQ.twoPlusTuners);
registerSynchro(ZALEN, REQ.tunerPlusSynchros);
registerSynchro(VISAS, REQ.visas);
if (!claimed(B2B)) registerSynchro(B2B, REQ.tunerPlusSynchros);
if (!claimed(ECCLESIA)) registerSynchro(ECCLESIA, { text: '1 Tuner + 1+ non-Tuners', tuner: (s, u) => isTunerNow(s, u), nonTuner: (s, u) => !isTunerNow(s, u), tuners: [1, 1], nonTuners: [1, 99] });

const oppFaceUpCards = (s: GameState, p: PlayerId) => allFieldCards(s, other(p)).filter((c) => c.faceUp).map((c) => c.uid);
const controlsActiveB2B = (s: GameState, p: PlayerId) => faceUpMonsters(s, p).some((m) => m.cardId === B2B && !m.negated);

// ---------------------------------------------------------------------------------------------------------------
// "Until the End Phase" banish from the Extra Deck (Crackle): the card returns to the Extra Deck
// ---------------------------------------------------------------------------------------------------------------
registerDelayed('m2-return-to-extra', (s, d) => {
  const c = s.cards[d.uid];
  if (c && c.loc.zone === 'banished') { toExtraDeck(s, d.uid, false); log(s, `${data(s, d.uid).name} returns to the Extra Deck`); }
});
function banishFromOppExtraUntilEnd(s: GameState, p: PlayerId, uid: string) {
  banish(s, uid, { byPlayer: p });
  if (s.cards[uid].loc.zone === 'banished') s.delayed.push({ kind: 'endPhase', action: 'm2-return-to-extra', uid, player: p, turn: s.turn });
}

// ---------------------------------------------------------------------------------------------------------------
// Kewl Tune B2B
// ---------------------------------------------------------------------------------------------------------------
const B2B_USES = 'm2:b2bUses';
const b2bTargets = (s: GameState, p: PlayerId) => [...s.players[p].gy, ...s.players[p].banished.filter((u) => s.cards[u].faceUp)].filter((u) => { const d = getCard(s.cards[u].cardId); return d.cardType === 'monster' && !!d.isTuner && d.level !== 10; });
const b2bQuick: EffectDef = {
  id: 'm2-b2b-revive', cardId: B2B, label: 'When your opponent activates a monster effect: target 1 Tuner (except Level 10) in your GY or banishment; add it to your hand or Special Summon it, then you can Synchro Summon', kind: 'quick', from: ['field'], opt: 'none', speed: 2,
  tags: (ctx) => (ctx.data.fromZone === 'gy' ? ['gyToHand', 'ssFromGY', 'specialSummon'] : ['addToHand', 'specialSummon']),
  condition: (s, c, p) => {
    const l = top(s);
    if (!l || l.controller === p || !l.monsterEffect) return false;
    if (Number(s.players[p].flags.turnMem[B2B_USES] ?? 0) >= 2) return false;
    return hasTarget(s, p, c.uid, b2bTargets(s, p));
  },
  rule: 'Twice per turn, only when your opponent activates a MONSTER effect (hand traps and GY effects included). It is recursion into removal: the Synchro it makes sends Mix (destroy a monster) or Reco (destroy a Spell/Trap) to the GY. Spells, Traps and continuous effects never give it a window.',
  activate: (ctx) => {
    const f = ctx.s.players[ctx.player].flags;
    f.turnMem[B2B_USES] = Number(f.turnMem[B2B_USES] ?? 0) + 1;
    const t = targetFrom(ctx, b2bTargets(ctx.s, ctx.player), 'Kewl Tune B2B: target 1 Tuner (except Level 10) in your GY or banishment');
    ctx.data.target = t; ctx.data.fromZone = ctx.s.cards[t].loc.zone;
  },
  resolve: (ctx) => {
    const s = ctx.s; const t = ctx.data.target as string; const c = s.cards[t];
    if (!c || c.loc.zone !== ctx.data.fromZone) { log(s, 'Kewl Tune B2B: the target is gone'); return; }
    const modes = [{ label: `Add ${data(s, t).name} to your hand`, value: 'add' }];
    if (canSpecialSummonNow(s, ctx.player, c.cardId)) modes.push({ label: `Special Summon ${data(s, t).name}`, value: 'ss' });
    const mode = ctx.choose<string>('Kewl Tune B2B: add it to your hand or Special Summon it?', modes);
    if (mode === 'add') { toHand(s, t); log(s, `${data(s, t).name} is added to the hand`); }
    else if (!summonTo(ctx, t)) return;
    offerSynchro(ctx, { tunerOnly: false, title: 'Kewl Tune B2B: you can Synchro Summon 1 Synchro Monster' });
  },
};
/** "The Levels of monsters your opponent controls are increased by 2." (engine Level modifier: Synchro/Xyz/Ritual math sees it) */
registerContinuous([{ id: 'm2-b2b-levels', cardId: B2B, where: 'monsterZone', label: 'The Levels of monsters your opponent controls are increased by 2', levelMod: (_s, self, t) => (t.controller !== self.controller ? 2 : 0) }]);
/** "Your Tuners can make a second attack during each Battle Phase." (granted while B2B is face-up; removed when it leaves) */
registerContinuous([{
  id: 'm2-b2b-second-attack', cardId: B2B, where: 'monsterZone', label: 'Your Tuners can make a second attack during each Battle Phase',
  stateEffect: (s, self) => {
    for (const m of faceUpMonsters(s, self.controller)) if (isTunerNow(s, m.uid)) { const mem = (m.mem ??= {}); if (!mem.extraAttacks) { mem.extraAttacks = 1; mem.m2B2B = true; } }
  },
}]);
// (not Malong: it is shared with the Elfnote module, which registers it only if no module claimed it)
const SECOND_ATTACK_CLEANUP = [CUE, RECO, MIX, CLIP, CRACKLE, RS, REMIX, TRACK_MAKER, LOUDNESS_WAR, ZALEN, VISAS, B2B];
for (const id of SECOND_ATTACK_CLEANUP) registerContinuous([{
  id: 'm2-b2b-second-attack-cleanup', cardId: id, where: 'monsterZone', unnegatable: true,
  stateEffect: (s, self) => { if (self.mem?.m2B2B && !controlsActiveB2B(s, self.controller)) { delete self.mem.extraAttacks; delete self.mem.m2B2B; } },
}]);

// ---------------------------------------------------------------------------------------------------------------
// Kewl Tune Crackle
// ---------------------------------------------------------------------------------------------------------------
const crackle: EffectDef[] = [
  {
    id: 'm2-crackle-banish', cardId: CRACKLE, label: "Synchro Summoned: look at your opponent's Extra Deck and banish 1 card from it until the End Phase (then this card can gain that monster's ATK)", kind: 'trigger', from: ['field'], opt: 'hard', optKey: 'banish1', tags: ['banish'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'synchro',
    condition: (s, _c, p) => s.players[other(p)].extra.length > 0,
    resolve: (ctx) => {
      const s = ctx.s; const ed = s.players[other(ctx.player)].extra.slice();
      if (!ed.length) return;
      log(s, `Kewl Tune Crackle looks at the Extra Deck: ${ed.map((u) => data(s, u).name).join(', ')}`);
      const seen = new Set<string>(); const uniq = ed.filter((u) => { if (seen.has(s.cards[u].cardId)) return false; seen.add(s.cards[u].cardId); return true; });
      const u = ctx.choose<string>("Kewl Tune Crackle: banish 1 card from your opponent's Extra Deck (until the End Phase)", opts(s, uniq));
      banishFromOppExtraUntilEnd(s, ctx.player, u);
      const atk = getCard(s.cards[u].cardId).atk ?? 0;
      if (atk > 0 && inMonsterZone(ctx.card) && ctx.card.faceUp) {
        const gain = ctx.choose<boolean>(`Kewl Tune Crackle: gain ${atk} ATK?`, [{ label: `Gain ${atk} ATK`, value: true }, { label: 'No', value: false }]);
        if (gain) { ctx.card.permAtkMod = (ctx.card.permAtkMod ?? 0) + atk; log(s, `Kewl Tune Crackle gains ${atk} ATK`); }
      }
    },
  },
  {
    id: 'm2-crackle-revive', cardId: CRACKLE, label: "This Synchro Summoned card is sent to the GY: Special Summon it, then you can banish 2 cards from your opponent's Extra Deck until the End Phase", kind: 'trigger', from: ['gy'], opt: 'hard', optKey: 'revive', tags: ['specialSummon', 'ssFromGY', 'banish'], speed: 1,
    trigger: (ev, c, s) => ev.t === 'toGY' && ev.uid === c.uid && ev.fromField && lastSummonKind(s, c.uid) === 'synchro',
    condition: (s, _c, p) => canSpecialSummonNow(s, p, CRACKLE),
    rule: 'It returns when it is used as Synchro Material (that is how Line B ends on B2B + Crackle). Ghost Belle can answer it: it Special Summons from the GY.',
    resolve: (ctx) => {
      const s = ctx.s;
      if (ctx.card.loc.zone !== 'gy' || !summonTo(ctx, ctx.card.uid)) return;
      const ed = s.players[other(ctx.player)].extra;
      if (!ed.length) return;
      const go = ctx.choose<boolean>("Kewl Tune Crackle: look at your opponent's Extra Deck and banish 2 cards from it until the End Phase?", [{ label: 'Yes', value: true }, { label: 'No', value: false }]);
      if (!go) return;
      log(s, `Kewl Tune Crackle looks at the Extra Deck: ${ed.map((u) => data(s, u).name).join(', ')}`);
      const picks = ed.length <= 2 ? ed.slice() : ctx.chooseMany<string>("Kewl Tune Crackle: banish 2 cards from your opponent's Extra Deck (until the End Phase)", opts(s, ed), 2, 2);
      for (const u of picks) banishFromOppExtraUntilEnd(s, ctx.player, u);
    },
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Kewl Tune RS
// ---------------------------------------------------------------------------------------------------------------
registerContinuous([
  { id: 'm2-rs-atk', cardId: RS, where: 'monsterZone', label: 'Gains 300 ATK for each Tuner in the GYs', atkMod: (s, self, t) => (t.uid === self.uid ? 300 * tunersInGYs(s) : 0) },
  { id: 'm2-rs-levels', cardId: RS, where: 'monsterZone', label: 'The Levels of monsters your opponent controls with 1700 or less original ATK are increased by 1', levelMod: (s, self, t) => (t.controller !== self.controller && originalAtk(s, t.uid) <= 1700 ? 1 : 0) },
]);
const gyTuners = (s: GameState, p: PlayerId) => s.players[p].gy.filter((u) => { const d = getCard(s.cards[u].cardId); return d.cardType === 'monster' && !!d.isTuner; });
const rsNegate: EffectDef = {
  id: 'm2-rs-negate', cardId: RS, label: 'Main Phase (Quick Effect): banish 1 Tuner from your GY, then target 1 face-up card your opponent controls; negate its effects until the end of this turn', kind: 'quick', from: ['field'], opt: 'hard', tags: ['negate'], speed: 2, phases: ['main1', 'main2'],
  condition: (s, c, p) => gyTuners(s, p).length > 0 && hasTarget(s, p, c.uid, oppFaceUpCards(s, p)),
  activate: (ctx) => {
    const g = gyTuners(ctx.s, ctx.player);
    const seen = new Set<string>(); const uniq = g.filter((u) => { if (seen.has(ctx.s.cards[u].cardId)) return false; seen.add(ctx.s.cards[u].cardId); return true; });
    const b = uniq.length === 1 ? uniq[0] : ctx.choose<string>('Kewl Tune RS: banish 1 Tuner from your GY (cost)', opts(ctx.s, uniq));
    banish(ctx.s, b, { byPlayer: ctx.player });
    const t = targetFrom(ctx, oppFaceUpCards(ctx.s, ctx.player), 'Kewl Tune RS: target 1 face-up card your opponent controls');
    rememberTarget(ctx, t); ctx.data.target = t;
  },
  resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t) && ctx.s.cards[t].faceUp) negateCardEffects(ctx, t, 'turn'); },
};

// ---------------------------------------------------------------------------------------------------------------
// Kewl Tune Remix
// ---------------------------------------------------------------------------------------------------------------
registerContinuous([{ id: 'm2-remix-atk', cardId: REMIX, where: 'monsterZone', label: 'Gains 1500 ATK while your opponent has a Tuner in their field or GY', atkMod: (s, self, t) => (t.uid === self.uid && hasTunerInFieldOrGY(s, other(self.controller)) ? 1500 : 0) }]);
const nonSynchroGYTuners = (s: GameState, p: PlayerId) => gyTuners(s, p).filter((u) => getCard(s.cards[u].cardId).monsterKind !== 'synchro');
const remix: EffectDef = {
  id: 'm2-remix-quick', cardId: REMIX, label: "Opponent's turn (Quick Effect): Tribute this card; add 1 and Special Summon 1 of 2 non-Synchro Tuners in your GY, then you can Synchro Summon 1 Tuner Synchro Monster", kind: 'quick', from: ['field'], opt: 'hard', tags: ['gyToHand', 'ssFromGY', 'specialSummon'], speed: 2, oppTurnOnly: true,
  condition: (s, _c, p) => nonSynchroGYTuners(s, p).length >= 2 && !tributeForbidden(s, p),
  rule: 'Tributing itself is the COST (not under Mask of Restrict): Effect Veiler / Infinite Impermanence cannot stop it (there is no face-up monster left to negate). Ghost Belle can (it adds and Special Summons from the GY).',
  activate: (ctx) => { toGY(ctx.s, ctx.card.uid, { asMaterial: 'tribute', byPlayer: ctx.player }); log(ctx.s, 'Kewl Tune Remix is Tributed (cost)'); },
  resolve: (ctx) => {
    const s = ctx.s; const p = ctx.player;
    const pool = nonSynchroGYTuners(s, p);
    if (pool.length < 2) { log(s, 'Kewl Tune Remix: fewer than 2 non-Synchro Tuners in the GY'); return; }
    const two = ctx.chooseMany<string>('Kewl Tune Remix: choose 2 non-Synchro Tuners in your GY', opts(s, pool), 2, 2);
    const add = ctx.choose<string>('Kewl Tune Remix: which one is added to your hand? (the other is Special Summoned)', opts(s, two));
    const ss = two.find((u) => u !== add)!;
    toHand(s, add); log(s, `${data(s, add).name} is added to the hand`);
    if (s.cards[ss].loc.zone === 'gy') summonTo(ctx, ss);
    offerSynchro(ctx, { tunerOnly: true, title: 'Kewl Tune Remix: you can Synchro Summon 1 Tuner Synchro Monster' });
  },
};

// ---------------------------------------------------------------------------------------------------------------
// Kewl Tune Track Maker
// ---------------------------------------------------------------------------------------------------------------
const trackMaker: EffectDef[] = [
  {
    id: 'm2-tm-search', cardId: TRACK_MAKER, label: 'Special Summoned: add 1 "Kewl Tune" card from your Deck to your hand', kind: 'trigger', from: ['field'], opt: 'hard', optKey: 'search', tags: ['search'], speed: 1,
    trigger: (ev, c) => specialSummonedEv(ev, c.uid),
    condition: (s, _c, p) => s.players[p].deck.some((u) => isKewlTune(getCard(s.cards[u].cardId).name)),
    resolve: (ctx) => { addFromDeck(ctx, (d) => isKewlTune(d.name), 'Kewl Tune Track Maker: add 1 "Kewl Tune" card from your Deck'); },
  },
  {
    id: 'm2-tm-bounce', cardId: TRACK_MAKER, label: 'Sent to the GY as Synchro Material: return 1 card your opponent controls to the hand', kind: 'trigger', from: ['gy'], opt: 'hard', optKey: 'material', tags: ['bounce'], speed: 1,
    trigger: (ev, c) => sentAsSynchroMaterial(ev, c.uid),
    condition: (s, _c, p) => allFieldCards(s, other(p)).length > 0,
    rule: 'It does not target and does not destroy: it gets around "cannot be destroyed" (Eldlich, Primite Roar) and "cannot be targeted" (an Attack-Position Bagooska).',
    resolve: (ctx) => {
      const cands = allFieldCards(ctx.s, other(ctx.player)).map((c) => c.uid);
      if (!cands.length) return;
      const u = ctx.choose<string>('Kewl Tune Track Maker: return 1 card your opponent controls to the hand', opts(ctx.s, cands, (x) => ({ label: ctx.s.cards[x].faceUp ? currentName(ctx.s, x) : 'a Set card', group: ctx.s.cards[x].loc.zone })));
      if (!canAffect(ctx, u)) { log(ctx.s, `${currentName(ctx.s, u)} is unaffected`); return; }
      toHand(ctx.s, u); log(ctx.s, 'Kewl Tune Track Maker returns a card to the hand');
    },
  },
];
MATERIAL_EFFECTS[TRACK_MAKER] = {
  label: 'Return 1 card your opponent controls to the hand', tags: ['bounce'],
  ok: (s, p) => allFieldCards(s, other(p)).length > 0,
  apply: (ctx) => {
    const cands = allFieldCards(ctx.s, other(ctx.player)).map((c) => c.uid);
    if (!cands.length) return;
    const u = ctx.choose<string>('Kewl Tune Track Maker: return 1 card your opponent controls to the hand', opts(ctx.s, cands, (x) => ({ label: ctx.s.cards[x].faceUp ? currentName(ctx.s, x) : 'a Set card', group: ctx.s.cards[x].loc.zone })));
    if (canAffect(ctx, u)) toHand(ctx.s, u);
  },
};

// ---------------------------------------------------------------------------------------------------------------
// Kewl Tune Loudness War
// ---------------------------------------------------------------------------------------------------------------
registerContinuous([{
  id: 'm2-lw-protect', cardId: LOUDNESS_WAR, where: 'monsterZone', label: 'Other Tuners you control cannot be destroyed by card effects, and your opponent cannot target them with card effects',
  cannotBeDestroyed: (s, self, t, by) => by === 'effect' && t.uid !== self.uid && t.controller === self.controller && inMonsterZone(t) && t.faceUp && isTunerNow(s, t.uid),
  cannotBeTargeted: (s, self, t, src) => src.player !== self.controller && t.uid !== self.uid && t.controller === self.controller && inMonsterZone(t) && t.faceUp && isTunerNow(s, t.uid),
}]);
const lwBanishable = (s: GameState, p: PlayerId, selfUid: string) => s.players[p].gy.filter((u) => { const id = s.cards[u].cardId; const me = MATERIAL_EFFECTS[id]; return !!me && isKewlTuneMonster(getCard(id)) && me.ok(s, p, selfUid); });
const loudnessWar: EffectDef = {
  id: 'm2-lw-apply', cardId: LOUDNESS_WAR, label: 'When your opponent activates a card or effect: banish 1 "Kewl Tune" monster from your GY; apply its "sent to the GY as Synchro Material" effect', kind: 'quick', from: ['field'], opt: 'hard', speed: 2,
  tags: (ctx) => { const me = MATERIAL_EFFECTS[String(ctx.data.mode)]; return me ? me.tags : []; },
  condition: (s, c, p) => { const l = top(s); return !!l && l.controller !== p && lwBanishable(s, p, c.uid).length > 0; },
  rule: 'It answers ANY card or effect (unlike B2B and Harmonia). Banishing is the cost; a targeting effect (Mix, Reco) picks its target on activation.',
  activate: (ctx) => {
    const pool = lwBanishable(ctx.s, ctx.player, ctx.card.uid);
    const seen = new Set<string>(); const uniq = pool.filter((u) => { if (seen.has(ctx.s.cards[u].cardId)) return false; seen.add(ctx.s.cards[u].cardId); return true; });
    const b = ctx.choose<string>('Kewl Tune Loudness War: banish 1 "Kewl Tune" monster from your GY (cost)', opts(ctx.s, uniq, (u) => ({ hint: MATERIAL_EFFECTS[ctx.s.cards[u].cardId].label })));
    const id = ctx.s.cards[b].cardId;
    banish(ctx.s, b, { byPlayer: ctx.player });
    ctx.data.mode = id;
    MATERIAL_EFFECTS[id].activate?.(ctx);
  },
  resolve: (ctx) => { const me = MATERIAL_EFFECTS[String(ctx.data.mode)]; if (me) me.apply(ctx); },
};

// ---------------------------------------------------------------------------------------------------------------
// Zalen the Shackled Dragon
// ---------------------------------------------------------------------------------------------------------------
const zalen: EffectDef = {
  id: 'm2-zalen-negate', cardId: ZALEN, label: 'When a card or effect is activated in response to another activation: negate the first or the second effect, and if you do, destroy that card', kind: 'quick', from: ['field'], opt: 'hard', tags: ['negate', 'destroy'], speed: 2,
  condition: (s) => s.chain.length >= 2 && s.chain.slice(-2).some((l) => !l.negated),
  rule: 'It needs a Chain of 2: it cannot answer a lone activation. Its "treat as non-Tuner" clause only matters under the strict reading of B2B\'s materials (this engine uses the permissive one, see the M2 map).',
  activate: (ctx) => {
    const n = ctx.s.chain.length;
    const second = ctx.s.chain[n - 1]; const first = ctx.s.chain[n - 2];
    const options = [first, second].filter((l) => !l.negated).map((l, i) => ({ label: `Negate the ${l === first ? 'first' : 'second'} effect: ${l.label}`, value: l.id, hint: l.controller === ctx.player ? 'yours' : "opponent's", group: String(i) }));
    ctx.data.linkId = ctx.choose<number>('Zalen the Shackled Dragon: negate which effect?', options);
  },
  resolve: (ctx) => negateLinkThenDestroy(ctx, ctx.data.linkId as number, 'Zalen the Shackled Dragon'),
};

// ---------------------------------------------------------------------------------------------------------------
// Visas Amritara
// ---------------------------------------------------------------------------------------------------------------
registerContinuous([{ id: 'm2-visas-name', cardId: VISAS, where: 'field', label: 'This card\'s name becomes "Visas Starfrost" while on the field', nameOf: () => 'Visas Starfrost' }]);
const visas: EffectDef[] = [
  {
    id: 'm2-visas-search', cardId: VISAS, label: 'Synchro Summoned: add 1 Spell/Trap that mentions "Visas Starfrost" from your Deck', kind: 'trigger', from: ['field'], opt: 'hard', optKey: 'search', tags: ['search'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'synchro',
    condition: (s, _c, p) => s.players[p].deck.some((u) => { const d = getCard(s.cards[u].cardId); return d.cardType !== 'monster' && !!d.mentions?.includes('Visas Starfrost'); }),
    resolve: (ctx) => { addFromDeck(ctx, (d) => d.cardType !== 'monster' && !!d.mentions?.includes('Visas Starfrost'), 'Visas Amritara: add 1 Spell/Trap that mentions "Visas Starfrost"'); },
  },
  {
    id: 'm2-visas-boost', cardId: VISAS, label: 'Main Phase: destroy 1 monster you control; your Synchro Monsters gain 800 ATK this turn', kind: 'ignition', from: ['field'], opt: 'hard', optKey: 'boost', tags: ['destroy'], speed: 1,
    condition: (s, _c, p) => fieldMonsters(s, p).length > 0,
    resolve: (ctx) => {
      const s = ctx.s; const mine = fieldMonsters(s, ctx.player).map((m) => m.uid);
      if (mine.length) { const u = ctx.choose<string>('Visas Amritara: destroy 1 monster you control', opts(s, mine)); destroy(s, u, 'effect', { src: sourceOf(ctx) }); }
      for (const m of faceUpMonsters(s, ctx.player)) if (getCard(m.cardId).monsterKind === 'synchro') m.atkMod += 800;
      log(s, 'Synchro Monsters you control gain 800 ATK this turn');
    },
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Shared Extra Deck cards (Wind Pegasus @Ignister, Golden Cloud Beast - Malong, Ecclesia, Albion) — guarded
// ---------------------------------------------------------------------------------------------------------------
const pegasus: EffectDef[] = [
  {
    id: 'm2-pegasus-destroy', cardId: PEGASUS, label: 'Main Phase: destroy Spells/Traps your opponent controls, up to the number of "@Ignister" monsters you control', kind: 'ignition', from: ['field'], opt: 'hard', optKey: 'destroy', tags: ['destroy'], speed: 1,
    condition: (s, _c, p) => spellTrapsControlled(s, other(p)).length > 0,
    resolve: (ctx) => {
      const s = ctx.s; const n = faceUpMonsters(s, ctx.player).filter((m) => inArchetype(currentName(s, m.uid), '@Ignister')).length;
      const cands = spellTrapsControlled(s, other(ctx.player)).map((c) => c.uid);
      if (!n || !cands.length) return;
      const picks = ctx.chooseMany<string>(`Destroy up to ${n} Spell(s)/Trap(s) your opponent controls`, opts(s, cands, (x) => ({ label: s.cards[x].faceUp ? currentName(s, x) : 'a Set card' })), 1, Math.min(n, cands.length));
      for (const u of picks) destroyBy(ctx, u);
    },
  },
  {
    id: 'm2-pegasus-shuffle', cardId: PEGASUS, label: "Another card you control is destroyed by battle or an opponent's effect: banish this card (field/GY), then target 1 card your opponent controls; shuffle it into the Deck", kind: 'trigger', from: ['field', 'gy'], opt: 'hard', optKey: 'shuffle', tags: ['banish'], speed: 1,
    trigger: (ev, c) => ev.t === 'destroy' && ev.uid !== c.uid && ev.player === c.controller && (ev.by === 'battle' || (ev.byPlayer !== undefined && ev.byPlayer !== c.controller)),
    condition: (s, c, p) => hasTarget(s, p, c.uid, allFieldCards(s, other(p)).map((x) => x.uid)),
    activate: (ctx) => { banish(ctx.s, ctx.card.uid, { byPlayer: ctx.player }); const t = targetFrom(ctx, allFieldCards(ctx.s, other(ctx.player)).map((x) => x.uid), 'Target 1 card your opponent controls'); rememberTarget(ctx, t); ctx.data.target = t; },
    resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t) && canAffect(ctx, t, true)) { const owner = ctx.s.cards[t].owner; toDeck(ctx.s, t); shuffleDeck(ctx.s, owner); log(ctx.s, 'Wind Pegasus @Ignister shuffles a card into the Deck'); } },
  },
];
const malong: EffectDef = {
  id: 'm2-malong-bounce', cardId: MALONG, label: 'Sent to the GY: target 1 face-up card your opponent controls; return it to the hand', kind: 'trigger', from: ['gy'], opt: 'hard', optKey: 'bounce', tags: ['bounce'], speed: 1,
  trigger: (ev, c) => ev.t === 'toGY' && ev.uid === c.uid,
  condition: (s, c, p) => hasTarget(s, p, c.uid, oppFaceUpCards(s, p)),
  rule: 'It triggers from anywhere, including the Extra Deck: Fydraulis Harmonia sends it there to bounce your best face-up card.',
  activate: (ctx) => { const t = targetFrom(ctx, oppFaceUpCards(ctx.s, ctx.player), 'Golden Cloud Beast - Malong: target 1 face-up card your opponent controls'); rememberTarget(ctx, t); ctx.data.target = t; },
  resolve: (ctx) => { const t = ctx.data.target as string; if (sameTarget(ctx, t) && ctx.s.cards[t].faceUp && canAffect(ctx, t, true)) { toHand(ctx.s, t); log(ctx.s, 'Golden Cloud Beast - Malong returns a card to the hand'); } },
};
const albazMentioners = (s: GameState, p: PlayerId, zones: ('deck' | 'gy')[]) => zones.flatMap((z) => s.players[p][z]).filter((u) => { const d = getCard(s.cards[u].cardId); return d.cardType === 'monster' && (d.name === 'Fallen of Albaz' || (mentionsAlbaz(d) && (d.level ?? 99) <= 4)); });
const ecclesia: EffectDef[] = [
  {
    id: 'm2-ecclesia-swap', cardId: ECCLESIA, label: 'Main Phase (Quick Effect): banish this card until the End Phase; Special Summon "Fallen of Albaz" or a Level 4 or lower monster that mentions it from your Deck or GY', kind: 'quick', from: ['field'], opt: 'hard', optKey: 'swap', tags: ['specialSummon', 'ssFromDeck', 'ssFromGY'], speed: 2, phases: ['main1', 'main2'],
    condition: (s, _c, p) => albazMentioners(s, p, ['deck', 'gy']).length > 0,
    activate: (ctx) => { const pos = ctx.card.position ?? 'attack'; banish(ctx.s, ctx.card.uid, { byPlayer: ctx.player }); if (ctx.s.cards[ctx.card.uid].loc.zone === 'banished') ctx.s.delayed.push({ kind: 'returnBanished', uid: ctx.card.uid, position: pos }); },
    resolve: (ctx) => { const c = albazMentioners(ctx.s, ctx.player, ['deck', 'gy']); if (!c.length || !freeMainZones(ctx.s, ctx.player).length) return; const u = ctx.choose<string>('Special Summon "Fallen of Albaz" or a Level 4 or lower monster that mentions it', opts(ctx.s, c)); summonTo(ctx, u); },
  },
  {
    id: 'm2-ecclesia-shuffle', cardId: ECCLESIA, label: 'In the GY: target 1 Level 8 Fusion Monster in your GY/banishment and 1 card on the field; shuffle both and this card into the Deck', kind: 'ignition', from: ['gy'], opt: 'hard', optKey: 'shuffle', tags: ['banish'], speed: 1,
    condition: (s, c, p) => l8Fusions(s, p).length > 0 && hasTarget(s, p, c.uid, fieldCardsAll(s)),
    activate: (ctx) => {
      const f = targetFrom(ctx, l8Fusions(ctx.s, ctx.player), 'Target 1 Level 8 Fusion Monster in your GY or banishment');
      const t = targetFrom(ctx, fieldCardsAll(ctx.s), 'Target 1 card on the field');
      ctx.data.fusion = f; ctx.data.fusionZone = ctx.s.cards[f].loc.zone; ctx.data.target = t; rememberTarget(ctx, t);
    },
    resolve: (ctx) => {
      const s = ctx.s; const f = ctx.data.fusion as string; const t = ctx.data.target as string;
      if (s.cards[f]?.loc.zone === ctx.data.fusionZone) toExtraDeck(s, f, false);
      if (sameTarget(ctx, t) && canAffect(ctx, t, true)) { const owner = s.cards[t].owner; toDeck(s, t); shuffleDeck(s, owner); }
      if (ctx.card.loc.zone === 'gy') toExtraDeck(s, ctx.card.uid, false);
      log(s, 'Ecclesia and the Dark Dragon shuffles the cards into the Deck');
    },
  },
];
function l8Fusions(s: GameState, p: PlayerId): string[] { return [...s.players[p].gy, ...s.players[p].banished.filter((u) => s.cards[u].faceUp)].filter((u) => { const d = getCard(s.cards[u].cardId); return d.monsterKind === 'fusion' && d.level === 8; }); }
function fieldCardsAll(s: GameState): string[] { return [...allFieldCards(s, 0), ...allFieldCards(s, 1)].map((c) => c.uid); }
const albion: EffectDef = {
  id: 'm2-albion-end', cardId: ALBION, label: 'End Phase, if sent to the GY this turn: add to your hand or Set 1 "Branded" Spell/Trap from your Deck', kind: 'trigger', from: ['gy'], opt: 'hard', optKey: 'end', tags: ['search', 'setFromDeck'], speed: 1,
  trigger: (ev, c, s) => ev.t === 'phase' && ev.phase === 'end' && c.sentToGYTurn === s.turn,
  condition: (s, _c, p) => s.players[p].deck.some((u) => { const d = getCard(s.cards[u].cardId); return d.cardType !== 'monster' && (inArchetype(d.name, 'Branded') || d.officialText.includes('always treated as a "Branded"')); }),
  rule: 'The Fallen & The Virtuous is always treated as a "Branded" card: sending Albion to the GY with it lets Albion fetch the next copy in the End Phase (a search: Ash Blossom can answer it).',
  resolve: (ctx) => {
    const s = ctx.s; const p = ctx.player;
    const branded = (d: ReturnType<typeof getCard>) => d.cardType !== 'monster' && (inArchetype(d.name, 'Branded') || d.officialText.includes('always treated as a "Branded"'));
    const cands = s.players[p].deck.filter((u) => branded(getCard(s.cards[u].cardId)));
    if (!cands.length) return;
    const seen = new Set<string>(); const uniq = cands.filter((u) => { if (seen.has(s.cards[u].cardId)) return false; seen.add(s.cards[u].cardId); return true; });
    const options = uniq.flatMap((u) => [
      ...(s.players[p].flags.noAddFromDeck ? [] : [{ label: `Add ${data(s, u).name} to your hand`, value: `add:${u}` }]),
      ...(freeSpellTrapZones(s, p) > 0 ? [{ label: `Set ${data(s, u).name}`, value: `set:${u}` }] : []),
    ]);
    if (!options.length) return;
    const pick = ctx.choose<string>('Albion the Branded Dragon: add or Set 1 "Branded" Spell/Trap from your Deck', options);
    const [mode, u] = pick.split(':');
    if (mode === 'add') { toHand(s, u); log(s, `Added ${data(s, u).name} from the Deck to the hand`); }
    else setCard(ctx, u);
  },
};

// ---------------------------------------------------------------------------------------------------------------
register([b2bQuick, ...crackle, rsNegate, remix, ...trackMaker, loudnessWar, zalen, ...visas]);
setSupport(B2B, 'full', 'Materials use the permissive reading (a Synchro Tuner can fill the "Synchro Monsters" slot). Level +2 to your monsters, the twice-per-turn recursion + Synchro (always chained, so its Synchro Summon cannot be negated) and the second attack are implemented.');
setSupport(CRACKLE, 'full');
setSupport(RS, 'full', 'ATK gain, Level +1 to your monsters with 1700 or less original ATK, and the Quick negation.');
setSupport(REMIX, 'full');
setSupport(TRACK_MAKER, 'full');
setSupport(LOUDNESS_WAR, 'full');
setSupport(ZALEN, 'full', 'Materials use the permissive reading of "1 Tuner + 1+ Synchro Monsters"; its "treat as a non-Tuner" clause is therefore never needed.');
setSupport(VISAS, 'full');
/**
 * Wind Pegasus @Ignister and Golden Cloud Beast - Malong are core cards of the Elfnote (M3) module, which also tracks
 * Malong's Level change; the Kewl Tune lines never Summon them (Harmonia only sends Malong to the GY for its bounce).
 * They are therefore registered LATE, from src/opponents/m2_kewltune/index.ts (loaded after every effect module), and
 * only if no other module registered them.
 */
export function registerLateSharedCards() {
  if (!claimed(PEGASUS)) { register(pegasus); setSupport(PEGASUS, 'full'); }
  if (!claimed(MALONG)) { register([malong]); setSupport(MALONG, 'partial', 'The GY bounce is implemented; "increase or decrease its Level by 1" is not (no Level modifier in the engine).'); }
}
if (!claimed(ECCLESIA)) { register(ecclesia); setSupport(ECCLESIA, 'full'); }
if (!claimed(ALBION)) { register([albion]); setSupport(ALBION, 'partial', 'Its End Phase "Branded" add/Set is implemented (it fetches The Fallen & The Virtuous); its on-Fusion-Summon Fusion effect is not (the M2 list never Fusion Summons it).'); }
