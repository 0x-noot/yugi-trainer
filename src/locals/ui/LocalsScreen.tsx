import { useEffect, useMemo, useState } from 'react';
import { META_DECKS, deckSize, type MetaDeckId } from '../../cards/decks';
import { useStore } from '../../ui/store';
import { activeProfile } from '../../ui/profiles';
import { PageHeader, Section, Segmented, Toggle, LoadingState, ConfirmDialog, EmptyState } from '../../ui/components/ui';
import { MatchView } from '../../duel/ui/MatchView';
import { useHydratedStore } from '../../duel/ui/DuelScreen';
import type { AutoPass } from '../../duel/session';
import { useLocals } from '../store';
import {
  createTournament, startRound, finishUserMatch, updateUserMatch, simulateUserMatch, autopilotUserMatch, simulateRest, startTopCut, skipTopCut, currentStandings, finalPlacements, tournamentReview, expectedEvent, cutSize, playerOf, USER_ID, type Tournament,
} from '../tournament';
import { isUserDeck } from '../sim';

/** Any id that is not a meta deck is your deck (Primite Traps or your edit of it). */
const deckName = (id: string) => (isUserDeck(id) ? 'Primite Traps' : META_DECKS.find((d) => d.id === id)?.name ?? id);
const isLite = (id: string) => META_DECKS.find((d) => d.id === id)?.fidelity === 'lite';
const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Locals Simulator route (#/locals): 5-round Swiss, best-of-3 with side decking, standings, top cut, review. */
export function LocalsScreen(_props: { params?: Record<string, string> }) {
  const hydrated = useHydratedStore(useLocals);
  const t = useLocals((s) => s.current);
  const setCurrent = useLocals((s) => s.setCurrent);
  const archive = useLocals((s) => s.archive);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [confirmSim, setConfirmSim] = useState<'match' | 'rest' | 'autopilot' | null>(null);
  if (!hydrated) return <LoadingState label="Loading your tournament…" />;
  if (!t) return <Lobby onStart={setCurrent} />;
  const quit = <>
    <button className="btn-quiet btn-sm" onClick={() => setConfirmQuit(true)}>Drop from the event</button>
    {confirmQuit && <ConfirmDialog title="Drop from this event?" confirmLabel="Drop" tone="danger" onConfirm={() => { setConfirmQuit(false); archive(); }} onCancel={() => setConfirmQuit(false)}>Your results so far are kept in your event history.</ConfirmDialog>}
    {confirmSim && (
      <ConfirmDialog title={confirmSim === 'match' ? 'Simulate this match?' : confirmSim === 'autopilot' ? 'Let the autopilot play this match?' : 'Simulate the rest of the event?'} confirmLabel={confirmSim === 'autopilot' ? 'Autopilot' : 'Simulate'}
        onConfirm={() => { const k = confirmSim; setConfirmSim(null); setCurrent(k === 'match' ? simulateUserMatch(t) : k === 'autopilot' ? autopilotUserMatch(t) : simulateRest(t)); }} onCancel={() => setConfirmSim(null)}>
        {confirmSim === 'match'
          ? 'Your match is decided by the rating model, like every other table (a game in progress is discarded). Primite Traps\' chances come from engine games against each deck. It counts in the standings, marked "simulated".'
          : confirmSim === 'autopilot'
            ? 'The Primite Traps autopilot plays this best-of-3 for you on the engine, against their AI, siding with the suggested plan (a game in progress is discarded). It plays the guide\'s lines, but plainly: expect it to lose most games to the top decks. The result counts in the standings, marked "autopilot".'
            : 'Every remaining round — yours included — and the top cut are decided by the rating model, like the other tables. Your played matches stay as they are; the simulated ones are marked.'}
      </ConfirmDialog>
    )}
  </>;
  if ((t.stage === 'match' || t.stage === 'topcut') && t.userMatch) {
    const opp = playerOf(t, t.userOpp!);
    const stageName = t.stage === 'topcut' ? t.topCut!.rounds[t.topCut!.rounds.length - 1].name : `Round ${t.round} of ${t.rounds}`;
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><div className="text-sm text-ink-300"><span className="eyebrow">{t.name} · {stageName}</span> · table 1 vs <b className="text-ink-100">{opp.name}</b></div><div className="flex flex-wrap gap-1">{t.userMatch.stage !== 'done' && <><button className="btn-quiet btn-sm" onClick={() => setConfirmSim('autopilot')}>Autopilot this match</button><button className="btn-quiet btn-sm" onClick={() => setConfirmSim('match')}>Simulate this match</button></>}{quit}</div></div>
        <MatchView match={t.userMatch} title={stageName} onChange={(m) => setCurrent(updateUserMatch(t, m))}
          doneActions={<button className="btn-primary" onClick={() => setCurrent(finishUserMatch(t, t.userMatch!))}>Report the result →</button>} />
      </div>
    );
  }
  if (t.stage === 'done') return <Final t={t} onArchive={archive} />;
  return <Hub t={t} onChange={setCurrent} quit={quit} onSimulateRest={() => setConfirmSim('rest')} />;
}

