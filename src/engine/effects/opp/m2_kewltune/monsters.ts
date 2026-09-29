/** M2 Kewl Tune — Main Deck monsters: Kewl Tune Cue / Reco / Mix / Clip and Fydraulis Harmonia. */
import { getCard } from '../../../../cards';
import { register, setSupport, type EffectDef, type Ctx } from '../../types';
import { targetFrom, opts, hasTarget, destroyBy } from '../../helpers';
import { rememberTarget, sameTarget } from '../../generic/handtraps';
import { log, other, banish, toHand, toGY, fieldMonsters, spellTrapsControlled, random, data } from '../../../state';
import type { GameState, PlayerId } from '../../../types';
import {
  CUE, RECO, MIX, CLIP, HARMONIA, isKewlTuneMonster, sentAsSynchroMaterial, summonedNotFlip, top, lockTunerOnly, offerSynchro, canSpecialSummonNow,
  claimed, summonTo, lockHarmonia,
} from './core';

// ---------------------------------------------------------------------------------------------------------------
// Material effects ("If this card is sent to the GY as Synchro Material: …"), shared with Kewl Tune Loudness War
// ---------------------------------------------------------------------------------------------------------------
export const oppMonsters = (s: GameState, p: PlayerId) => fieldMonsters(s, other(p)).map((m) => m.uid);
export const oppSpellTraps = (s: GameState, p: PlayerId) => spellTrapsControlled(s, other(p)).map((c) => c.uid);
export const oppFaceDownExtra = (s: GameState, p: PlayerId) => s.players[other(p)].extra.filter((u) => !s.cards[u].faceUp);

export interface MaterialEffect {
  /** Can it be applied now (activation legality)? */
  ok: (s: GameState, p: PlayerId, selfUid: string) => boolean;
  /** Choices made on activation (targets). */
  activate?: (ctx: Ctx) => void;
  apply: (ctx: Ctx) => void;
  tags: ('destroy' | 'bounce' | 'banish')[];
  label: string;
}
export const MATERIAL_EFFECTS: Record<string, MaterialEffect> = {
  [CUE]: {
    label: "Excavate the top 2 cards of your opponent's Deck, banish 1 of them, place the other on the top or bottom", tags: ['banish'],
    ok: (s, p) => s.players[other(p)].deck.length > 0,
    apply: (ctx) => {
      const s = ctx.s; const opp = other(ctx.player); const deck = s.players[opp].deck;
      const exc = deck.slice(0, 2);
      if (!exc.length) return;
      log(s, `Excavated ${exc.map((u) => data(s, u).name).join(', ')} from the top of the Deck`);
      const b = exc.length === 1 ? exc[0] : ctx.choose<string>('Kewl Tune Cue: banish 1 of the excavated cards', opts(s, exc));
      banish(s, b, { byPlayer: ctx.player });
      const rest = exc.filter((u) => u !== b && s.players[opp].deck.includes(u));
      if (!rest.length) return;
      const where = ctx.choose<'top' | 'bottom'>(`Kewl Tune Cue: place ${data(s, rest[0]).name} on the top or bottom of the Deck?`, [{ label: 'Top of the Deck', value: 'top' }, { label: 'Bottom of the Deck', value: 'bottom' }]);
      if (where === 'bottom') { const d2 = s.players[opp].deck; d2.splice(d2.indexOf(rest[0]), 1); d2.push(rest[0]); log(s, `${data(s, rest[0]).name} is placed on the bottom of the Deck`); }
      else log(s, `${data(s, rest[0]).name} stays on top of the Deck`);
    },
  },
  [RECO]: {
    label: 'Target 1 Spell/Trap your opponent controls; destroy it', tags: ['destroy'],
    ok: (s, p, self) => hasTarget(s, p, self, oppSpellTraps(s, p)),
    activate: (ctx) => { const t = targetFrom(ctx, oppSpellTraps(ctx.s, ctx.player), 'Target 1 Spell/Trap your opponent controls'); rememberTarget(ctx, t); ctx.data.target = t; },
    apply: (ctx) => { const t = ctx.data.target as string; if (t && sameTarget(ctx, t)) destroyBy(ctx, t); },
  },
  [MIX]: {
    label: 'Target 1 monster your opponent controls; destroy it', tags: ['destroy'],
    ok: (s, p, self) => hasTarget(s, p, self, oppMonsters(s, p)),
    activate: (ctx) => { const t = targetFrom(ctx, oppMonsters(ctx.s, ctx.player), 'Target 1 monster your opponent controls'); rememberTarget(ctx, t); ctx.data.target = t; },
    apply: (ctx) => { const t = ctx.data.target as string; if (t && sameTarget(ctx, t)) destroyBy(ctx, t); },
  },
  [CLIP]: {
    label: "Banish (face-up) 1 random face-down card from your opponent's Extra Deck", tags: ['banish'],
    ok: (s, p) => oppFaceDownExtra(s, p).length > 0,
    apply: (ctx) => {
      const pool = oppFaceDownExtra(ctx.s, ctx.player);
      if (!pool.length) return;
      const u = pool[Math.floor(random(ctx.s) * pool.length)];
      banish(ctx.s, u, { byPlayer: ctx.player });
      log(ctx.s, `Kewl Tune Clip banishes ${data(ctx.s, u).name} (random) from the Extra Deck`);
    },
  },
};

