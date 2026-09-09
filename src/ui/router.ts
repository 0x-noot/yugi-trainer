import { useEffect, useState } from 'react';

export type Route = { path: string; params: Record<string, string> };
function parse(hash: string): Route {
  const h = hash.replace(/^#\/?/, '');
  const [path, query] = h.split('?');
  const params: Record<string, string> = {};
  if (query) for (const kv of query.split('&')) { const [k, v] = kv.split('='); if (k) params[decodeURIComponent(k)] = decodeURIComponent(v ?? ''); }
  return { path: path || 'home', params };
}
export function useRoute(): Route {
  const [r, setR] = useState(() => parse(window.location.hash));
  useEffect(() => { const on = () => setR(parse(window.location.hash)); window.addEventListener('hashchange', on); return () => window.removeEventListener('hashchange', on); }, []);
  return r;
}
export function navigate(path: string, params?: Record<string, string>) {
  const q = params && Object.keys(params).length ? '?' + Object.entries(params).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&') : '';
  window.location.hash = `#/${path}${q}`;
}
export function href(path: string, params?: Record<string, string>): string {
  const q = params && Object.keys(params).length ? '?' + Object.entries(params).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&') : '';
  return `#/${path}${q}`;
}
