/**
 * M5 Mitsurugi — Lite card effects (see ../common.ts for the Lite contract).
 * Implemented: Aramasa, Saji, Kusanagi (searches on Summon / when Tributed), Ame no Habakiri (−800 aura, once-per-Duel
 * reveal, Tributed search + revive), Ame no Murakumo (monster wipe on Special Summon, soft negate, Tributed search +
 * revive), Futsu no Mitama (revive a Reptile when the opponent Special Summons, Tributed search + revive), Wousu (own
 * procedure), Mitsurugi Ritual (both modes, Deck Tributes), Mitsurugi Mirror, Pre-Preparation of Rites, Mitsurugi
 * Prayers, Mitsurugi Great Purification. Fusion bodies for Super Polymerization (Mudragon, Garura, Starving Venom),
 * Dyna Mondo's Link requirement.
 */
import { getCard, inArchetype } from '../../../cards';
import type { CardData } from '../../../cards/types';
import { addFromDeck, addFromZone, targetFrom } from '../../../engine/effects/helpers';
import { specialSummon, negateLink } from '../../../engine/commands';
import {
  log, other, levelOf, raceOf, attributeOf, isOnField, inMonsterZone, fieldMonsters, freeMainZones, toHand, toGY, shuffleDeck, inflictDamage,
} from '../../../engine/state';
import type { GameState, PlayerId, GameEvent } from '../../../engine/types';
import type { Ctx, EffectDef } from '../../../engine/effects/types';
import { liteCard, inZone, optsOf, cd, tributed, tribute, top, destroyWith, levelSubsets, monstersOf, canTribute } from '../common';
import { assign, attrIs, raceIs, any, kindIs } from '../shared';

export const M5 = {
  HABAKIRI: 'ame-no-habakiri-no-mitsurugi', MURAKUMO: 'ame-no-murakumo-no-mitsurugi', FUTSU: 'futsu-no-mitama-no-mitsurugi', SAJI: 'mitsurugi-no-mikoto-saji',
  ARAMASA: 'mitsurugi-no-mikoto-aramasa', KUSANAGI: 'mitsurugi-no-mikoto-kusanagi', WOUSU: 'mitsurugi-no-miko-wousu', RITUAL: 'mitsurugi-ritual',
  PRAYERS: 'mitsurugi-prayers', MIRROR: 'mitsurugi-mirror', PREP: 'pre-preparation-of-rites', PURIFICATION: 'mitsurugi-great-purification',
  RAGGED: 'ragged-records-of-rites', IMPULSE: 'dominus-impulse',
} as const;
export const T5 = {
  aramasa: 'Aramasa: add which "Mitsurugi" monster?',
  saji: 'Saji: add which "Mitsurugi" Spell/Trap?',
  kusanagi: 'Kusanagi: add which "Mitsurugi" card from your GY/banishment?',
  ritualAdd: 'Mitsurugi Ritual Monster (Tributed): add which "Mitsurugi" card?',
  ritualRevive: 'Special Summon this card?',
  habakiriSS: 'Ame no Habakiri no Mitsurugi (reveal): Special Summon which "Mitsurugi" monster from your Deck?',
  habakiriTrib: 'Ame no Habakiri no Mitsurugi: then Tribute which monster you control?',
  murakumoChoice: 'Ame no Murakumo no Mitsurugi: discard 1 card, or your effect is negated',
  murakumoDiscard: 'Discard which card (to keep your effect)?',
  futsu: 'Futsu no Mitama no Mitsurugi: Special Summon which Reptile from your GY?',
  ritualPlan: 'Mitsurugi Ritual: Ritual Summon (monster + Tributes)',
  prepSpell: 'Pre-Preparation of Rites: add which Ritual Spell?',
  prepMonster: 'Pre-Preparation of Rites: add which Ritual Monster?',
  prayersTrib: 'Mitsurugi Prayers: Tribute 1 Reptile (to apply both effects)?',
  prayersAdd: 'Mitsurugi Prayers: add which "Mitsurugi" monster?',
  prayersSS: 'Mitsurugi Prayers: Special Summon which "Mitsurugi" monster from your hand or GY?',
  purification: 'Mitsurugi Great Purification: Tribute which Level 5+ Reptile (cost)?',
  wousuReptile: 'Mitsurugi no Miko, Wousu: Tribute which Reptile from your hand?',
  wousuOpp: 'Mitsurugi no Miko, Wousu: Tribute which monster your opponent controls?',
};

