import { useStore } from '../store';
import { LESSONS, STAGES } from '../../tutorials/lessons';
import { href } from '../router';
import { CardArt } from '../components/CardTile';
const STAGE_ART = ['lunalight-tiger', 'lunalight-gold-leo', 'lunalight-black-sheep', 'lunalight-perfume-dancer', 'lunalight-kaleido-chick'];

export default function Academy() {
  const done = useStore((s) => s.progress.lessonsDone);
  const combo = useStore((s) => s.progress.comboLevelsDone);
  const later = [['5', 'Opening Hand Trainer', 'hands'], ['6', 'Interruption Trainer', 'interruption'], ['7', 'Going First', 'gym?book=Nibiru'], ['8', 'Going Second / Board Breaking', 'gym?book=Board%20Breaking'], ['9', 'Lethal Lab', 'lethal'], ['10', 'Resource Recursion Lab', 'gym?book=GY%20Tricks'], ['11', 'Full Simulated Duels (V2)', 'sandbox'], ['12', 'Locals Simulator (V2)', 'sandbox'], ['13', 'IRL Tabletop Companion (V2)', 'sandbox']];
  return (
    <div className="space-y-6">
      <div className="rise"><div className="eyebrow">Academy</div><h1 className="font-display text-3xl">Concepts first, combos second</h1><p className="mt-1 text-base text-moon-200">Lessons unlock by completion, but you can open any of them.</p><div className="mt-3 flex flex-wrap gap-2"><a className="btn-ghost" href="#/welcome?force=1">Ground School (orientation)</a><a className="btn-ghost" href="#/glossary">Glossary</a></div></div>
      {STAGES.map((st) => (
        <section key={st.n} className="panel relative overflow-hidden p-5 rise" style={{ ['--i' as string]: st.n + 1 }}>
          <CardArt cardId={STAGE_ART[st.n]} className="absolute inset-y-0 right-0 h-full w-1/3" opacity={0.28} fade />
          <div className="absolute inset-0 bg-gradient-to-r from-night-800 via-night-800/90 to-night-800/40" />
          <div className="relative mb-3 flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-display text-xl">Stage {st.n} · {st.title}</h2><span className="text-sm text-moon-300">{st.blurb}</span></div>
          <div className="relative grid gap-2 sm:grid-cols-2">
            {st.n < 4 ? LESSONS.filter((l) => l.stage === st.n).map((l) => (
              <a key={l.id} href={href('lesson', { id: l.id })} className={`flex items-start gap-3 rounded-xl bg-white/[0.04] p-3 transition-colors hover:bg-white/[0.09] ${done.includes(l.id) ? 'ring-1 ring-emerald-400/40' : 'hairline'}`}>
                <span className={`mt-0.5 h-5 w-5 shrink-0 rounded-full border text-center text-xs leading-5 ${done.includes(l.id) ? 'border-emerald-400 bg-emerald-400/20 text-emerald-200' : 'border-white/20 text-moon-400'}`}>{done.includes(l.id) ? '✓' : ''}</span>
                <span><span className="block font-semibold">{l.title}</span><span className="block text-sm text-moon-300">{l.summary} · ~{l.minutes} min</span></span>
              </a>
            )) : [1, 2, 3, 4].map((lv) => (
              <a key={lv} href={href('combo', { level: String(lv) })} className={`flex items-start gap-3 rounded-xl bg-white/[0.04] p-3 transition-colors hover:bg-white/[0.09] ${combo.includes(lv) ? 'ring-1 ring-emerald-400/40' : 'hairline'}`}>
                <span className={`mt-0.5 h-5 w-5 shrink-0 rounded-full border text-center text-xs leading-5 ${combo.includes(lv) ? 'border-emerald-400 bg-emerald-400/20 text-emerald-200' : 'border-white/20 text-moon-400'}`}>{combo.includes(lv) ? '✓' : lv}</span>
                <span><span className="block font-semibold">{['Watch me / Do it with me', 'Objectives only', 'Strategic checkpoints', 'No hints (Gold Leo Checkride)'][lv - 1]}</span><span className="block text-sm text-moon-300">{['Every action highlighted, Explain Why on each step.', '"Your objective is to find Yellow Marten." You choose the action.', 'Establish engine → Polymerization → Tiger King → recover → Liger.', 'Gold Leo in hand, nothing else. ≤1 hint and no illegal attempts to pass.'][lv - 1]}</span></span>
              </a>
            ))}
          </div>
        </section>
      ))}
      <section className="panel p-4">
        <h2 className="font-display text-xl">Stages 5–13</h2>
        <p className="mb-3 text-sm text-moon-300">These stages live in the Simulator and Puzzle Gym. Full duels, Locals and IRL Co-Pilot are V2 (see ROADMAP.md).</p>
        <div className="grid gap-2 sm:grid-cols-3">{later.map(([n, t, p]) => <a key={n} href={`#/${p}`} className="rounded-xl bg-white/[0.04] p-3 text-sm hairline hover:bg-white/[0.09]"><span className="text-moon-400">Stage {n} · </span>{t}</a>)}</div>
      </section>
    </div>
  );
}