function Lobby(props: { onStart: (t: Tournament) => void }) {
  const deck = useStore((s) => s.deck);
  const past = useLocals((s) => s.past);
  const [size, setSize] = useState<16 | 24 | 32>(24);
  const [autoPass, setAutoPass] = useState<AutoPass>('smart');
  const [coach, setCoach] = useState(true);
  const [name, setName] = useState(activeProfile()?.name ?? 'You');
  const sideN = deckSize(deck.side ?? {});
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Locals Simulator" title="Friday night locals" art="number-41-bagooska-the-terribly-tired-tapir"
        subtitle="Five rounds of Swiss against the current meta (opponents drawn by how often each deck tops), best-of-3 with side decking, then the top cut. Every other table is simulated." />
      <Expectations />
      <Section title="Register" eyebrow="Your entry">
        <div className="panel grid gap-4 p-4 md:grid-cols-2">
          <div className="space-y-3">
            <label className="block"><span className="label">Player name</span><input className="mt-1 w-full rounded-xl bg-white/[0.05] px-3 py-2 text-ink-100 hairline" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} /></label>
            <div><div className="label mb-1.5">Players</div><Segmented value={size} onChange={setSize} options={[{ value: 16, label: '16' }, { value: 24, label: '24' }, { value: 32, label: '32' }]} /></div>
            <div className="rounded-xl bg-white/[0.04] p-3 text-sm hairline">
              <div className="font-semibold text-ink-100">{deck.name}</div>
              <div className="text-ink-300">Main {deckSize(deck.main)} · Extra {deckSize(deck.extra)} · Side {sideN}</div>
              {sideN === 0 && <div className="mt-1 text-amber-100">No Side Deck: you will not be able to side between games.</div>}
              <a className="mt-1 inline-block text-arcane-200 underline" href="#/deck">Edit your deck</a>
            </div>
          </div>
          <div className="space-y-1">
            <div className="label mb-1.5">Auto-pass</div>
            <Segmented<AutoPass> value={autoPass} onChange={setAutoPass} options={[{ value: 'smart', label: 'Smart' }, { value: 'quick', label: 'Open windows' }, { value: 'never', label: 'Never' }]} />
            <Toggle checked={coach} onChange={setCoach} label="Coach hints" description="Recommended for your first events; the review counts missed interrupts either way." />
            <p className="text-sm text-ink-400">Matches: game 1 by coin flip, then the loser chooses. Side decking starts from the play guide's plan for each matchup.</p>
          </div>
        </div>
        <button className="btn-primary mt-4" onClick={() => props.onStart(createTournament({ seed: (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0, userName: name.trim() || 'You', userDeck: deck, size, rounds: 5, autoPass, coach }))}>Start the event</button>
      </Section>
      <Section title="Past events">
        {past.length === 0 ? <EmptyState icon="trophy" title="No events yet" body="Your results will be listed here." /> : (
          <ul className="grid gap-2 sm:grid-cols-2">{past.map((p) => <li key={p.id} className="panel p-3"><div className="flex justify-between"><span className="font-semibold text-ink-100">{p.name}</span><span className="chip chip-sm">{p.placement}</span></div><div className="text-sm text-ink-300">Swiss {p.record} · {new Date(p.at).toLocaleDateString()}</div><div className="text-xs text-ink-400">{p.decks.map(deckName).join(' · ')}</div></li>)}</ul>
        )}
      </Section>
    </div>
  );
}