const isMitsu = (d: CardData) => inArchetype(d.name, 'Mitsurugi');
const isReptileD = (d: CardData) => d.cardType === 'monster' && d.monsterType === 'Reptile';
const isReptile = (s: GameState, u: string) => raceOf(s, u) === 'Reptile';
const reptileRitual = (d: CardData) => d.monsterKind === 'ritual' && d.monsterType === 'Reptile';

// ---------------------------------------------------------------------------------------------- Level 4 searchers
function searcher(cardId: string, key: string, title: string, what: (d: CardData) => boolean, gy = false): EffectDef[] {
  const res = (ctx: Ctx) => {
    if (gy) {
      const s = ctx.s; const p = ctx.player;
      const pool = [...inZone(s, p, 'gy', (d) => what(d) && d.id !== cardId), ...inZone(s, p, 'banished', (d) => what(d) && d.id !== cardId)];
      if (!pool.length) return;
      const u = ctx.choose<string>(title, optsOf(s, pool));
      if (s.cards[u]) { toHand(s, u); log(s, `Added ${cd(s, u).name} to the hand`); }
    } else addFromDeck(ctx, (d) => what(d) && d.id !== cardId, title);
  };
  const tags: EffectDef['tags'] = gy ? ['gyToHand'] : ['search'];
  const cond = (s: GameState, _c: unknown, p: PlayerId) => (gy ? [...inZone(s, p, 'gy', (d) => what(d) && d.id !== cardId), ...inZone(s, p, 'banished', (d) => what(d) && d.id !== cardId)] : inZone(s, p, 'deck', (d) => what(d) && d.id !== cardId)).length > 0;
  return [
    { id: `m5-${key}-summon`, cardId, label: `Normal or Special Summoned: ${gy ? 'add 1 "Mitsurugi" card from your GY/banishment' : `add 1 ${title.split('which ')[1]?.replace('?', '') ?? 'card'} from your Deck`}`, kind: 'trigger', from: ['field'], opt: 'hard', optKey: `${key}-add`, tags, speed: 1,
      trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind !== 'flip', condition: cond, resolve: res },
    { id: `m5-${key}-trib`, cardId, label: `Tributed: ${gy ? 'add 1 "Mitsurugi" card from your GY/banishment' : 'search the same way'}`, kind: 'trigger', from: ['gy'], opt: 'hard', optKey: `${key}-add`, tags, speed: 1,
      trigger: (ev, c) => tributed(ev, c.uid), condition: cond, resolve: res },
  ];
}
liteCard({ cardId: M5.ARAMASA, note: 'Search on Summon / when Tributed. Its "Tribute instead" protection for Reptiles is not simulated.', effects: searcher(M5.ARAMASA, 'aramasa', T5.aramasa, (d) => isMitsu(d) && d.cardType === 'monster') });
liteCard({ cardId: M5.SAJI, note: 'Search on Summon / when Tributed. Its "Tribute instead" protection is not simulated.', effects: searcher(M5.SAJI, 'saji', T5.saji, (d) => isMitsu(d) && d.cardType !== 'monster') });
liteCard({ cardId: M5.KUSANAGI, note: 'GY/banishment recovery on Summon / when Tributed. No protection clause.', effects: searcher(M5.KUSANAGI, 'kusanagi', T5.kusanagi, isMitsu, true) });

