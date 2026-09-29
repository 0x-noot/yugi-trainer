/**
 * Generic Traps: the "when Summoned" Traps (Torrential Tribute, Bottomless Trap Hole), the attack-declaration Traps (Storming
 * Mirror Force, Magic Cylinder), Ring of Destruction, Call of the Haunted, Mask of Restrict, The Black Goat Laughs and
 * Skull Invitation. Timing helpers: `summonResponse` / `attackDeclaration` (commands.ts).
 */
import { getCard } from '../../../cards';
import { register, setSupport, type EffectDef } from '../types';
import { registerContinuous, registerRestriction, addRestriction, registerStateHook, summonForbidden } from '../../continuous';
import { targetFrom, hasTarget, canAffect, destroyBy, declareName, allMonsterNames } from '../helpers';
import { rememberTarget, sameTarget } from './handtraps';
import {
  log, other, fieldMonsters, faceUpMonsters, currentAtk, originalAtk, currentName, banish, toHand, destroy, inMonsterZone, isOnField, damageTaken,
  lpChange, inflictDamage, data,
} from '../../state';
import { specialSummon, summonResponse, attackDeclaration, isMonsterEffect } from '../../commands';
import type { GameState, PlayerId } from '../../types';

// ---------------------------------------------------------------- Torrential Tribute
const torrential: EffectDef = {
  id: 'torrential-tribute', cardId: 'torrential-tribute', label: 'When a monster is Summoned: destroy all monsters on the field', kind: 'trap', from: ['set'], opt: 'none', tags: ['destroy'], speed: 2,
  condition: (s) => summonResponse(s) !== null,
  rule: 'Only right after a SUCCESSFUL Summon by either player (Normal, Tribute, Flip or Special): never after a negated Summon, never after a Set. It destroys every monster, yours too. After a Summon made by an effect, activate it once that Chain has resolved.',
  resolve: (ctx) => { for (const p of [ctx.player, other(ctx.player)] as PlayerId[]) for (const m of fieldMonsters(ctx.s, p).slice()) destroyBy(ctx, m.uid); },
};

// ---------------------------------------------------------------- Bottomless Trap Hole
const bottomlessHits = (s: GameState, p: PlayerId): string[] => {
  const r = summonResponse(s);
  if (!r || r.player === p) return [];
  return r.uids.filter((u) => { const c = s.cards[u]; return c.controller !== p && c.faceUp && currentAtk(s, u) >= 1500; });
};
const bottomless: EffectDef = {
  id: 'bottomless-trap-hole', cardId: 'bottomless-trap-hole', label: 'When your opponent Summons a monster with 1500 or more ATK: destroy it and banish it', kind: 'trap', from: ['set'], opt: 'none', tags: ['destroy', 'banish'], speed: 2,
  condition: (s, _c, p) => bottomlessHits(s, p).length > 0,
  rule: 'Right after your opponent SUCCESSFULLY Summons (a negated Summon is not a Summon). It does not target, so "cannot be targeted" does not help; "cannot be destroyed" does (no destruction, no banish). A Pendulum Monster is banished from the face-up Extra Deck.',
  activate: (ctx) => { const hits = bottomlessHits(ctx.s, ctx.player); ctx.data.hits = hits; for (const u of hits) rememberTarget(ctx, u); },
  resolve: (ctx) => {
    const s = ctx.s;
    for (const u of ctx.data.hits as string[]) {
      if (!sameTarget(ctx, u) || !s.cards[u].faceUp || currentAtk(s, u) < 1500) continue;
      const name = currentName(s, u);
      if (!destroyBy(ctx, u)) continue;
      const c = s.cards[u];
      if (c.loc.zone === 'gy' || (c.loc.zone === 'extra' && c.faceUp)) { banish(s, u, { byPlayer: ctx.player }); log(s, `Bottomless Trap Hole banishes ${name}`); }
    }
  },
};