/** Honest expectations: Primite Traps is a casual homebrew; the numbers come from engine games (src/locals/sim.ts). */
function Expectations() {
  const ex = useMemo(() => expectedEvent(5), []);
  const best = [...ex.perDeck].sort((a, b) => b.match - a.match).slice(0, 2);
  const worst = [...ex.perDeck].sort((a, b) => a.match - b.match).slice(0, 3);
  return (
    <section className="panel p-4" aria-label="What to expect">
      <div className="label mb-1">What to expect</div>
      <p className="text-sm text-ink-200">Primite Traps is a casual deck built from your collection, not a tournament deck, and this field is the current top meta. Played by the autopilot on the engine it wins about <b className="tabular-nums">{pct(ex.matchWin)}</b> of its best-of-3s here (about <b className="tabular-nums">{ex.expectedWins.toFixed(1)}</b> match wins in {ex.rounds} rounds). You will play it better than the autopilot, but expect to lose most matches, above all to {worst.map((d) => d.name).join(', ')}. Every win is earned: the event is practice for the real locals.</p>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-ink-400">Chances by matchup</summary>
        <table className="mt-2 w-full text-left text-xs tabular-nums">
          <thead className="text-ink-400"><tr><th className="py-1">Deck</th><th>Game</th><th>Best-of-3</th></tr></thead>
          <tbody>{ex.perDeck.map((d) => <tr key={d.deck} className="border-t border-white/5"><td className="py-1 text-ink-200">{d.name}{isLite(d.deck) && <span className="ml-1 text-amber-200">Lite</span>}</td><td>{pct(d.game)}</td><td>{pct(d.match)}</td></tr>)}</tbody>
        </table>
        <p className="mt-1 text-xs text-ink-400">Measured by the Primite Traps autopilot in engine games against each deck's AI. Your best chances: {best.map((d) => d.name).join(' and ')}. Lite decks are simplified, so the real ones are harder; a careful human plays better than the autopilot.</p>
      </details>
    </section>
  );
}

