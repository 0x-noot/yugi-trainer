export function day(now = new Date()) {
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000)
}
export function record(prev, run, today = day()) {
  const next = { runs: 0, clean: [], changed: false, misses: 0, ...prev }
  const passed = !run.failed && !run.errors.length && !run.hints && !run.rewind
  const unaided = passed && run.mode === 'solo'
  next.runs++
  if (run.mode === 'solo') next.solo = (next.solo || 0) + 1
  if (unaided) next.unassisted = (next.unassisted || 0) + 1
  if (run.mode === 'predict') {
    const results = Object.values(run.predictions || {})
    next.questions = (next.questions || 0) + results.length
    next.correct = (next.correct || 0) + results.filter((x) => x.ok).length
  }
  next.misses += run.errors.length
  next.last = today
  next.mode = run.mode
  if (unaided) {
    next.clean = [...new Set([...next.clean, today])]
    if (run.transfer) next.changed = true
  }
  const level = unaided
    ? next.clean.length >= 2
      ? next.changed
        ? 5
        : 4
      : 3
    : run.mode === 'watch' || run.failed
      ? 1
      : 2
  next.level = Math.max(level, next.level || 0)
  next.due = today + (unaided ? [1, 3, 7][Math.min(next.clean.length - 1, 2)] : 1)
  if (run.errors.length)
    next.first = {
      ...run.errors[0],
      path: run.path.slice(0, run.errors[0].at),
      changed: run.changed,
      hand: run.hand,
    }
  else if (unaided || (run.retry && !run.hints && !run.failed)) delete next.first
  return next
}
export const levels = ['New', 'Watched', 'Supported', 'Independent', 'Retained', 'Adaptable']
export function recommend(stats, order, t = day()) {
  return (
    order.find((id) => stats[id]?.first) ||
    order.filter((id) => stats[id]?.due <= t).sort((a, b) => stats[a].due - stats[b].due)[0] ||
    order.find((id) => !stats[id]) ||
    order.find((id) => stats[id].level < 3) ||
    [...order].sort((a, b) => stats[a].due - stats[b].due)[0] ||
    order[0]
  )
}

export function recallQueue(bank, memory, priority, t = day()) {
  const rank = (n) =>
    memory[n]?.due <= t
      ? memory[n].level === 0
        ? 0
        : 1
      : !memory[n]
        ? priority.includes(n)
          ? 2
          : 3
        : 4
  return bank
    .map((n) => ({ n, r: rank(n), tie: Math.random() }))
    .sort((a, b) => a.r - b.r || (memory[a.n]?.due || 0) - (memory[b.n]?.due || 0) || a.tie - b.tie)
    .slice(0, 5)
    .map((x) => x.n)
}
