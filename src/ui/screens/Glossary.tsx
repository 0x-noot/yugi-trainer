import { useState } from 'react';
import { GLOSSARY } from '../../tutorials/glossary';
import { Icon } from '../components/Icon';
import { EmptyState, PageHeader } from '../components/ui';

export default function Glossary() {
  const [q, setQ] = useState('');
  const list = GLOSSARY.filter((t) => !q || (t.term + ' ' + (t.aliases ?? []).join(' ') + ' ' + t.short).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader eyebrow="Glossary" title="Every word, explained" subtitle="The same terms are underlined and tappable wherever they appear in a lesson." />
      <label className="relative block"><span className="sr-only">Search the glossary</span><Icon name="search" size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" /><input className="input pl-11" placeholder="Search terms…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      {list.length === 0 ? <EmptyState icon="search" title={`No term matches "${q}"`} action={<button className="btn-ghost" onClick={() => setQ('')}>Clear search</button>} /> : (
        <dl className="grid gap-3 sm:grid-cols-2">{list.map((t, i) => (
          <div key={t.term} className="panel rise p-5" style={{ ['--i' as string]: Math.min(i, 10) }}>
            <dt className="font-display text-lg text-ink-100">{t.term}{t.aliases?.length ? <span className="ml-2 font-body text-sm text-ink-400">({t.aliases.join(', ')})</span> : null}</dt>
            <dd className="mt-1.5 text-base leading-relaxed text-ink-200">{t.short}</dd>
            {t.long && <dd className="mt-1.5 text-sm leading-relaxed text-ink-400">{t.long}</dd>}
          </div>))}
        </dl>
      )}
    </div>
  );
}
