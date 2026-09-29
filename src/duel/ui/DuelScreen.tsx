import { useEffect, useMemo, useState } from 'react';
import { META_DECKS, type MetaDeckId } from '../../cards/decks';
import type { PlayerId } from '../../engine/types';
import { useStore } from '../../ui/store';
import { PageHeader, Section, ArtTile, Segmented, Toggle, LoadingState } from '../../ui/components/ui';
import { allOpponents, opponentInfo } from '../opponents';
import { createDuel, advance, replayDuel, type AutoPass, type DuelConfig, type DuelSession } from '../session';
import { reviewDuel } from '../review';
import { startMatch, score, type MatchState } from '../match';
import { useDuelStore } from '../store';
import { reportCheckride } from '../checkride';
import { DuelView } from './DuelView';
import { MatchView, oppArt } from './MatchView';
import { ReviewPanel } from './ReviewPanel';

/** True once a persisted zustand store has loaded from IndexedDB. */
export function useHydratedStore(store: { persist: { hasHydrated: () => boolean; onFinishHydration: (f: () => void) => () => void } }): boolean {
  const [h, setH] = useState(store.persist.hasHydrated());
  useEffect(() => { const un = store.persist.onFinishHydration(() => setH(true)); if (store.persist.hasHydrated()) setH(true); return un; }, [store]);
  return h;
}
const coin = (): PlayerId => (Math.random() < 0.5 ? 0 : 1);
/** `#/duel?…&seed=123` deals a known game (tests, bug reports); otherwise every game gets a fresh seed. */
let forcedSeed: number | null = null;
const newSeed = () => forcedSeed ?? (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;

/**
 * Duel Mode route (#/duel). `params.mode`: (none) free duel with setup · `bo3` a best-of-3 with side decking ·
 * `checkride` the Checkride Bo3 vs M1 (reports back to the curriculum). `params.opp` preselects an opponent (M1–M8).
 */
export function DuelScreen(props: { params?: Record<string, string> }) {
  const hydrated = useHydratedStore(useDuelStore);
  const mode = props.params?.mode;
  forcedSeed = props.params?.seed && /^\d+$/.test(props.params.seed) ? Number(props.params.seed) >>> 0 : null;
  if (!hydrated) return <LoadingState label="Loading your duels…" />;
  if (mode === 'checkride') return <CheckrideMatch />;
  if (mode === 'bo3') return <Bo3 opp={props.params?.opp as MetaDeckId | undefined} />;
  return <FreeDuel opp={props.params?.opp as MetaDeckId | undefined} />;
}

function Setup(props: { onStart: (cfg: { opponent: MetaDeckId; first: PlayerId; bo3: boolean }) => void; opp?: MetaDeckId; bo3?: boolean }) {
  const prefs = useDuelStore((s) => s.prefs);
  const setPrefs = useDuelStore((s) => s.setPrefs);
  const history = useDuelStore((s) => s.history);
  const opps = useMemo(() => allOpponents(), []);
  // A preselected opponent (#/duel?opp=M4, e.g. "Duel this deck" in the Matchup Lab) becomes the saved choice once;
  // the tiles then change it as usual.
  const preset = props.opp && META_DECKS.some((d) => d.id === props.opp) ? props.opp : null;
  useEffect(() => { if (preset && preset !== prefs.opponent) setPrefs({ opponent: preset }); }, [preset]); // eslint-disable-line react-hooks/exhaustive-deps
  const sel = prefs.opponent;
  const pick = (first: PlayerId | 'coin') => (first === 'coin' ? coin() : first);
  const order = (): PlayerId => pick(prefs.order === 'first' ? 0 : prefs.order === 'second' ? 1 : 'coin');
  const rec = (id: MetaDeckId) => { const h = history.filter((x) => x.opponent === id); return h.length ? `${h.filter((x) => x.winner === 0).length}-${h.filter((x) => x.winner === 1).length}` : null; };
  return (
    <div className="space-y-6">
      {props.bo3
        ? <PageHeader eyebrow="Duel Mode · best-of-3" title="A match, locals-style" art="storming-mirror-force" subtitle="Game 1 by coin flip, then the loser chooses; you side between games (the play guide's plan is prefilled). Their AI sides against you too." />
        : <PageHeader eyebrow="Duel Mode" title="Duel the meta" art="storming-mirror-force" subtitle="Full duels with your deck against any of the eight decks of the current meta. Their AI plays its real lines; you get response prompts on their turn, optional coach hints and a post-game review. Primite Traps is a casual deck: expect to lose often to the top decks, and to learn from every game." />}
      <Section title="Opponent" eyebrow="Step 1">
        <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4" role="group" aria-label="Opponent">
          {opps.map((o, i) => (
            <ArtTile key={o.id} i={i} art={oppArt(o.id)} title={o.name} ariaLabel={`${o.name} (${o.fidelity === 'lite' ? 'Lite' : 'Full'})`} minH="min-h-[6.5rem] sm:min-h-[8rem]"
              sub={`${Math.round(o.weight * 100)}% of the field${rec(o.id) ? ` · you ${rec(o.id)}` : ''}`}
              badge={<span className={`chip chip-sm ${o.fidelity === 'lite' ? 'chip-warn' : 'chip-arcane'}`} title={o.fidelity === 'lite' ? 'Lite: real card data, simplified effects and a scripted AI' : 'Full: real card effects and a line-script AI'}>{o.fidelity === 'lite' ? 'Lite' : 'Full'}</span>}
              selected={sel === o.id} onClick={() => setPrefs({ opponent: o.id })} />
          ))}
        </div>
        <p className="mt-2 text-sm text-ink-400">Lite decks use real card data with simplified effects (correctly tagged, so your hand traps, Summon Traps and attack Traps work by the rules) and a scripted AI that builds their typical board.</p>
      </Section>
      <Section title="Table settings" eyebrow="Step 2">
        <div className="panel grid gap-4 p-4 md:grid-cols-2">
          <div>
            {!props.bo3 && <>
              <div className="label mb-1.5">Turn order</div>
              <Segmented value={prefs.order} onChange={(v) => setPrefs({ order: v })} options={[{ value: 'coin', label: 'Coin flip' }, { value: 'first', label: 'I go first' }, { value: 'second', label: 'I go second' }]} />
            </>}
            <div className={`label mb-1.5 ${props.bo3 ? '' : 'mt-4'}`}>Auto-pass</div>
            <Segmented<AutoPass> value={prefs.autoPass} onChange={(v) => setPrefs({ autoPass: v })} options={[{ value: 'smart', label: 'Smart' }, { value: 'quick', label: 'Open windows' }, { value: 'never', label: 'Never' }]} />
            <p className="mt-1 text-xs text-ink-400">Smart skips the windows where none of your cards answers what they are doing.</p>
          </div>
          <div className="space-y-1">
            <Toggle checked={prefs.coach} onChange={(v) => setPrefs({ coach: v })} label="Coach hints" description="“Bottomless Trap Hole could destroy and banish their boss” — and a note when you miss one." />
            {!props.bo3 && <Toggle checked={prefs.practice} onChange={(v) => setPrefs({ practice: v })} label="Practice mode" description="Undo your moves (single duels only)." />}
          </div>
        </div>
      </Section>
      <div className="panel-strong sticky-foot z-20 flex flex-wrap items-center justify-between gap-2 p-2.5 pl-4">
        <span className="min-w-0 text-sm text-ink-200">vs <b className="text-ink-100">{opps.find((o) => o.id === sel)?.name}</b>{props.bo3 ? '' : ` · ${prefs.order === 'coin' ? 'coin flip' : prefs.order === 'first' ? 'you go first' : 'you go second'}`}</span>
        <span className="flex flex-wrap gap-2">
          {props.bo3
            ? <><a className="btn-ghost btn-sm" href="#/duel">Single duel instead</a><button className="btn-primary" onClick={() => props.onStart({ opponent: sel, first: order(), bo3: true })}>Start the best-of-3</button></>
            : <><button className="btn-ghost btn-sm" onClick={() => props.onStart({ opponent: sel, first: order(), bo3: true })}>Best-of-3</button><button className="btn-primary" onClick={() => props.onStart({ opponent: sel, first: order(), bo3: false })}>Start the duel</button></>}
        </span>
      </div>
    </div>
  );
}

function FreeDuel(props: { opp?: MetaDeckId }) {
  const deck = useStore((s) => s.deck);
  const prefs = useDuelStore((s) => s.prefs);
  const current = useDuelStore((s) => s.current);
  const setCurrent = useDuelStore((s) => s.setCurrent);
  const setMatch = useDuelStore((s) => s.setMatch);
  const addHistory = useDuelStore((s) => s.addHistory);
  const [finished, setFinished] = useState<DuelSession | null>(null);
  const [key, setKey] = useState(0);
  // Arrived with ?opp=… while a duel against another deck is unfinished: ask before replacing it.
  const [resumeOk, setResumeOk] = useState(false);
  const order = (): PlayerId => (prefs.order === 'first' ? 0 : prefs.order === 'second' ? 1 : coin());
  const start = (opponent: MetaDeckId, first: PlayerId) => {
    const config: DuelConfig = { opponent, first, seed: newSeed(), userDeck: deck, practice: prefs.practice, coach: prefs.coach, autoPass: prefs.autoPass };
    setFinished(null); setCurrent({ config, log: [] }); setKey((k) => k + 1);
  };
  if (finished) {
    return (
      <ReviewPanel sess={finished} actions={<>
        <button className="btn-primary" onClick={() => start(finished.config.opponent, order())}>Rematch</button>
        <button className="btn-ghost" onClick={() => { setFinished(null); setCurrent(null); }}>Change opponent</button>
        <a className="btn-ghost" href={`#/matchups?id=${finished.config.opponent}`}>Study this matchup</a>
      </>} />
    );
  }
  if (current && props.opp && current.config.opponent !== props.opp && !resumeOk) {
    const was = opponentInfo(current.config.opponent).name, want = opponentInfo(props.opp).name;
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Duel Mode" title="You have an unfinished duel" art={oppArt(current.config.opponent)} subtitle={`Your duel against ${was} is still in progress. Resume it, or abandon it (it is not recorded) and set up a duel against ${want}.`} />
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" onClick={() => setResumeOk(true)}>Resume vs {was}</button>
          <button className="btn-ghost" onClick={() => { setCurrent(null); setResumeOk(true); }}>Abandon it and set up vs {want}</button>
        </div>
      </div>
    );
  }
  if (!current) return <Setup opp={props.opp} onStart={({ opponent, first, bo3 }) => { if (bo3) { setMatch(startMatch({ opponent, seed: newSeed(), userDeck: deck, autoPass: prefs.autoPass, coach: prefs.coach })); window.location.hash = '#/duel?mode=bo3'; } else start(opponent, first); }} />;
  return (
    <DuelView key={key} title="Duel Mode" allowUndo
      initial={() => advance(current.log.length ? replayDuel(current.config, current.log) : createDuel(current.config))}
      onChange={(s) => { if (!s.state.result) setCurrent({ config: s.config, log: s.log }); }}
      onFinish={(s) => {
        const rv = reviewDuel(s);
        addHistory({ id: `${s.config.seed}`, at: Date.now(), opponent: s.config.opponent, first: s.config.first, winner: s.state.result?.winner ?? null, reason: s.state.result?.reason ?? '', turns: s.state.turn, missed: rv.missed.length, wasted: rv.wasted.length });
        setCurrent(null); setFinished(s);
      }} />
  );
}

