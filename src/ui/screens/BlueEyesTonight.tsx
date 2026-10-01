import { useEffect, useMemo, useState } from 'react';
import { analysePhysicalHand, GOING_SECOND_IN, GOING_SECOND_OUT, KEY_CARDS, MAIN_DECK, SAGE_LINE, TIMING_SCENARIOS, type BlueEyesCard } from '../../blueEyes/data';
import { Icon, type IconName } from '../components/Icon';
import { BackLink, Dialog, Track } from '../components/ui';

type Mode = 'menu' | 'line' | 'timing' | 'hand' | 'cards' | 'side';
interface TonightProgress { lineRuns: number; timingCorrect: string[]; sideComplete: boolean }

const STORAGE_KEY = 'temple-lab-blue-eyes-tonight-v1';
const DEFAULT_PROGRESS: TonightProgress = { lineRuns: 0, timingCorrect: [], sideComplete: false };
const FOCUS_CARDS = [
  'Sage with Eyes of Blue', 'Spirit with Eyes of Blue', 'Blue-Eyes Spirit Dragon', 'Azure-Eyes Silver Dragon',
  'Blue-Eyes Tyrant Dragon', 'Indigo-Eyes Silver Dragon', 'True Light', 'Infinite Impermanence',
  'Torrential Tribute', 'The Black Goat Laughs', 'Ultimate Fusion', 'Roar of the Blue-Eyed Dragons',
];

function loadProgress(): TonightProgress {
  try { return { ...DEFAULT_PROGRESS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') }; }
  catch { return DEFAULT_PROGRESS; }
}

function buzz() { if ('vibrate' in navigator) navigator.vibrate(12); }

function speak(text: string) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const voice = new SpeechSynthesisUtterance(text);
  voice.rate = 0.93;
  voice.pitch = 0.98;
  window.speechSynthesis.speak(voice);
}

function CardFace(props: { card: BlueEyesCard; className?: string; onClick?: () => void; badge?: string }) {
  const [broken, setBroken] = useState(false);
  const body = broken ? (
    <div className="flex h-full w-full flex-col justify-between rounded-lg bg-gradient-to-br from-[#e7f3ff] to-[#4878bb] p-2 text-left text-[#10254b] shadow-inner">
      <span className="text-[10px] font-bold leading-tight">{props.card.name}</span><Icon name="sparkle" size={26} className="self-center opacity-70" /><span className="text-[9px] font-semibold uppercase">{props.card.role}</span>
    </div>
  ) : <img src={`/cards/${props.card.passcode}.jpg`} alt={props.card.name} className="h-full w-full rounded-lg object-cover" onError={() => setBroken(true)} draggable={false} />;
  const cls = `relative aspect-[5/7] overflow-hidden rounded-lg shadow-[0_12px_28px_rgb(0_0_0/.34),0_0_0_1px_rgb(190_225_255/.18)] ${props.className ?? ''}`;
  if (!props.onClick) return <div className={cls}>{body}{props.badge && <Badge text={props.badge} />}</div>;
  return <button type="button" onClick={() => { buzz(); props.onClick?.(); }} className={`${cls} text-left transition-transform active:scale-[.97]`} aria-label={`Open ${props.card.name}`}>{body}{props.badge && <Badge text={props.badge} />}</button>;
}

function Badge({ text }: { text: string }) { return <span className="absolute right-1.5 top-1.5 rounded-full bg-[#07172f]/90 px-2 py-1 text-[10px] font-bold text-sky-100 shadow">{text}</span>; }

export default function BlueEyesTonight() {
  const [mode, setMode] = useState<Mode>('menu');
  const [progress, setProgress] = useState<TonightProgress>(loadProgress);
  const [zoom, setZoom] = useState<BlueEyesCard | null>(null);
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); }, [progress]);
  useEffect(() => () => { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }, []);
  const open = (next: Mode) => { buzz(); window.scrollTo({ top: 0, behavior: 'smooth' }); setMode(next); };
  return (
    <div className="space-y-5 blue-eyes-room">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <BackLink to={mode === 'menu' ? 'home' : 'blue-eyes'} label={mode === 'menu' ? 'Train' : 'Blue-Eyes room'} onClick={mode === 'menu' ? undefined : () => open('menu')} />
        <span className="chip-sky chip-sm"><Icon name="cards" size={13} />Physical deck companion</span>
      </div>
      {mode === 'menu' && <TonightMenu progress={progress} open={open} />}
      {mode === 'line' && <GuidedLine progress={progress} setProgress={setProgress} onCard={setZoom} />}
      {mode === 'timing' && <TimingLab progress={progress} setProgress={setProgress} onCard={setZoom} />}
      {mode === 'hand' && <PhysicalHandCoach onCard={setZoom} />}
      {mode === 'cards' && <CardCoach onCard={setZoom} />}
      {mode === 'side' && <SideCoach progress={progress} setProgress={setProgress} onCard={setZoom} />}
      {zoom && <CardDialog card={zoom} onClose={() => setZoom(null)} />}
    </div>
  );
}