// ---------------------------------------------------------------- Ring of Destruction
const ringTargets = (s: GameState, p: PlayerId) => faceUpMonsters(s, other(p)).filter((m) => currentAtk(s, m.uid) <= s.players[other(p)].lp).map((m) => m.uid);
const ring: EffectDef = {
  id: 'ring-of-destruction', cardId: 'ring-of-destruction', label: "Opponent's turn: target 1 face-up monster they control with ATK ≤ their LP; destroy it, you take damage equal to its original ATK, then they take the same damage", kind: 'trap', from: ['set'], opt: 'none', oncePerTurnCard: true, oppTurnOnly: true, tags: ['destroy', 'burn'], speed: 2,
  condition: (s, c, p) => hasTarget(s, p, c.uid, ringTargets(s, p)),
  rule: 'Only during your opponent\'s turn, 1 per turn. The damage is the ORIGINAL ATK (Lode or Eldlich boosts do not count), you take it first, then they take the damage you took. If both reach 0 LP the Duel is a draw: use it as a finisher only when you have more LP.',
  activate: (ctx) => { const t = targetFrom(ctx, ringTargets(ctx.s, ctx.player), 'Target 1 face-up monster your opponent controls (ATK ≤ their LP)'); rememberTarget(ctx, t); ctx.data.target = t; },
  resolve: (ctx) => {
    const s = ctx.s; const t = ctx.data.target as string;
    if (!sameTarget(ctx, t) || !s.cards[t].faceUp) { log(s, 'Ring of Destruction: the target is gone'); return; }
    const atk = originalAtk(s, t);
    const opp = other(ctx.player);
    if (!destroyBy(ctx, t)) return;
    const mine = damageTaken(s, ctx.player, atk);
    const pre = s.result;
    if (mine > 0) lpChange(s, ctx.player, -mine, 'Ring of Destruction');
    if (mine > 0) inflictDamage(s, opp, mine, 'Ring of Destruction');
    if (!pre && s.players[0].lp <= 0 && s.players[1].lp <= 0) s.result = { winner: null, reason: 'Both players reached 0 LP at the same time (Ring of Destruction): the Duel is a draw' };
    log(s, `Ring of Destruction: ${mine} damage to you, then the same damage to your opponent`);
  },
};

// ---------------------------------------------------------------- Storming Mirror Force / Magic Cylinder
const oppAttack = (s: GameState, p: PlayerId) => { const a = attackDeclaration(s); return a && s.cards[a.attacker].controller !== p ? a : null; };
const smf: EffectDef = {
  id: 'storming-mirror-force', cardId: 'storming-mirror-force', label: "When an opponent's monster declares an attack: return all their Attack Position monsters to the hand", kind: 'trap', from: ['set'], opt: 'none', tags: ['bounce'], speed: 2,
  condition: (s, _c, p) => !!oppAttack(s, p),
  rule: 'At the attack declaration. It does not destroy and does not target: Fusion/Synchro/Xyz/Link Monsters go back to the Extra Deck, Tokens vanish. Defense Position monsters stay.',
  resolve: (ctx) => {
    const opp = other(ctx.player);
    for (const m of faceUpMonsters(ctx.s, opp).slice()) {
      if (m.position !== 'attack' || !canAffect(ctx, m.uid)) continue;
      const name = currentName(ctx.s, m.uid);
      toHand(ctx.s, m.uid);
      log(ctx.s, `Storming Mirror Force returns ${name}`);
    }
  },
};
const cylinder: EffectDef = {
  id: 'magic-cylinder', cardId: 'magic-cylinder', label: "When an opponent's monster declares an attack: target it; negate the attack, and if you do, inflict damage to your opponent equal to its ATK", kind: 'trap', from: ['set'], opt: 'none', tags: ['burn'], speed: 2,
  condition: (s, c, p) => { const a = oppAttack(s, p); return !!a && hasTarget(s, p, c.uid, [a.attacker]); },
  rule: 'At the attack declaration. The damage is the attacker\'s CURRENT ATK when Magic Cylinder resolves (boosts count). If the attack cannot be negated (the monster left), there is no damage.',
  activate: (ctx) => { const a = oppAttack(ctx.s, ctx.player)!; const t = targetFrom(ctx, [a.attacker], 'Target the attacking monster'); rememberTarget(ctx, t); ctx.data.target = t; },
  resolve: (ctx) => {
    const s = ctx.s; const t = ctx.data.target as string;
    if (!sameTarget(ctx, t) || !s.battle || s.battle.attacker !== t) { log(s, 'Magic Cylinder: there is no attack to negate'); return; }
    s.battle = null;
    const atk = currentAtk(s, t);
    log(s, `Magic Cylinder negates the attack of ${currentName(s, t)} and inflicts ${atk} damage`);
    inflictDamage(s, other(ctx.player), atk, 'Magic Cylinder');
  },
};

