import { Icon } from '../components/Icon';
import { PageHeader } from '../components/ui';
import { href } from '../router';

export default function TrainerStatus() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="System integrity" title="What the trainer knows—and what it does not" art="anubis-the-last-judge" subtitle="Trust matters more than spectacle. Every exercise tells you whether it uses a full rules implementation or a simplified opponent model." actions={<a className="btn-primary" href={href('rules')}>Run engine checks</a>} />
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel p-5"><div className="flex items-center gap-2 text-emerald-200"><Icon name="shield" /><h2 className="font-display text-xl">Full-fidelity</h2></div><ul className="mt-4 space-y-2 text-sm leading-relaxed text-ink-300">{['The complete target Primite Odion Main, Extra and Side Deck','Legal actions, zones, phases, chains, priority and Spell Speeds','Costs, targets, once-per-turn tracking and lingering restrictions','Kewl Tune, Light and Darkness Ritual and Elfnote card effects plus line AIs','Deterministic lessons, undo, restart, replay log and post-duel review'].map((x) => <li key={x} className="flex gap-2"><Icon name="check" size={15} className="mt-0.5 text-emerald-300" />{x}</li>)}</ul></section>
        <section className="panel p-5"><div className="flex items-center gap-2 text-amber-200"><Icon name="alert" /><h2 className="font-display text-xl">Explicit limits</h2></div><ul className="mt-4 space-y-2 text-sm leading-relaxed text-ink-300">{['This is not a whole-card-pool Yu-Gi-Oh! simulator.','Five secondary opponents are Lite: real card data, simplified tagged effects and scripted lines.','Unsupported collection cards can be listed but are not silently simulated.','Opening-hand percentages are samples, not match win-rate predictions.','An uncertain interaction should be treated as a judge call, never as invented certainty.'].map((x) => <li key={x} className="flex gap-2"><Icon name="info" size={15} className="mt-0.5 text-amber-300" />{x}</li>)}</ul></section>
      </div>
      <section className="panel-strong p-5"><div className="eyebrow">Assistance ladder</div><h2 className="mt-1 font-display text-2xl text-ink-100">Help fades when you are ready</h2><div className="mt-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">{['Watch','Guided','Objectives','No hints','Interrupted','Match'].map((x, i) => <div key={x} className="rounded-xl bg-white/[0.04] p-3 text-center shadow-[0_0_0_1px_var(--hairline)]"><div className="mx-auto flex h-7 w-7 items-center justify-center rounded-full bg-lapis-500/15 font-num text-xs text-lapis-200">{i + 1}</div><div className="mt-2 text-sm font-semibold text-ink-100">{x}</div></div>)}</div></section>
    </div>
  );
}
