import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { idbStorage } from '../progression/persist';
import { DEFAULT_DECK, type DeckList } from '../cards/decks';
import { hasCard } from '../cards';
import { SKILLS, type SkillId } from '../progression/skills';
import { storeKey } from './profiles';
import { emptyCurriculum, emptyJudge, type CurriculumProgress, type JudgeProgress } from '../progression/curriculum';

export type AnimSpeed = 'off' | 'fast' | 'normal';
export type ThemePref = 'system' | 'light' | 'dark';
export interface PuzzleResult { id: string; grade: 'optimal' | 'reasonable' | 'suboptimal' | 'wrong' | 'illegal'; ms: number; at: number; hints: number }
export interface ReviewItem { id: string; due: number; interval: number; lapses: number }
export interface MistakeEntry { tag: string; count: number; last: number }
export interface Stats {
  handsPracticed: number; startsCorrect: number; startsTotal: number; combosDone: number; combosAttempted: number;
  hintsUsed: number; interruptionsPlayedThrough: number; interruptionsFailed: number; missedTriggers: number; illegalAttempts: number;
  lethalSolved: number; lethalMissed: number; puzzlesSolved: number; puzzlesAttempted: number; dailySessions: number; cardMisplays: Record<string, number>;
}
export interface Progress {
  lessonsDone: string[];
  comboLevelsDone: number[];
  checkrides: string[];
  puzzleHistory: PuzzleResult[];
  reviews: ReviewItem[];
  mistakes: Record<string, MistakeEntry>;
  ratings: Record<string, number>;
  globalRating: number;
  badges: string[];
  savedPuzzles: string[];
  stats: Stats;
  lastActivity: string | null;
  activityDays: string[];
  onboarded: boolean;
  onboardingStep: number;
  path: 'zero' | 'some' | 'returning' | null;
  /** Judge Trainer (src/judge). */
  judge: JudgeProgress;
  /** Ground School / Academy / Core Lines / Matchups / Checkride (src/progression/curriculum.ts). */
  curriculum: CurriculumProgress;
}
export interface Settings {
  animSpeed: AnimSpeed; autoSingleChoice: boolean; showRuleHints: boolean; imageTemplate: string; sound: boolean; volume: number;
  /** Appearance: follow the OS, or force light / dark (mirrored to localStorage 'dfs-theme' for a flash-free first paint). */
  theme: ThemePref;
  /** Free play (Sandbox / Duel): skip open-state ("quick") priority windows on the opponent's turn. Drills never auto-pass. */
  autoPassQuick: boolean;
}
export const DEFAULT_IMAGE_TEMPLATE = '/cards/{passcode}.jpg';

const defaultRatings = (): Record<string, number> => Object.fromEntries(SKILLS.map((s) => [s.id, 1000]));
export const emptyProgress = (): Progress => ({
  lessonsDone: [], comboLevelsDone: [], checkrides: [], puzzleHistory: [], reviews: [], mistakes: {}, ratings: defaultRatings(), globalRating: 1000, badges: [], savedPuzzles: [],
  stats: { handsPracticed: 0, startsCorrect: 0, startsTotal: 0, combosDone: 0, combosAttempted: 0, hintsUsed: 0, interruptionsPlayedThrough: 0, interruptionsFailed: 0, missedTriggers: 0, illegalAttempts: 0, lethalSolved: 0, lethalMissed: 0, puzzlesSolved: 0, puzzlesAttempted: 0, dailySessions: 0, cardMisplays: {} },
  lastActivity: null, activityDays: [], onboarded: false, onboardingStep: 0, path: null,
  judge: emptyJudge(), curriculum: emptyCurriculum(),
});

interface Store {
  settings: Settings;
  progress: Progress;
  deck: DeckList;
  setSettings: (p: Partial<Settings>) => void;
  setDeck: (d: DeckList) => void;
  update: (fn: (p: Progress) => void) => void;
  resetProgress: () => void;
  markLesson: (id: string) => void;
  bumpStat: (k: keyof Omit<Stats, 'cardMisplays'>, n?: number) => void;
  recordMistake: (tag: string, cardId?: string) => void;
  recordPuzzle: (r: PuzzleResult, skills: SkillId[], puzzleRating: number) => { delta: Record<string, number> };
  scheduleReview: (id: string, failed: boolean) => void;
  awardBadge: (id: string) => void;
}

