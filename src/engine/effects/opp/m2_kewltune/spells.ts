/** M2 Kewl Tune — Spells/Traps: JJ "Kewl Tune", Kewl Tune Synchro, Synchro Overtake, Duelist Genesis, Over Tuning,
 *  The Fallen & The Virtuous (shared), Mannadium Reframing (side). */
import { getCard, inArchetype, findCardByName } from '../../../../cards';
import { register, setSupport, IllegalChoice, type EffectDef, type Ctx } from '../../types';
import { registerContinuous, effectsNegated, tributeForbidden } from '../../../continuous';
import { registerProcedure } from '../../../summon';
import { targetFrom, opts, hasTarget, destroyBy, addFromDeck, faceUpCardsOnField } from '../../helpers';
import { rememberTarget, sameTarget } from '../../generic/handtraps';
import {
  log, other, toHand, toGY, data, currentName, faceUpMonsters, fieldMonsters, freeMainZones, isTunerNow, levelOf, isOnField, emit,
} from '../../../state';
import { negateLink } from '../../../commands';
import type { GameState, PlayerId } from '../../../types';
import {
  JJ, KTS, OVERTAKE, GENESIS, FV, OVER_TUNING, REFRAMING, LOUDNESS_WAR, CUE, RECO, MIX, CLIP, top, isKewlTune, isKewlTuneMonster, lockTunerOnly,
  lockExtraDeckSynchroOnly, offerSynchro, summonTo, canSpecialSummonNow, hasTunerInFieldOrGY, myFieldTuners, claimed, mentionsAlbaz,
} from './core';