// ---------------------------------------------------------------- Call of the Haunted
interface CothLink { trap: string; trapEntry: number; mon: string; monEntry: number; player: PlayerId; checked: number }
const cothTargets = (s: GameState, p: PlayerId) => s.players[p].gy.filter((u) => { const d = data(s, u); return d.cardType === 'monster' && summonForbidden(s, p, d.id, 'special', true, 'gy') === null; });
const coth: EffectDef = {
  id: 'call-of-the-haunted', cardId: 'call-of-the-haunted', label: 'Target 1 monster in your GY; Special Summon it in Attack Position (linked: if one leaves / is destroyed, the other is destroyed)', kind: 'trap', from: ['set'], opt: 'none', tags: ['specialSummon', 'ssFromGY'], speed: 2,
  condition: (s, c, p) => s.players[p].mmz.includes(null) && hasTarget(s, p, c.uid, cothTargets(s, p)),
  rule: 'Continuous Trap. When Call of the Haunted leaves the field, the monster is destroyed; when the monster is destroyed, Call of the Haunted is destroyed. If the monster leaves another way (bounced, banished, used as material), Call stays on the field, empty.',
  activate: (ctx) => { const t = targetFrom(ctx, cothTargets(ctx.s, ctx.player), 'Target 1 monster in your GY'); ctx.data.target = t; },
  resolve: (ctx) => {
    const s = ctx.s; const t = ctx.data.target as string; const me = ctx.card;
    if (!isOnField(me) || !me.faceUp || s.cards[t]?.loc.zone !== 'gy') { log(s, 'Call of the Haunted: nothing to Special Summon'); return; }
    if (!specialSummon(ctx, t, { position: 'attack' })) return;
    const links = ((s.players[ctx.player].flags.duelMem.coth as CothLink[] | undefined) ?? []).slice();
    links.push({ trap: me.uid, trapEntry: me.entryId, mon: t, monEntry: s.cards[t].entryId, player: ctx.player, checked: s.events.length });
    s.players[ctx.player].flags.duelMem.coth = links;
  },
};
/** The two "linked" clauses are not activated effects: they apply at once (checked after every action and Chain Link). */
registerStateHook('call-of-the-haunted', (s) => {
  for (const p of [0, 1] as PlayerId[]) {
    const links = s.players[p].flags.duelMem.coth as CothLink[] | undefined;
    if (!links?.length) continue;
    const keep: CothLink[] = [];
    for (const l of links) {
      const trap = s.cards[l.trap]; const mon = s.cards[l.mon];
      const trapHere = !!trap && isOnField(trap) && trap.entryId === l.trapEntry;
      const monHere = !!mon && inMonsterZone(mon) && mon.entryId === l.monEntry;
      if (trapHere && monHere) { keep.push({ ...l, checked: s.events.length }); continue; }
      if (!trapHere && monHere) {
        log(s, `Call of the Haunted left the field: ${currentName(s, l.mon)} is destroyed`);
        destroy(s, l.mon, 'effect', { src: { player: p, uid: l.trap, cardId: 'call-of-the-haunted', activated: false, targets: false, cardType: 'trap' } });
        continue;
      }
      if (trapHere && !monHere) {
        const destroyed = s.events.slice(l.checked).some((e) => e.t === 'destroy' && e.uid === l.mon);
        if (destroyed) { log(s, 'The monster of Call of the Haunted was destroyed: Call of the Haunted is destroyed'); destroy(s, l.trap, 'effect', { src: { player: p, uid: l.trap, cardId: 'call-of-the-haunted', activated: false, targets: false, cardType: 'trap' } }); }
      }
    }
    s.players[p].flags.duelMem.coth = keep;
  }
});