function materialTrigger(cardId: string, id: string): EffectDef {
  const me = MATERIAL_EFFECTS[cardId];
  return {
    id, cardId, label: `Sent to the GY as Synchro Material: ${me.label}`, kind: 'trigger', from: ['gy'], opt: 'hard', optKey: 'material', tags: me.tags, speed: 1,
    trigger: (ev, c) => sentAsSynchroMaterial(ev, c.uid),
    condition: (s, c, p) => me.ok(s, p, c.uid),
    activate: me.activate,
    resolve: (ctx) => me.apply(ctx),
    rule: 'Hand materials count too: a Kewl Tune used from the hand (through another Kewl Tune\'s clause) is also "sent to the GY as Synchro Material".',
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Kewl Tune Cue
// ---------------------------------------------------------------------------------------------------------------
/** Tuners Cue can Special Summon, one per (name, location). */
export function cueTargets(s: GameState, p: PlayerId): string[] {
  const ps = s.players[p];
  const out: string[] = []; const seen = new Set<string>();
  for (const [zone, list] of [['hand', ps.hand], ['deck', ps.deck], ['gy', ps.gy]] as const) for (const u of list) {
    const d = getCard(s.cards[u].cardId);
    if (d.cardType !== 'monster' || !d.isTuner || d.id === CUE) continue;
    const k = `${d.id}@${zone}`; if (seen.has(k)) continue; seen.add(k);
    out.push(u);
  }
  return out;
}
const cueSS: EffectDef = {
  id: 'm2-cue-ss', cardId: CUE, label: 'Normal Summoned: Special Summon 1 Tuner from your hand, Deck or GY, except "Kewl Tune Cue" (then only Tuners can be Special Summoned this turn)', kind: 'trigger', from: ['field'], opt: 'hard', optKey: 'ss', tags: ['specialSummon', 'ssFromDeck', 'ssFromGY'], speed: 1,
  trigger: (ev, c) => ev.t === 'summon' && ev.uid === c.uid && ev.kind === 'normal',
  condition: (s, _c, p) => s.players[p].mmz.includes(null) && cueTargets(s, p).length > 0,
  rule: 'A Normal Summon trigger that Special Summons from the hand, Deck or GY: Ash Blossom (Deck) and Ghost Belle (GY) can answer it; Bottomless Trap Hole / Torrential Tribute wait for the Summons to succeed. Infinite Impermanence on Cue negates this AND its hand-material clause for the turn.',
  resolve: (ctx) => {
    const s = ctx.s;
    const cands = cueTargets(s, ctx.player);
    if (cands.length && s.players[ctx.player].mmz.includes(null)) {
      const u = ctx.choose<string>('Kewl Tune Cue: Special Summon 1 Tuner from your hand, Deck or GY (except "Kewl Tune Cue")', opts(s, cands, (x) => ({ group: s.cards[x].loc.zone, label: `${data(s, x).name} (${s.cards[x].loc.zone === 'deck' ? 'Deck' : s.cards[x].loc.zone === 'gy' ? 'GY' : 'hand'})` })));
      summonTo(ctx, u);
    }
    lockTunerOnly(s, ctx.player, 'Kewl Tune Cue');
  },
};

// ---------------------------------------------------------------------------------------------------------------
// Kewl Tune Reco / Mix: "If this card is Normal or Special Summoned: add 1 "Kewl Tune" monster from your Deck or GY, except a Level N monster"
// ---------------------------------------------------------------------------------------------------------------
export function kewlAddCandidates(s: GameState, p: PlayerId, exceptLevel: number): string[] {
  const ps = s.players[p];
  const out: string[] = []; const seen = new Set<string>();
  const lists: ['deck' | 'gy', string[]][] = [['gy', ps.gy]];
  if (!ps.flags.noAddFromDeck) lists.unshift(['deck', ps.deck]);
  for (const [zone, list] of lists) for (const u of list) {
    const d = getCard(s.cards[u].cardId);
    if (!isKewlTuneMonster(d) || d.level === exceptLevel) continue;
    const k = `${d.id}@${zone}`; if (seen.has(k)) continue; seen.add(k);
    out.push(u);
  }
  return out;
}
function kewlAdd(id: string, cardId: string, exceptLevel: number): EffectDef {
  return {
    id, cardId, label: `Normal/Special Summoned: add 1 "Kewl Tune" monster (except a Level ${exceptLevel}) from your Deck or GY to your hand`, kind: 'trigger', from: ['field'], opt: 'hard', optKey: 'add', tags: ['search', 'gyToHand'], speed: 1,
    trigger: (ev, c) => summonedNotFlip(ev, c.uid),
    condition: (s, _c, p) => kewlAddCandidates(s, p, exceptLevel).length > 0,
    rule: 'The effect can add from the Deck OR the GY, so it "includes" a search (Ash Blossom, Droll & Lock Bird) and a GY add (Ghost Belle).',
    resolve: (ctx) => {
      const s = ctx.s;
      const cands = kewlAddCandidates(s, ctx.player, exceptLevel);
      if (!cands.length) { log(s, 'No "Kewl Tune" monster can be added'); return; }
      const u = ctx.choose<string>(`${getCard(cardId).name}: add 1 "Kewl Tune" monster (except Level ${exceptLevel}) from your Deck or GY`, opts(s, cands, (x) => ({ group: s.cards[x].loc.zone, label: `${data(s, x).name} (${s.cards[x].loc.zone === 'deck' ? 'Deck' : 'GY'})` })));
      const from = s.cards[u].loc.zone;
      toHand(s, u);
      log(s, `${ctx.player === 0 ? 'You' : 'Opponent'} added ${data(s, u).name} from the ${from === 'deck' ? 'Deck' : 'GY'} to the hand`);
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Kewl Tune Clip: "During your opponent's Main Phase, if this card is in your hand (Quick Effect): Special Summon this card, then … Synchro Summon 1 Tuner Synchro Monster"
// ---------------------------------------------------------------------------------------------------------------
const clipSS: EffectDef = {
  id: 'm2-clip-ss', cardId: CLIP, label: "Opponent's Main Phase (Quick Effect): Special Summon this card from your hand, then you can Synchro Summon 1 Tuner Synchro Monster", kind: 'quick', from: ['hand'], opt: 'hard', optKey: 'ss', tags: ['specialSummon'], speed: 2, oppTurnOnly: true, phases: ['main1', 'main2'],
  condition: (s, _c, p) => canSpecialSummonNow(s, p, CLIP),
  rule: 'The Synchro Summon happens during the Chain, right after this effect resolves: there is no Summon-negation window for it; Torrential Tribute / Bottomless Trap Hole can answer it once the Chain has resolved.',
  resolve: (ctx) => {
    if (ctx.card.loc.zone !== 'hand') return;
    if (!summonTo(ctx, ctx.card.uid)) return;
    offerSynchro(ctx, { tunerOnly: true, title: 'Kewl Tune Clip: you can Synchro Summon 1 Tuner Synchro Monster' });
  },
};

// ---------------------------------------------------------------------------------------------------------------
// Fydraulis Harmonia (shared with M3/M6 lists: registered only if no other module did)
// ---------------------------------------------------------------------------------------------------------------
const edSynchros = (s: GameState, p: PlayerId) => s.players[p].extra.filter((u) => !s.cards[u].faceUp && getCard(s.cards[u].cardId).monsterKind === 'synchro');
const harmonia: EffectDef = {
  id: 'm2-harmonia', cardId: HARMONIA, label: 'When a monster your opponent controls activates its effect: reveal this + up to 5 Synchros in your Extra Deck (2+: Special Summon this; 4+: send 1 revealed Synchro to the GY; 6: destroy 1 opponent monster)', kind: 'quick', from: ['hand'], opt: 'hard', speed: 2,
  tags: (ctx) => { const n = Number(ctx.data.n ?? 1); return n >= 6 ? ['specialSummon', 'destroy'] : n >= 2 ? ['specialSummon'] : []; },
  condition: (s, _c, p) => { const l = top(s); return !!l && l.controller !== p && l.monsterEffect && (l.fromZone === 'mmz' || l.fromZone === 'emz'); },
  rule: 'Only a monster your opponent CONTROLS (on the field) triggers it: not hand traps or GY effects. The destroy does not target. Afterwards, until the end of your next turn, you cannot activate the effects of non-Synchro monsters Special Summoned from the Extra Deck.',
  activate: (ctx) => {
    const pool = edSynchros(ctx.s, ctx.player);
    const picks = pool.length ? ctx.chooseMany<string>('Fydraulis Harmonia: reveal up to 5 Synchro Monsters in your Extra Deck', opts(ctx.s, pool), 0, Math.min(5, pool.length)) : [];
    ctx.data.revealed = picks; ctx.data.n = 1 + picks.length;
    log(ctx.s, `Fydraulis Harmonia: revealed itself${picks.length ? ` and ${picks.map((u) => data(ctx.s, u).name).join(', ')}` : ''} (${1 + picks.length} cards)`);
  },
  resolve: (ctx) => {
    const s = ctx.s; const n = Number(ctx.data.n ?? 1); const p = ctx.player;
    if (n >= 2 && ctx.card.loc.zone === 'hand') summonTo(ctx, ctx.card.uid);
    if (n >= 4) {
      const rev = ((ctx.data.revealed as string[]) ?? []).filter((u) => s.cards[u].loc.zone === 'extra' && !s.cards[u].faceUp);
      if (rev.length) { const u = rev.length === 1 ? rev[0] : ctx.choose<string>('Fydraulis Harmonia: send 1 revealed Synchro Monster to the GY', opts(s, rev)); toGY(s, u, { byEffect: true, byPlayer: p, effectCard: ctx.card.uid }); log(s, `${data(s, u).name} is sent from the Extra Deck to the GY`); }
    }
    if (n >= 6) {
      const mons = fieldMonsters(s, other(p)).map((m) => m.uid);
      if (mons.length) { const u = ctx.choose<string>('Fydraulis Harmonia: destroy 1 monster your opponent controls', opts(s, mons)); destroyBy(ctx, u); }
    }
    const until = s.turnPlayer === p ? s.turn + 2 : s.turn + 1;
    lockHarmonia(s, p, until);
    log(s, 'Fydraulis Harmonia: until the end of your next turn you cannot activate the effects of monsters Special Summoned from the Extra Deck, except Synchro Monsters');
  },
};

register([cueSS, materialTrigger(CUE, 'm2-cue-gy'), kewlAdd('m2-reco-add', RECO, 3), materialTrigger(RECO, 'm2-reco-gy'), kewlAdd('m2-mix-add', MIX, 2), materialTrigger(MIX, 'm2-mix-gy'), clipSS, materialTrigger(CLIP, 'm2-clip-gy')]);
setSupport(CUE, 'full', 'Material clause, Normal Summon trigger (+ Tuner-only lock) and material trigger (excavate 2, banish 1, top/bottom) implemented.');
setSupport(RECO, 'full');
setSupport(MIX, 'full');
setSupport(CLIP, 'full', 'Its Synchro Summon happens right after the Quick Effect resolves: negatable by Summon negation when the effect was Chain Link 1 (RULES_SCOPE §4).');
if (!claimed(HARMONIA)) {
  register([harmonia]);
  setSupport(HARMONIA, 'full', 'The Extra Deck lock is enforced for non-Synchro monsters Special Summoned from the Extra Deck.');
}
