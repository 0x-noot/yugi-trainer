import { useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { PageHeader, Segmented } from '../components/ui';
import { href } from '../router';

type Result = 'win' | 'loss' | 'draw';
interface Entry { id: string; at: string; result: Result; opponent: string; went: string; uncertain: string; underperformed: string; revisit: string }
const KEY = 'temple-lab-match-journal-v1';
const read = (): Entry[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };
const write = (x: Entry[]) => localStorage.setItem(KEY, JSON.stringify(x));

export default function MatchJournal() {
  const [entries, setEntries] = useState<Entry[]>(read);
  const [result, setResult] = useState<Result>('win');
  const [opponent, setOpponent] = useState('Kewl Tune');
  const [went, setWent] = useState('first');
  const [uncertain, setUncertain] = useState('');
  const [underperformed, setUnderperformed] = useState('');
  const [revisit, setRevisit] = useState('Interruption timing');
  const [saved, setSaved] = useState(false);
  const record = useMemo(() => ({ wins: entries.filter((x) => x.result === 'win').length, losses: entries.filter((x) => x.result === 'loss').length, draws: entries.filter((x) => x.result === 'draw').length }), [entries]);
  const add = () => {
    const next = [{ id: crypto.randomUUID(), at: new Date().toISOString(), result, opponent: opponent.trim() || 'Unknown', went, uncertain: uncertain.trim(), underperformed: underperformed.trim(), revisit }, ...entries];
    write(next); setEntries(next); setSaved(true); setUncertain(''); setUnderperformed(''); setTimeout(() => setSaved(false), 1800);
  };
  const remove = (id: string) => { const next = entries.filter((x) => x.id !== id); write(next); setEntries(next); };
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Field notes" title="Turn real matches into useful practice" art="verdict-of-anubis" subtitle="Record the first decision that felt uncertain—not every play. The trainer turns that note into the next thing to revisit." />
      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_20rem]">
        <div className="panel-strong p-4 sm:p-6">
          <div className="eyebrow">New match</div><h2 className="mt-1 font-display text-2xl text-ink-100">What happened?</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div><label className="label">Result</label><div className="mt-2"><Segmented value={result} onChange={setResult} options={[{ value: 'win', label: 'Win' }, { value: 'loss', label: 'Loss' }, { value: 'draw', label: 'Draw' }]} /></div></div>
            <label><span className="label">Opponent</span><select className="input mt-2" value={opponent} onChange={(e) => setOpponent(e.target.value)}><option>Kewl Tune</option><option>Light and Darkness Ritual</option><option>Elfnote</option><option>Other / unknown</option></select></label>
            <div><label className="label">You went</label><div className="mt-2"><Segmented value={went} onChange={setWent} options={[{ value: 'first', label: 'First' }, { value: 'second', label: 'Second' }]} /></div></div>
            <label><span className="label">Drill to revisit</span><select className="input mt-2" value={revisit} onChange={(e) => setRevisit(e.target.value)}><option>Interruption timing</option><option>Opening hand</option><option>Core engine line</option><option>Going second</option><option>Side decking</option><option>Rules / chain question</option></select></label>
            <label className="sm:col-span-2"><span className="label">First uncertain decision</span><textarea className="input mt-2 min-h-24 resize-y" placeholder="Example: Should I have used Purge on their first search or waited for the Synchro starter?" value={uncertain} onChange={(e) => setUncertain(e.target.value)} /></label>
            <label className="sm:col-span-2"><span className="label">Cards that felt weak or stranded</span><input className="input mt-2" placeholder="Optional" value={underperformed} onChange={(e) => setUnderperformed(e.target.value)} /></label>
          </div>
          <button className="btn-gold mt-5" onClick={add}><Icon name={saved ? 'check' : 'plus'} size={16} />{saved ? 'Saved' : 'Save field note'}</button>
        </div>
        <aside className="space-y-3">
          <div className="panel p-5"><div className="eyebrow">Your record</div><div className="mt-3 grid grid-cols-3 gap-2 text-center"><div><div className="font-num text-3xl text-emerald-300">{record.wins}</div><div className="text-xs text-ink-400">wins</div></div><div><div className="font-num text-3xl text-rose-300">{record.losses}</div><div className="text-xs text-ink-400">losses</div></div><div><div className="font-num text-3xl text-ink-200">{record.draws}</div><div className="text-xs text-ink-400">draws</div></div></div></div>
          <div className="rounded-2xl bg-gold-400/10 p-4 text-sm leading-relaxed text-ink-200 shadow-[0_0_0_1px_rgb(var(--gold-400)/0.28)]"><div className="font-semibold text-gold-200">The one-question rule</div><p className="mt-1">After a match, write down the first decision you could not explain. Fixing one repeatable decision is more valuable than replaying the whole loss in your head.</p></div>
        </aside>
      </section>
      <section><div className="mb-3"><div className="eyebrow">History</div><h2 className="mt-1 font-display text-2xl text-ink-100">Recent field notes</h2></div>{entries.length === 0 ? <div className="panel p-8 text-center text-ink-400">Your first locals match will appear here.</div> : <div className="space-y-2">{entries.map((x) => <article key={x.id} className="panel flex gap-3 p-4"><span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-bold uppercase ${x.result === 'win' ? 'bg-emerald-500/15 text-emerald-200' : x.result === 'loss' ? 'bg-rose-500/15 text-rose-200' : 'bg-white/[0.06] text-ink-200'}`}>{x.result[0]}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><b className="text-ink-100">{x.opponent}</b><span className="chip chip-sm">went {x.went}</span><span className="text-xs text-ink-500">{new Date(x.at).toLocaleDateString()}</span></div>{x.uncertain && <p className="mt-1 text-sm text-ink-300">“{x.uncertain}”</p>}<div className="mt-2 flex flex-wrap items-center gap-2"><span className="text-xs text-gold-300">Revisit: {x.revisit}</span><a className="text-xs font-semibold text-lapis-300" href={x.revisit.includes('Opening') ? href('hands') : x.revisit.includes('Core') ? href('combo', { line: 'first', level: '1' }) : href('matchups')}>Open practice →</a></div></div><button className="btn-quiet btn-icon !h-10 !w-10" onClick={() => remove(x.id)} aria-label="Delete field note"><Icon name="trash" size={15} /></button></article>)}</div>}</section>
    </div>
  );
}