export function eloDelta(rating: number, puzzleRating: number, score: number, k = 32): number {
  const expected = 1 / (1 + Math.pow(10, (puzzleRating - rating) / 400));
  return Math.round(k * (score - expected));
}

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      settings: { animSpeed: 'fast', autoSingleChoice: true, showRuleHints: true, imageTemplate: DEFAULT_IMAGE_TEMPLATE, sound: true, volume: 0.5, theme: 'system', autoPassQuick: false },
      progress: emptyProgress(),
      deck: DEFAULT_DECK,
      setSettings: (p) => set({ settings: { ...get().settings, ...p } }),
      setDeck: (deck) => set({ deck }),
      update: (fn) => { const p = structuredClone(get().progress); fn(p); p.lastActivity = new Date().toISOString(); const day = new Date().toISOString().slice(0, 10); if (!p.activityDays) p.activityDays = []; if (!p.activityDays.includes(day)) p.activityDays.push(day); set({ progress: p }); },
      resetProgress: () => set({ progress: emptyProgress() }),
      markLesson: (id) => get().update((p) => { if (!p.lessonsDone.includes(id)) p.lessonsDone.push(id); }),
      bumpStat: (k, n = 1) => get().update((p) => { (p.stats[k] as number) += n; }),
      recordMistake: (tag, cardId) => get().update((p) => { const m = p.mistakes[tag] ?? { tag, count: 0, last: 0 }; m.count++; m.last = Date.now(); p.mistakes[tag] = m; if (cardId) p.stats.cardMisplays[cardId] = (p.stats.cardMisplays[cardId] ?? 0) + 1; }),
      recordPuzzle: (r, skills, puzzleRating) => {
        const delta: Record<string, number> = {};
        get().update((p) => {
          p.puzzleHistory.push(r);
          if (p.puzzleHistory.length > 2000) p.puzzleHistory.splice(0, p.puzzleHistory.length - 2000);
          const score = r.grade === 'optimal' ? 1 : r.grade === 'reasonable' ? 0.75 : r.grade === 'suboptimal' ? 0.35 : 0;
          for (const sk of skills) { const d = eloDelta(p.ratings[sk] ?? 1000, puzzleRating, score); p.ratings[sk] = (p.ratings[sk] ?? 1000) + d; delta[sk] = d; }
          const g = eloDelta(p.globalRating, puzzleRating, score, 16); p.globalRating += g; delta.global = g;
          p.stats.puzzlesAttempted++; if (r.grade === 'optimal' || r.grade === 'reasonable') p.stats.puzzlesSolved++;
        });
        return { delta };
      },
      scheduleReview: (id, failed) => get().update((p) => {
        const now = Date.now();
        const steps = [10 * 60e3, 24 * 3600e3, 3 * 24 * 3600e3, 7 * 24 * 3600e3, 21 * 24 * 3600e3];
        const ex = p.reviews.find((r) => r.id === id);
        if (failed) { if (ex) { ex.interval = 0; ex.due = now + steps[0]; ex.lapses++; } else p.reviews.push({ id, due: now + steps[0], interval: 0, lapses: 1 }); }
        else if (ex) { ex.interval = Math.min(ex.interval + 1, steps.length - 1); ex.due = now + steps[ex.interval]; if (ex.interval >= steps.length - 1) p.reviews = p.reviews.filter((r) => r.id !== id); }
      }),
      awardBadge: (id) => get().update((p) => { if (!p.badges.includes(id)) p.badges.push(id); }),
    }),
    { name: storeKey(), storage: createJSONStorage(() => idbStorage), partialize: (s) => ({ settings: s.settings, progress: s.progress, deck: s.deck }), merge: (persisted, current) => { const p = persisted as Partial<Store> | undefined; const deckOk = !!p?.deck && (['main', 'extra', 'side'] as const).every((z) => Object.keys(p.deck![z] ?? {}).every(hasCard)); return { ...current, ...p, deck: deckOk ? p!.deck! : DEFAULT_DECK, settings: { ...current.settings, ...(p?.settings ?? {}) }, progress: { ...current.progress, ...(p?.progress ?? {}), stats: { ...current.progress.stats, ...(p?.progress?.stats ?? {}) }, judge: { ...emptyJudge(), ...(p?.progress?.judge ?? {}) }, curriculum: { ...emptyCurriculum(), ...(p?.progress?.curriculum ?? {}) } } }; } },
  ),
);

/** Consecutive active days ending today or yesterday. */
export function streakOf(days: string[] | undefined): number {
  if (!days?.length) return 0;
  const set = new Set(days);
  const d = new Date();
  const key = (x: Date) => x.toISOString().slice(0, 10);
  if (!set.has(key(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(key(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export function rankOf(rating: number): { title: string; next: number | null } {
  const ranks: [number, string][] = [[0, 'Cadet'], [1050, 'Wingman'], [1150, 'Pilot'], [1300, 'Flight Lead'], [1450, 'Ace'], [1600, 'Locals Ready']];
  let title = ranks[0][1]; let next: number | null = null;
  for (let i = 0; i < ranks.length; i++) { if (rating >= ranks[i][0]) { title = ranks[i][1]; next = ranks[i + 1]?.[0] ?? null; } }
  return { title, next };
}

export function exportProgress(): string { const s = useStore.getState(); return JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), settings: s.settings, progress: s.progress, deck: s.deck }, null, 2); }
export function importProgress(json: string): boolean {
  try { const d = JSON.parse(json); if (!d.progress) return false; useStore.setState({ progress: { ...emptyProgress(), ...d.progress, judge: { ...emptyJudge(), ...(d.progress.judge ?? {}) }, curriculum: { ...emptyCurriculum(), ...(d.progress.curriculum ?? {}) } }, settings: { ...useStore.getState().settings, ...(d.settings ?? {}) }, deck: d.deck ?? useStore.getState().deck }); return true; } catch { return false; }
}

import { useEffect, useState } from 'react';
/** True once the persisted state has been loaded from IndexedDB. */
export function useHydrated(): boolean {
  const [h, setH] = useState(useStore.persist.hasHydrated());
  useEffect(() => { const unsub = useStore.persist.onFinishHydration(() => setH(true)); if (useStore.persist.hasHydrated()) setH(true); return unsub; }, []);
  return h;
}
