/**
 * The Primite engine of Primite Traps: Primite Lordly Lode, Primite Roar, Primite Drillbeam.
 * Official texts: src/cards/cardData.ts (never edited). Every declare-a-name choice lists the names that make sense first and
 * still allows any legal name (docs/PRIMITE_PLAN.md §5).
 */
import { getCard, inArchetype } from '../../../cards';
import { register, setSupport, type EffectDef } from '../types';
import { registerContinuous, addTimedMod } from '../../continuous';
import { targetFrom, opts, hasTarget, canAffect, setCard, reveal, faceUpCardsOnField, declareName, allNormalMonsterNames, uniqueByCard } from '../helpers';
import { rememberTarget, sameTarget } from '../generic/handtraps';
import {
  log, toHand, banish, faceUpMonsters, fieldMonsters, isNormalMonsterNow, levelOf, currentName, currentAtk, isTokenCard, emit, hoptKey, inMonsterZone,
  freeSpellTrapZones, freeMainZones, other, data,
} from '../../state';
import { specialSummon, payLP, canPayLP } from '../../commands';
import type { GameState, PlayerId } from '../../types';

const isNormalCard = (s: GameState, uid: string) => { const d = data(s, uid); return d.cardType === 'monster' && d.monsterKind === 'normal'; };
const isPrimiteMonsterOnField = (s: GameState, uid: string) => inArchetype(currentName(s, uid), 'Primite') && inMonsterZone(s.cards[uid]);
/** "until the end of your opponent's turn": the last turn number it applies to. */
export const untilOppTurnEnd = (s: GameState, me: PlayerId) => (s.turnPlayer === me ? s.turn + 1 : s.turn);

// ---------------------------------------------------------------- Primite Drillbeam
const revealable = (s: GameState, p: PlayerId, self: string) => s.players[p].hand.filter((u) => { if (u === self) return false; const d = getCard(s.cards[u].cardId); return d.name !== 'Primite Drillbeam' && (inArchetype(d.name, 'Primite') || (d.cardType === 'monster' && d.monsterKind === 'normal')); });
const freeDrill = (s: GameState, p: PlayerId) => fieldMonsters(s, p).some((m) => m.faceUp && (isNormalMonsterNow(s, m.uid) || (isPrimiteMonsterOnField(s, m.uid) && levelOf(s, m.uid) >= 5 && !isTokenCard(s, m.uid))));
const drillTargets = (s: GameState, self: string) => faceUpCardsOnField(s).filter((u) => u !== self);
const drillbeam: EffectDef[] = [
  {
    id: 'drillbeam-activate', cardId: 'primite-drillbeam', label: 'Reveal a "Primite" card or Normal Monster (free if you control a Normal Monster): negate the effects of 1 face-up card and banish it', kind: 'spell', from: ['hand', 'set'], opt: 'hard', tags: ['negate', 'banish'], speed: 2,
    condition: (s, c, p) => (freeDrill(s, p) || revealable(s, p, c.uid).length > 0) && hasTarget(s, p, c.uid, drillTargets(s, c.uid)),
    rule: 'It TARGETS, so it hits monsters that are "unaffected" by untargeted effects (Black Luster Soldier, Magician of Dark Chaos). With a face-up Normal Monster on your field (Gil Garth, Arc Pendulum, a Paleozoic Olenoides Summoned as a Normal Monster) you reveal nothing. The reveal is a cost; the banish only happens if the negation does.',
    activate: (ctx) => {
      if (!freeDrill(ctx.s, ctx.player)) {
        const r = ctx.choose<string>('Reveal 1 "Primite" card or 1 Normal Monster in your hand', opts(ctx.s, revealable(ctx.s, ctx.player, ctx.card.uid)));
        reveal(ctx, [r]);
      }
      const t = targetFrom(ctx, drillTargets(ctx.s, ctx.card.uid), 'Target 1 face-up card on the field');
      rememberTarget(ctx, t); ctx.data.target = t;
    },
    resolve: (ctx) => {
      const t = ctx.data.target as string;
      const c = ctx.s.cards[t];
      if (!sameTarget(ctx, t) || !c.faceUp) { log(ctx.s, 'Primite Drillbeam: the target is gone'); return; }
      if (!canAffect(ctx, t, true)) { log(ctx.s, `${currentName(ctx.s, t)} is unaffected`); return; }
      c.negated = 'field';
      emit(ctx.s, { t: 'negateCard', uid: t, by: 'Primite Drillbeam' });
      if (banish(ctx.s, t, { byPlayer: ctx.player })) log(ctx.s, `Primite Drillbeam negates and banishes ${getCard(c.cardId).name}`);
      else log(ctx.s, `Primite Drillbeam negates ${getCard(c.cardId).name}; it stays on the field (it cannot be banished)`);
    },
  },
  {
    id: 'drillbeam-set', cardId: 'primite-drillbeam', label: 'Your Main Phase, controlling a "Primite" monster: Set this card from your GY', kind: 'ignition', from: ['gy'], opt: 'hard', tags: [], speed: 1,
    condition: (s, _c, p) => freeSpellTrapZones(s, p) > 0 && fieldMonsters(s, p).some((m) => m.faceUp && isPrimiteMonsterOnField(s, m.uid)),
    rule: 'Needs a "Primite" MONSTER. Primite Traps plays none, so in this deck the Drillbeam you used stays in the GY.',
    resolve: (ctx) => { if (ctx.card.loc.zone === 'gy') setCard(ctx, ctx.card.uid); },
  },
];