// ---------------------------------------------------------------------------------------------- Ritual Monsters
/** "If this card is Tributed: add 1 "Mitsurugi" card from your Deck (not this name), then you can Special Summon this card." */
function tributedRitual(cardId: string, key: string): EffectDef {
  return {
    id: `m5-${key}-trib`, cardId, label: 'Tributed: add 1 "Mitsurugi" card from your Deck (not this name), then you can Special Summon this card', kind: 'trigger', from: ['gy'], opt: 'hard',
    tags: ['search', 'specialSummon', 'ssFromGY'], speed: 1,
    trigger: (ev, c) => tributed(ev, c.uid),
    rule: 'The Mitsurugi engine\'s heart: paying a Ritual cost searches AND revives. Ash negates the whole effect (no revive either); Ghost Belle too.',
    resolve: (ctx) => {
      addFromDeck(ctx, (d) => isMitsu(d) && d.id !== cardId, T5.ritualAdd);
      if (ctx.card.loc.zone !== 'gy' || !freeMainZones(ctx.s, ctx.player).length) return;
      const yes = ctx.choose<boolean>(T5.ritualRevive, [{ label: `Special Summon ${getCard(cardId).name}`, value: true }, { label: 'Do not', value: false }]);
      if (yes) specialSummon(ctx, ctx.card.uid, {});
    },
  };
}
liteCard({
  cardId: M5.HABAKIRI,
  note: '−800 ATK aura, once-per-Duel reveal (Special Summon a Mitsurugi from the Deck, then Tribute), Tributed search + revive.',
  continuous: [{ id: 'm5-habakiri-aura', cardId: M5.HABAKIRI, where: 'monsterZone', label: 'Monsters your opponent controls lose 800 ATK.', atkMod: (_s, self, t) => (t.controller !== self.controller ? -800 : 0) }],
  effects: [
    {
      id: 'm5-habakiri-reveal', cardId: M5.HABAKIRI, label: 'Reveal this card in your hand; Special Summon 1 "Mitsurugi" monster from your Deck, then Tribute 1 monster you control (once per Duel)', kind: 'ignition', from: ['hand'], opt: 'hard',
      tags: ['specialSummon', 'ssFromDeck'], speed: 1,
      condition: (s, _c, p) => !s.players[p].flags.duelMem.m5HabakiriReveal && freeMainZones(s, p).length > 0 && inZone(s, p, 'deck', (d) => isMitsu(d) && d.cardType === 'monster' && d.monsterKind !== 'ritual').length > 0,
      rule: 'Once per Duel: if Ash Blossom or Infinite Impermanence negates it, it is gone for the Duel.',
      activate: (ctx) => { ctx.s.players[ctx.player].flags.duelMem.m5HabakiriReveal = true; log(ctx.s, 'Revealed Ame no Habakiri no Mitsurugi'); },
      resolve: (ctx) => {
        const s = ctx.s; const p = ctx.player;
        const pool = inZone(s, p, 'deck', (d) => isMitsu(d) && d.cardType === 'monster' && d.monsterKind !== 'ritual', true);
        if (!pool.length || !freeMainZones(s, p).length) return;
        const u = ctx.choose<string>(T5.habakiriSS, optsOf(s, pool));
        if (!specialSummon(ctx, u, {})) return;
        const mons = monstersOf(s, p);
        if (!mons.length) return;
        const t = ctx.choose<string>(T5.habakiriTrib, optsOf(s, mons));
        tribute(s, t, p);
      },
    },
    tributedRitual(M5.HABAKIRI, 'habakiri'),
  ],
});
const oppLinkTarget = (s: GameState, p: PlayerId) => { const l = top(s); return l && l.controller !== p && !l.negated ? l : undefined; };
liteCard({
  cardId: M5.MURAKUMO,
  note: 'Destroys all your monsters when Special Summoned; soft negate ("discard 1 or it is negated"); Tributed search + revive.',
  effects: [
    {
      id: 'm5-murakumo-wipe', cardId: M5.MURAKUMO, label: 'Special Summoned: destroy all monsters your opponent controls', kind: 'trigger', from: ['field'], opt: 'hard',
      tags: ['destroy'], speed: 1,
      trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind !== 'normal' && ev.kind !== 'tribute' && ev.kind !== 'flip',
      condition: (s, _c, p) => fieldMonsters(s, other(p)).length > 0,
      rule: 'Non-targeting destruction: "cannot be destroyed" (Eldlich after its GY return) still protects; a Defense-Position Bagooska goes.',
      resolve: (ctx) => { for (const m of fieldMonsters(ctx.s, other(ctx.player))) destroyWith(ctx, m.uid); },
    },
    {
      id: 'm5-murakumo-negate', cardId: M5.MURAKUMO, label: 'When your opponent activates a card or effect: they can discard 1 card, or that effect is negated', kind: 'quick', from: ['field'], opt: 'hard',
      tags: ['negate'], speed: 2,
      condition: (s, _c, p) => !!oppLinkTarget(s, p),
      rule: 'A soft negate: keep a spare card in hand and discard it to keep your effect.',
      activate: (ctx) => { const l = oppLinkTarget(ctx.s, ctx.player); ctx.data.link = l?.id; },
      resolve: (ctx) => {
        const s = ctx.s; const opp = other(ctx.player); const id = ctx.data.link as number;
        const l = s.chain.find((x) => x.id === id);
        if (!l || l.negated) return;
        const hand = s.players[opp].hand;
        const opts = [...(hand.length ? [{ label: 'Discard 1 card (keep your effect)', value: 'discard' }] : []), { label: 'Let the effect be negated', value: 'negate' }];
        const pick = ctx.choose<string>(T5.murakumoChoice, opts, { player: opp });
        if (pick === 'discard') {
          const u = ctx.choose<string>(T5.murakumoDiscard, optsOf(s, hand), { player: opp });
          toGY(s, u, { byEffect: true, byPlayer: opp });
          log(s, `${opp === 0 ? 'You' : 'The opponent'} discarded ${cd(s, u).name} to keep the effect`);
        } else negateLink(s, id, 'Ame no Murakumo no Mitsurugi', 'effect');
      },
    },
    tributedRitual(M5.MURAKUMO, 'murakumo'),
  ],
});
const futsuTargets = (s: GameState, p: PlayerId) => inZone(s, p, 'gy', (d) => isReptileD(d) && d.id !== M5.FUTSU);
liteCard({
  cardId: M5.FUTSU,
  note: 'Revives a Reptile when the opponent Special Summons (once per Chain, simplified to once per turn); Tributed search + revive.',
  effects: [
    {
      id: 'm5-futsu-revive', cardId: M5.FUTSU, label: 'Your opponent Special Summoned: target 1 Reptile in your GY (not Futsu); Special Summon it', kind: 'trigger', from: ['field'], opt: 'soft',
      tags: ['specialSummon', 'ssFromGY'], speed: 1,
      trigger: (ev: GameEvent, c) => ev.t === 'summon' && ev.player !== c.controller && ev.kind !== 'normal' && ev.kind !== 'tribute' && ev.kind !== 'flip',
      condition: (s, _c, p) => freeMainZones(s, p).length > 0 && futsuTargets(s, p).length > 0,
      activate: (ctx) => { ctx.data.t = targetFrom(ctx, futsuTargets(ctx.s, ctx.player), T5.futsu); },
      resolve: (ctx) => { const t = ctx.data.t as string; if (ctx.s.cards[t]?.loc.zone === 'gy') specialSummon(ctx, t, {}); },
    },
    tributedRitual(M5.FUTSU, 'futsu'),
  ],
});
liteCard({
  cardId: M5.WOUSU,
  note: 'Own procedure (Tribute 1 Reptile from your hand + 1 monster your opponent controls); its lock and Tributed effect are not simulated.',
  procedures: [{
    id: 'm5-wousu-proc', cardId: M5.WOUSU, label: 'Special Summon by Tributing 1 other Reptile from your hand and 1 monster your opponent controls', from: ['hand'], kind: 'special', oncePerTurn: true,
    condition: (s, p, uid) => canTribute(s, p) && s.players[p].hand.some((u) => u !== uid && isReptileD(cd(s, u))) && fieldMonsters(s, other(p)).length > 0 && freeMainZones(s, p).length > 0,
    perform: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      const own = s.players[p].hand.filter((u) => u !== ctx.card.uid && isReptileD(cd(s, u)));
      const a = ctx.choose<string>(T5.wousuReptile, optsOf(s, own));
      const b = ctx.choose<string>(T5.wousuOpp, optsOf(s, monstersOf(s, other(p))));
      tribute(s, a, p); tribute(s, b, p);
      return { position: 'attack' };
    },
  }],
});

