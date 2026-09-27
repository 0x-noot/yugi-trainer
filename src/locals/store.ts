/**
 * Locals Simulator persistence: one zustand store per profile in IndexedDB (the app's idbStorage helper), holding the
 * tournament in progress (including your current game as config + command log, so a reload resumes it exactly) and
 * the summaries of past events.
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { idbStorage } from '../progression/persist';
import { activeProfileId } from '../ui/profiles';
import type { Tournament } from './tournament';
import { tournamentReview } from './tournament';

export interface PastEvent { id: string; name: string; at: number; record: string; placement: string; decks: string[] }
interface LocalsStore {
  current: Tournament | null;
  past: PastEvent[];
  setCurrent: (t: Tournament | null) => void;
  archive: () => void;
}
const key = () => { let id: string | null = null; try { id = activeProfileId(); } catch { id = null; } return `dfs-locals-v1:${id ?? 'default'}`; };

export const useLocals = create<LocalsStore>()(persist((set, get) => ({
  current: null,
  past: [],
  setCurrent: (t) => set({ current: t }),
  archive: () => {
    const t = get().current;
    if (!t) return;
    const rv = tournamentReview(t);
    const entry: PastEvent = { id: t.id, name: t.name, at: Date.now(), record: rv.record, placement: rv.placement, decks: t.results.filter((r) => !r.bye).map((r) => r.oppDeck) };
    set({ current: null, past: [entry, ...get().past.filter((p) => p.id !== t.id)].slice(0, 30) });
  },
}), { name: key(), storage: createJSONStorage(() => idbStorage), partialize: (s) => ({ current: s.current, past: s.past }) }));
