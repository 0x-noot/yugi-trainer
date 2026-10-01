import { useState } from 'react';
import { FirstActionWidget } from '../components/OnboardingWidgets';
import { CardTile } from '../components/CardTile';
import { Icon } from '../components/Icon';
import { href } from '../router';
import { useStore } from '../store';

export default function Quickstart() {
  const [done, setDone] = useState(false);
  const [step, setStep] = useState(0);
  const markLesson = useStore((s) => s.markLesson);
  const finish = () => { setDone(true); markLesson('quickstart'); };
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="relic-panel relative overflow-hidden p-5 sm:p-8">
        <div className="relative z-10 max-w-2xl">
          <div className="eyebrow">First flight · about 2 minutes</div>
          <h1 className="mt-2 font-display text-3xl leading-tight text-ink-100 sm:text-5xl">Find the Temple.</h1>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-ink-200">Your deck wins slowly: establish a protected back row, make the opponent spend resources, then rebuild. This first action finds the card that begins that loop.</p>
        </div>
        <div className="absolute -right-8 -top-14 hidden rotate-6 gap-3 opacity-50 md:flex" aria-hidden>
          {['the-man-with-the-mark', 'treasures-of-the-kings', 'apophis-the-serpent'].map((id, i) => <CardTile key={id} cardId={id} size="lg" static className={`relic-card-${i}`} />)}
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <aside className="space-y-3">
          <section className="panel p-4">
            <div className="eyebrow">Objective</div>
            <p className="mt-2 font-display text-xl text-ink-100">Normal Summon The Man with the Mark.</p>
            <p className="mt-2 text-sm leading-relaxed text-ink-300">Use its triggered effect to add <b className="text-ink-100">Treasures of the Kings</b> from your Deck to your hand.</p>
            <div className="mt-3 rounded-xl bg-gold-400/10 p-3 text-xs leading-relaxed text-ink-200 shadow-[inset_2px_0_0_rgb(var(--gold-400))]"><span className="font-semibold text-gold-200">Relevant card text:</span> “If this card is Normal or Special Summoned: You can take 1 ‘Temple of the Kings’, or 1 Spell/Trap that mentions it, from your Deck…”</div>
          </section>
          <ol className="panel space-y-1 p-2" aria-label="Lesson steps">
            {['Select the glowing card', 'Choose the glowing legal action', 'Resolve the trigger', 'Take Treasures'].map((x, i) => (
              <li key={x} className={`flex items-center gap-3 rounded-xl p-2.5 text-sm ${done || i <= step ? 'text-ink-100' : 'text-ink-400'}`}><span className={`flex h-7 w-7 items-center justify-center rounded-full font-num text-xs ${done || i < step ? 'bg-emerald-500/20 text-emerald-200' : i === step ? 'bg-gold-400/20 text-gold-200 shadow-[0_0_12px_rgb(var(--gold-400)/.2)]' : 'bg-white/[0.05]'}`}>{done || i < step ? <Icon name="check" size={14} /> : i + 1}</span>{x}</li>
            ))}
          </ol>
          <div className="rounded-2xl bg-sky-500/10 p-4 text-sm leading-relaxed text-sky-100 shadow-[0_0_0_1px_rgb(var(--sky-400)/0.25)]"><b>You cannot break the exercise.</b> The engine shows only legal actions. Undo and Restart are always available in training.</div>
        </aside>
        <FirstActionWidget onDone={finish} onStep={setStep} />
      </div>

      {done && (
        <section className="victory-panel pop p-5 sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div><div className="eyebrow !text-emerald-300">Lesson complete</div><h2 className="mt-1 font-display text-2xl text-ink-100">You found your engine.</h2><p className="mt-1 max-w-xl text-sm text-ink-300">The full guided line continues from Treasures into Apophis the Serpent, Temple protection and your first interaction suite.</p></div>
            <div className="flex shrink-0 flex-wrap gap-2"><a className="btn-ghost" href={href('home')}>Back to training</a><a className="btn-gold" href={href('combo', { line: 'first', level: '1' })}>Continue the line<Icon name="arrow-right" size={16} /></a></div>
          </div>
        </section>
      )}
    </div>
  );
}