// ---------------------------------------------------------------------------------------------------------------
// JJ "Kewl Tune" (Field Spell)
// ---------------------------------------------------------------------------------------------------------------
export const JJ_NS_USED = 'm2:jjNS';
/** Does `p` control a face-up JJ whose effects apply? */
export function jjActive(s: GameState, p: PlayerId): boolean {
  const u = s.players[p].field;
  if (!u) return false;
  const c = s.cards[u];
  return c.cardId === JJ && c.faceUp && !effectsNegated(s, c);
}
const jjActivate: EffectDef = {
  id: 'm2-jj-activate', cardId: JJ, label: 'Activate (Field Spell): 1 additional Tuner Normal Summon each turn; Loudness War +3300 ATK; Tribute a Tuner to add/Special Summon a "Kewl Tune" monster', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: [], speed: 1,
  rule: 'Activating the Field Spell is a Spell Card activation (Mystical Space Typhoon or Galaxy Cyclone can destroy it in response). Its extra Normal Summon is a real Normal Summon: Torrential Tribute and Bottomless Trap Hole can answer it, Primite Roar\'s GY effect triggers on it, and Kewl Tune Cue\'s "If this card is Normal Summoned" triggers.',
  resolve: (ctx) => { log(ctx.s, 'JJ "Kewl Tune" is active'); },
};
const kewlDeckMonsters = (s: GameState, p: PlayerId) => {
  const seen = new Set<string>();
  return s.players[p].deck.filter((u) => { const d = getCard(s.cards[u].cardId); if (!isKewlTuneMonster(d) || seen.has(d.id)) return false; seen.add(d.id); return true; });
};
const jjIgnition: EffectDef = {
  id: 'm2-jj-tribute', cardId: JJ, label: 'Tribute 1 Tuner: add to your hand or Special Summon 1 "Kewl Tune" monster from your Deck (then only Tuners can be Special Summoned this turn)', kind: 'ignition', from: ['field'], opt: 'hard', tags: ['search', 'ssFromDeck', 'specialSummon'], speed: 1,
  condition: (s, c, p) => c.loc.zone === 'field' && !tributeForbidden(s, p) && myFieldTuners(s, p).length > 0 && kewlDeckMonsters(s, p).length > 0,
  rule: 'Tributing is the cost (a Tribute, not "used as Synchro Material": the Tributed Kewl Tune\'s material trigger does not activate). The effect can add OR Special Summon from the Deck: Ash Blossom can negate it. Not under Mask of Restrict (no Tributes).',
  activate: (ctx) => {
    const cands = myFieldTuners(ctx.s, ctx.player);
    const t = cands.length === 1 ? cands[0] : ctx.choose<string>('JJ "Kewl Tune": Tribute 1 Tuner you control (cost)', opts(ctx.s, cands));
    toGY(ctx.s, t, { asMaterial: 'tribute', byPlayer: ctx.player });
    log(ctx.s, `${data(ctx.s, t).name} is Tributed (cost)`);
  },
  resolve: (ctx) => {
    const s = ctx.s; const p = ctx.player;
    const cands = kewlDeckMonsters(s, p);
    const options = cands.flatMap((u) => [
      ...(s.players[p].flags.noAddFromDeck ? [] : [{ label: `Add ${data(s, u).name} to your hand`, value: `add:${u}`, uid: u }]),
      ...(canSpecialSummonNow(s, p, s.cards[u].cardId) ? [{ label: `Special Summon ${data(s, u).name}`, value: `ss:${u}`, uid: u }] : []),
    ]);
    if (options.length) {
      const pick = ctx.choose<string>('JJ "Kewl Tune": add to your hand or Special Summon 1 "Kewl Tune" monster from your Deck', options);
      const [mode, u] = pick.split(':');
      if (mode === 'add') { toHand(s, u); log(s, `${p === 0 ? 'You' : 'Opponent'} added ${data(s, u).name} from the Deck to the hand`); }
      else summonTo(ctx, u);
    } else log(s, 'JJ "Kewl Tune": nothing can be added or Special Summoned');
    lockTunerOnly(s, p, 'JJ "Kewl Tune"');
  },
};
registerContinuous([{
  id: 'm2-jj-lw-atk', cardId: JJ, where: 'fieldZone', label: 'Each "Kewl Tune Loudness War" you control gains 3300 ATK while your opponent has a Tuner in their field or GY',
  atkMod: (s, self, t) => (t.controller === self.controller && t.cardId === LOUDNESS_WAR && hasTunerInFieldOrGY(s, other(self.controller)) ? 3300 : 0),
}]);
/** "You can Normal Summon 1 Tuner during your Main Phase each turn, in addition to your Normal Summon/Set (you can only gain this effect once per turn)." */
export const JJ_NS_LABEL = 'Normal Summon (JJ "Kewl Tune": 1 additional Tuner Normal Summon)';
const JJ_NS_TUNERS = [CUE, RECO, MIX, CLIP, 'ash-blossom-and-joyous-spring', 'ghost-ogre-and-snow-rabbit', 'ghost-belle-and-haunted-mansion', 'effect-veiler'];
registerProcedure(JJ_NS_TUNERS.map((id) => ({
  id: `m2-jj-ns:${id}`, cardId: id, label: JJ_NS_LABEL, from: ['hand' as const], kind: 'normal' as const,
  condition: (s: GameState, p: PlayerId, uid: string) => jjActive(s, p) && !s.players[p].flags.turnMem[JJ_NS_USED] && isTunerNow(s, uid) && levelOf(s, uid) <= 4 && freeMainZones(s, p).length > 0,
  perform: (ctx: Ctx) => {
    ctx.s.players[ctx.player].flags.turnMem[JJ_NS_USED] = true;
    const z = freeMainZones(ctx.s, ctx.player);
    if (!z.length) throw new IllegalChoice('No free Main Monster Zone');
    return { zone: z[0], position: 'attack' as const };
  },
})));

