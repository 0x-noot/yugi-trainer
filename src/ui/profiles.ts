/** Local profiles: several people can train on the same device without mixing progress. No backend. */
import { hasCard } from '../cards';
export interface Profile { id: string; name: string; avatar: string; createdAt: number }
const KEY = 'dfs-profiles';
const ACTIVE = 'dfs-active-profile';
/** Avatar for a profile whose saved avatar card is no longer in the card data (V3 profiles picked cards of the old deck). */
export const DEFAULT_AVATAR = 'dark-magician';
function read(): Profile[] {
  try { return (JSON.parse(localStorage.getItem(KEY) ?? '[]') as Profile[]).map((p) => (hasCard(p.avatar) ? p : { ...p, avatar: DEFAULT_AVATAR })); } catch { return []; }
}
function write(p: Profile[]) { localStorage.setItem(KEY, JSON.stringify(p)); }
export function listProfiles(): Profile[] { return read(); }
export function activeProfileId(): string | null { try { return localStorage.getItem(ACTIVE); } catch { return null; } }
export function activeProfile(): Profile | null { const id = activeProfileId(); return read().find((p) => p.id === id) ?? null; }
export function createProfile(name: string, avatar: string): Profile {
  const p: Profile = { id: `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: name.trim() || 'Pilot', avatar, createdAt: Date.now() };
  write([...read(), p]);
  localStorage.setItem(ACTIVE, p.id);
  return p;
}
export function switchProfile(id: string) { localStorage.setItem(ACTIVE, id); window.location.hash = '#/home'; window.location.reload(); }
export function renameProfile(id: string, name: string, avatar?: string) { write(read().map((p) => (p.id === id ? { ...p, name, avatar: avatar ?? p.avatar } : p))); }
export function deleteProfile(id: string) { write(read().filter((p) => p.id !== id)); if (activeProfileId() === id) localStorage.removeItem(ACTIVE); }
/** Storage key for the zustand store of the active profile (evaluated at load). */
export function storeKey(): string { const id = activeProfileId(); return id ? `duel-flight-school-v1:${id}` : 'duel-flight-school-v1'; }
/** Legacy: progress saved before profiles existed lives under the bare key; adopt it for the first profile. */
export async function adoptLegacyProgress(getItem: (k: string) => Promise<string | null>, setItem: (k: string, v: string) => Promise<void>, id: string) {
  const legacy = await getItem('duel-flight-school-v1');
  const target = `duel-flight-school-v1:${id}`;
  if (legacy && !(await getItem(target))) await setItem(target, legacy);
}
export function markOnboardedLocal() { const id = activeProfileId(); if (id) localStorage.setItem(`dfs-onboarded:${id}`, '1'); }
export function isOnboardedLocal(): boolean { const id = activeProfileId(); return !!id && localStorage.getItem(`dfs-onboarded:${id}`) === '1'; }
