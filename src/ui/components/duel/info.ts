/** Read-only descriptions of engine state for the duel UI (no rules logic here). */
import { getCard } from '../../../cards';
import type { GameState, PlayerId } from '../../../engine/types';
import type { LegalMove } from '../../../engine/legal';
import { currentName, monsterCardTypesOnField, fieldMonsters } from '../../../engine/state';
import { phaseName } from '../../eventText';

export interface Restriction { key: string; label: string; detail: string; tone: 'lock' | 'info' }

/** Persistent / turn restrictions a player is under (Dominus drawbacks, Songs, Lordly Lode, Boarder count…). */
export function restrictionsOf(s: GameState, p: PlayerId): Restriction[] {
  const f = s.players[p].flags;
  const out: Restriction[] = [];
  if (f.lockedAttributes?.length) out.push({ key: 'attr', label: `No ${f.lockedAttributes.join('/')} effects`, detail: `Dominus drawback: ${p === 0 ? 'you' : 'they'} cannot activate the effects of ${f.lockedAttributes.join(', ')} monsters for the rest of the Duel.`, tone: 'lock' });
  if (f.handGYBanishedLockUntilTurn !== undefined && f.handGYBanishedLockUntilTurn >= s.turn) out.push({ key: 'songs', label: 'No hand/GY monster effects', detail: `Songs of the Dominators from the hand: no effects of monsters in the hand, GY or banishment until the end of turn ${f.handGYBanishedLockUntilTurn} (hand traps included).`, tone: 'lock' });
  if (f.noSpecialSummonedFieldEffectsTurn === s.turn) out.push({ key: 'lode', label: 'No Special Summoned effects', detail: 'Primite Lordly Lode: no effects of Special Summoned monsters on the field this turn.', tone: 'lock' });
  if (f.noSummonTurn === s.turn) out.push({ key: 'nosummon', label: 'Cannot Summon', detail: 'Cannot Normal or Special Summon for the rest of this turn.', tone: 'lock' });
  if (f.noAddFromDeck) out.push({ key: 'droll', label: 'No adding from Deck', detail: 'Cards cannot be added from the Main Deck to the hand this turn (Droll & Lock Bird).', tone: 'lock' });
  if (f.noEffectDraw) out.push({ key: 'nodraw', label: 'No effect draws', detail: 'Cannot draw cards by card effects this turn.', tone: 'lock' });
  if (f.cannotAttackDirectly) out.push({ key: 'nodirect', label: 'No direct attacks', detail: 'Monsters cannot attack directly this turn.', tone: 'lock' });
  if (f.damageHalved) out.push({ key: 'half', label: 'Damage halved', detail: 'Damage this player inflicts is halved this turn.', tone: 'info' });
  if (f.bannedNamesThisTurn?.length) out.push({ key: 'accusation', label: `Cannot activate ${f.bannedNamesThisTurn.length === 1 ? f.bannedNamesThisTurn[0] : `${f.bannedNamesThisTurn.length} names`}`, detail: `Solemn Accusation: cannot activate ${f.bannedNamesThisTurn.join(', ')} this turn.`, tone: 'lock' });
  const called = (f.calledByNames ?? []).filter((c) => c.untilTurn >= s.turn);
  if (called.length) out.push({ key: 'called', label: `${called.map((c) => c.name).join(', ')} negated`, detail: `Called by the Grave: effects of ${called.map((c) => c.name).join(', ')} are negated until the end of turn ${Math.max(...called.map((c) => c.untilTurn))}.`, tone: 'lock' });
  if (f.crossoutNames?.length) out.push({ key: 'crossout', label: `${f.crossoutNames.join(', ')} negated`, detail: `Crossout Designator: effects of ${f.crossoutNames.join(', ')} are negated this turn.`, tone: 'lock' });
  // Inspector Boarder: monster effects used this turn vs monster card types on the field
  const boarders = [...fieldMonsters(s, 0), ...fieldMonsters(s, 1)].filter((m) => m.cardId === 'inspector-boarder' && m.faceUp && !m.negated);
  if (boarders.length) {
    const used = Math.max(...boarders.map((b) => b.counters?.[`p${p}`] ?? 0));
    const types = monsterCardTypesOnField(s);
    out.push({ key: 'boarder', label: `Monster effects ${used}/${types}`, detail: `Inspector Boarder: ${p === 0 ? 'you have' : 'they have'} activated ${used} monster effect(s) this turn; the limit is the number of monster card types on the field (${types}).`, tone: used >= types ? 'lock' : 'info' });
  }
  return out;
}

