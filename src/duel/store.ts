/**
 * Duel Mode preferences + the free duel in progress (config + your command log: `replayDuel` rebuilds it), persisted
 * per profile in IndexedDB. Matches (Bo3) in progress live in the Locals store or the Checkride flow.
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { idbStorage } from '../progression/persist';
import { activeProfileId } from '../ui/profiles';
import type { Command } from '../engine/types';
import type { MetaDeckId } from '../cards/decks';
import type { AutoPass, DuelConfig } from './session';
import type { MatchState } from './match';

export interface DuelPrefs { autoPass: AutoPass; coach: boolean; practice: boolean; opponent: MetaDeckId; order: 'first' | 'second' | 'coin' }
export interface DuelRecordLite { id: string; at: number; opponent: MetaDeckId; first: 0 | 1; winner: 0 | 1 | null; reason: string; turns: number; missed: number; wasted: number }
interface DuelStore {
  prefs: DuelPrefs;
  current: { config: DuelConfig; log: Command[] } | null;
  /** A Bo3 started from Duel Mode (not the Locals). */
  match: MatchState | null;
  checkrideMatch: MatchState | null;
  history: DuelRecordLite[];
  setPrefs: (p: Partial<DuelPrefs>) => void;
  setCurrent: (c: { config: DuelConfig; log: Command[] } | null) => void;
  setMatch: (m: MatchState | null) => void;
  setCheckrideMatch: (m: MatchState | null) => void;
  addHistory: (r: DuelRecordLite) => void;
}
const key = () => { let id: string | null = null; try { id = activeProfileId(); } catch { id = null; } return `dfs-duel-owned-2026-10-02:${id ?? 'default'}`; };
export const useDuelStore = create<DuelStore>()(persist((set, get) => ({
  prefs: { autoPass: 'smart', coach: true, practice: true, opponent: 'M1', order: 'coin' },
  current: null,
  match: null,
  checkrideMatch: null,
  history: [],
  setPrefs: (p) => set({ prefs: { ...get().prefs, ...p } }),
  setCurrent: (c) => set({ current: c }),
  setMatch: (m) => set({ match: m }),
  setCheckrideMatch: (m) => set({ checkrideMatch: m }),
  addHistory: (r) => set({ history: [r, ...get().history.filter((x) => x.id !== r.id)].slice(0, 100) }),
}), { name: key(), storage: createJSONStorage(() => idbStorage), partialize: (s) => ({ prefs: s.prefs, current: s.current, match: s.match, checkrideMatch: s.checkrideMatch, history: s.history }) }));
