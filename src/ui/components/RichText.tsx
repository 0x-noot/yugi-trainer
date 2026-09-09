import { useMemo, useState } from 'react';
import { TERM_KEYS, lookup, type Term } from '../../tutorials/glossary';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const RE = new RegExp(`\\b(${TERM_KEYS.map(escape).join('|')})\\b`, 'gi');

/** Text with glossary terms underlined; tap/hover shows the definition. Each term is linked once per block. */
export function RichText(props: { text: string; className?: string; as?: 'p' | 'span' | 'div' }) {
  const parts = useMemo(() => {
    const out: (string | { term: Term; text: string })[] = [];
    const seen = new Set<string>();
    let last = 0;
    for (const m of props.text.matchAll(RE)) {
      const t = lookup(m[1]);
      if (!t || seen.has(t.term)) continue;
      seen.add(t.term);
      out.push(props.text.slice(last, m.index)); out.push({ term: t, text: m[0] }); last = (m.index ?? 0) + m[0].length;
    }
    out.push(props.text.slice(last));
    return out;
  }, [props.text]);
  const Tag = props.as ?? 'p';
  return <Tag className={props.className}>{parts.map((p, i) => (typeof p === 'string' ? p : <TermChip key={i} term={p.term} text={p.text} />))}</Tag>;
}
export function TermChip(props: { term: Term; text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline">
      <button type="button" onClick={() => setOpen(!open)} onBlur={() => setTimeout(() => setOpen(false), 150)} className="rounded-sm underline decoration-luna-400/70 decoration-dotted underline-offset-4 hover:bg-luna-500/15 focus:outline-none focus-visible:ring-1 focus-visible:ring-luna-300">{props.text}</button>
      {open && <span className="pop absolute left-0 top-full z-40 mt-1 block w-72 max-w-[85vw] rounded-xl bg-night-700 p-3 text-left text-sm font-normal normal-case leading-relaxed tracking-normal text-moon-100 shadow-panel" role="tooltip"><span className="eyebrow block">{props.term.term}</span><span className="mt-1 block">{props.term.short}</span></span>}
    </span>
  );
}