export interface WindowInfo { title: string; detail?: string; sourceUid?: string; tone: 'opp' | 'you' | 'neutral'; kind: string }
const who = (p: PlayerId) => (p === 0 ? 'You' : 'Opponent');
const SUMMON_VERB: Record<string, string> = { normal: 'Normal Summoning', tribute: 'Tribute Summoning', special: 'Special Summoning', fusion: 'Fusion Summoning', synchro: 'Synchro Summoning', xyz: 'Xyz Summoning', link: 'Link Summoning', pendulum: 'Pendulum Summoning', ritual: 'Ritual Summoning', flip: 'Flip Summoning' };

/** What the current priority window is about, in words ("Opponent activated X — respond?"). */
export function describeWindow(s: GameState): WindowInfo | null {
  const w = s.window;
  if (!w) return null;
  if (w.kind === 'summon' && s.summoning) {
    const sm = s.summoning;
    const names = sm.uids.map((u) => currentName(s, u)).join(', ');
    return { kind: 'summon', title: `${who(sm.player)} ${sm.player === 0 ? 'are' : 'is'} ${SUMMON_VERB[sm.kind] ?? 'Summoning'} ${names}`, detail: 'This Summon starts no Chain: only cards that negate a Summon (Solemn Warning, Solemn Judgment, Solemn Strike…) can answer it now.', sourceUid: sm.uids[0], tone: sm.player === 1 ? 'opp' : 'you' };
  }
  if (w.kind === 'attack' && s.battle) {
    const a = s.battle.attacker, t = s.battle.target;
    const ac = s.cards[a];
    return { kind: 'attack', title: `${who(ac?.controller ?? 1)}${ac?.controller === 0 ? 'r' : "'s"} ${currentName(s, a)} attacks ${t ? (s.cards[t].faceUp ? currentName(s, t) : 'a face-down monster') : 'directly'}`, detail: 'Attack declaration: you may respond before damage.', sourceUid: a, tone: ac?.controller === 1 ? 'opp' : 'you' };
  }
  if (w.kind === 'trigger') {
    const mine = s.triggers.filter((t) => t.player === 0);
    return { kind: 'trigger', title: mine.length ? `${mine.length} trigger effect${mine.length > 1 ? 's' : ''} to place on the Chain` : 'Trigger effects', detail: 'Activate them in the order you want: the first becomes the lowest Chain Link. Optional ones may be declined.', sourceUid: mine[0]?.uid, tone: 'you' };
  }
  if (s.chain.length) {
    const top = s.chain[s.chain.length - 1];
    const name = getCard(top.cardId).name;
    return { kind: 'response', title: `${who(top.controller)} activated ${name}`, detail: `Chain Link ${s.chain.length}: ${top.label}${top.negated ? ' — already negated' : ''}`, sourceUid: top.uid, tone: top.controller === 1 ? 'opp' : 'you' };
  }
  if (w.kind === 'quick') {
    // the last thing that happened: a Summon, a resolved Chain, or a new phase
    for (let i = s.events.length - 1; i >= Math.max(0, s.events.length - 40); i--) {
      const e = s.events[i];
      if (e.t === 'summon') return { kind: 'quick', title: `${who(e.player)} ${e.kind === 'normal' ? 'Normal' : e.kind === 'special' ? 'Special' : e.kind.charAt(0).toUpperCase() + e.kind.slice(1)} Summoned ${currentName(s, e.uid)}`, detail: 'Open game state: you may activate a Quick Effect or a Trap now, or pass.', sourceUid: s.cards[e.uid] ? e.uid : undefined, tone: e.player === 1 ? 'opp' : 'you' };
      if (e.t === 'resolve') return { kind: 'quick', title: 'The Chain resolved', detail: 'Open game state: you may start a new Chain now, or pass.', tone: 'neutral' };
      if (e.t === 'phase') return { kind: 'quick', title: `${who(e.turnPlayer)} entered the ${phaseName(e.phase)}`, detail: 'You may activate a Quick Effect or a Trap now, or pass.', tone: e.turnPlayer === 1 ? 'opp' : 'you' };
    }
    return { kind: 'quick', title: 'Your priority', detail: 'You may activate a Quick Effect or a Trap now, or pass.', tone: 'neutral' };
  }
  return { kind: w.kind, title: 'Response window', detail: 'You may respond, or pass.', tone: 'neutral' };
}

