import type { SkillId } from '../progression/skills';
import { GROUND_SCHOOL, DECK_ACADEMY } from '../content';
import type { AcademyStage, CheckQuestion, GroundSchoolModule, TableScenario } from '../content/types';
import type { Progress } from '../ui/store';
import { passing } from '../progression/curriculum';

/** Blocks used by the orientation pages (src/tutorials/onboarding.ts, Welcome screen). */
export type Block =
  | { t: 'p'; text: string }
  | { t: 'h'; text: string }
  | { t: 'list'; items: string[] }
  | { t: 'callout'; kind: 'rule' | 'tip' | 'warn'; title: string; text: string }
  | { t: 'cards'; ids: string[]; caption?: string }
  | { t: 'quiz'; q: string; options: { text: string; correct?: boolean; why: string }[] }
  | { t: 'widget'; kind: 'zone-placement' | 'psct' | 'role-quiz' | 'phase-order' | 'puzzle' | 'mat-tour' | 'first-action'; puzzleId?: string };

export type Track = 'ground' | 'academy';
/**
 * A curriculum lesson: one Returner Ground School module or one Deck Academy stage (content in src/content).
 * Explainers + checks + table exercises on the real engine (src/tutorials/tableDrills.ts).
 */
export interface CurriculumLesson {
  id: string;
  track: Track;
  /** 1-based order inside its track. */
  order: number;
  title: string;
  minutes: number;
  summary: string;
  skills: SkillId[];
  module?: GroundSchoolModule;
  stage?: AcademyStage;
}

export const TRACKS: { id: Track; title: string; blurb: string }[] = [
  { id: 'ground', title: 'Returner Ground School', blurb: 'What changed since ~2006: Extra Deck summons, modern turns, hand traps, PSCT, chains, timing, negation, the Damage Step. ~40 min.' },
  { id: 'academy', title: 'Deck Academy', blurb: 'Primite Traps card by card: Normal Monsters, the Primite engine, the Pendulum rule, Lode\'s restriction, Trap timing, Eldlich, the Bagooska lock, the Extra Deck toolbox, hand traps, your two core turns.' },
];

const stageMinutes = (st: AcademyStage) => st.lessons.length * 2 + st.checks.length + st.scenarios.length * 3;
export const LESSONS: CurriculumLesson[] = [
  ...GROUND_SCHOOL.map((m): CurriculumLesson => ({ id: m.id, track: 'ground', order: m.order, title: m.title, minutes: m.minutes + (m.tableScenario ? 3 : 0), summary: m.summary, skills: ['rules'], module: m })),
  ...DECK_ACADEMY.map((st): CurriculumLesson => ({ id: st.id, track: 'academy', order: st.order, title: st.title, minutes: stageMinutes(st), summary: st.goal, skills: ['deck-engine', 'card-recognition'], stage: st })),
];
export const lessonById = (id: string) => LESSONS.find((l) => l.id === id);
export const lessonsOf = (track: Track) => LESSONS.filter((l) => l.track === track);
export const lessonChecks = (l: CurriculumLesson): CheckQuestion[] => (l.module ? l.module.checks : l.stage!.checks);
export const lessonTables = (l: CurriculumLesson): TableScenario[] => (l.module ? (l.module.tableScenario ? [l.module.tableScenario] : []) : l.stage!.scenarios);

/** A lesson is complete when every check was answered correctly and every table exercise was passed. */
export function lessonStatus(p: Progress, l: CurriculumLesson): { checks: number; checksDone: number; tables: number; tablesDone: number; complete: boolean } {
  const cur = p.curriculum;
  const okChecks = new Set(cur?.checks?.[l.id] ?? []);
  const checks = lessonChecks(l);
  const tables = lessonTables(l);
  const checksDone = checks.filter((q) => okChecks.has(q.id)).length;
  const tablesDone = tables.filter((t) => passing(cur?.drills?.[t.id]?.best)).length;
  const complete = p.lessonsDone.includes(l.id) || (checksDone === checks.length && tablesDone === tables.length);
  return { checks: checks.length, checksDone, tables: tables.length, tablesDone, complete };
}
export function trackProgress(p: Progress, track: Track): { done: number; total: number; next?: CurriculumLesson } {
  const ls = lessonsOf(track);
  const done = ls.filter((l) => lessonStatus(p, l).complete).length;
  return { done, total: ls.length, next: ls.find((l) => !lessonStatus(p, l).complete) };
}
