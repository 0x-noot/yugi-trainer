/**
 * Extra routes registered by feature folders that the shell does not know at build time (Stage 3 Duel / Locals).
 *
 *   // src/duel/index.tsx
 *   import { registerRoute } from '../ui/routes';
 *   registerRoute({ path: 'duel', title: 'Duel', render: (params) => <DuelScreen params={params} />, nav: { label: 'Duel', icon: 'swords', section: 'play' } });
 *
 * `src/duel/index.ts(x)` and `src/locals/index.ts(x)` are imported eagerly by App.tsx if they exist, so registering
 * from there is enough. A registered 'duel' route also turns on the "Duel & Locals" step of the flight plan.
 */
import type { ReactNode } from 'react';
import type { IconName } from './components/Icon';

export interface ExtraRoute {
  path: string;
  title?: string;
  render: (params: Record<string, string>) => ReactNode;
  /** Show a card for it on the Labs / Play hub. */
  nav?: { label: string; desc?: string; icon?: IconName; art?: string; section?: 'play' | 'labs'; params?: Record<string, string> };
  /** Which top-level tab is highlighted while on this route (default: 'labs'). */
  tab?: 'home' | 'academy' | 'gym' | 'labs' | 'more';
  /** Render edge-to-edge without the page max-width (the duel table). */
  wide?: boolean;
}
const routes = new Map<string, ExtraRoute>();
const listeners = new Set<() => void>();
export function registerRoute(r: ExtraRoute) { routes.set(r.path, r); listeners.forEach((l) => l()); }
export function extraRoute(path: string): ExtraRoute | undefined { return routes.get(path); }
export function extraRoutes(): ExtraRoute[] { return [...routes.values()]; }
export function onRoutesChange(l: () => void): () => void { listeners.add(l); return () => { listeners.delete(l); }; }
