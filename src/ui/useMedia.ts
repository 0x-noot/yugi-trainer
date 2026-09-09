import { useEffect, useState } from 'react';
export function useMedia(query: string): boolean {
  const get = () => (typeof window !== 'undefined' && 'matchMedia' in window ? window.matchMedia(query).matches : false);
  const [m, setM] = useState(get);
  useEffect(() => { const mq = window.matchMedia(query); const on = () => setM(mq.matches); mq.addEventListener('change', on); setM(mq.matches); return () => mq.removeEventListener('change', on); }, [query]);
  return m;
}
export const useIsPhone = () => useMedia('(max-width: 767px)');