// ---------------------------------------------------------------- Primite Lordly Lode
const LODE_SEARCH = hoptKey('Primite Lordly Lode', 'lode-search');
/** Normal Monster names you can actually Special Summon with Lode (in your hand, Deck or GY). */
const normalNamesAvailable = (s: GameState, p: PlayerId) => [...new Set([...s.players[p].hand, ...s.players[p].deck, ...s.players[p].gy].filter((u) => isNormalCard(s, u)).map((u) => getCard(s.cards[u].cardId).name))].sort();
const lode: EffectDef[] = [
  {
    id: 'lode-activate', cardId: 'primite-lordly-lode', label: 'Activate: add 1 "Primite" card from your Deck (once per turn)', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: (ctx) => (ctx.data.search ? ['search'] : []), speed: 1,
    rule: 'The search on activation is once per turn (a second copy can still be activated, without the search). Ash Blossom negates the search, but the Continuous Spell stays on the field.',
    activate: (ctx) => { const p = ctx.s.players[ctx.player]; if (!p.hopt.includes(LODE_SEARCH)) { p.hopt.push(LODE_SEARCH); ctx.data.search = true; } },
    resolve: (ctx) => {
      if (!ctx.data.search) return;
      const s = ctx.s;
      if (s.players[ctx.player].flags.noAddFromDeck) { log(s, 'Cannot add from the Deck (Droll & Lock Bird)'); return; }
      const cands = uniqueByCard(s, s.players[ctx.player].deck.filter((u) => { const d = getCard(s.cards[u].cardId); return inArchetype(d.name, 'Primite') && d.name !== 'Primite Lordly Lode'; }));
      if (!cands.length) { log(s, 'No other "Primite" card in the Deck'); return; }
      const u = ctx.choose<string>('Add 1 "Primite" card from your Deck', opts(s, cands));
      toHand(s, u); log(s, `Added ${getCard(s.cards[u].cardId).name} from the Deck to the hand`);
    },
  },
  {
    id: 'lode-summon', cardId: 'primite-lordly-lode', label: 'Declare a Normal Monster name; Special Summon 1 from your hand, Deck or GY in Defense Position (then no effects of Special Summoned monsters on the field this turn)', kind: 'ignition', from: ['field'], opt: 'hard', tags: ['specialSummon', 'ssFromDeck', 'ssFromGY'], speed: 1,
    condition: (s, _c, p) => normalNamesAvailable(s, p).length > 0 && freeMainZones(s, p).length > 0,
    rule: '"also you cannot activate the effects of Special Summoned monsters on the field this turn" is YOUR restriction: your Xyz and Link Monsters cannot use their activated effects this turn. Continuous effects still work (Bagooska\'s Defense lock). Plan it last.',
    activate: (ctx) => { ctx.data.name = declareName(ctx, 'Declare 1 Normal Monster Card name', normalNamesAvailable(ctx.s, ctx.player), allNormalMonsterNames(), ['you can Summon it', 'other Normal Monster names (nothing to Summon)']); },
    resolve: (ctx) => {
      const s = ctx.s; const p = s.players[ctx.player];
      p.flags.noSpecialSummonedFieldEffectsTurn = s.turn;
      const name = ctx.data.name as string;
      const cands = [...p.hand, ...p.deck, ...p.gy].filter((u) => getCard(s.cards[u].cardId).name === name);
      if (!cands.length) { log(s, `No "${name}" to Special Summon`); return; }
      const seenZ = new Set<string>(); const uniq = cands.filter((u) => { const z = s.cards[u].loc.zone; if (seenZ.has(z)) return false; seenZ.add(z); return true; });
      const u = uniq.length === 1 ? uniq[0] : ctx.choose<string>(`Special Summon "${name}" from`, opts(s, uniq, (x) => ({ group: s.cards[x].loc.zone, label: `${name} (${s.cards[x].loc.zone})` })));
      specialSummon(ctx, u, { position: 'defense' });
    },
  },
];
registerContinuous([{
  id: 'lode-atk', cardId: 'primite-lordly-lode', where: 'spellTrapZone', label: 'Your Normal Monsters and "Primite" monsters gain 300 ATK for each Normal Monster with a different name in your GY',
  atkMod: (s, self, t) => {
    if (t.controller !== self.controller) return 0;
    if (!isNormalMonsterNow(s, t.uid) && !inArchetype(currentName(s, t.uid), 'Primite')) return 0;
    const names = new Set(s.players[self.controller].gy.filter((u) => isNormalCard(s, u)).map((u) => getCard(s.cards[u].cardId).name));
    return 300 * names.size;
  },
}]);