function Bo3(props: { opp?: MetaDeckId }) {
  const deck = useStore((s) => s.deck);
  const prefs = useDuelStore((s) => s.prefs);
  const match = useDuelStore((s) => s.match);
  const setMatch = useDuelStore((s) => s.setMatch);
  if (!match) return <Setup bo3 opp={props.opp} onStart={({ opponent }) => setMatch(startMatch({ opponent, seed: newSeed(), userDeck: deck, autoPass: prefs.autoPass, coach: prefs.coach }))} />;
  return <MatchView match={match} onChange={setMatch} title="Best of 3" doneActions={<>
    <button className="btn-primary" onClick={() => setMatch(startMatch({ opponent: match.opponent, seed: newSeed(), userDeck: deck, autoPass: prefs.autoPass, coach: prefs.coach }))}>Play another Bo3</button>
    <button className="btn-ghost" onClick={() => { setMatch(null); window.location.hash = '#/duel'; }}>Back to Duel Mode</button>
  </>} />;
}

function CheckrideMatch() {
  const deck = useStore((s) => s.deck);
  const prefs = useDuelStore((s) => s.prefs);
  const match = useDuelStore((s) => s.checkrideMatch);
  const setMatch = useDuelStore((s) => s.setCheckrideMatch);
  const [reported, setReported] = useState<MatchState | null>(null);
  useEffect(() => { if (!match) setMatch(startMatch({ opponent: 'M1', seed: newSeed(), userDeck: deck, autoPass: prefs.autoPass, coach: false })); }, [match]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!match) return <LoadingState label="Setting up the Checkride…" />;
  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-ore-400/10 px-4 py-3 text-sm text-ink-100 ring-1 ring-ore-400/40">Checkride · best-of-3 against the most played deck, with side decking. Coach hints are off: this is the exam.</div>
      <MatchView match={match} title="Checkride Bo3" onChange={setMatch}
        onDone={(m) => { if (!reported) { setReported(m); reportCheckride({ won: m.winner === 0, score: score(m) }); } }}
        doneActions={<>
          <a className="btn-primary" href="#/checkride" onClick={() => setMatch(null)}>Back to the Checkride</a>
          <button className="btn-ghost" onClick={() => { setReported(null); setMatch(startMatch({ opponent: 'M1', seed: newSeed(), userDeck: deck, autoPass: prefs.autoPass, coach: false })); }}>Retry</button>
        </>} />
    </div>
  );
}
export default DuelScreen;
