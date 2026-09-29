// Runtime consistency checks for the curriculum content. Pure function: returns a list of problems.
// Used by src/content/content.test.ts; wiring agents can call it after editing content.
import { CARD_DATA } from '../cards/cardData';
import { PRIMITE_TRAPS_DECK } from '../cards/decks';
import { CARD_INDEX } from './cardIndex';
import { DECK_ACADEMY, DECK_CARDS } from './deckAcademy';
import { GOTCHA_SPECS } from './gotchaSpecs';
import { GROUND_SCHOOL } from './groundSchool';
import { JUDGE_BANK } from './judgeBank';
import { MATCHUPS } from './matchups';
import type { BoardSpec, CheckQuestion, ChoiceOption, DeckSection, JudgeCallReadings, PlayerSetup, Source, TableScenario } from './types';

const BY_ID = new Map(CARD_DATA.map((c) => [c.id, c]));
const BY_NAME = new Map(CARD_DATA.map((c) => [c.name, c]));
const TOKENS = new Set(['Mech Beast Token', 'Primal Being Token']);

/** The Primite Traps list (src/cards/decks.ts, generated from primite_traps.json), by section, as card names. */
export const DECK_LIST: Record<'main' | 'extra' | 'side', Record<string, number>> = {
  main: byName(PRIMITE_TRAPS_DECK.main),
  extra: byName(PRIMITE_TRAPS_DECK.extra),
  side: byName(PRIMITE_TRAPS_DECK.side),
};
function byName(ids: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(ids)) out[BY_ID.get(id)?.name ?? `?${id}`] = n;
  return out;
}

const norm = (t: string) => t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
/** Card-text quotes that are not in the official text of that card (quotes may elide with "…"). */
export function cardQuoteProblems(sources: Source[] | undefined, where: string): string[] {
  const out: string[] = [];
  for (const s of sources ?? []) {
    if (s.kind !== 'card-text') continue;
    const c = BY_NAME.get(s.ref);
    if (!c) { out.push(`${where}: card-text source for unknown card "${s.ref}"`); continue; }
    if (!s.quote) continue;
    const text = norm(`${c.officialText ?? ''} ${(c as { pendulumText?: string }).pendulumText ?? ''}`);
    let at = 0;
    for (const part of s.quote.split('…').map(norm).filter(Boolean)) {
      const i = text.indexOf(part, at);
      if (i < 0) { out.push(`${where}: quote not in the official text of ${s.ref}: "${part}"`); break; }
      at = i + part.length;
    }
  }
  return out;
}

/** Every card name (fields that hold card names) anywhere in a content value must be a card the engine knows. */
const CARD_KEYS = new Set(['card', 'cards', 'combos', 'hand', 'gy', 'banished', 'deck', 'extra', 'materials', 'needs', 'set', 'hold', 'breakers', 'monsters', 'spellTraps']);
function unknownCards(value: unknown, where: string, out: string[], key = ''): void {
  if (typeof value === 'string') {
    if (CARD_KEYS.has(key) && !TOKENS.has(value) && !BY_NAME.has(value)) out.push(`${where}: unknown card "${value}" (${key})`);
    return;
  }
  if (Array.isArray(value)) { for (const v of value) unknownCards(v, where, out, key); return; }
  if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) unknownCards(v, where, out, k);
}