// ---------------------------------------------------------------------------------------------- Ritual Spells
interface RitualPlan { r: string; t: string[] }
const mitsuLevel = (s: GameState, u: string) => (s.cards[u].loc.zone === 'mmz' || s.cards[u].loc.zone === 'emz' ? levelOf(s, u) : getCard(s.cards[u].cardId).level ?? 0);
function ritualPlans(s: GameState, p: PlayerId, mode: 'deck' | 'hand'): RitualPlan[] {
  const out: RitualPlan[] = [];
  // Mask of Restrict: no Tributes at all, so no Mitsurugi Ritual Summon (these Rituals cannot banish from the GY instead).
  if (!canTribute(s, p)) return out;
  const rituals = inZone(s, p, mode === 'deck' ? 'deck' : 'hand', reptileRitual, true);
  const fieldReptiles = fieldMonsters(s, p).filter((m) => m.faceUp && isReptile(s, m.uid)).map((m) => m.uid);
  const handReptiles = s.players[p].hand.filter((u) => isReptileD(cd(s, u)));
  const deckReptiles = inZone(s, p, 'deck', isReptileD);
  for (const r of rituals) {
    const lv = getCard(s.cards[r].cardId).level ?? 8;
    const pool = mode === 'deck' ? [...handReptiles, ...fieldReptiles] : [...handReptiles.filter((u) => u !== r), ...fieldReptiles, ...uniqByCard(s, deckReptiles.filter((u) => u !== r))];
    for (const t of levelSubsets(s, pool, lv, mode === 'deck' ? 3 : 2, 'equal', (u) => mitsuLevel(s, u))) {
      const needZone = freeMainZones(s, p).length > 0 || t.some((u) => inMonsterZone(s.cards[u]));
      if (needZone) out.push({ r, t });
      if (out.length >= 10) return out;
    }
  }
  return out;
}
function uniqByCard(s: GameState, uids: string[]): string[] { const seen = new Set<string>(); return uids.filter((u) => { const id = s.cards[u].cardId; if (seen.has(id)) return false; seen.add(id); return true; }); }
function ritualResolve(mode: 'deck' | 'hand') {
  return (ctx: Ctx) => {
    const s = ctx.s; const p = ctx.player;
    const plans = ritualPlans(s, p, mode);
    if (!plans.length) { log(s, 'Mitsurugi Ritual: no legal Ritual Summon'); return; }
    const pl = ctx.choose<RitualPlan>(T5.ritualPlan, plans.map((x) => ({ label: `${cd(s, x.r).name} ← ${x.t.map((u) => `${cd(s, u).name} (${s.cards[u].loc.zone})`).join(' + ')}`, value: x, uid: x.r })));
    for (const u of pl.t) tribute(s, u, p, true);
    const rc = s.cards[pl.r];
    if (!rc || (rc.loc.zone !== 'hand' && rc.loc.zone !== 'deck')) return;
    const from = rc.loc.zone;
    if (specialSummon(ctx, pl.r, { kind: 'ritual' })) { rc.summonMaterials = pl.t.map((u) => s.cards[u].cardId); log(s, `Ritual Summon ${cd(s, pl.r).name} from the ${from}`); }
    if (from === 'deck') shuffleDeck(s, p);
  };
}
liteCard({
  cardId: M5.RITUAL,
  note: 'Both modes: Ritual Summon from the Deck (Tributes from hand/field) or from the hand (up to 2 Tributes from hand/Deck/field).',
  effects: [
    {
      id: 'm5-ritual-deck', cardId: M5.RITUAL, label: 'Ritual Summon 1 Reptile Ritual Monster from your Deck, Tributing Reptiles from your hand or field (total Levels equal)', kind: 'spell', from: ['hand', 'set'], opt: 'hard', optKey: 'ritual-deck',
      tags: ['specialSummon', 'ritualSummon', 'ssFromDeck'], speed: 1,
      condition: (s, _c, p) => ritualPlans(s, p, 'deck').length > 0,
      rule: 'The Ritual Summon happens while the Spell resolves: answer the Summoned monster afterwards (Bottomless Trap Hole, Torrential Tribute). Under Mask of Restrict nothing can be Tributed, so no Ritual Summon. Summoning from the Deck: Ash Blossom works.',
      resolve: ritualResolve('deck'),
    },
    {
      id: 'm5-ritual-hand', cardId: M5.RITUAL, label: 'Ritual Summon 1 Reptile Ritual Monster from your hand, Tributing up to 2 Reptiles from your hand, Deck or field (total Levels equal)', kind: 'spell', from: ['hand', 'set'], opt: 'hard', optKey: 'ritual-hand',
      tags: ['specialSummon', 'ritualSummon'], speed: 1,
      condition: (s, _c, p) => ritualPlans(s, p, 'hand').length > 0,
      rule: 'Tributing Ame no Murakumo from the Deck triggers its "if this card is Tributed" search + revive.',
      resolve: ritualResolve('hand'),
    },
  ],
});
function mirrorPlans(s: GameState, p: PlayerId): RitualPlan[] {
  const out: RitualPlan[] = [];
  if (!canTribute(s, p)) return out;
  for (const r of [...inZone(s, p, 'hand', reptileRitual, true), ...inZone(s, p, 'gy', reptileRitual, true)]) {
    const lv = getCard(s.cards[r].cardId).level ?? 8;
    const pool = [...s.players[p].hand.filter((u) => u !== r && isReptileD(cd(s, u))), ...fieldMonsters(s, p).filter((m) => m.faceUp && isReptile(s, m.uid)).map((m) => m.uid)];
    for (const t of levelSubsets(s, pool, lv, 3, 'atLeast', (u) => mitsuLevel(s, u))) {
      if (freeMainZones(s, p).length > 0 || t.some((u) => inMonsterZone(s.cards[u]))) out.push({ r, t });
      if (out.length >= 10) return out;
    }
  }
  return out;
}
liteCard({
  cardId: M5.MIRROR,
  note: 'Ritual Summon from the hand or GY (Tributes from hand/field, total Levels equal or exceed). Its GY shuffle is not simulated.',
  effects: [{
    id: 'm5-mirror', cardId: M5.MIRROR, label: 'Ritual Summon 1 Reptile Ritual Monster from your hand or GY, Tributing Reptiles from your hand or field', kind: 'spell', from: ['hand', 'set'], opt: 'hard',
    tags: ['specialSummon', 'ritualSummon'], speed: 1,
    condition: (s, _c, p) => mirrorPlans(s, p).length > 0,
    resolve: (ctx) => {
      const s = ctx.s; const p = ctx.player;
      const plans = mirrorPlans(s, p);
      if (!plans.length) { log(s, 'Mitsurugi Mirror: no legal Ritual Summon'); return; }
      const pl = ctx.choose<RitualPlan>(T5.ritualPlan, plans.map((x) => ({ label: `${cd(s, x.r).name} (${s.cards[x.r].loc.zone}) ← ${x.t.map((u) => cd(s, u).name).join(' + ')}`, value: x, uid: x.r })));
      for (const u of pl.t) tribute(s, u, p, true);
      const rc = s.cards[pl.r];
      if (!rc || (rc.loc.zone !== 'hand' && rc.loc.zone !== 'gy')) return;
      if (specialSummon(ctx, pl.r, { kind: 'ritual' })) rc.summonMaterials = pl.t.map((u) => s.cards[u].cardId);
    },
  }],
});
const ritualSpellD = (d: CardData) => d.cardType === 'spell' && d.spellKind === 'ritual';
liteCard({
  cardId: M5.PREP,
  note: 'Adds a Ritual Spell + a Reptile Ritual Monster (any Mitsurugi Ritual Monster counts as "listed").',
  effects: [{
    id: 'm5-prep', cardId: M5.PREP, label: 'Add 1 Ritual Spell from your Deck, and 1 Ritual Monster from your Deck or GY listed on it', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true,
    tags: ['search', 'gyToHand'], speed: 1,
    condition: (s, _c, p) => inZone(s, p, 'deck', ritualSpellD).length > 0,
    resolve: (ctx) => {
      const got = addFromDeck(ctx, ritualSpellD, T5.prepSpell);
      if (!got) return;
      const s = ctx.s; const p = ctx.player;
      const pool = [...(s.players[p].flags.noAddFromDeck ? [] : inZone(s, p, 'deck', reptileRitual, true)), ...inZone(s, p, 'gy', reptileRitual, true)];
      if (!pool.length) return;
      const u = ctx.choose<string>(T5.prepMonster, optsOf(s, pool, (x) => ({ group: s.cards[x].loc.zone })));
      if (s.cards[u].loc.zone === 'deck') addFromDeck(ctx, (d) => d.id === s.cards[u].cardId, T5.prepMonster);
      else addFromZone(ctx, 'gy', (_d, x) => x === u, T5.prepMonster);
    },
  }],
});
const prayersTribs = (s: GameState, p: PlayerId, except: string) => !canTribute(s, p) ? [] : [...s.players[p].hand.filter((u) => u !== except && isReptileD(cd(s, u))), ...fieldMonsters(s, p).filter((m) => m.faceUp && isReptile(s, m.uid)).map((m) => m.uid)];
liteCard({
  cardId: M5.PRAYERS,
  note: 'At activation it can Tribute 1 Reptile to apply both effects (search a Mitsurugi monster; take 800 damage and Special Summon one from hand/GY).',
  effects: [{
    id: 'm5-prayers', cardId: M5.PRAYERS, label: 'You can Tribute 1 Reptile at activation; add 1 "Mitsurugi" monster from your Deck (and, if you Tributed, take 800 damage and Special Summon 1 "Mitsurugi" monster from your hand or GY)', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true,
    tags: (ctx) => (ctx.data.tributed ? ['search', 'specialSummon', 'ssFromGY'] : ['search']), speed: 2,
    condition: (s, _c, p) => inZone(s, p, 'deck', (d) => isMitsu(d) && d.cardType === 'monster').length > 0,
    rule: 'Tributing Ame no Murakumo here (even on your turn) searches, revives it — and its Special Summon destroys all your monsters.',
    activate: (ctx) => {
      const pool = prayersTribs(ctx.s, ctx.player, ctx.card.uid);
      if (!pool.length) return;
      const u = ctx.choose<string | null>(T5.prayersTrib, [...optsOf(ctx.s, pool), { label: 'Do not Tribute', value: null }]);
      if (u) { tribute(ctx.s, u, ctx.player); ctx.data.tributed = true; }
    },
    resolve: (ctx) => {
      addFromDeck(ctx, (d) => isMitsu(d) && d.cardType === 'monster', T5.prayersAdd);
      if (!ctx.data.tributed) return;
      const s = ctx.s; const p = ctx.player;
      inflictDamage(s, p, 800, 'Mitsurugi Prayers');
      const pool = [...inZone(s, p, 'hand', (d) => isMitsu(d) && d.cardType === 'monster'), ...inZone(s, p, 'gy', (d) => isMitsu(d) && d.cardType === 'monster')];
      if (!pool.length || !freeMainZones(s, p).length) return;
      const u = ctx.choose<string | null>(T5.prayersSS, [...optsOf(s, pool, (x) => ({ group: s.cards[x].loc.zone })), { label: 'Do not', value: null }]);
      if (u) specialSummon(ctx, u, {});
    },
  }],
});
const purificationCosts = (s: GameState, p: PlayerId) => fieldMonsters(s, p).filter((m) => m.faceUp && isReptile(s, m.uid) && levelOf(s, m.uid) >= 5).map((m) => m.uid);
liteCard({
  cardId: M5.PURIFICATION,
  note: 'Tribute a Level 5+ Reptile: negate an opponent\'s effect and destroy that card. Its GY effect is not simulated.',
  effects: [{
    id: 'm5-purification', cardId: M5.PURIFICATION, label: 'When your opponent activates a card or effect: Tribute 1 Level 5+ Reptile; negate that effect, and if you do, destroy that card', kind: 'trap', from: ['set'], opt: 'hard',
    tags: ['negate', 'destroy'], speed: 2,
    condition: (s, _c, p) => !!oppLinkTarget(s, p) && purificationCosts(s, p).length > 0 && canTribute(s, p),
    rule: 'Tributing Ame no Murakumo as the cost searches and revives it (its Special Summon wipes your monsters).',
    activate: (ctx) => {
      const l = oppLinkTarget(ctx.s, ctx.player);
      ctx.data.link = l?.id; ctx.data.uid = l?.uid; ctx.data.entry = l?.entryId;
      const u = ctx.choose<string>(T5.purification, optsOf(ctx.s, purificationCosts(ctx.s, ctx.player)));
      tribute(ctx.s, u, ctx.player);
    },
    resolve: (ctx) => {
      const s = ctx.s; const id = ctx.data.link as number;
      const l = s.chain.find((x) => x.id === id);
      if (!l || l.negated) return;
      negateLink(s, id, 'Mitsurugi Great Purification', 'effect');
      const u = ctx.data.uid as string;
      if (s.cards[u] && isOnField(s.cards[u]) && s.cards[u].entryId === ctx.data.entry) destroyWith(ctx, u);
    },
  }],
});