export interface Drawback { title: string; lines: string[]; shutsOff: string[] }
const ATTR_LOCKS: Record<string, string[]> = {
  'dominus-purge': ['DARK', 'WATER', 'FIRE'],
  'dominus-impulse': ['LIGHT', 'EARTH', 'WIND'],
  'dominus-spark': ['EARTH', 'WATER', 'FIRE', 'WIND'],
  'dominus-spiral': ['LIGHT', 'DARK'],
};
/**
 * The cost of activating a Trap from the hand (Dominus / Songs), with the monsters of YOUR deck it shuts off.
 * Returns null when the move has no drawback.
 */
export function handTrapDrawback(s: GameState, m: LegalMove, player: PlayerId = 0): Drawback | null {
  if (m.cmd.type !== 'activate' || !m.uid) return null;
  const c = s.cards[m.uid];
  if (!c || c.loc.zone !== 'hand') return null;
  const d = getCard(c.cardId);
  if (d.cardType !== 'trap') return null;
  const mine = Object.values(s.cards).filter((x) => x.owner === player && getCard(x.cardId).cardType === 'monster');
  const uniq = (xs: string[]) => [...new Set(xs)];
  const attrs = ATTR_LOCKS[c.cardId];
  if (attrs) {
    const hit = uniq(mine.filter((x) => attrs.includes(getCard(x.cardId).attribute ?? '')).map((x) => getCard(x.cardId).name));
    const already = attrs.filter((a) => s.players[player].flags.lockedAttributes.includes(a));
    return {
      title: `Activate ${d.name} from your hand?`,
      lines: [
        `For the rest of the Duel you cannot activate the effects of ${attrs.join(', ')} monsters.`,
        attrs.includes('EARTH') ? 'Odion\'s engine is EARTH: this shuts off your own Primite and Apophis monster effects.' : 'Odion\'s engine is EARTH, so the lock mostly hits your hand traps and Extra Deck.',
        ...(already.length === attrs.length ? ['You are already under this lock: no new cost.'] : []),
        'The lock applies on activation and stays even if this card is negated (judge call).',
      ],
      shutsOff: hit,
    };
  }
  if (c.cardId === 'songs-of-the-dominators') {
    const hit = uniq(mine.filter((x) => x.loc.zone === 'hand' || x.loc.zone === 'gy' || x.loc.zone === 'deck').map((x) => getCard(x.cardId).name)).filter((n) => /Ash Blossom|Veiler|Ghost|Droll|Nibiru|Mulcharmy|Bystial|Maxx|Fuwalos/.test(n));
    return { title: 'Activate Songs of the Dominators from your hand?', lines: ['Until the end of the NEXT turn you cannot activate the effects of monsters in your hand, GY or banishment.', 'That includes every hand trap you are holding.'], shutsOff: hit };
  }
  return null;
}

/** "Pay 2000 LP" / "Pay half your LP" costs named in a move label. */
export function lpCostOf(label: string): string | null {
  const m = label.match(/Pay (\d+) LP|pay (\d+) LP|Pay half your LP|pay half your LP/);
  if (!m) return null;
  return m[1] || m[2] ? `${m[1] ?? m[2]} LP` : 'half your LP';
}
