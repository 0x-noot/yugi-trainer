import { resetProgress } from '../board/reset.js'
import assert from 'node:assert/strict'
const data = new Map()
const store = {
  getItem: (k) => data.get(k),
  setItem: (k, v) => data.set(k, v),
  removeItem: (k) => data.delete(k),
}
for (const k of ['moon-board-v1', 'melffy-garden-paris-v1'])
  data.set(k, JSON.stringify({ stats: { chain: 1 }, xp: 5, large: true }))
data.set('first-duel-garden-v1', 'collection')
resetProgress(store)
for (const k of ['moon-board-v1', 'melffy-garden-paris-v1'])
  assert.deepEqual(JSON.parse(data.get(k)), { large: true })
assert.equal(data.get('first-duel-garden-v1'), 'collection')
data.set('moon-board-v1', 'new')
resetProgress(store)
assert.equal(data.get('moon-board-v1'), 'new')
console.log('Both progress records cleared once, settings and collection retained')