// ---------------------------------------------------------------- Mask of Restrict
const mask: EffectDef = {
  id: 'mask-of-restrict', cardId: 'mask-of-restrict', label: 'Activate (Continuous Trap): neither player can Tribute cards', kind: 'trap', from: ['set'], opt: 'none', tags: [], speed: 2,
  rule: 'While it is face-up nobody can Tribute: no Tribute Summons, no Tribute costs, no Ritual Summons that Tribute, no Nibiru. Banishing from the GY "instead of" Tributing for a Ritual is a judge call (RULES_SCOPE §4): the engine lets that part through.',
  resolve: (ctx) => { log(ctx.s, 'Mask of Restrict: neither player can Tribute cards'); },
};
registerContinuous([{ id: 'mask-no-tribute', cardId: 'mask-of-restrict', where: 'spellTrapZone', label: 'Neither player can Tribute cards', forbidTribute: () => true }]);

// ---------------------------------------------------------------- The Black Goat Laughs
const GOAT = 'the-black-goat-laughs';
registerRestriction({
  id: 'black-goat-ss', label: 'The Black Goat Laughs: monsters with the declared original name cannot be Special Summoned this turn, except from the GY',
  forbidSummon: (_s, _p, cardId, kind, r, from) => {
    if (kind === 'normal' || kind === 'tribute' || kind === 'flip' || from === 'gy') return null;
    return getCard(cardId).name === r.data?.name ? `The Black Goat Laughs: "${String(r.data?.name)}" cannot be Special Summoned this turn, except from the GY` : null;
  },
});
registerRestriction({
  id: 'black-goat-effects', label: 'The Black Goat Laughs: monsters on the field with the declared original name cannot activate their effects this turn',
  forbidActivation: (_s, _p, c, eff, r) => (inMonsterZone(c) && isMonsterEffect(c.cardId, eff, c.loc.zone) && getCard(c.cardId).name === r.data?.name ? `The Black Goat Laughs: "${String(r.data?.name)}" on the field cannot activate its effects this turn` : null),
});
/** Monster names worth declaring: what your opponent has shown (field, GY, banishment, face-up Extra Deck). */
const shownNames = (s: GameState, p: PlayerId) => {
  const o = s.players[other(p)];
  const uids = [...fieldMonsters(s, other(p)).filter((m) => m.faceUp).map((m) => m.uid), ...o.gy, ...o.banished.filter((u) => s.cards[u].faceUp), ...o.extra.filter((u) => s.cards[u].faceUp)];
  return [...new Set(uids.filter((u) => getCard(s.cards[u].cardId).cardType === 'monster').map((u) => getCard(s.cards[u].cardId).name))].sort();
};
const goat: EffectDef[] = [
  {
    id: 'black-goat-trap', cardId: GOAT, label: 'Declare 1 Monster Card name: this turn, neither player can Special Summon monsters with that original name, except from the GY', kind: 'trap', from: ['set'], opt: 'hard', optKey: 'black-goat', tags: [], speed: 2,
    rule: 'Declare the boss before it is Summoned (in response to its search, or on their turn). Summons from the GY are still allowed. Only 1 Black Goat effect per turn.',
    activate: (ctx) => { ctx.data.name = declareName(ctx, 'Declare 1 Monster Card name', shownNames(ctx.s, ctx.player), allMonsterNames(), ['shown by your opponent', 'any other Monster Card name']); },
    resolve: (ctx) => {
      const name = ctx.data.name as string;
      for (const p of [0, 1] as PlayerId[]) addRestriction(ctx.s, p, 'black-goat-ss', { data: { name }, label: `No Special Summons of "${name}" this turn (except from the GY)` });
      log(ctx.s, `The Black Goat Laughs: "${name}" cannot be Special Summoned this turn, except from the GY`);
    },
  },
  {
    id: 'black-goat-gy', cardId: GOAT, label: 'Banish this card from your GY, declare 1 Monster Card name: this turn, neither player can activate the effects of monsters on the field with that original name', kind: 'quick', from: ['gy'], opt: 'hard', optKey: 'black-goat', tags: [], speed: 2,
    activate: (ctx) => {
      banish(ctx.s, ctx.card.uid, { byPlayer: ctx.player });
      ctx.data.name = declareName(ctx, 'Declare 1 Monster Card name', [...new Set([...fieldMonsters(ctx.s, other(ctx.player)).filter((m) => m.faceUp).map((m) => getCard(m.cardId).name), ...shownNames(ctx.s, ctx.player)])], allMonsterNames(), ['shown by your opponent', 'any other Monster Card name']);
    },
    resolve: (ctx) => {
      const name = ctx.data.name as string;
      for (const p of [0, 1] as PlayerId[]) addRestriction(ctx.s, p, 'black-goat-effects', { data: { name }, label: `"${name}" on the field cannot activate its effects this turn` });
      log(ctx.s, `The Black Goat Laughs: monsters named "${name}" on the field cannot activate their effects this turn`);
    },
  },
];