// ---------------------------------------------------------------- Primite Roar
/** Normal Monster names that make sense to declare: the ones you control face-up and the ones in your Deck. */
const roarNames = (s: GameState, p: PlayerId) => [...new Set([
  ...faceUpMonsters(s, p).filter((m) => isNormalMonsterNow(s, m.uid) && getCard(m.cardId).cardType === 'monster').map((m) => currentName(s, m.uid)),
  ...s.players[p].deck.filter((u) => isNormalCard(s, u)).map((u) => getCard(s.cards[u].cardId).name),
])].sort();
const roarGYTargets = (s: GameState, p: PlayerId) => [
  ...faceUpMonsters(s, p).filter((m) => isNormalMonsterNow(s, m.uid)).map((m) => m.uid),
  ...s.players[p].gy.filter((u) => isNormalCard(s, u)),
];
const atkOfRoarTarget = (s: GameState, uid: string) => (inMonsterZone(s.cards[uid]) ? currentAtk(s, uid) : getCard(s.cards[uid].cardId).atk ?? 0);
const roar: EffectDef[] = [
  {
    id: 'roar-activate', cardId: 'primite-roar', label: 'Pay 2000 LP, declare a Normal Monster name: those Normal Monsters and your "Primite" monsters cannot be destroyed by battle until the end of your opponent\'s turn; then, if you control no monsters, you can Special Summon 1 from your Deck in Defense Position', kind: 'spell', from: ['hand', 'set'], opt: 'none', tags: ['specialSummon', 'ssFromDeck'], speed: 2,
    condition: (s, _c, p) => canPayLP(s, p, 2000),
    rule: 'Paying 2000 LP and declaring are the cost/activation. The battle protection covers the declared Normal Monsters and your "Primite" monsters you control when it resolves (judge call: RULES_SCOPE §4); the Summon from the Deck only happens if you control no monsters then. Ash Blossom can be chained (the effect includes a Special Summon from the Deck).',
    activate: (ctx) => {
      payLP(ctx, 2000);
      ctx.data.name = declareName(ctx, 'Declare 1 Normal Monster Card name', roarNames(ctx.s, ctx.player), allNormalMonsterNames(), ['on your field or in your Deck', 'other Normal Monster names']);
    },
    resolve: (ctx) => {
      const s = ctx.s; const name = ctx.data.name as string;
      const until = untilOppTurnEnd(s, ctx.player);
      const covered = faceUpMonsters(s, ctx.player).filter((m) => (isNormalMonsterNow(s, m.uid) && currentName(s, m.uid) === name) || inArchetype(currentName(s, m.uid), 'Primite'));
      for (const m of covered) if (canAffect(ctx, m.uid)) addTimedMod(s, m, { noBattleDestroy: true, untilTurn: until, by: 'Primite Roar' });
      log(s, covered.length ? `${covered.map((m) => currentName(s, m.uid)).join(', ')} cannot be destroyed by battle until the end of your opponent's turn` : `Primite Roar: you control no face-up "${name}" or "Primite" monster`);
      if (fieldMonsters(s, ctx.player).length > 0) return;
      const cands = uniqueByCard(s, s.players[ctx.player].deck.filter((u) => getCard(s.cards[u].cardId).name === name && isNormalCard(s, u)));
      if (!cands.length || !freeMainZones(s, ctx.player).length) return;
      const u = ctx.choose<string | null>(`You control no monsters: Special Summon "${name}" from your Deck in Defense Position?`, [...opts(s, cands), { label: 'Do not Summon', value: null }]);
      if (u) specialSummon(ctx, u, { position: 'defense' });
    },
  },
  {
    id: 'roar-gy', cardId: 'primite-roar', label: 'Your opponent Normal Summoned: banish this card from your GY, target 1 Normal Monster you control or in your GY; banish 1 monster on the field with less ATK than it', kind: 'trigger', from: ['gy'], opt: 'none', tags: ['banish'], speed: 1,
    trigger: (ev, c) => ev.t === 'summon' && ev.player !== c.owner && (ev.kind === 'normal' || ev.kind === 'tribute'),
    condition: (s, c, p) => hasTarget(s, p, c.uid, roarGYTargets(s, p)),
    rule: 'A Tribute Summon is a Normal Summon; a Special Summon is not. The banish does not target: you pick the monster (either side) when it resolves, comparing with the ATK of the Normal Monster you targeted.',
    activate: (ctx) => {
      banish(ctx.s, ctx.card.uid, { byPlayer: ctx.player });
      const t = targetFrom(ctx, roarGYTargets(ctx.s, ctx.player), 'Target 1 Normal Monster you control or in your GY');
      ctx.data.target = t; ctx.data.zone = ctx.s.cards[t].loc.zone;
      if (inMonsterZone(ctx.s.cards[t])) rememberTarget(ctx, t);
    },
    resolve: (ctx) => {
      const s = ctx.s; const t = ctx.data.target as string;
      const still = ctx.data.zone === 'gy' ? s.cards[t]?.loc.zone === 'gy' : sameTarget(ctx, t) && s.cards[t].faceUp;
      if (!still) { log(s, 'Primite Roar: the targeted Normal Monster is gone'); return; }
      const atk = atkOfRoarTarget(s, t);
      const cands = [...faceUpMonsters(s, ctx.player), ...faceUpMonsters(s, other(ctx.player))].filter((m) => m.uid !== t && currentAtk(s, m.uid) < atk).map((m) => m.uid);
      if (!cands.length) { log(s, `Primite Roar: no face-up monster has less than ${atk} ATK`); return; }
      const u = ctx.choose<string>(`Banish 1 monster on the field with less than ${atk} ATK`, opts(s, cands, (x) => ({ group: s.cards[x].controller === ctx.player ? 'yours' : "opponent's" })));
      if (canAffect(ctx, u)) banish(s, u, { byPlayer: ctx.player });
    },
  },
];

register([...drillbeam, ...lode, ...roar]);
setSupport('primite-drillbeam', 'full');
setSupport('primite-lordly-lode', 'full', 'The Normal Monsters you can actually Summon are listed first; any other Normal Monster name can be declared (nothing is Summoned).');
setSupport('primite-roar', 'full', 'Judge call: the battle protection applies to the monsters you control when Roar resolves (not to monsters Summoned later).');
