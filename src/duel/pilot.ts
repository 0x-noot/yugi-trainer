/**
 * The Primite Traps autopilot: a modest, deterministic AI that plays YOUR deck the way the play guide describes, used
 * for AI-vs-AI games (the Locals "Autopilot this match", the calibration of the Locals' expected results, smoke tests).
 * Built on the Lite AI framework (src/opponents/lite/ai.ts) with Primite Traps' lines:
 *  - going first: Lordly Lode (add Drillbeam) → Lode Summons a Level 4 Normal → Normal Summon a Level 4 → Bagooska in
 *    Defense Position → Set Traps;
 *  - going second: removal on their boss first (Dark Ruler No More on a wide board, Drillbeam, Eldlich, Book of Moon),
 *    Roar / Lode for bodies, a Rank 7 or Castel in Attack Position, attack;
 *  - their turn: Torrential Tribute / Bottomless Trap Hole on a Summon worth it, Storming Mirror Force / Magic Cylinder
 *    on the attack worth it, Ring of Destruction for lethal, Drillbeam / Book of Moon on the boss; hand traps by the
 *    framework's generic rules. Removal the guide saves (knowledge.ts) waits for the boss.
 * It is not a strong player; it is an honest one (no peeking at hidden cards).
 */
import { getCard, isExtraDeckCard } from '../cards';
import type { MetaDeckId } from '../cards/decks';
import type { GameState, PlayerId, Prompt } from '../engine/types';
import type { AI } from '../engine/ai';
import type { LegalMove } from '../engine/legal';
import { currentAtk, faceUpMonsters, fieldMonsters, originalAtk, other } from '../engine/state';
import { createLiteAI, byEffect, when, onField, type LiteCtx, type LiteSpec, type Rule } from '../opponents/lite/ai';
import { oppAttack, oppSummon } from './answers';
import { bossLevel, bossesOnField, matchupKnow, MY, type MatchupKnow } from './knowledge';

const L4_NORMALS = ['gemini-elf', 'gil-garth', 'la-jinn-the-mystical-genie-of-the-lamp', 'opticlops'];
const L7 = [MY.ARC, 'dark-magician'];
const cardAt = (c: LiteCtx, m: LegalMove) => (m.uid ? c.s.cards[m.uid]?.cardId : undefined);
/** Xyz Summon this monster (Attack Position moves have no `position`; the Defense Position ones say 'defense'). */
const xyz = (id: string, pos: 'attack' | 'defense'): Rule => (c) => c.moves.find((m) => m.kind === 'xyz' && cardAt(c, m) === id && ((m.cmd as { position?: string }).position === 'defense') === (pos === 'defense'));
const ns = (ids: string[]): Rule => (c) => { for (const id of ids) { const m = c.moves.find((x) => x.kind === 'summon' && x.cmd.type === 'normalSummon' && cardAt(c, x) === id && !/Tribute/.test(x.label)); if (m) return m; } return null; };
const setCard = (ids: string[]): Rule => (c) => { for (const id of ids) { const m = c.moves.find((x) => x.kind === 'set' && x.cmd.type === 'setSpellTrap' && cardAt(c, x) === id); if (m) return m; } return null; };

/** Their best target for removal (boss first, then ATK). */
function bestOppTarget(s: GameState, uids: string[], me: PlayerId, know: MatchupKnow): string | undefined {
  const opp = other(me);
  const theirs = uids.filter((u) => { const c = s.cards[u]; return c && (c.controller === opp || c.owner === opp) && c.controller !== me; });
  const score = (u: string) => { const c = s.cards[u]; const mon = c.loc.zone === 'mmz' || c.loc.zone === 'emz'; return bossLevel(s, u, know) * 10000 + (mon && c.faceUp ? currentAtk(s, u) : c.faceUp ? 800 : 1500); };
  return theirs.sort((a, b) => score(b) - score(a))[0];
}

