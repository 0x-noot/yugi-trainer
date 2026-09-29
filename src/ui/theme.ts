import { useEffect, useState } from 'react';
import type { ThemePref } from './store';

const META_COLOR = { dark: '#0a0a10', light: '#eeecf3' } as const;

function systemDark(): boolean {
  return typeof window !== 'undefined' && 'matchMedia' in window && window.matchMedia('(prefers-color-scheme: dark)').matches;
}
/** Resolve a preference to the theme actually shown. */
export function resolveTheme(pref: ThemePref): 'light' | 'dark' {
  return pref === 'dark' || (pref === 'system' && systemDark()) ? 'dark' : 'light';
}
/** Apply a theme preference to <html data-theme> and the browser chrome color; remember it for the first paint. */
export function applyTheme(pref: ThemePref) {
  if (typeof document === 'undefined') return;
  const t = resolveTheme(pref);
  document.documentElement.setAttribute('data-theme', t);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLOR[t]);
  try { localStorage.setItem('dfs-theme', pref); } catch { /* private mode */ }
}
/** Keep <html data-theme> in sync with the setting (and with the OS while the setting is "system"). */
export function useThemeSync(pref: ThemePref) {
  useEffect(() => {
    applyTheme(pref);
    if (pref !== 'system' || !('matchMedia' in window)) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyTheme('system');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [pref]);
}
/** The theme currently shown (reacts to changes of <html data-theme>). */
export function useResolvedTheme(): 'light' | 'dark' {
  const read = () => (typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
  const [t, setT] = useState<'light' | 'dark'>(read);
  useEffect(() => {
    const mo = new MutationObserver(() => setT(read()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, []);
  return t;
}
/** True when the OS asks for reduced motion (JS-driven animations check this; CSS handles the rest). */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && 'matchMedia' in window && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