// ---------------------------------------------------------------------------------------------------------------
// Kewl Tune Synchro (Quick-Play)
// ---------------------------------------------------------------------------------------------------------------
const ktsActivations = (s: GameState, p: PlayerId) => s.players[p].activatedNames.filter((n) => n === 'Kewl Tune Synchro').length;
const kts: EffectDef = {
  id: 'm2-kts', cardId: KTS, label: 'Add 1 "Kewl Tune" card from your Deck (except "Kewl Tune Synchro"), then you can Synchro Summon 1 Tuner Synchro Monster (up to 2 per turn)', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['search', 'synchroSummon'], speed: 2,
  condition: (s, _c, p) => ktsActivations(s, p) < 2 && s.players[p].deck.some((u) => { const d = getCard(s.cards[u].cardId); return isKewlTune(d.name) && d.id !== KTS; }),
  rule: 'One effect does both: Ash Blossom on it stops the search AND the Synchro Summon. The Synchro Summon happens during the Chain (no Summon-negation window).',
  resolve: (ctx) => {
    const added = addFromDeck(ctx, (d) => isKewlTune(d.name) && d.id !== KTS, 'Kewl Tune Synchro: add 1 "Kewl Tune" card from your Deck (except "Kewl Tune Synchro")');
    if (added) offerSynchro(ctx, { tunerOnly: true, title: 'Kewl Tune Synchro: you can Synchro Summon 1 Tuner Synchro Monster' });
    lockTunerOnly(ctx.s, ctx.player, 'Kewl Tune Synchro');
  },
};

// ---------------------------------------------------------------------------------------------------------------
// Synchro Overtake
// ---------------------------------------------------------------------------------------------------------------
/** Named Synchro Materials printed on a Synchro Monster ("Kewl Tune Mix" + 1+ Tuners → Kewl Tune Mix). */
export function namedMaterials(cardId: string): string[] {
  const m = getCard(cardId).materials ?? '';
  return [...m.matchAll(/"([^"]+)"/g)].map((x) => x[1]).filter((n) => !!findCardByName(n));
}
function overtakeSources(s: GameState, p: PlayerId, name: string): string[] {
  const out: string[] = []; const seen = new Set<string>();
  for (const [z, list] of [['deck', s.players[p].deck], ['gy', s.players[p].gy]] as const) for (const u of list) {
    if (getCard(s.cards[u].cardId).name !== name || seen.has(z)) continue; seen.add(z); out.push(u);
  }
  return out;
}
function overtakeReveals(s: GameState, p: PlayerId): string[] {
  const seen = new Set<string>();
  return s.players[p].extra.filter((u) => {
    const c = s.cards[u]; const d = getCard(c.cardId);
    if (c.faceUp || d.monsterKind !== 'synchro' || seen.has(d.id)) return false;
    if (!namedMaterials(d.id).some((n) => overtakeSources(s, p, n).length > 0)) return false;
    seen.add(d.id); return true;
  });
}
const overtake: EffectDef = {
  id: 'm2-overtake', cardId: OVERTAKE, label: 'Reveal 1 Synchro Monster in your Extra Deck; add to your hand or Special Summon 1 Synchro Material named on it, from your Deck or GY', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true, tags: ['search', 'ssFromDeck', 'specialSummon', 'ssFromGY', 'gyToHand'], speed: 1,
  condition: (s, _c, p) => overtakeReveals(s, p).length > 0,
  rule: 'It can add OR Special Summon from the Deck or GY, so Ash Blossom and Ghost Belle can both answer it. The Extra Deck lock applies from activation.',
  activate: (ctx) => { lockExtraDeckSynchroOnly(ctx.s, ctx.player, 'Synchro Overtake'); },
  resolve: (ctx) => {
    const s = ctx.s; const p = ctx.player;
    const reveals = overtakeReveals(s, p);
    if (!reveals.length) { log(s, 'Synchro Overtake: nothing to reveal'); return; }
    const syn = ctx.choose<string>('Synchro Overtake: reveal 1 Synchro Monster in your Extra Deck', opts(s, reveals, (u) => ({ hint: getCard(s.cards[u].cardId).materials })));
    log(s, `Synchro Overtake reveals ${data(s, syn).name}`);
    const names = namedMaterials(s.cards[syn].cardId).filter((n) => overtakeSources(s, p, n).length > 0);
    const name = names.length === 1 ? names[0] : ctx.choose<string>('Choose 1 of the Synchro Materials mentioned on it', names.map((n) => ({ label: n, value: n })));
    const srcs = overtakeSources(s, p, name);
    const options = srcs.flatMap((u) => {
      const z = s.cards[u].loc.zone === 'deck' ? 'Deck' : 'GY';
      return [
        ...(z === 'Deck' && s.players[p].flags.noAddFromDeck ? [] : [{ label: `Add ${name} from your ${z} to your hand`, value: `add:${u}`, uid: u }]),
        ...(canSpecialSummonNow(s, p, s.cards[u].cardId) ? [{ label: `Special Summon ${name} from your ${z}`, value: `ss:${u}`, uid: u }] : []),
      ];
    });
    if (!options.length) { log(s, `Synchro Overtake: ${name} can be neither added nor Special Summoned`); return; }
    const pick = ctx.choose<string>(`Synchro Overtake: add or Special Summon ${name}`, options);
    const [mode, u] = pick.split(':');
    if (mode === 'add') { toHand(s, u); log(s, `${p === 0 ? 'You' : 'Opponent'} added ${name} to the hand`); }
    else summonTo(ctx, u);
  },
};

