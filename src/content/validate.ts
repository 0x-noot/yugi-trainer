// Runtime consistency checks for the curriculum content. Pure function: returns a list of problems.
// Used by src/content/content.test.ts; wiring agents can call it after editing content.
import { CARD_INDEX } from './cardIndex';
import { GOTCHA_SPECS } from './gotchaSpecs';
import { GROUND_SCHOOL } from './groundSchool';
import { JUDGE_BANK } from './judgeBank';
import { MATCHUPS } from './matchups';
import { ODION_ACADEMY, ODION_CARDS } from './odionAcademy';
import type { BoardSpec, CardName, CheckQuestion, ChoiceOption, JudgeCallReadings, PlayerSetup, Source, TableScenario } from './types';

/** The final list (work/redteam/ODION_real.json), by section. */
export const ODION_LIST: Record<'main' | 'extra' | 'side', Partial<Record<CardName, number>>> = {
  main: {
    'Primite Dragon Ether Beryl': 2,
    'The Man with the Mark': 1,
    'Angel Trumpeter': 1,
    'Ash Blossom & Joyous Spring': 3,
    'Called by the Grave': 1,
    Terraforming: 1,
    'Pot of Extravagance': 2,
    'Pot of Prosperity': 1,
    'Primite Drillbeam': 1,
    'Primite Lordly Lode': 3,
    'Treasures of the Kings': 3,
    'Apophis the Serpent': 2,
    'Apophis the Swamp Deity': 2,
    'Dominus Impulse': 3,
    'Dominus Purge': 3,
    'Infinite Impermanence': 3,
    'Solemn Warning': 3,
    'Songs of the Dominators': 3,
    'Verdict of Anubis': 1,
    'Inspector Boarder': 1,
  },
  extra: {
    'Divine Serpent Apophis': 3,
    'Ancient Fairy Life Dragon': 1,
    'Evolzar Lars': 1,
    'Number 41: Bagooska the Terribly Tired Tapir': 2,
    'Super Starslayer TY-PHON - Sky Crisis': 2,
    'Time Thief Redoer': 1,
    'Link Spider': 1,
    'PSY-Framelord Lambda': 1,
    'S:P Little Knight': 1,
    'Silhouhatte Rabbit': 1,
    'I:P Masquerena': 1,
  },
  side: {
    'Ghost Belle & Haunted Mansion': 2,
    'Retaliating "C"': 3,
    'Artifact Lancea': 3,
    'PSY-Frame Driver': 1,
    'PSY-Framegear Delta': 3,
    'PSY-Framegear Gamma': 1,
    'Anti-Spell Fragrance': 1,
    'Solemn Judgment': 1,
  },
};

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

  // Odion Academy: every card of the 75 covered with the right copies
  const covered = new Map<CardName, number>();
  for (const c of ODION_CARDS) {
    if (covered.has(c.name)) problems.push(`odionCards: ${c.name} listed twice`);
    covered.set(c.name, c.copies);
    checkSources(c.sources, `odionCards ${c.name}`);
    checkJudgeCall(c.judgeCall, c.judgeCallReadings, `odionCards ${c.name}`);
  }
  for (const section of ['main', 'extra', 'side'] as const) {
    const list = ODION_LIST[section];
    let total = 0;
    for (const [name, n] of Object.entries(list) as [CardName, number][]) {
      total += n;
      const entry = ODION_CARDS.find((c) => c.name === name);
      if (!entry) problems.push(`odionCards: missing ${section} card ${name}`);
      else {
        if (entry.copies !== n) problems.push(`odionCards: ${name} copies ${entry.copies} != list ${n}`);
        if (entry.section !== section) problems.push(`odionCards: ${name} section ${entry.section} != ${section}`);
      }
    }
    const want = section === 'main' ? 40 : 15;
    if (total !== want) problems.push(`ODION_LIST.${section} totals ${total}, want ${want}`);
  }
  ODION_ACADEMY.forEach((st, i) => {
    claim(st.id, 'odionAcademy');
    if (st.order !== i + 1) problems.push(`odionAcademy ${st.id}: order ${st.order} != position ${i + 1}`);
    st.lessons.forEach((b) => checkSources(b.sources, `odionAcademy ${st.id} "${b.heading}"`));
    st.checks.forEach((q) => checkQuestion(q, `odionAcademy ${st.id}`));
    st.scenarios.forEach((t) => checkScenario(t, `odionAcademy ${st.id}`));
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
  const sideCopies = ODION_LIST.side;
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
      const have = sideCopies[x.card] ?? 0;
      if (x.count > have) problems.push(`matchups ${m.id}: sides in ${x.count} ${x.card}, side deck has ${have}`);
    }
    for (const x of m.sidePlan.out) {
      const have = ODION_LIST.main[x.card] ?? ODION_LIST.extra[x.card] ?? 0;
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

  // Every card name used exists in the index (guaranteed by types; cheap runtime guard for JSON edits).
  const known = new Set(Object.keys(CARD_INDEX));
  for (const c of ODION_CARDS) if (!known.has(c.name)) problems.push(`unknown card ${c.name}`);

  return problems;
}
