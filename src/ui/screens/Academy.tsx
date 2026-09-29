import { useStore } from '../store';
import { TRACKS, lessonsOf, lessonStatus, trackProgress } from '../../tutorials/lessons';
import { CORE_LINES, LEVELS, type CoreLine } from '../../tutorials/coreLines';
import { href } from '../router';
import { CardArt } from '../components/CardTile';
import { Icon } from '../components/Icon';
import { PageHeader, Section, Track } from '../components/ui';

const TRACK_ART: Record<string, string> = { ground: 'ash-blossom-and-joyous-spring', academy: 'primite-lordly-lode' };
const LINE_ART: Record<CoreLine['id'], string> = { first: 'number-41-bagooska-the-terribly-tired-tapir', second: 'odd-eyes-absolute-dragon', eldlich: 'eldlich-the-golden-lord' };

/** The learning path: Returner Ground School → Deck Academy → Core Lines Lab (+ Hand Lab). */
export default function Academy() {
  const progress = useStore((s) => s.progress);
  const lines = progress.curriculum.coreLines;
  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Academy" title="From returner to Primite Traps pilot" art="dark-magician"
        subtitle="Ground School teaches what changed since ~2006; the Academy teaches your deck; the Core Lines Lab drills your turns until they are automatic. Every exercise runs on the real rules engine."
        actions={<><a className="btn-ghost" href="#/welcome?force=1"><Icon name="compass" size={16} />Orientation</a><a className="btn-ghost" href="#/glossary"><Icon name="book" size={16} />Glossary</a><a className="btn-ghost" href={href('library')}><Icon name="cards" size={16} />Card Library</a></>} />
      {TRACKS.map((t, k) => {
        const tp = trackProgress(progress, t.id);
        const list = lessonsOf(t.id);
        return (
          <Section key={t.id} eyebrow={`Track ${k + 1}`} title={t.title} action={<span className="chip tabular-nums">{tp.done}/{tp.total} done</span>}>
            <div className="panel relative overflow-hidden">
              <CardArt cardId={TRACK_ART[t.id]} className="absolute right-0 top-0 h-40 w-2/3" opacity={0.18} fade />
              <div className="relative p-4 sm:p-5">
                <p className="max-w-2xl text-sm text-ink-300">{t.blurb}</p>
                <Track value={tp.done / Math.max(1, tp.total)} tone={tp.done === tp.total ? 'good' : 'arcane'} className="mt-3 max-w-sm" label={`${t.title} progress`} />
              </div>
              <ol className="relative grid gap-1 px-2 pb-2 sm:grid-cols-2 sm:px-3 sm:pb-3">
                {list.map((l) => {
                  const st = lessonStatus(progress, l);
                  const next = tp.next?.id === l.id;
                  return (
                    <li key={l.id}>
                      <a href={href('lesson', { id: l.id })} className={`group flex h-full items-start gap-3 rounded-xl p-3 transition-[background-color,box-shadow] duration-150 ${next ? 'bg-arcane-500/10 shadow-[0_0_0_1px_rgb(var(--arcane-400)/0.55)]' : 'hover:bg-white/[0.05]'}`}>
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${st.complete ? 'bg-emerald-500 text-on-accent' : next ? 'bg-arcane-500 text-on-accent' : 'bg-base-600 text-ink-300'}`}>{st.complete ? <Icon name="check" size={15} strokeWidth={2.5} /> : l.order}</span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-1.5"><span className="font-semibold leading-snug text-ink-100">{l.title}</span>{next && <span className="chip-arcane chip-sm">Next</span>}</span>
                          <span className="mt-0.5 block text-sm leading-snug text-ink-300">{l.summary}</span>
                          <span className="mt-1 flex flex-wrap gap-x-3 text-xs text-ink-400"><span>~{l.minutes} min</span><span className="tabular-nums">checks {st.checksDone}/{st.checks}</span>{st.tables ? <span className="tabular-nums">table {st.tablesDone}/{st.tables}</span> : null}</span>
                        </span>
                        <Icon name="chevron-right" size={16} className="mt-2 shrink-0 text-ink-500 transition-transform duration-150 group-hover:translate-x-0.5" />
                      </a>
                    </li>
                  );
                })}
              </ol>
            </div>
          </Section>
        );
      })}
      <Section eyebrow="Track 3" title="Core Lines Lab" action={<span className="chip tabular-nums">{lines.length}/{CORE_LINES.length * 4} levels</span>}>
        <p className="mb-3 max-w-2xl text-sm text-ink-300">Your three core turns as guided sequences. Assistance fades over four levels; level 4 is the checkride for that line.</p>
        <div className="grid gap-3 md:grid-cols-3">
          {CORE_LINES.map((line, i) => (
            <div key={line.id} className="tile rise flex flex-col p-4" style={{ ['--i' as string]: i }}>
              <CardArt cardId={LINE_ART[line.id]} className="absolute inset-y-0 right-0 h-full w-1/2" opacity={0.35} />
              <div className="tile-scrim absolute inset-0" />
              <div className="relative">
                <div className="font-display text-lg leading-snug text-ink-100">{line.title}</div>
                <div className="mt-0.5 text-xs text-ink-400">{line.when}</div>
                <div className="mt-3 flex flex-wrap gap-1.5" role="list" aria-label="Levels">
                  {LEVELS.map((lv) => { const ok = lines.includes(`${line.id}:${lv.n}`); return <a key={lv.n} role="listitem" title={`${lv.title} — ${lv.desc}`} aria-label={`Level ${lv.n}: ${lv.title}${ok ? ' (cleared)' : ''}`} href={href('combo', { line: line.id, level: String(lv.n) })} className={`flex h-10 min-w-[2.5rem] items-center justify-center rounded-xl px-2 text-sm font-semibold transition-colors ${ok ? 'bg-emerald-500/20 text-emerald-200 shadow-[0_0_0_1px_rgb(var(--emerald-400)/0.45)]' : 'bg-white/[0.06] text-ink-200 shadow-[0_0_0_1px_var(--hairline)] hover:bg-white/[0.1]'}`}>{ok ? <Icon name="check" size={16} /> : lv.n}</a>; })}
                </div>
              </div>
            </div>
          ))}
        </div>
        <a className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-arcane-300 hover:text-arcane-200" href={href('hands')}><Icon name="hand" size={16} />Opening Hand Lab — what to play, Set or hold<Icon name="chevron-right" size={15} /></a>
      </Section>
      <Section eyebrow="Then" title="Put it under pressure">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {([['Gotcha Gym', 'gym', 'Respond correctly on their turn.', 'target'], ['Judge Trainer', 'judge', 'Rulings and "can I respond?".', 'scale'], ['Matchup Lab', 'matchups', 'The eight decks at your locals.', 'swords'], ['Checkride', 'checkride', 'The final exam: Locals-ready.', 'flag']] as const).map(([t, p, d, ic]) => (
            <a key={p} href={href(p)} className="tile flex items-start gap-3 p-4"><Icon name={ic} size={20} className="mt-0.5 text-crystal-400" /><span><span className="block font-semibold text-ink-100">{t}</span><span className="block text-sm text-ink-400">{d}</span></span></a>
          ))}
        </div>
      </Section>
    </div>
  );
}