function StandingsTable(props: { t: Tournament; limit?: number }) {
  const rows = currentStandings(props.t);
  const me = rows.find((r) => r.id === USER_ID)!;
  const shown = props.limit ? [...rows.slice(0, props.limit), ...(me.rank > props.limit ? [me] : [])] : rows;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[34rem] text-left text-sm">
        <thead className="text-ink-400"><tr><th className="py-1.5 pl-2">#</th><th>Player</th><th>Deck</th><th className="text-right">Pts</th><th className="text-right">W-L-D</th><th className="pr-2 text-right" title="Opponents' match-win percentage">OMW%</th></tr></thead>
        <tbody>{shown.map((r) => (
          <tr key={r.id} className={`border-t border-white/5 ${r.id === USER_ID ? 'bg-arcane-500/10' : ''}`}>
            <td className="py-1.5 pl-2 tabular-nums">{r.rank}</td>
            <td className="text-ink-100">{r.name}{r.id === USER_ID ? ' (you)' : ''}</td>
            <td className="text-ink-300">{deckName(r.deck)}{isLite(r.deck) && <span className="ml-1 text-xs text-amber-200">Lite</span>}</td>
            <td className="text-right font-semibold tabular-nums">{r.points}</td>
            <td className="text-right tabular-nums">{r.wins}-{r.losses}-{r.draws}</td>
            <td className="pr-2 text-right tabular-nums text-ink-300">{r.wins + r.losses + r.draws ? pct(r.omw) : '—'}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function Hub(props: { t: Tournament; onChange: (t: Tournament) => void; quit: React.ReactNode; onSimulateRest: () => void }) {
  const { t } = props;
  const rv = tournamentReview(t);
  const me = currentStandings(t).find((r) => r.id === USER_ID)!;
  const last = t.results[t.results.length - 1];
  const inCut = currentStandings(t).slice(0, cutSize(t)).some((r) => r.id === USER_ID);
  return (
    <div className="space-y-5">
      <PageHeader eyebrow={`${t.name} · ${t.players.length} players`} title={t.stage === 'swiss-done' ? 'Swiss is over' : t.round === 0 ? 'Round 1 is about to start' : `After round ${t.round} of ${t.rounds}`}
        subtitle={`Your record: ${rv.record} (${me.points} points, rank ${me.rank}).`} actions={props.quit} />
      {last && (
        <div className={`rounded-2xl px-4 py-3 ring-1 ${last.winner === 0 ? 'bg-emerald-500/10 ring-emerald-400/40' : last.winner === 1 ? 'bg-rose-500/10 ring-rose-400/40' : 'bg-white/5 ring-white/10'}`}>
          <b>{last.stage}:</b> {last.bye ? 'bye (2-0 win)' : `${last.winner === 0 ? 'won' : last.winner === 1 ? 'lost' : 'drew'} ${last.score} vs ${last.oppName} (${deckName(last.oppDeck)})${last.simulated ? ' — simulated' : last.autopilot ? ' — autopilot' : ''}`}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {(t.stage === 'pairings' || t.stage === 'round-done') && <><button className="btn-primary" onClick={() => props.onChange(startRound(t))}>Pair round {t.round + 1}</button>{t.round > 0 && <button className="btn-ghost" onClick={props.onSimulateRest}>Simulate the rest of the event</button>}</>}
        {t.stage === 'swiss-done' && (inCut
          ? <><button className="btn-primary" onClick={() => props.onChange(startTopCut(t))}>Play the top {cutSize(t)}</button><button className="btn-ghost" onClick={() => props.onChange(skipTopCut(t))}>Simulate the top cut</button></>
          : <button className="btn-primary" onClick={() => props.onChange(skipTopCut(t))}>Missed the top {cutSize(t)} — see the final results</button>)}
      </div>
      <Section title="Standings"><div className="panel p-2"><StandingsTable t={t} limit={t.players.length > 16 ? 12 : undefined} /></div></Section>
      {t.round > 0 && <Section title={`Round ${t.round} results`}><RoundResults t={t} round={t.round} /></Section>}
      <MetaBreakdown t={t} />
    </div>
  );
}

function RoundResults(props: { t: Tournament; round: number }) {
  const ms = props.t.matches.filter((m) => m.round === props.round);
  return (
    <ul className="grid gap-1.5 sm:grid-cols-2">{ms.map((m) => {
      const a = playerOf(props.t, m.a), b = m.b ? playerOf(props.t, m.b) : null;
      const mine = m.a === USER_ID || m.b === USER_ID;
      return (
        <li key={m.table} className={`rounded-xl px-3 py-2 text-sm ${mine ? 'bg-arcane-500/10 ring-1 ring-arcane-400/40' : 'bg-white/[0.03]'}`}>
          <span className="text-ink-400">T{m.table}</span> <span className={m.winner === m.a ? 'font-semibold text-ink-100' : 'text-ink-300'}>{a.name}</span> <span className="text-xs text-ink-400">({deckName(a.deck)})</span>
          {b ? <> vs <span className={m.winner === m.b ? 'font-semibold text-ink-100' : 'text-ink-300'}>{b.name}</span> <span className="text-xs text-ink-400">({deckName(b.deck)})</span> <span className="tabular-nums text-ink-300">{m.winner === undefined ? '…' : `${m.games[0]}-${m.games[1]}`}</span></> : ' — bye'}
        </li>
      );
    })}</ul>
  );
}

function MetaBreakdown(props: { t: Tournament }) {
  const counts = useMemo(() => { const c: Record<string, number> = {}; for (const p of props.t.players) if (p.id !== USER_ID) c[p.deck] = (c[p.deck] ?? 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1]); }, [props.t]);
  return (
    <Section title="The room">
      <div className="flex flex-wrap gap-1.5">{counts.map(([d, n]) => <span key={d} className="chip chip-sm">{deckName(d)} ×{n}</span>)}</div>
    </Section>
  );
}

function Final(props: { t: Tournament; onArchive: () => void }) {
  const { t } = props;
  const update = useStore((s) => s.update);
  // Flight plan (Duel & Locals step): this event was played to the end.
  useEffect(() => { update((p) => { const ev = p.curriculum.localsEvents ?? []; if (!ev.includes(t.id)) p.curriculum.localsEvents = [...ev, t.id]; }); }, [t.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const rv = tournamentReview(t);
  const fp = finalPlacements(t);
  return (
    <div className="space-y-5">
      <PageHeader eyebrow={`${t.name} · final results`} title={`You finished ${rv.placement}`} art="primite-lordly-lode"
        subtitle={`Swiss ${rv.record}${rv.topCutRecord ? ` · top cut ${rv.topCutRecord}` : ''}.`}
        actions={<button className="btn-primary" onClick={props.onArchive}>Save and start a new event</button>} />
      <Section title="Review">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="panel p-4">
            <div className="label mb-2">By matchup</div>
            <ul className="space-y-1 text-sm">{rv.byDeck.map((d) => <li key={d.deck} className="flex justify-between"><a className="text-ink-100 underline decoration-dotted" href={`#/matchups?id=${d.deck}`}>{deckName(d.deck)}</a><span className="tabular-nums text-ink-300">{d.wins}-{d.losses}{d.draws ? `-${d.draws}` : ''}</span></li>)}</ul>
            {rv.games.first + rv.games.second > 0 ? <>
              <div className="mt-3 text-sm text-ink-300">Games going first: {rv.games.firstWins}/{rv.games.first} won · going second: {rv.games.secondWins}/{rv.games.second} won</div>
              <div className="text-sm text-ink-300">Missed interrupts: {rv.missed} · questionable negations: {rv.wasted}</div>
            </> : <div className="mt-3 text-sm text-ink-300">No games played by you on the table (your matches were simulated or autopiloted), so there are no game statistics.</div>}
          </div>
          <div className="panel p-4">
            <div className="label mb-2">What to work on</div>
            <ul className="list-disc space-y-1 pl-5 text-sm text-ink-200">{rv.lessons.map((l, i) => <li key={i}>{l}</li>)}</ul>
          </div>
        </div>
      </Section>
      <Section title="Your matches">
        <ul className="space-y-1.5">{t.results.map((r, i) => <li key={i} className="panel flex flex-wrap items-center justify-between gap-2 p-3 text-sm"><span><b>{r.stage}</b> · {r.bye ? 'bye' : `${r.oppName} (${deckName(r.oppDeck)})`}{r.simulated && <span className="chip chip-sm ml-2" title="Decided by the rating model, not played">simulated</span>}{r.autopilot && <span className="chip chip-sm ml-2" title="Played on the engine by the Primite Traps autopilot">autopilot</span>}</span><span className={`chip chip-sm ${r.winner === 0 ? 'chip-good' : r.winner === 1 ? 'chip-bad' : ''}`}>{r.winner === 0 ? 'W' : r.winner === 1 ? 'L' : 'D'} {r.score}</span></li>)}</ul>
      </Section>
      {t.topCut && <Section title={`Top ${t.topCut.size}`}><Bracket t={t} /></Section>}
      <Section title="Final standings">
        <div className="panel overflow-x-auto p-2">
          <table className="w-full min-w-[26rem] text-left text-sm"><thead className="text-ink-400"><tr><th className="py-1.5 pl-2">Place</th><th>Player</th><th>Deck</th></tr></thead>
            <tbody>{fp.map((r) => <tr key={r.id} className={`border-t border-white/5 ${r.isUser ? 'bg-arcane-500/10' : ''}`}><td className="py-1.5 pl-2">{r.place}</td><td className="text-ink-100">{r.name}{r.isUser ? ' (you)' : ''}</td><td className="text-ink-300">{deckName(r.deck)}</td></tr>)}</tbody></table>
        </div>
      </Section>
    </div>
  );
}

function Bracket(props: { t: Tournament }) {
  const tc = props.t.topCut!;
  return (
    <div className="grid gap-3 sm:grid-cols-3">{tc.rounds.map((r) => (
      <div key={r.name} className="panel p-3">
        <div className="label mb-2">{r.name}</div>
        <ul className="space-y-1.5 text-sm">{r.matches.map((m) => {
          const a = playerOf(props.t, m.a), b = m.b ? playerOf(props.t, m.b) : null;
          return <li key={m.table} className="rounded-lg bg-white/[0.03] px-2 py-1"><span className={m.winner === m.a ? 'font-semibold text-ink-100' : 'text-ink-300'}>{a.name}</span> vs <span className={m.winner === m.b ? 'font-semibold text-ink-100' : 'text-ink-300'}>{b?.name ?? '—'}</span>{m.winner !== undefined && <span className="ml-1 tabular-nums text-ink-400">{m.games[0]}-{m.games[1]}</span>}</li>;
        })}</ul>
      </div>
    ))}</div>
  );
}
export type { MetaDeckId };
export default LocalsScreen;