// ---------------------------------------------------------------- Skull Invitation
const skull: EffectDef[] = [
  {
    id: 'skull-invitation-activate', cardId: 'skull-invitation', label: 'Activate (Continuous Trap): each time cards are sent to the GY, their owner takes 300 damage per card', kind: 'trap', from: ['set'], opt: 'none', tags: [], speed: 2,
    resolve: (ctx) => { log(ctx.s, 'Skull Invitation is face-up'); },
  },
  {
    id: 'skull-invitation-burn', cardId: 'skull-invitation', label: 'Cards were sent to the GY: inflict 300 damage to their owner for each card', kind: 'trigger', from: ['field'], opt: 'none', tags: ['burn'], speed: 1, mandatory: true,
    trigger: (ev, c) => ev.t === 'toGY' && !(ev.uid === c.uid),
    rule: 'It counts every card sent to the GY (discards, destroyed cards, detached materials, resolved Spells/Traps), for both players. Pendulum Monsters that go to the Extra Deck are not sent to the GY.',
    activate: (ctx) => {
      const n: [number, number] = [0, 0];
      for (const e of ctx.batch) if (e.t === 'toGY' && e.uid !== ctx.card.uid) n[e.player]++;
      ctx.data.n = n;
    },
    resolve: (ctx) => {
      const n = ctx.data.n as [number, number];
      for (const p of [ctx.player, other(ctx.player)] as PlayerId[]) if (n[p] > 0) inflictDamage(ctx.s, p, 300 * n[p], 'Skull Invitation');
    },
  },
];

register([torrential, bottomless, ring, smf, cylinder, coth, mask, ...goat, ...skull]);
setSupport('torrential-tribute', 'full');
setSupport('bottomless-trap-hole', 'full');
setSupport('ring-of-destruction', 'full');
setSupport('storming-mirror-force', 'full');
setSupport('magic-cylinder', 'full');
setSupport('call-of-the-haunted', 'full', 'The two "destroy" clauses apply at once (they start no Chain).');
setSupport('mask-of-restrict', 'full', 'No Tributes of any kind, from the hand, field or Deck. Judge call: a Ritual Summon can still banish monsters from the GY "instead of" Tributing (RULES_SCOPE §4).');
setSupport(GOAT, 'full');
setSupport('skull-invitation', 'partial', 'Cards sent to the GY during one action or Chain are counted together (one damage instance per owner).');