// ---------------------------------------------------------------------------------------------------------------
// Duelist Genesis
// ---------------------------------------------------------------------------------------------------------------
const synchroST = (d: ReturnType<typeof getCard>) => d.cardType !== 'monster' && inArchetype(d.name, 'Synchro');
const genesis: EffectDef = {
  id: 'm2-genesis', cardId: GENESIS, label: 'If you have a Tuner on your field or in your GY: add 1 "Synchro" Spell/Trap from your Deck (Kewl Tune Synchro, Synchro Overtake)', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true, tags: ['search'], speed: 1,
  condition: (s, _c, p) => hasTunerInFieldOrGY(s, p) && s.players[p].deck.some((u) => synchroST(getCard(s.cards[u].cardId))),
  rule: '"Kewl Tune Synchro" and "Synchro Overtake" are "Synchro" cards (the name contains "Synchro").',
  resolve: (ctx) => { addFromDeck(ctx, (d) => synchroST(d), 'Duelist Genesis: add 1 "Synchro" Spell/Trap from your Deck'); },
};

// ---------------------------------------------------------------------------------------------------------------
// Over Tuning
// ---------------------------------------------------------------------------------------------------------------
function overTuningTargets(s: GameState, p: PlayerId): string[] {
  const out: string[] = []; const seen = new Set<string>();
  const ps = s.players[p];
  for (const [z, list] of [['hand', ps.hand], ['deck', ps.deck], ['gy', ps.gy]] as const) for (const u of list) {
    const d = getCard(s.cards[u].cardId);
    if (d.cardType !== 'monster' || !d.isTuner || !canSpecialSummonNow(s, p, d.id)) continue;
    const k = `${d.id}@${z}`; if (seen.has(k)) continue; seen.add(k); out.push(u);
  }
  return out;
}
const overTuning: EffectDef = {
  id: 'm2-over-tuning', cardId: OVER_TUNING, label: 'If you control a Tuner: Special Summon 1 Tuner from your hand, Deck or GY (then only Synchro Monsters from the Extra Deck this turn)', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true, tags: ['specialSummon', 'ssFromDeck', 'ssFromGY'], speed: 1,
  condition: (s, _c, p) => myFieldTuners(s, p).length > 0 && overTuningTargets(s, p).length > 0,
  resolve: (ctx) => {
    const s = ctx.s; const p = ctx.player;
    const cands = overTuningTargets(s, p);
    if (cands.length && freeMainZones(s, p).length) {
      const u = ctx.choose<string>('Over Tuning: Special Summon 1 Tuner from your hand, Deck or GY', opts(s, cands, (x) => ({ group: s.cards[x].loc.zone, label: `${data(s, x).name} (${s.cards[x].loc.zone === 'deck' ? 'Deck' : s.cards[x].loc.zone === 'gy' ? 'GY' : 'hand'})` })));
      summonTo(ctx, u);
    }
    lockExtraDeckSynchroOnly(s, p, 'Over Tuning');
  },
};

