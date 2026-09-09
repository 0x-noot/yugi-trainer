import { get, set, del } from 'idb-keyval';
import type { StateStorage } from 'zustand/middleware';

export const idbStorage: StateStorage = {
  getItem: async (name) => { try { return (await get<string>(name)) ?? null; } catch { return localStorage.getItem(name); } },
  setItem: async (name, value) => { try { await set(name, value); } catch { localStorage.setItem(name, value); } },
  removeItem: async (name) => { try { await del(name); } catch { localStorage.removeItem(name); } },
};