function TonightMenu({ progress, open }: { progress: TonightProgress; open: (m: Mode) => void }) {
  const timing = progress.timingCorrect.length;
  const done = Math.min(1, (Math.min(progress.lineRuns, 3) + timing / TIMING_SCENARIOS.length + (progress.sideComplete ? 1 : 0)) / 5);
  const modes: { id: Mode; title: string; desc: string; icon: IconName; meta: string; primary?: boolean }[] = [
    { id: 'line', title: 'Do the Sage line', desc: 'One spoken physical action at a time. The screen waits for you.', icon: 'play', meta: progress.lineRuns ? `${progress.lineRuns} run${progress.lineRuns === 1 ? '' : 's'} complete` : 'Start here', primary: true },
    { id: 'timing', title: 'When do I interrupt?', desc: 'Five visual hold-or-fire decisions. Immediate feedback.', icon: 'zap', meta: `${timing}/5 cleared` },
    { id: 'hand', title: 'Coach my real hand', desc: 'Tap the five cards you physically drew; get a simple plan.', icon: 'hand', meta: 'Physical draw' },
    { id: 'cards', title: 'Learn the key cards', desc: 'Large scans and one-sentence jobs. No wall of card text.', icon: 'cards', meta: '12 cards' },
    { id: 'side', title: 'Practice siding', desc: 'Move the exact four cards for a going-second game.', icon: 'recycle', meta: progress.sideComplete ? 'Completed' : '4 out · 4 in' },
  ];
  return (
    <>
      <section className="blue-eyes-hero relative isolate overflow-hidden rounded-[2rem] p-6 sm:p-9">
        <img src="/art/89631139.jpg" alt="" className="absolute inset-y-0 right-0 h-full w-[74%] object-cover opacity-80 [mask-image:linear-gradient(90deg,transparent,#000_48%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_76%_32%,rgb(147_211_255/.22),transparent_42%),linear-gradient(100deg,#07152d_18%,rgb(7_21_45/.93)_49%,rgb(7_21_45/.28))]" />
        <div className="relative z-10 max-w-2xl py-4 sm:py-7">
          <div className="flex flex-wrap gap-2"><span className="chip-sky chip-sm">Built tonight</span><span className="chip chip-sm">40 · 15 · 15</span></div>
          <p className="mt-5 text-xs font-bold uppercase tracking-[.26em] text-sky-200">Blue-Eyes Attrition · first flight</p>
          <h1 className="mt-2 max-w-xl font-display text-[2.5rem] leading-[.98] text-white sm:text-6xl">Your real deck. One move at a time.</h1>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-sky-100/80">Put your phone beside the mat. The coach shows the card, speaks the action, and waits while you perform it.</p>
          <button className="btn-blue mt-6" onClick={() => open('line')}><Icon name="play" size={17} />Start the guided line</button>
        </div>
      </section>
      <div className="panel p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3"><div><div className="label">Tonight’s readiness</div><div className="mt-1 text-sm text-ink-300">One line · five decisions · one side swap</div></div><div className="font-num text-2xl text-sky-200">{Math.round(done * 100)}%</div></div>
        <Track value={done} tone="sky" className="mt-3" label="Blue-Eyes practice progress" />
      </div>
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {modes.map((item, i) => <button key={item.id} onClick={() => open(item.id)} className={`blue-mode-card rise text-left ${item.primary ? 'sm:col-span-2 lg:col-span-1' : ''}`} style={{ ['--i' as string]: i }}><span className="blue-mode-icon"><Icon name={item.icon} size={21} /></span><span className="chip chip-sm ml-auto">{item.meta}</span><h2 className="mt-7 font-display text-xl text-white">{item.title}</h2><p className="mt-1 text-sm leading-relaxed text-sky-100/65">{item.desc}</p><span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-sky-200">Open<Icon name="arrow-right" size={14} /></span></button>)}
      </section>
      <p className="rounded-xl bg-white/[.035] px-4 py-3 text-xs leading-relaxed text-ink-400 hairline"><strong className="text-ink-200">Scope:</strong> this room guides your physical cards and grades curated decisions. It does not claim Blue-Eyes rules-engine simulation. The existing Odion duel engine remains separate.</p>
    </>
  );
}

function GuidedLine({ progress, setProgress, onCard }: { progress: TonightProgress; setProgress: (p: TonightProgress) => void; onCard: (c: BlueEyesCard) => void }) {
  const [step, setStep] = useState(0);
  const [voice, setVoice] = useState(false);
  const [minimal, setMinimal] = useState(false);
  const [completed, setCompleted] = useState(false);
  const current = SAGE_LINE[step];
  const narration = `Step ${step + 1}. ${current.title}. ${current.instruction}`;
  useEffect(() => { if (voice) speak(narration); }, [voice, step]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = () => {
    buzz();
    if (step < SAGE_LINE.length - 1) setStep(step + 1);
    else if (!completed) { setCompleted(true); setProgress({ ...progress, lineRuns: progress.lineRuns + 1 }); }
  };
  const reset = () => { setStep(0); setCompleted(false); };
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><div className="eyebrow text-sky-300">Guided physical line</div><h1 className="mt-1 font-display text-3xl text-white">Sage → Spirit Dragon</h1></div><div className="flex gap-2"><button className={`chip ${minimal ? 'chip-sky' : ''}`} onClick={() => setMinimal(!minimal)}><Icon name="eye" size={14} />{minimal ? 'Minimal hints' : 'Full coach'}</button><button className={`chip ${voice ? 'chip-sky' : ''}`} onClick={() => { const nextVoice = !voice; setVoice(nextVoice); if (nextVoice) speak(narration); else window.speechSynthesis?.cancel(); }}><Icon name={voice ? 'volume' : 'mute'} size={14} />Voice {voice ? 'on' : 'off'}</button></div></div>
      <div className="flex items-center gap-3"><Track value={(step + (completed ? 1 : 0)) / SAGE_LINE.length} tone="sky" className="flex-1" label="Guided line progress" /><span className="font-num text-sm text-sky-200">{Math.min(step + 1, 9)} / 9</span></div>
      {!completed ? (
        <div className="blue-step-card overflow-hidden">
          <div className="grid gap-5 p-5 sm:grid-cols-[minmax(12rem,18rem)_1fr] sm:p-7">
            <div className={`grid place-items-center gap-2 ${current.cards.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {current.cards.map((name, i) => <CardFace key={name} card={KEY_CARDS[name]} onClick={() => onCard(KEY_CARDS[name])} className={`${current.cards.length === 1 ? 'w-full max-w-[13rem]' : 'w-full max-w-[9rem]'} ${i > 1 ? 'hidden sm:block' : ''}`} badge={i === current.cards.length - 1 ? 'Touch this' : undefined} />)}
            </div>
            <div className="flex min-w-0 flex-col justify-center">
              <div className="flex items-center gap-2"><span className="blue-step-number">{step + 1}</span><span className="text-xs font-bold uppercase tracking-[.2em] text-sky-300">{current.zone}</span></div>
              <h2 className="mt-4 font-display text-3xl leading-tight text-white sm:text-4xl">{current.title}</h2>
              <p className="mt-4 text-xl font-medium leading-relaxed text-sky-50 sm:text-2xl">{current.instruction}</p>
              {!minimal && <div className="mt-5 rounded-xl bg-sky-400/[.08] p-4 text-sm leading-relaxed text-sky-100/75 shadow-[inset_0_0_0_1px_rgb(125_211_252/.12)]"><span className="font-bold text-sky-200">Why:</span> {current.why}</div>}
              <button className="btn-ghost mt-4 self-start" onClick={() => speak(narration)}><Icon name="volume" size={16} />Repeat aloud</button>
            </div>
          </div>
          <div className="safe-bottom flex items-center justify-between gap-3 border-t border-white/[.08] bg-[#07152d]/80 p-4 sm:px-7"><button className="btn-quiet" disabled={step === 0} onClick={() => setStep(Math.max(0, step - 1))}><Icon name="chevron-left" size={16} />Back</button><button className="btn-blue min-w-[10rem]" onClick={next}>I did it<Icon name="arrow-right" size={16} /></button></div>
        </div>
      ) : (
        <div className="blue-complete p-6 text-center sm:p-10"><span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-sky-300 text-[#07152d] shadow-[0_0_40px_rgb(125_211_252/.35)]"><Icon name="check" size={30} strokeWidth={2.5} /></span><div className="mt-5 text-xs font-bold uppercase tracking-[.25em] text-sky-300">Line complete</div><h2 className="mt-2 font-display text-3xl text-white">Spirit Dragon + True Light</h2><p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-sky-100/70">You built the board physically. On their turn, Spirit Dragon can negate one GY activation or Tribute itself to bring out Azure-Eyes in Defense Position.</p><div className="mt-6 flex flex-wrap justify-center gap-2"><button className="btn-blue" onClick={reset}><Icon name="refresh" size={16} />Run it again</button><button className="btn-ghost" onClick={() => speak('Line complete. Your end board is Blue-Eyes Spirit Dragon and True Light. Keep the interaction from your opening hand ready.') }><Icon name="volume" size={16} />Hear end board</button></div></div>
      )}
    </section>
  );
}

function TimingLab({ progress, setProgress, onCard }: { progress: TonightProgress; setProgress: (p: TonightProgress) => void; onCard: (c: BlueEyesCard) => void }) {
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<string | null>(null);
  const scenario = TIMING_SCENARIOS[index];
  const correct = answer === scenario.correct;
  const choose = (id: string) => {
    if (answer) return;
    buzz(); setAnswer(id);
    if (id === scenario.correct && !progress.timingCorrect.includes(scenario.id)) setProgress({ ...progress, timingCorrect: [...progress.timingCorrect, scenario.id] });
  };
  const next = () => { setAnswer(null); setIndex((index + 1) % TIMING_SCENARIOS.length); };
  return (
    <section className="space-y-4">
      <div><div className="eyebrow text-sky-300">Timing rehearsal</div><h1 className="mt-1 font-display text-3xl text-white">Hold or fire?</h1><p className="mt-2 text-ink-300">Read the position, make the physical decision, then reveal the reason.</p></div>
      <div className="flex items-center gap-3"><Track value={(index + 1) / TIMING_SCENARIOS.length} tone="sky" className="flex-1" /><span className="font-num text-sm text-sky-200">{index + 1} / {TIMING_SCENARIOS.length}</span></div>
      <div className="blue-step-card grid gap-5 p-5 sm:grid-cols-[13rem_1fr] sm:p-7">
        <CardFace card={KEY_CARDS[scenario.card]} onClick={() => onCard(KEY_CARDS[scenario.card])} className="mx-auto w-full max-w-[11rem]" badge="Your answer" />
        <div className="flex flex-col justify-center"><div className="text-xs font-bold uppercase tracking-[.2em] text-sky-300">Opponent’s turn</div><h2 className="mt-2 font-display text-2xl text-white sm:text-3xl">{scenario.title}</h2><p className="mt-4 text-lg leading-relaxed text-sky-50">{scenario.situation}</p><button className="btn-quiet mt-3 self-start" onClick={() => speak(`${scenario.title}. ${scenario.situation}`)}><Icon name="volume" size={15} />Hear the position</button><div className="mt-5 grid gap-2 sm:grid-cols-2">{scenario.choices.map((choice) => <button key={choice.id} disabled={!!answer} onClick={() => choose(choice.id)} className={`option min-h-[58px] ${answer === choice.id ? (correct ? 'option-right' : 'option-wrong') : answer && choice.id === scenario.correct ? 'option-right-soft' : ''}`}>{choice.label}</button>)}</div>{answer && <div className={`mt-4 rounded-xl p-4 text-sm leading-relaxed ${correct ? 'bg-emerald-500/10 text-emerald-100 shadow-[inset_0_0_0_1px_rgb(52_211_153/.25)]' : 'bg-rose-500/10 text-rose-100 shadow-[inset_0_0_0_1px_rgb(244_63_94/.25)]'}`}><strong>{correct ? 'Good timing.' : 'Not this window.'}</strong> {scenario.feedback[answer]}</div>}{answer && <button className="btn-blue mt-4 self-end" onClick={next}>{index === TIMING_SCENARIOS.length - 1 ? 'Run another' : 'Next position'}<Icon name="arrow-right" size={15} /></button>}</div>
      </div>
    </section>
  );
}

function PhysicalHandCoach({ onCard }: { onCard: (c: BlueEyesCard) => void }) {
  const [hand, setHand] = useState<string[]>([]);
  const advice = useMemo(() => hand.length === 5 ? analysePhysicalHand(hand) : null, [hand]);
  const add = (card: BlueEyesCard) => { if (hand.length >= 5 || hand.filter((n) => n === card.name).length >= card.count) return; buzz(); setHand([...hand, card.name]); };
  const removeAt = (i: number) => { buzz(); setHand(hand.filter((_, idx) => idx !== i)); };
  return (
    <section className="space-y-5">
      <div><div className="eyebrow text-sky-300">Opening hand coach</div><h1 className="mt-1 font-display text-3xl text-white">What did you draw?</h1><p className="mt-2 max-w-2xl text-ink-300">Draw five from the sleeved deck, then tap those same cards below. The coach gives one simple plan.</p></div>
      <div className="panel p-4"><div className="flex items-center justify-between"><span className="label">Your physical hand</span><button className="btn-quiet btn-sm" onClick={() => setHand([])} disabled={!hand.length}><Icon name="refresh" size={13} />Clear</button></div><div className="mt-3 grid grid-cols-5 gap-2">{[0,1,2,3,4].map((i) => hand[i] ? <CardFace key={`${hand[i]}-${i}`} card={KEY_CARDS[hand[i]]} onClick={() => removeAt(i)} className="w-full" badge="Remove" /> : <div key={i} className="grid aspect-[5/7] place-items-center rounded-lg border border-dashed border-white/[.14] bg-white/[.025] text-center text-[10px] font-bold uppercase tracking-wider text-ink-500">Card {i + 1}</div>)}</div></div>
      {advice && <div className="blue-advice p-5 sm:p-6"><div className="flex items-start gap-3"><span className="blue-mode-icon"><Icon name="compass" /></span><div><div className="label text-sky-300">Coach’s call</div><h2 className="mt-1 font-display text-2xl text-white">{advice.headline}</h2></div></div><ol className="mt-5 space-y-3">{advice.plan.map((line, i) => <li key={line} className="flex gap-3 text-base text-sky-50"><span className="blue-step-number !h-7 !w-7 !text-xs">{i + 1}</span><span>{line}</span></li>)}</ol>{advice.discard && <p className="mt-4 rounded-xl bg-sky-400/[.08] p-3 text-sm text-sky-100"><strong>Best discard in this hand:</strong> {advice.discard}</p>}{advice.interaction.length > 0 && <p className="mt-3 text-sm text-ink-300"><strong className="text-ink-100">Keep for their turn:</strong> {[...new Set(advice.interaction)].join(', ')}</p>}{advice.warning && <p className="mt-3 flex gap-2 text-sm text-amber-200"><Icon name="alert" size={16} />{advice.warning}</p>}</div>}
      <div><div className="mb-3 flex items-center justify-between"><div><div className="label">Tap to add</div><div className="text-sm text-ink-400">{5 - hand.length} card{5 - hand.length === 1 ? '' : 's'} remaining</div></div></div><div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9">{MAIN_DECK.map((card) => { const used = hand.filter((n) => n === card.name).length; const disabled = hand.length >= 5 || used >= card.count; return <button key={card.name} disabled={disabled} onClick={() => add(card)} className="group text-left disabled:opacity-30"><CardFace card={card} className="w-full transition-transform group-active:scale-[.96]" badge={card.count > 1 ? `${used}/${card.count}` : undefined} /><span className="mt-1 block line-clamp-2 text-[10px] font-semibold leading-tight text-ink-300">{card.name}</span></button>; })}</div></div>
      <p className="text-xs leading-relaxed text-ink-500">This is deterministic role-based coaching for the final physical list, not a simulated win-rate prediction.</p>
    </section>
  );
}

function CardCoach({ onCard }: { onCard: (c: BlueEyesCard) => void }) {
  return (
    <section className="space-y-5"><div><div className="eyebrow text-sky-300">Visual card coach</div><h1 className="mt-1 font-display text-3xl text-white">Twelve cards. One job each.</h1><p className="mt-2 text-ink-300">Tap any scan to enlarge it. Learn the short job first; read the full physical card only when a ruling matters.</p></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{FOCUS_CARDS.map((name) => { const card = KEY_CARDS[name]; return <button key={name} className="blue-card-row group text-left" onClick={() => onCard(card)}><CardFace card={card} className="w-[5.25rem] shrink-0 transition-transform group-hover:-translate-y-1" /><span className="min-w-0"><span className="block font-display text-lg leading-tight text-white">{card.name}</span><span className="mt-2 block text-sm leading-relaxed text-sky-100/65">{card.cue}</span></span><Icon name="chevron-right" className="ml-auto shrink-0 text-sky-300" /></button>; })}</div></section>
  );
}

function SideCoach({ progress, setProgress, onCard }: { progress: TonightProgress; setProgress: (p: TonightProgress) => void; onCard: (c: BlueEyesCard) => void }) {
  const [out, setOut] = useState<Set<number>>(new Set());
  const [inside, setInside] = useState<Set<number>>(new Set());
  const complete = out.size === GOING_SECOND_OUT.length && inside.size === GOING_SECOND_IN.length;
  useEffect(() => { if (complete && !progress.sideComplete) setProgress({ ...progress, sideComplete: true }); }, [complete]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (set: Set<number>, setter: (s: Set<number>) => void, i: number) => { const n = new Set(set); n.has(i) ? n.delete(i) : n.add(i); buzz(); setter(n); };
  return (
    <section className="space-y-5"><div><div className="eyebrow text-sky-300">Best-of-three rehearsal</div><h1 className="mt-1 font-display text-3xl text-white">Going second vs monster combo</h1><p className="mt-2 text-ink-300">Physically move each card as you check it off. Four out, four in, still 40.</p></div><div className="grid gap-4 lg:grid-cols-2"><SideColumn title="Take out" tone="out" names={GOING_SECOND_OUT} checked={out} onToggle={(i) => toggle(out, setOut, i)} onCard={onCard} /><SideColumn title="Put in" tone="in" names={GOING_SECOND_IN} checked={inside} onToggle={(i) => toggle(inside, setInside, i)} onCard={onCard} /></div><div className={`rounded-2xl p-5 text-center transition-colors ${complete ? 'bg-emerald-500/10 text-emerald-100 shadow-[inset_0_0_0_1px_rgb(52_211_153/.3)]' : 'panel text-ink-300'}`}>{complete ? <><Icon name="check" size={26} className="mx-auto text-emerald-300" /><div className="mt-2 font-display text-2xl">Side swap complete</div><p className="mt-1 text-sm">Recount 40 Main Deck cards, then practice using the board breakers before your Normal Summon.</p></> : <><div className="font-num text-2xl text-white">{out.size + inside.size} / 8</div><p className="mt-1 text-sm">Tap each row after physically moving that copy.</p></>}</div></section>
  );
}

function SideColumn({ title, tone, names, checked, onToggle, onCard }: { title: string; tone: 'out' | 'in'; names: string[]; checked: Set<number>; onToggle: (i: number) => void; onCard: (c: BlueEyesCard) => void }) {
  return <div className="panel overflow-hidden"><div className={`px-4 py-3 text-sm font-bold uppercase tracking-[.16em] ${tone === 'in' ? 'bg-emerald-500/10 text-emerald-300' : 'bg-rose-500/10 text-rose-300'}`}>{title}</div><div className="divide-y divide-white/[.06]">{names.map((name, i) => { const card = KEY_CARDS[name]; const done = checked.has(i); return <div key={`${name}-${i}`} className={`flex items-center gap-3 p-3 ${done ? 'bg-white/[.025] opacity-60' : ''}`}><button onClick={() => onCard(card)} className="w-12 shrink-0"><CardFace card={card} className="w-full" /></button><button className="flex min-h-[48px] flex-1 items-center gap-3 text-left" onClick={() => onToggle(i)}><span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border ${done ? 'border-sky-300 bg-sky-300 text-[#07152d]' : 'border-white/20'}`}>{done && <Icon name="check" size={15} strokeWidth={2.5} />}</span><span className={`font-semibold ${done ? 'line-through text-ink-400' : 'text-ink-100'}`}>{name}</span></button></div>; })}</div></div>;
}

function CardDialog({ card, onClose }: { card: BlueEyesCard; onClose: () => void }) {
  return <Dialog title={card.name} eyebrow={card.role} onClose={onClose} size="sm" footer={<button className="btn-blue w-full" onClick={onClose}>Back to practice</button>}><div className="grid gap-5 sm:grid-cols-[11rem_1fr]"><CardFace card={card} className="mx-auto w-full max-w-[12rem]" /><div><div className="label text-sky-300">Remember this</div><p className="mt-2 text-lg leading-relaxed text-ink-100">{card.cue}</p><button className="btn-ghost mt-4" onClick={() => speak(`${card.name}. ${card.cue}`)}><Icon name="volume" size={16} />Hear it</button><p className="mt-5 text-xs leading-relaxed text-ink-500">Use the printed card for exact effect text. This coach sentence teaches its job, not a replacement ruling.</p></div></div></Dialog>;
}
