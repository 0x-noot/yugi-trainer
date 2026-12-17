export function day(now = new Date()) {
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000)
}
export function record(prev, run, today = day()) {
  const next = { runs: 0, clean: [], changed: false, misses: 0, ...prev }
  const passed = !run.failed && !run.errors.length && !run.hints && !run.rewind
  const unaided = passed && run.mode === 'solo'
  next.runs++
  next.misses += run.errors.length
  next.last = today
  next.mode = run.mode
  if (unaided) {
    next.clean = [...new Set([...next.clean, today])]
    if (run.changed) next.changed = true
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
  else if (unaided) delete next.first
  return next
}
export const levels = ['New', 'Watched', 'Supported', 'Independent', 'Retained', 'Adaptable']
export function recommend(stats, order, t = day()) {
  return (
    order.find((id) => stats[id]?.first) ||
    order.filter((id) => stats[id]?.due <= t).sort((a, b) => stats[a].due - stats[b].due)[0] ||
    order.find((id) => (stats[id]?.level || 0) < 5) ||
    order[0]
  )
}