export function validateContent(): string[] {
  const problems: string[] = [];
  const ids = new Map<string, string>();
  const claim = (id: string, where: string) => {
    if (ids.has(id)) problems.push(`duplicate id "${id}" (${ids.get(id)} and ${where})`);
    else ids.set(id, where);
  };
  const checkSources = (sources: Source[] | undefined, where: string, required = false) => {
    if (required && (!sources || sources.length === 0)) problems.push(`${where}: no sources`);
    for (const s of sources ?? []) if (!s.ref || !s.ref.trim()) problems.push(`${where}: empty source ref`);
    problems.push(...cardQuoteProblems(sources, where));
  };
  const checkJudgeCall = (flag: boolean | undefined, readings: JudgeCallReadings | undefined, where: string) => {
    if (flag && !readings) problems.push(`${where}: judgeCall without readings`);
    if (!flag && readings) problems.push(`${where}: readings without judgeCall flag`);
  };
  const checkOptions = (options: ChoiceOption[], multi: boolean | undefined, where: string) => {
    const optIds = new Set<string>();
    for (const o of options) {
      if (optIds.has(o.id)) problems.push(`${where}: duplicate option id ${o.id}`);
      optIds.add(o.id);
      if (!o.why.trim()) problems.push(`${where}: option ${o.id} has no explanation`);
    }
    const correct = options.filter((o) => o.correct).length;
    if (multi) {
      if (correct < 1 || correct === options.length) problems.push(`${where}: multi-select needs some correct and some incorrect options`);
    } else if (correct !== 1) problems.push(`${where}: expected exactly 1 correct option, found ${correct}`);
    if (options.length < 2) problems.push(`${where}: fewer than 2 options`);
  };
  const checkQuestion = (q: CheckQuestion, where: string) => {
    claim(q.id, where);
    checkOptions(q.options, q.multi, `${where} ${q.id}`);
    checkSources(q.sources, `${where} ${q.id}`);
    checkJudgeCall(q.judgeCall, q.judgeCallReadings, `${where} ${q.id}`);
  };
  const checkSide = (p: PlayerSetup, where: string) => {
    if (!(p.lp > 0)) problems.push(`${where}: LP must be positive`);
    if ((p.spellTraps?.length ?? 0) > 5) problems.push(`${where}: more than 5 Spell/Trap cards`);
    const zones = new Set<string>();
    for (const m of p.monsters ?? []) {
      if (m.zone) {
        if (zones.has(m.zone)) problems.push(`${where}: two monsters in ${m.zone}`);
        zones.add(m.zone);
      }
    }
    const stZones = new Set<string>();
    for (const c of p.spellTraps ?? []) {
      if (c.zone) {
        if (stZones.has(c.zone)) problems.push(`${where}: two cards in ${c.zone}`);
        stZones.add(c.zone);
      }
    }
    if ((p.monsters?.length ?? 0) > 7) problems.push(`${where}: too many monsters`);
  };
  const checkBoard = (b: BoardSpec, where: string) => {
    checkSide(b.you, `${where} (you)`);
    checkSide(b.opp, `${where} (opp)`);
  };
  const checkScenario = (t: TableScenario, where: string) => {
    claim(t.id, where);
    checkBoard(t.board, `${where} ${t.id}`);
    if (!t.expected.some((e) => e.grade === 'optimal')) problems.push(`${where} ${t.id}: no optimal expected action`);
    checkSources(t.sources, `${where} ${t.id}`);
  };

  // Ground School
  if (GROUND_SCHOOL.length < 12 || GROUND_SCHOOL.length > 16) problems.push(`Ground School has ${GROUND_SCHOOL.length} modules (want 12–16)`);
  GROUND_SCHOOL.forEach((m, i) => {
    claim(m.id, 'groundSchool');
    if (m.order !== i + 1) problems.push(`groundSchool ${m.id}: order ${m.order} != position ${i + 1}`);
    if (m.blocks.length < 2 || m.blocks.length > 5) problems.push(`groundSchool ${m.id}: ${m.blocks.length} blocks (want 2–5)`);
    if (m.checks.length < 1 || m.checks.length > 3) problems.push(`groundSchool ${m.id}: ${m.checks.length} checks (want 1–3)`);
    m.blocks.forEach((b) => checkSources(b.sources, `groundSchool ${m.id} "${b.heading}"`));
    m.checks.forEach((q) => checkQuestion(q, `groundSchool ${m.id}`));
    if (m.tableScenario) checkScenario(m.tableScenario, `groundSchool ${m.id}`);
  });

  // Deck Academy: every card of the Primite Traps 70 has exactly one entry, with the right copies per section.
  const entries = new Map<string, Map<DeckSection, number>>();
  for (const c of DECK_CARDS) {
    if (entries.has(c.name)) problems.push(`deckCards: ${c.name} listed twice`);
    const secs = new Map<DeckSection, number>([[c.section, c.copies], ...(c.alsoIn ?? []).map((x): [DeckSection, number] => [x.section, x.copies])]);
    entries.set(c.name, secs);
    checkSources(c.sources, `deckCards ${c.name}`, true);
    checkJudgeCall(c.judgeCall, c.judgeCallReadings, `deckCards ${c.name}`);
    if (c.section !== 'upgrade' && !DECK_LIST[c.section][c.name]) problems.push(`deckCards: ${c.name} is not in the ${c.section} of the Primite Traps list`);
  }
  for (const section of ['main', 'extra', 'side'] as const) {
    let total = 0;
    for (const [name, n] of Object.entries(DECK_LIST[section])) {
      total += n;
      const have = entries.get(name)?.get(section);
      if (have === undefined) problems.push(`deckCards: no Academy entry for ${section} card ${name}`);
      else if (have !== n) problems.push(`deckCards: ${name} ${section} copies ${have} != list ${n}`);
    }
    const want = section === 'main' ? 40 : 15;
    if (total !== want) problems.push(`DECK_LIST.${section} totals ${total}, want ${want}`);
  }
  DECK_ACADEMY.forEach((st, i) => {
    claim(st.id, 'deckAcademy');
    if (st.order !== i + 1) problems.push(`deckAcademy ${st.id}: order ${st.order} != position ${i + 1}`);
    st.lessons.forEach((b) => checkSources(b.sources, `deckAcademy ${st.id} "${b.heading}"`));
    st.checks.forEach((q) => checkQuestion(q, `deckAcademy ${st.id}`));
    st.scenarios.forEach((t) => checkScenario(t, `deckAcademy ${st.id}`));
  });

  // Judge bank
  if (JUDGE_BANK.length < 80 || JUDGE_BANK.length > 150) problems.push(`judgeBank has ${JUDGE_BANK.length} questions (want 80–150)`);
  for (const q of JUDGE_BANK) {
    claim(q.id, 'judgeBank');
    checkSources(q.sources, `judgeBank ${q.id}`, true);
    checkJudgeCall(q.judgeCall, q.judgeCallReadings, `judgeBank ${q.id}`);
    if (q.kind === 'mc') checkOptions(q.options, q.multi, `judgeBank ${q.id}`);
    else {
      checkBoard(q.board, `judgeBank ${q.id}`);
      if (q.candidates.length < 2) problems.push(`judgeBank ${q.id}: fewer than 2 candidates`);
      const seen = new Set<string>();
      for (const c of q.candidates) {
        if (seen.has(c.card)) problems.push(`judgeBank ${q.id}: candidate ${c.card} listed twice`);
        seen.add(c.card);
      }
    }
  }

  // Matchups
  const expectedIds = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8'];
  if (MATCHUPS.map((m) => m.id).join() !== expectedIds.join()) problems.push('matchups: expected M1..M8 in order');
  const shareSum = MATCHUPS.reduce((s, m) => s + m.fieldShare, 0);
  if (Math.abs(shareSum - 1) > 0.001) problems.push(`matchups: fieldShare sums to ${shareSum}`);
  for (const m of MATCHUPS) {
    claim(`matchup-${m.id}`, 'matchups');
    checkSources(m.sources, `matchups ${m.id}`, true);
    for (const line of m.lines) {
      claim(line.id, `matchups ${m.id}`);
      line.steps.forEach((s, i) => {
        if (s.n !== i + 1) problems.push(`matchups ${line.id}: step numbering ${s.n} at position ${i + 1}`);
      });
    }
    m.goingSecondPlan.forEach((s, i) => {
      if (s.n !== i + 1) problems.push(`matchups ${m.id} goingSecondPlan: step numbering ${s.n} at position ${i + 1}`);
    });
    const inSum = m.sidePlan.in.reduce((s, x) => s + x.count, 0);
    const outSum = m.sidePlan.out.reduce((s, x) => s + x.count, 0);
    if (inSum !== outSum) problems.push(`matchups ${m.id}: side plan in ${inSum} != out ${outSum}`);
    for (const x of m.sidePlan.in) {
      const have = DECK_LIST.side[x.card] ?? 0;
      if (x.count > have) problems.push(`matchups ${m.id}: sides in ${x.count} ${x.card}, side deck has ${have}`);
    }
    for (const x of m.sidePlan.out) {
      const have = DECK_LIST.main[x.card] ?? DECK_LIST.extra[x.card] ?? 0;
      if (x.count > have) problems.push(`matchups ${m.id}: sides out ${x.count} ${x.card}, deck has ${have}`);
    }
  }

  // Gotcha specs
  if (GOTCHA_SPECS.length < 30 || GOTCHA_SPECS.length > 50) problems.push(`gotchaSpecs has ${GOTCHA_SPECS.length} specs (want 30–50)`);
  for (const g of GOTCHA_SPECS) {
    claim(g.id, 'gotchaSpecs');
    checkBoard(g.board, `gotchaSpecs ${g.id}`);
    checkSources(g.sources, `gotchaSpecs ${g.id}`, true);
    checkJudgeCall(g.judgeCall, g.judgeCallReadings, `gotchaSpecs ${g.id}`);
    const optIds = new Set<string>();
    for (const o of g.options) {
      if (optIds.has(o.id)) problems.push(`gotchaSpecs ${g.id}: duplicate option ${o.id}`);
      optIds.add(o.id);
    }
    if (!g.options.some((o) => o.grade === 'optimal')) problems.push(`gotchaSpecs ${g.id}: no optimal option`);
  }

  // Every card named anywhere exists in the engine card data (the types guarantee it; this guards JSON edits and
  // a stale cardIndex.ts), and every CARD_INDEX key is a real card.
  unknownCards(GROUND_SCHOOL, 'groundSchool', problems);
  unknownCards(DECK_ACADEMY, 'deckAcademy', problems);
  unknownCards(DECK_CARDS, 'deckCards', problems);
  for (const c of DECK_CARDS) if (!BY_NAME.has(c.name)) problems.push(`deckCards: unknown card ${c.name}`);
  unknownCards(JUDGE_BANK, 'judgeBank', problems);
  unknownCards(MATCHUPS, 'matchups', problems);
  unknownCards(GOTCHA_SPECS, 'gotchaSpecs', problems);
  for (const n of Object.keys(CARD_INDEX)) if (!BY_NAME.has(n)) problems.push(`cardIndex: ${n} is not in the engine card data (regenerate cardIndex.ts)`);

  return problems;
}