// ---------------------------------------------------------------------------------------------------------------
// The Fallen & The Virtuous (shared with M1/M4/M6/M7 lists: registered only if no other module did)
// ---------------------------------------------------------------------------------------------------------------
const albazFodder = (s: GameState, p: PlayerId) => s.players[p].extra.filter((u) => !s.cards[u].faceUp && getCard(s.cards[u].cardId).cardType === 'monster' && mentionsAlbaz(getCard(s.cards[u].cardId)));
const hasEcclesia = (s: GameState, p: PlayerId) => [...faceUpMonsters(s, p).map((m) => m.uid), ...s.players[p].gy].some((u) => inArchetype(currentName(s, u), 'Ecclesia') && getCard(s.cards[u].cardId).cardType === 'monster');
const gyMonstersBoth = (s: GameState) => [...s.players[0].gy, ...s.players[1].gy].filter((u) => getCard(s.cards[u].cardId).cardType === 'monster');
const fv: EffectDef = {
  id: 'm2-fv', cardId: FV, label: 'Send 1 monster that mentions "Fallen of Albaz" from your Extra Deck to the GY, then target 1 face-up card on the field; destroy it — OR (with an "Ecclesia" monster) Special Summon 1 monster from either GY', kind: 'spell', from: ['hand', 'set'], opt: 'none', oncePerTurnCard: true, speed: 2,
  tags: (ctx) => (ctx.data.mode === 'revive' ? ['specialSummon', 'ssFromGY'] : ['destroy']),
  condition: (s, c, p) => (albazFodder(s, p).length > 0 && hasTarget(s, p, c.uid, faceUpCardsOnField(s).filter((u) => u !== c.uid))) || (hasEcclesia(s, p) && freeMainZones(s, p).length > 0 && hasTarget(s, p, c.uid, gyMonstersBoth(s))),
  rule: 'Sending the Extra Deck monster happens on activation (a cost-like part): negating the card does not return it. It targets: "cannot be destroyed" (Eldlich\'s return, an Attack-Position Bagooska) stops it.',
  activate: (ctx) => {
    const s = ctx.s; const p = ctx.player;
    const modes: { label: string; value: string }[] = [];
    if (albazFodder(s, p).length && hasTarget(s, p, ctx.card.uid, faceUpCardsOnField(s).filter((u) => u !== ctx.card.uid))) modes.push({ label: 'Send a "Fallen of Albaz" monster from the Extra Deck; destroy 1 face-up card', value: 'destroy' });
    if (hasEcclesia(s, p) && freeMainZones(s, p).length && hasTarget(s, p, ctx.card.uid, gyMonstersBoth(s))) modes.push({ label: 'Special Summon 1 monster from either GY', value: 'revive' });
    const mode = modes.length === 1 ? modes[0].value : ctx.choose<string>('The Fallen & The Virtuous: activate 1 of these effects', modes);
    ctx.data.mode = mode;
    if (mode === 'destroy') {
      const fod = albazFodder(s, p);
      const seen = new Set<string>(); const uniq = fod.filter((u) => { if (seen.has(s.cards[u].cardId)) return false; seen.add(s.cards[u].cardId); return true; });
      const f = uniq.length === 1 ? uniq[0] : ctx.choose<string>('Send 1 monster that mentions "Fallen of Albaz" from your Extra Deck to the GY', opts(s, uniq));
      toGY(s, f, { byPlayer: p }); log(s, `${data(s, f).name} is sent from the Extra Deck to the GY`);
      const t = targetFrom(ctx, faceUpCardsOnField(s).filter((u) => u !== ctx.card.uid), 'Target 1 face-up card on the field');
      rememberTarget(ctx, t); ctx.data.target = t;
    } else {
      const t = targetFrom(ctx, gyMonstersBoth(s), 'Target 1 monster in either GY');
      ctx.data.target = t;
    }
  },
  resolve: (ctx) => {
    const t = ctx.data.target as string;
    if (ctx.data.mode === 'destroy') { if (sameTarget(ctx, t)) destroyBy(ctx, t); return; }
    if (ctx.s.cards[t]?.loc.zone === 'gy') summonTo(ctx, t, { player: ctx.player });
  },
};

