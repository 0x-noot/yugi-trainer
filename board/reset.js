// Run once per origin, whichever trainer opens first. Keep personal notes and settings.
export function resetProgress(store) {
  const flag = 'academy-reset-constellation-1'
  if (store.getItem(flag)) return
  const keep = (key, fields) => {
    const raw = store.getItem(key)
    if (!raw) return
    let old
    try {
      old = JSON.parse(raw)
    } catch {
      return
    }
    const kept = Object.fromEntries(
      fields.filter((k) => old?.[k] !== undefined).map((k) => [k, old[k]]),
    )
    store.setItem(key, JSON.stringify(kept))
  }
  keep('moon-board-v1', ['reduce', 'large', 'voice', 'autoplay', 'speed', 'bookmarks'])
  keep('melffy-garden-paris-v1', ['reduce', 'large', 'speed'])
  keep('duel-practice-v1', ['notes'])
  const base = 'lunalight-academy-v2'
  keep(base, ['notes'])
  keep(base + '-course-v1', ['drafts'])
  for (const suffix of ['-sprint-v1', '-fluency-v1']) store.removeItem(base + suffix)
  store.setItem(flag, '1')
}
