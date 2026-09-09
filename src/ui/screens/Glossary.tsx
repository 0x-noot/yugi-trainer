import { useState } from 'react';
import { GLOSSARY } from '../../tutorials/glossary';
export default function Glossary() {
  const [q, setQ] = useState('');
  const list = GLOSSARY.filter((t) => !q || (t.term + ' ' + (t.aliases ?? []).join(' ') + ' ' + t.short).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="rise"><div className="eyebrow">Glossary</div><h1 className="font-display text-3xl">Every word, explained</h1><p className="mt-1 text-base text-moon-200">These same terms are tappable wherever they appear in a lesson.</p></div>
      <input className="w-full rounded-xl bg-night-800 px-4 py-3 text-base hairline focus:outline-none focus:ring-2 focus:ring-luna-400" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="grid gap-3 sm:grid-cols-2">{list.map((t, i) => <div key={t.term} className="panel rise p-4" style={{ ['--i' as string]: Math.min(i, 10) }}><div className="font-display text-lg">{t.term}{t.aliases?.length ? <span className="ml-2 text-sm text-moon-400">({t.aliases.join(', ')})</span> : null}</div><div className="mt-1 text-base leading-relaxed text-moon-100">{t.short}</div>{t.long && <div className="mt-1 text-sm text-moon-300">{t.long}</div>}</div>)}</div>
    </div>
  );
}