// ---------------------------------------------------------------------------------------------- Extra Deck (bodies)
liteCard({ cardId: 'mudragon-of-the-swamp', note: 'Fusion body (no targeting protection, no Attribute change).', fusion: { text: '2 monsters with the same Attribute but different Types', min: 2, max: 2, check: (s, u) => attributeOf(s, u[0]) === attributeOf(s, u[1]) && raceOf(s, u[0]) !== raceOf(s, u[1]) } });
liteCard({ cardId: 'garura-wings-of-resonant-life', note: 'Fusion body (no damage doubling, no draw).', fusion: { text: '2 monsters with the same Type and Attribute, but different names', min: 2, max: 2, check: (s, u) => attributeOf(s, u[0]) === attributeOf(s, u[1]) && raceOf(s, u[0]) === raceOf(s, u[1]) && s.cards[u[0]].cardId !== s.cards[u[1]].cardId } });
liteCard({ cardId: 'starving-venom-fusion-dragon', note: 'Fusion body (no effects).', fusion: { text: '2 DARK monsters on the field, except Tokens', min: 2, max: 2, check: (s, u) => u.every((x) => attrIs('DARK')(s, x) && isOnField(s.cards[x])) } });
liteCard({ cardId: 'dyna-mondo', note: 'Link body (no shuffle, no Ritual revive).', link: { text: '2 monsters, including a Ritual Monster', min: 2, max: 2, check: (s, u) => assign(s, u, [kindIs('ritual'), any]) } });

export const mitsurugiIds = M5;
export const m5Helpers = { ritualPlans, mirrorPlans, isReptile, raceIs };