export function primitePilot(opp: MetaDeckId): AI {
  const know = matchupKnow(opp);
  const hasBoss = (c: LiteCtx) => bossesOnField(c.s, c.opp, know).length > 0;
  const namedBoss = (c: LiteCtx) => bossesOnField(c.s, c.opp, know).some((u) => bossLevel(c.s, u, know) === 2);
  const oppMonsters = (c: LiteCtx) => faceUpMonsters(c.s, c.opp).length;
  const mine = (c: LiteCtx) => fieldMonsters(c.s, c.p).length;
  const hasLodeUp = (c: LiteCtx) => onField(c.s, c.p, MY.LODE);
  const l4OnField = (c: LiteCtx) => faceUpMonsters(c.s, c.p).filter((m) => getCard(m.cardId).level === 4 && getCard(m.cardId).monsterKind === 'normal').length;
  const l7OnField = (c: LiteCtx) => faceUpMonsters(c.s, c.p).filter((m) => L7.includes(m.cardId)).length;
  const firstTurn = (c: LiteCtx) => c.s.turn === 1;
  /** After Dark Ruler No More: removal or attackers to use the window (it only lasts this turn). */
  const followUp = (c: LiteCtx) => c.moves.some((m) => m.effect && ['drillbeam-activate', 'eldlich-send', 'book-of-moon', 'castel-shuffle', 'lode-summon', 'roar-activate'].includes(m.effect.id))
    || faceUpMonsters(c.s, c.p).some((m) => m.position === 'attack' && currentAtk(c.s, m.uid) >= 1800)
    || c.moves.some((m) => m.kind === 'summon' && m.cmd.type === 'normalSummon');

  const main: Rule[] = [
    // The engine: Lode (search once per turn).
    when((c) => !hasLodeUp(c), byEffect('lode-activate')),
    // Breaking a board: clear it first (Main Phase 1).
    when((c) => c.s.phase === 'main1' && c.breaking && (oppMonsters(c) >= 2 || namedBoss(c)) && followUp(c), byEffect('drnm')),
    when((c) => c.breaking && hasBoss(c), byEffect('drillbeam-activate')),
    when((c) => c.breaking && hasBoss(c), byEffect('eldlich-send')),
    when((c) => c.s.phase === 'main1' && c.breaking && hasBoss(c), byEffect('book-of-moon')),
    when((c) => c.breaking && hasBoss(c), byEffect('castel-shuffle')),
    when((c) => c.breaking && hasBoss(c), byEffect('castel-facedown')),
    // Bodies: Roar on an empty field, then Lode's Summon (last: it locks your Special Summoned monsters' effects).
    when((c) => c.s.phase === 'main1' && mine(c) === 0 && c.s.players[c.p].lp > 4000, byEffect('roar-activate')),
    when((c) => mine(c) === 0, byEffect('eldlich-return')),
    byEffect('lode-summon'),
    // Normal Summon: a Level 4 Normal (Rank 4), else anything that can go on the field.
    ns(L4_NORMALS),
    // Xyz: going first → Bagooska in Defense Position; breaking → an attacker.
    when((c) => c.breaking && c.s.phase === 'main1' && l7OnField(c) >= 2, xyz('odd-eyes-absolute-dragon', 'attack')),
    when((c) => c.breaking && c.s.phase === 'main1' && l7OnField(c) >= 2, xyz('arc-rebellion-xyz-dragon', 'attack')),
    when((c) => c.breaking && c.s.phase === 'main1' && l4OnField(c) >= 2 && hasBoss(c), xyz(MY.CASTEL, 'attack')),
    when((c) => (!c.breaking || c.s.phase === 'main2' || firstTurn(c)) && l4OnField(c) >= 2, xyz(MY.BAGOOSKA, 'defense')),
    // Floodgates from the Side Deck.
    when((c) => oppMonsters(c) > 0 || c.s.turn <= 2, byEffect('swords-of-revealing-light')),
    // Set the net (Main Phase 2 or going first).
    when((c) => c.s.phase === 'main2' || firstTurn(c) || !c.breaking,
      setCard(['torrential-tribute', 'bottomless-trap-hole', 'storming-mirror-force', 'magic-cylinder', 'ring-of-destruction', 'primite-drillbeam', 'book-of-moon', 'infinite-impermanence', 'call-of-the-haunted', 'paleozoic-olenoides', 'mask-of-restrict', 'the-black-goat-laughs', 'skull-invitation', 'primite-roar'])),
  ];

  const find = (c: LiteCtx, id: string) => c.moves.find((m) => m.effect?.id === id);
  const respond: Rule[] = [
    // Their attack declaration.
    (c) => {
      const a = oppAttack(c.s, c.p); if (!a) return null;
      const atk = currentAtk(c.s, a.attacker);
      const lethalOnMe = a.target === null && atk >= c.s.players[c.p].lp;
      const cyl = find(c, 'magic-cylinder');
      if (cyl && atk >= c.s.players[c.opp].lp) return cyl;
      const attackers = faceUpMonsters(c.s, c.opp).filter((m) => m.position === 'attack');
      const smfValue = attackers.length + attackers.filter((m) => isExtraDeckCard(getCard(m.cardId))).length + (attackers.some((m) => bossLevel(c.s, m.uid, know) > 0) ? 1 : 0);
      const smf = find(c, 'storming-mirror-force');
      if (smf && (smfValue >= 2 || lethalOnMe)) return smf;
      if (cyl && (atk >= 2000 || lethalOnMe || bossLevel(c.s, a.attacker, know) > 0)) return cyl;
      const abs = find(c, 'absolute-negate'); if (abs && atk >= 1500) return abs;
      if (bossLevel(c.s, a.attacker, know) > 0 || lethalOnMe) return find(c, 'drillbeam-activate') ?? find(c, 'book-of-moon') ?? null;
      return null;
    },
    // Right after their Summon succeeded.
    (c) => {
      if (c.oppLink) return null;
      const sm = oppSummon(c.s, c.p); if (!sm) return null;
      const theirs = fieldMonsters(c.s, c.opp).length;
      const boss = sm.uids.some((u) => bossLevel(c.s, u, know) > 0);
      const tor = find(c, 'torrential-tribute');
      if (tor && theirs > mine(c) && (theirs >= 2 || boss)) return tor;
      const bth = find(c, 'bottomless-trap-hole');
      if (bth && sm.uids.some((u) => bossLevel(c.s, u, know) > 0 || currentAtk(c.s, u) >= 2400)) return bth;
      return null;
    },
    // Open moments of their turn.
    (c) => {
      if (c.oppLink || c.s.turnPlayer === c.p) return null;
      const ring = find(c, 'ring-of-destruction');
      if (ring) {
        const lethal = faceUpMonsters(c.s, c.opp).some((m) => originalAtk(c.s, m.uid) >= c.s.players[c.opp].lp && originalAtk(c.s, m.uid) <= c.s.players[c.opp].lp && originalAtk(c.s, m.uid) < c.s.players[c.p].lp);
        if (lethal) return ring;
      }
      const nib = find(c, 'nibiru'); if (nib && oppMonsters(c) >= 2) return nib;
      if (hasBoss(c) && (c.s.phase === 'battle' || c.s.phase === 'main1' || c.s.phase === 'end')) {
        const d = find(c, 'drillbeam-activate') ?? (c.s.phase !== 'end' ? find(c, 'book-of-moon') : undefined);
        if (d) return d;
      }
      if (c.s.phase === 'end' && c.s.players[c.p].gy.some((u) => getCard(c.s.cards[u].cardId).cardType === 'monster' && (getCard(c.s.cards[u].cardId).atk ?? 0) >= 1800)) { const coth = find(c, 'call-of-the-haunted'); if (coth) return coth; }
      return null;
    },
  ];

  const pickOpp = (s: GameState, p: PlayerId, pr: Prompt) => {
    const uids = pr.options.map((o) => o.uid ?? (typeof o.value === 'string' ? o.value : undefined)).filter((u): u is string => !!u && !!s.cards[u]);
    const best = bestOppTarget(s, uids, p, know);
    if (!best) return undefined;
    const o = pr.options.find((x) => (x.uid ?? x.value) === best);
    return o ? (pr.max > 1 || pr.multi ? [o.value] : o.value) : undefined;
  };
  const declare = (s: GameState, p: PlayerId, pr: Prompt) => {
    const eff = (s.pending?.cmd as { effectId?: string } | undefined)?.effectId;
    // declareName lists the names you can use first ("you can Summon it" / "on your field or in your Deck"), then the rest ("other …").
    const useful = pr.options.filter((o) => !/^other|^any other/.test(o.group ?? '')).map((o) => o.value as string);
    const has = (n: string) => useful.includes(n);
    const hand = s.players[p].hand.map((u) => s.cards[u].cardId);
    const handL4 = L4_NORMALS.filter((id) => hand.includes(id)).map((id) => getCard(id).name);
    if (eff === 'roar-activate') return has(getCard(MY.ARC).name) ? getCard(MY.ARC).name : useful[0];
    // Lode: a second Level 4 for Bagooska / Castel, or a second Level 7 for a Rank 7.
    const l7 = faceUpMonsters(s, p).some((m) => L7.includes(m.cardId));
    if (l7 && has(getCard(MY.ARC).name)) return getCard(MY.ARC).name;
    const l4 = ['Gil Garth', 'Gemini Elf', 'La Jinn the Mystical Genie of the Lamp', 'Opticlops'].find((n) => has(n) && !handL4.includes(n)) ?? ['Gil Garth', 'Gemini Elf'].find(has);
    return l4 ?? useful[0] ?? pr.options[0].value;
  };
  const spec: LiteSpec = {
    aiId: `primite-pilot-${opp}`,
    main, respond,
    answers: {
      'Declare 1 Normal Monster Card name': declare,
      'Target': pickOpp,
      'Target 1 face-up card on the field': pickOpp,
    },
    setIds: [],
    value: {
      [MY.LODE]: 90, [MY.DRILLBEAM]: 85, 'ash-blossom-and-joyous-spring': 80, 'infinite-impermanence': 80, [MY.TORRENTIAL]: 75, [MY.BOTTOMLESS]: 75, [MY.SMF]: 75, [MY.CYLINDER]: 70,
      [MY.DRNM]: 70, [MY.BOOK]: 65, [MY.ELDLICH]: 70, [MY.ROAR]: 55, [MY.RING]: 55, [MY.COTH]: 45, 'droll-and-lock-bird': 60, 'nibiru-the-primal-being': 60, 'called-by-the-grave': 50,
      'triple-tactics-talent': 40, 'pot-of-prosperity': 45, [MY.ARC]: 40, 'dark-magician': 30, 'gemini-elf': 35, 'gil-garth': 30, 'la-jinn-the-mystical-genie-of-the-lamp': 30, 'opticlops': 35, 'paleozoic-olenoides': 45,
    },
    prefer: [MY.DRILLBEAM, MY.ROAR, MY.ARC, 'gil-garth', 'gemini-elf', MY.BAGOOSKA, 'odd-eyes-absolute-dragon'],
  };
  return createLiteAI(spec);
}