// ---------------------------------------------------------------------------------------------------------------
// Mannadium Reframing (Counter Trap, side deck)
// ---------------------------------------------------------------------------------------------------------------
const controlsSynchro = (s: GameState, p: PlayerId) => faceUpMonsters(s, p).some((m) => getCard(m.cardId).monsterKind === 'synchro' && !m.trapMonster);
const hasStarfrostOrStats = (s: GameState, p: PlayerId) => [...fieldMonsters(s, p).filter((m) => m.faceUp).map((m) => m.uid), ...s.players[p].gy].some((u) => {
  const d = getCard(s.cards[u].cardId);
  if (d.cardType !== 'monster') return false;
  return currentName(s, u) === 'Visas Starfrost' || d.name === 'Visas Starfrost' || (d.atk === 1500 && d.def === 2100);
});
const reframing: EffectDef = {
  id: 'm2-reframing', cardId: REFRAMING, label: 'When a Spell/Trap Card or monster effect is activated while you control a Synchro Monster: negate the activation (then destroy it with "Visas Starfrost" or a 1500/2100 monster on your field or in your GY)', kind: 'trap', from: ['set'], opt: 'hard', optKey: 'negate', tags: ['negate', 'destroy'], speed: 3,
  condition: (s, _c, p) => { const l = top(s); return !!l && !l.negated && l.controller !== p && controlsSynchro(s, p) && ((l.cardActivation && l.cardType !== 'monster') || l.monsterEffect); },
  rule: 'Visas Amritara is "Visas Starfrost" only on the field: in the GY it does not enable the destroy.',
  activate: (ctx) => { ctx.data.linkId = top(ctx.s)!.id; },
  resolve: (ctx) => {
    const s = ctx.s; const l = s.chain.find((x) => x.id === ctx.data.linkId);
    if (!l) return;
    negateLink(s, l.id, 'Mannadium Reframing', 'activation');
    if (!hasStarfrostOrStats(s, ctx.player)) return;
    const c = s.cards[l.uid];
    if (!c) return;
    const same = isOnField(c) ? c.entryId === l.entryId : c.loc.zone === 'hand' && l.fromZone === 'hand';
    if (!same) return;
    const go = ctx.choose<boolean>('Mannadium Reframing: destroy the negated card?', [{ label: 'Destroy it', value: true }, { label: 'No', value: false }]);
    if (!go) return;
    if (isOnField(c)) destroyBy(ctx, c.uid);
    else { emit(s, { t: 'destroy', uid: c.uid, by: 'effect', player: c.controller, byPlayer: ctx.player }); toGY(s, c.uid, { byEffect: true, byPlayer: ctx.player }); }
  },
};

register([jjActivate, jjIgnition, kts, overtake, genesis, overTuning, reframing]);
setSupport(JJ, 'full', 'Its additional Tuner Normal Summon is offered as a separate Normal Summon (it opens the Summon-negation window like any Normal Summon).');
setSupport(KTS, 'full', '"Up to 2 per turn" is counted on activations. The Synchro Summon happens right after it resolves: negatable by Summon negation when it was Chain Link 1 (RULES_SCOPE §4).');
setSupport(OVERTAKE, 'full', 'Named Synchro Materials are the quoted card names in the material line (Remix → Kewl Tune Mix, RS → Kewl Tune Reco, Crackle → Kewl Tune Clip).');
setSupport(GENESIS, 'full');
setSupport(OVER_TUNING, 'full');
setSupport(REFRAMING, 'partial', 'Its first effect is implemented; the GY effect ("shuffle up to 3 Mannadium monsters") is not (no Mannadium monster in any list).');
if (!claimed(FV)) { register([fv]); setSupport(FV, 'full'); }
