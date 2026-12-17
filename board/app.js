import { deal, boardAt, custom, supported, variant } from './sandbox.js'
import { day, levels, recommend, record } from './progress.js'
import { lessons, comboMap } from './lessons.js'
import { aliases, zones, play, runStep } from './model.js'
const main = document.querySelector('main'),
  dialog = document.querySelector('dialog')
const fetchFile = async (n) => {
  const r = await fetch('/lunalight/' + n + '.json')
  if (!r.ok) throw Error(n)
  return r.json()
}
const [deck, ids, course, official] = await Promise.all(
  ['deck', 'passcodes', 'curriculum', 'official-ids'].map(fetchFile),
).catch((e) => {
  main.innerHTML = '<a href="/">Retry loading the deck</a>'
  throw e
})
const names = { ...aliases }
const cards = Object.fromEntries(Object.entries(names).map(([name, k]) => [k, name]))
const family = location.pathname.startsWith('/family/')
if (family) {
  const animals = await (await fetch('/learn/melffy.json')).json()
  const blue = await (await fetch('/blue-eyes/passcodes.json')).json()
  Object.assign(ids, blue)
  Object.assign(cards, {
    Puppy: 'Melffy Puppy',
    Kalantosa: 'Kalantosa, Mystical Beast of the Forest',
    Dragon: 'Blue-Eyes White Dragon',
    Roar: 'Roar of the Blue-Eyed Dragons',
    Sage: 'Sage with Eyes of Blue',
  })
  for (const c of animals)
    course.cardGuides[c.name] = { job: c.job, effects: [], caution: 'Practice with a face-up hand.' }
  for (const k of ['Dragon', 'Sage', 'Roar'])
    course.cardGuides[cards[k]] = {
      job: {
        Dragon: '3,000 ATK · 2,500 DEF',
        Sage: 'Level 1 Tuner',
        Roar: 'Special Summon Blue-Eyes in Defense Position.',
      }[k],
      effects: [],
      caution: 'Check the picture for full text.',
    }
  Object.assign(names, Object.fromEntries(Object.entries(cards).map(([k, n]) => [n, k])))
  Object.assign(deck, { main: {}, extra: {}, side: {} })
}
const key = family ? 'first-board-v1' : 'moon-board-v1'
let db = {}
try {
  db = JSON.parse(localStorage.getItem(key)) || {}
} catch {}
db.stats ??= {}
const save = () => {
  try {
    localStorage.setItem(key, JSON.stringify(db))
  } catch {
    document.body.dataset.temporary = 'true'
  }
}
const modes = { watch: 'Watch', guide: 'Guided', assist: 'Assisted', solo: 'Independent' }
let lesson,
  s,
  step,
  session,
  timer,
  playing = false
const esc = (x) =>
  String(x)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const name = (k) => cards[k] || k
const image = (k) =>
  ids[name(k)]
    ? '<img draggable="false" src="/shared/cards/' + ids[name(k)] + '.jpg" alt="' + esc(name(k)) + '">'
    : '<span>' +
      esc(k === 'Kalantosa' ? 'Kalantosa' : k === 'Token' ? 'Token · 4k' : name(k)) +
      '</span>'
const button = (cmd, label, cls = '') =>
  `<button class="${cls}" data-cmd="${esc(cmd)}">${label}</button>`
const link = (hash, label, cls = '') => `<a class="${cls}" href="#${hash}">${label}</a>`
const cue = (t) => '<small>' + esc(t) + '</small>'
function modal(html) {
  pause()
  dialog.innerHTML = button('close', '×', 'close') + html
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
function inspect(k) {
  const n = name(k),
    g = course.cardGuides[n]
  modal(`<div class="inspection">${image(k)}</div><h2>${esc(n)}</h2><p>${esc(g?.job || 'Practice marker')}</p>${g ? g.effects.map((t) => '<p>' + esc(t) + '</p>').join('') + '<aside>' + esc(g.caution) + '</aside>' : ''}
 ${official[n] ? '<a href="https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=2&cid=' + official[n] + '&request_locale=en" target="_blank" rel="noopener">Official text ↗</a>' : ''}`)
}
function pile(z) {
  modal(
    '<h2>' +
      zones[z] +
      ' · ' +
      s[z].length +
      '</h2><div class="collection">' +
      s[z]
        .map((c) =>
          button(free ? 'card:' + z + ':' + c.id : 'inspect:' + c.k, image(c.k) + esc(name(c.k))),
        )
        .join('') +
      '</div>',
  )
}
let free = false
function practiceBar() {
  return (
    '<div class="launch">' +
    button('deal', 'Shuffle & draw five', 'primary') +
    (db.game ? button('resume', 'Free table') : '') +
    '</div>'
  )
}
function startTable(fresh) {
  if (fresh || !db.game) db.game = deal(deck, names)
  save()
  if (location.hash !== '#table') location.hash = 'table'
  else table()
}
function table() {
  free = true
  step = null
  session = { mode: 'free' }
  if (!db.game) {
    db.game = deal(deck, names)
    save()
  }
  const g = db.game
  s = boardAt(deck, names, g)
  const starters =
    g.cursor === 0
      ? supported(
          deck,
          names,
          s.h.map((c) => c.k),
        )
      : []
  main.innerHTML = `<div class="board"><div class="line toolbar">${family ? '<a href="/learn/">‹ Exit</a>' : link('practice', '‹ Exit')}<strong>Free table</strong>${button('deal', 'New five')}</div><div class="track"></div>${field()}
 <section class="controls"><div class="coach">${cue('Manual moves • ungraded')}<h2>What can you build?</h2>
 <p id="notice">${esc(s.log.at(-1) || 'Tap a card or pile to move cards. You check the rules. No opponent responses.')}</p>
 <div class="options">${button('draw', 'Draw') + button('routes', 'Check opening', 'primary') + button('bookmark', 'Save position')}</div>
 ${g.cursor === 0 ? '<p>' + starters.length + ' matching exercises. Other routes may work.</p>' : ''}</div>
 <div class="line foot">${button('back', '↶ Undo') + button('forward', 'Redo ↷') + button('moves', 'Moves · ' + g.cursor) + button('resetHand', 'Reset')}</div>
 ${link('progress', 'Saved positions →', 'option')}</section></div>`
}
function routePicker() {
  const start = boardAt(deck, names, { ...db.game, cursor: 0 })
  const available = supported(
    deck,
    names,
    start.h.map((c) => c.k),
  )
  modal(
    '<h2>Starting hand</h2><p>Start a coached line with the same five cards. Your table is saved separately.</p>' +
      (available.map((id) => button('same:' + id, lessons[id].title, 'option')).join('') ||
        '<p>No verified line for this hand yet. Keep experimenting. This does not mean the hand is unplayable.</p>') +
      button('deal', 'Draw another five'),
  )
}
function offer(z, c) {
  modal(
    cue('Move from ' + zones[z]) +
      '<h2>' +
      esc(name(c.k)) +
      '</h2><div class="options">' +
      Object.keys(zones)
        .filter((to) => !['o', 'r', 'z', z].includes(to))
        .map((to) => button('move:' + z + ':' + c.id + ':' + to, zones[to]))
        .join('') +
      '</div>' +
      button('inspect:' + c.k, 'Read card'),
  )
}
function manual(from, id, to) {
  dialog.close()
  const c = s[from].find((c) => c.id === id)
  if (!c || to === from) return
  const notice = (t) => (main.querySelector('#notice').textContent = t)
  if ((['m', 's'].includes(to) && s[to].length === 5) || (to === 'u' && s.u.length === 2))
    return notice('No empty spaces in this row.')
  const g = db.game,
    old = positions(),
    prev = s
  g.history.splice(g.cursor)
  g.history.push({
    label: name(c.k) + ' · ' + zones[from] + ' → ' + zones[to],
    source: from + c.k,
    moves: from + c.k + '>' + to,
    id,
  })
  g.cursor++
  save()
  table()
  animate(prev, s, old)
}
function bookmark() {
  modal(
    '<h2>Save for replay</h2><p>Record the position and the decision you want to review.</p><input id="title" maxlength="70" placeholder="Derpy · game 2" aria-label="Title"><textarea id="note" maxlength="800" placeholder="Opponent, result, side swaps, what stopped you…" aria-label="Match notes"></textarea>' +
      button('store', 'Save locally', 'primary'),
  )
}
function saved() {
  return (
    '<h2>Saved positions &amp; matches</h2>' +
    ((db.bookmarks || [])
      .map(
        (m, i) =>
          '<article class="task"><strong>' +
          esc(m.title) +
          '</strong><p>' +
          esc(m.note) +
          '</p><div class="options">' +
          button('load:' + i, 'Resume here') +
          button('rewatch:' + i, 'Replay from start') +
          button('remove:' + i, 'Remove') +
          '</div></article>',
      )
      .join('') ||
      '<p>Use Save position on the free table or History in a drill to keep a replay and notes here.</p>')
  )
}
function more(op, a, b, c) {
  if (op === 'deal' || op === 'resume') {
    dialog.close()
    return startTable(op === 'deal')
  }
  if (op === 'routes') return routePicker()
  if (op === 'same') {
    const hand = boardAt(deck, names, { ...db.game, cursor: 0 }).h.map((c) => c.k)
    return launch(a, 'guide', { hand, changed: true })
  }
  if (op === 'draw') return s.d.length ? manual('d', s.d[0].id, 'h') : modal('No cards left in Deck.')
  if (op === 'move') return manual(a, +b, c)
  if (['back', 'forward', 'resetHand', 'turnTo'].includes(op)) {
    const g = db.game
    g.cursor = Math.max(
      0,
      Math.min(
        g.history.length,
        op === 'back' ? g.cursor - 1 : op === 'forward' ? g.cursor + 1 : op === 'turnTo' ? +a : 0,
      ),
    )
    dialog.close()
    save()
    const prev = s,
      old = positions()
    table()
    animate(prev, s, old)
    return
  }
  if (op === 'moves')
    return modal(
      '<h2>Move history</h2><p>Tap to return to a move. Redo steps through the remaining moves.</p>' +
        db.game.history
          .map((m, i) => button('turnTo:' + (i + 1), i + 1 + ' · ' + esc(m.label)))
          .join(''),
    )
  if (op === 'bookmark') return bookmark()
  if (op === 'store') {
    const title = dialog.querySelector('#title').value.trim() || (free ? 'Free hand' : lesson.title)
    const note = dialog.querySelector('#note').value
    db.bookmarks ??= []
    db.bookmarks.unshift({ title, note, ...structuredClone(free ? { game: db.game } : { session }) })
    save()
    return modal('<h2>Position saved</h2>' + link('progress', 'See saved positions →', 'option'))
  }
  if (op === 'remove') {
    if (confirm('Remove this saved position?')) {
      db.bookmarks.splice(+a, 1)
      save()
      page('progress')
    }
    return
  }
  if (op === 'load' || op === 'rewatch') {
    const m = structuredClone(db.bookmarks[+a])
    if (m.game) {
      db.game = m.game
      if (op === 'rewatch') db.game.cursor = 0
      return startTable(false)
    }
    const r = m.session
    return launch(r.id, op === 'rewatch' ? 'watch' : 'assist', {
      changed: r.changed,
      hand: r.hand,
      path: op === 'rewatch' ? [] : r.path,
      replay: op === 'rewatch' ? r.path : null,
      rewind: true,
      review: true,
    })
  }
  if (op === 'voice') {
    db.voice = !db.voice
    save()
    dialog.close()
    if (!db.voice) window.speechSynthesis?.cancel()
  }
}

const current = () => step?.actions.filter((a) => !a.error) || []
const guided = () => ['guide', 'watch'].includes(session.mode) || session.hint
function tile(c, z) {
  const available = current()[0]?.source === z + c.k
  const active = available && guided()
  return `<button data-cmd="card:${z}:${c.id}" data-id="${c.id}" data-zone="${z}" class="piece ${active ? 'lit' : ''}" aria-label="${esc(name(c.k))}">${image(c.k)}${s.defense && c.k === 'Dragon' ? '<em>DEF</em>' : s.lock === c.id ? '<em>' + (s.copy === c.id ? 'Leo · Lock' : 'Lock') + '</em>' : s.muted?.includes(c.id) ? '<em>Negated</em>' : s.copy === c.id ? '<em>Leo</em>' : s.set?.includes(c.k) && z === 's' ? '<em>Set</em>' : ''}</button>`
}
function row(z, size = 5) {
  const list = [...s[z]]
  if (z === 's')
    for (const key of ['Wolf', 'Tiger']) {
      const j = list.findIndex((c) => c?.k === key)
      if (j >= 0 && j !== 0) {
        const prev = list[j]
        list[j] = list[0]
        list[0] = prev
      }
    }
  return (
    '<div class="slots ' +
    z +
    '">' +
    Array.from(
      { length: size },
      (_, i) =>
        `<div data-drop="${z}">${list[i] ? tile(list[i], z) : '<span>' + (z === 's' ? (i === 0 || i === 4 ? '◇' : 'S/T') : z === 'u' ? 'EX' : 'M') + '</span>'}</div>`,
    ).join('') +
    '</div>'
  )
}
const pileBtn = (z) =>
  `<button class="pile" data-drop="${z}" data-cmd="pile:${z}">${z === 'x' ? 'Under' : z === 'g' ? 'GY' : z === 'b' ? 'Out' : zones[z]} <b>${s[z].length}</b></button>`
function field() {
  return `<section class="mat">
 <div class="line opponent"><b>Rival · ${s.opp} LP</b>${cue(s.turn)}<b>You · ${s.lp} LP</b></div>
 <div class="arena">
 <div class="side">${pileBtn('b') + pileBtn('e') + pileBtn('a')}</div>
 <div class="canvas">${s.o.length ? row('o') : ''}
 <div class="cross">${row('u', 2)}${
   s.chain.length
     ? '<div class="chain">' +
       s.chain
         .map((l, i) => button('inspect:' + l.k, '<b>' + (i + 1) + '</b> ' + l.k + ' · ' + l.text))
         .reverse()
         .join('') +
       '</div>'
     : ''
 }</div>
 ${row('m') + row('s')}</div>
 <div class="side">${pileBtn('x') + pileBtn('g') + pileBtn('d')}</div></div>
 <div class="line ribbon">${button('state', 'Summons ' + s.count + ' · Effects ' + s.used.length)}<b>${s.lock ? 'Hound • Lunalights only' : s.copy ? 'Chick counts as Leo' : s.flags.at(-1) || 'Hand · ' + s.h.length}</b></div>
 <div class="hand" data-drop="h">${s.h.map((c) => tile(c, 'h')).join('') || 'Empty hand'}</div></section>`
}
function positions() {
  const rects = {}
  main.querySelectorAll('[data-id],[data-drop]').forEach((el) => {
    const id = el.dataset.id || el.dataset.drop
    rects[id] = el.getBoundingClientRect()
  })
  return rects
}
function animate(before, after, old) {
  if (!before || db.reduce || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const now = positions()
  for (const z in zones)
    for (const c of after[z]) {
      const src = Object.keys(zones).find((j) => before[j].some((x) => x.id === c.id))
      if (src === z) continue
      const from = old[c.id] || old[src] || old.d,
        to = now[c.id] || now[z] || now.d
      if (!from || !to) continue
      const ghost = document.createElement('div')
      ghost.className = 'ghost'
      ghost.innerHTML = image(c.k)
      document.body.append(ghost)
      const place = (r) =>
        'translate(' + (r.left + r.width / 2 - 25) + 'px,' + (r.top + r.height / 2 - 36) + 'px)'
      const a = ghost.animate([{ transform: place(from) }, { transform: place(to) }], {
        duration: 480 / (db.speed || 1),
        easing: 'ease-in-out',
      })
      a.onfinish = () => ghost.remove()
    }
}
function pause() {
  playing = false
  clearTimeout(timer)
  const b = main.querySelector('[data-cmd="toggle"]')
  if (b) b.textContent = '▶ Play'
}
function choices() {
  if (!guided() && s.chain.length > 1 && current()[0]?.pop) {
    return (
      '<div class="options">' +
      s.chain.map((l, i) => button('resolve:' + l.k, 'Resolve link ' + (i + 1) + ' · ' + l.k)).join('') +
      '</div>'
    )
  }
  if (!guided() && step.actions.length === 1 && current()[0]?.source) {
    return '<div class="options">' + button('select', 'Choose a card to use') + '</div>'
  }
  const ordered = [...step.actions]
  if (ordered.length > 1) {
    const offset = (session.seed + s.log.length) % ordered.length
    ordered.push(...ordered.splice(0, offset))
  }
  return (
    '<div class="options">' +
    ordered
      .map((a) =>
        button(
          'pick:' + step.actions.indexOf(a),
          esc(a.label),
          guided() && a === current()[0] ? 'primary' : '',
        ),
      )
      .join('') +
    '</div>'
  )
}
function showComboMap() {
  modal(
    cue('Gold Leo + Silver Hound') +
      '<h2>Your path to Liger Dancer</h2>' +
      comboMap
        .map(
          ([card, title, detail], i) =>
            `<div class="milestone" ${step.stage === i ? 'aria-current="step"' : ''}>${image(card)}<div>${cue('Part ' + (i + 1) + (step.stage === i ? ' · You are here' : ''))}<strong>${title}</strong><p>${detail}</p></div></div>`,
        )
        .join('') +
      button('close', 'Back to the board', 'primary'),
  )
}
function coach() {
  if (!step) return finish()
  const watch = session.mode === 'watch'
  const coaching = session.mode === 'guide' && step.tip
  const label = coaching ? ['Set up Chick', 'First Fusion', 'Liger'][step.stage] : modes[session.mode]
  return `<div class="coach"><div class="line">${cue(label + ' · ' + (s.log.length + 1) + ' / ' + lesson.steps(s).length)}
 ${coaching ? button('map', 'Combo map') : ''}
 ${button('why', 'Why?')}${!guided() ? button('hint', 'Hint') : ''}</div>
 <h2>${esc(session.mode === 'solo' && !session.hint && (step.actions.length === 1 || step.actions.every((a) => a.source)) ? lesson.goal : step.prompt)}</h2>
 <p role="status" id="notice">${esc(coaching || s.log.at(-1) || (lesson.id === 'gold' ? 'Experimental route • not independently verified.' : lesson.id === 'trickstar' ? 'Rival has a 4,000 DEF Token and a Normal Summoned Candina.' : 'Tap a card to inspect it or use the controls below.'))}</p>
 ${watch ? '<div class="options">' + button('toggle', playing ? 'Ⅱ Pause' : '▶ Play', 'primary') + button('pick:0', 'Step →') + button('speed', (db.speed || 1) + '×') + '</div>' : choices()}</div>`
}
function render() {
  step = lesson.steps(s)[s.log.length]
  main.innerHTML = `<div class="board"><div class="line toolbar">${family ? '<a href="/learn/">‹ Exit</a>' : link('practice', '‹ Exit')}<strong>${esc(lesson.title)}</strong>${button('settings', '⋯')}</div>
 <div class="track"><div style="width:${(100 * s.log.length) / lesson.steps(s).length}%"></div></div>
 ${field()}<section class="controls">${coach()}<div class="line foot">${button('undo', '↶ Undo') + button('replay', 'History') + button('restart', 'Restart')}</div></section></div>`
  clearTimeout(timer)
  if (step && db.voice && window.speechSynthesis) {
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(
      new SpeechSynthesisUtterance(main.querySelector('.coach h2').textContent),
    )
  }
  if (playing && step)
    timer = setTimeout(
      nextFrame,
      db.voice ? Math.max(2600, step.prompt.length * 67) : 2200 / (db.speed || 1),
    )
}
function nextFrame() {
  const replay = session.replay?.[s.log.length]
  if (replay)
    return advance(
      step.actions.find((a) => a.label === replay.label),
      replay.id,
      replay.selected,
    )
  advance(current()[0])
}
function canContinue() {
  return (
    lesson.id === 'chain' &&
    session.mode === 'guide' &&
    (!session.hand || supported(deck, names, session.hand).includes('liger'))
  )
}
function finish() {
  const carry = canContinue()
  pause()
  const failed = lesson.id === 'damage' && s.opp > 0
  if (session.review) session.finished = true
  if (!session.finished && !session.review) {
    session.finished = true
    session.failed = failed
    db.stats[lesson.id] = record(db.stats[lesson.id], session)
    if (session.mode !== 'watch') daily(session.changed ? 'change' : 'board')
    save()
  }
  return (
    '<div class="coach">' +
    cue(
      carry
        ? 'Part 1 complete · Liger Dancer'
        : lesson.id === 'damage' && s.opp
          ? '400 LP left • retry'
          : 'End position',
    ) +
    '<h2>' +
    esc(carry ? 'Chick is on the field. Hound is back in hand.' : lesson.summary) +
    '</h2>' +
    (carry
      ? '<p>Next, use Black Sheep to find Polymerization and fuse Gold and Hound into Perfume Dancer.</p>' +
        button('continueCombo', 'Continue from this board →', 'primary carry')
      : '') +
    '<p>' +
    stage(lesson.id) +
    ' · ' +
    session.errors.length +
    ' misses · ' +
    session.hints +
    ' hints</p><div class="options">' +
    button('mode:solo', 'Try alone', carry ? '' : 'primary') +
    (family ? '<a href="/learn/">All lessons</a>' : link('practice', 'All drills')) +
    '</div></div>'
  )
}
let picks = []
function selectMaterials(action) {
  const want = action.pick.split(' ')
  const options = []
  const sources = Array.from(
    new Set([...want.map((c) => c[0]), ...(want.some((c) => c[0] === 'm') ? ['h'] : [])]),
  )
  for (const z of sources) for (const c of s[z]) options.push({ ...c, z })
  const marked = (c) => picks.some((item) => item.id === c.id)
  const ready = picks.length === want.length
  const suggested = want.map((key) => options.find((c) => c.z + c.k === key)).filter(Boolean)
  modal(
    cue('Choose ' + want.length + ' · ' + picks.length + ' selected') +
      '<h2>' +
      esc(action.label) +
      '</h2><p>' +
      esc(
        session.mode === 'solo' &&
          !session.hint &&
          (step.actions.length === 1 || step.actions.every((a) => a.source))
          ? lesson.goal
          : step.prompt,
      ) +
      '</p><div class="collection">' +
      options
        .map((c, i) =>
          button(
            'choose:' + i,
            image(c.k) + esc(name(c.k)) + '<small>' + zones[c.z] + '</small>',
            marked(c) ? 'chosen' : guided() && suggested.includes(c) ? 'suggest' : '',
          ),
        )
        .join('') +
      '</div><p id="tip" role="status"></p>' +
      button('confirm', 'Confirm ' + picks.length + ' / ' + want.length, ready ? 'primary' : '') +
      button('show', 'Show targets'),
  )
  dialog.querySelectorAll('[data-cmd^="choose:"]').forEach(
    (el, i) =>
      (el.onclick = () => {
        const c = options[i]
        if (marked(c)) picks = picks.filter((item) => item.id !== c.id)
        else if (!ready) picks.push(c)
        else if (want.length === 1) picks = [c]
        else {
          dialog.querySelector('#tip').textContent = 'Tap a selected card to remove it first.'
          return
        }
        const offset = dialog.scrollTop
        selectMaterials(action)
        dialog.scrollTop = offset
      }),
  )
  dialog.querySelector('[data-cmd="show"]').onclick = () => {
    session.hints++
    session.hint = true
    save()
    selectMaterials(action)
  }
  dialog.querySelector('[data-cmd="confirm"]').onclick = () => {
    if (
      !ready ||
      picks
        .map((c) => c.z + c.k)
        .sort()
        .join() !== want.sort().join()
    ) {
      if (ready) session.errors.push({ at: s.log.length, label: picks.map((c) => name(c.k)).join(', ') })
      save()
      const tip = dialog.querySelector('#tip')
      tip.textContent = ready
        ? 'Different selection. ' + step.why
        : 'Choose ' + want.length + ' card(s) first.'
      tip.scrollIntoView({ block: 'nearest' })
      return
    }
    dialog.close()
    advance(action, undefined, picks)
  }
}
function attempt(action, id) {
  if (action?.search && session.mode !== 'watch') {
    const options = [...new Set(s.d.map((c) => c.k))]
    modal(
      cue('Search your Deck') +
        '<h2>' +
        esc(guided() ? name(action.search) : 'Choose a card') +
        '</h2><div class="collection">' +
        options
          .map((k, i) =>
            button(
              'target:' + i,
              image(k) + esc(name(k)),
              guided() && k === action.search ? 'suggest' : '',
            ),
          )
          .join('') +
        '</div><p id="tip" role="status"></p>',
    )
    dialog.querySelectorAll('[data-cmd^="target:"]').forEach(
      (el, i) =>
        (el.onclick = () => {
          if (options[i] !== action.search) {
            session.errors.push({ at: s.log.length, label: name(options[i]) })
            save()
            const tip = dialog.querySelector('#tip')
            tip.textContent = 'Outside this route. ' + step.why
            tip.scrollIntoView({ block: 'nearest' })
            return
          }
          dialog.close()
          advance(action, id)
        }),
    )
    return
  }
  if (action?.pick && session.mode !== 'watch') {
    picks = []
    return selectMaterials(action)
  }
  advance(action, id)
}

function advance(action, id, selected = []) {
  if (!action || !step) return
  if (action.error) {
    session.errors.push({ at: s.log.length, label: action.label })
    main.querySelector('#notice').textContent = action.error
    save()
    return
  }
  const old = positions(),
    before = s
  s = runStep(s, action, id, selected)
  session.path.push({ label: action.label, id, selected })
  session.hint = false
  save()
  render()
  animate(before, s, old)
}
function restore() {
  s = play(deck, names, lesson, session.path)
  render()
}
function begin(id, mode, existing) {
  free = false
  if (family)
    deck.main = Object.fromEntries(
      (id === 'blue' ? ['Dragon', 'Sage', 'Roar', 'Veiler'] : ['Puppy', 'Kalantosa']).map((k) => [
        cards[k],
        1,
      ]),
    )
  lesson = existing?.hand
    ? custom(lessons[id], existing.hand)
    : existing?.changed
      ? variant(lessons[id])
      : lessons[id]
  session = db.session = existing || {
    id,
    mode,
    path: [],
    errors: [],
    seed: Math.floor(Math.random() * 120),
    hints: 0,
  }
  playing = mode === 'watch' && !existing?.path.length
  try {
    restore()
  } catch (err) {
    if (!existing?.path?.length) throw err
    session.path = []
    session.rewind = true
    restore()
    modal('This saved line has changed. The opening has been reset.')
  }
  save()
}
function card(z, id, drop) {
  const c = s[z].find((c) => c.id === id)
  if (!c) return
  if (free) return drop ? manual(z, id, drop) : offer(z, c)
  const a = current().find((a) => a.source === z + c.k)
  if (drop) {
    if (a?.moves.split(' ').includes(z + c.k + '>' + drop) && session.mode !== 'watch') attempt(a, id)
    else if (main.querySelector('#notice'))
      main.querySelector('#notice').textContent =
        'That move isn’t covered at this point. Try a listed action.'
  } else if (a && session.mode !== 'watch') {
    modal(
      image(c.k) +
        '<h2>' +
        esc(name(c.k)) +
        '</h2>' +
        button('pick:' + step.actions.indexOf(a) + ':' + id, a.label, 'primary') +
        button('inspect:' + c.k, 'Read effects'),
    )
  } else inspect(c.k)
}
function menu(id) {
  const l = lessons[id]
  modal(
    cue(l.id === 'gold' ? 'Experimental • table verification pending' : l.group) +
      '<h2>' +
      l.title +
      '</h2><p>' +
      l.goal +
      '</p>' +
      Object.entries(modes)
        .map(([k, v]) => link('play/' + id + '/' + k, v + ' →', 'option'))
        .join(''),
  )
}
const order = [
  'chain',
  'liger',
  'tiger',
  'fraktall',
  'mask',
  'burial',
  'tenki',
  'double',
  'bird',
  'link',
  'ash',
  'imperm',
  'veiler',
  'droll',
  'crow',
  'nib',
  'damage',
  'heavy',
  'trickstar',
  'defend',
  'restart',
  'side',
]
const groups = ['First moves', 'Full turns', 'Challenges']
const navigation = {
  today: 'Today',
  practice: 'Practice',
  challenges: 'Challenges',
  deck: 'My deck',
  progress: 'Progress',
}
const stage = (id) => levels[db.stats[id]?.level || 0]
function list(keys) {
  return (
    '<div class="grid">' +
    keys
      .map((id) => {
        const l = lessons[id]
        return button(
          'menu:' + id,
          image(l.face) +
            '<div>' +
            cue(stage(id)) +
            '<strong>' +
            l.title +
            '</strong><p>' +
            l.goal +
            '</p></div>',
          'lesson',
        )
      })
      .join('') +
    '</div>'
  )
}
function hub(html, section) {
  main.innerHTML = `<div class="page"><header class="line">${link('today', '<span>☾</span> Duel Practice', 'brand')}<a class="first" href="/learn/">❀ First duel</a><a href="/blue-eyes/">Blue-Eyes ↗</a></header>${html}
 <nav>${Object.entries(navigation)
   .map(([k, t]) => link(k, t, section === k ? 'active' : ''))
   .join('')}</nav></div>`
}
function todayView() {
  const id = recommend(db.stats, order)
  const l = lessons[id],
    stat = db.stats[id]
  const idle = db.last != null && day() - db.last >= 7
  const active =
    db.session && !db.session.finished && db.session.path.length && lessons[db.session.id]
      ? db.session
      : null
  const mode = !stat || stat.level === 1 ? 'guide' : 'solo'
  const goal = active ? lessons[active.id] : idle ? lessons.chain : l
  const url = active
    ? 'play/' + active.id + '/' + active.mode
    : idle
      ? 'play/chain/guide'
      : 'play/' + id + '/' + mode
  const done = order.filter((k) => db.stats[k]?.level >= 3).length
  const missed = order.find((k) => db.stats[k]?.first)
  const completed = db.daily?.day === day() ? db.daily.items : []
  const tasks = [
    [
      'recall',
      'Five cards from memory',
      'Recognize artwork and recall the effect.',
      link('recall', 'Start →'),
    ],
    [
      'board',
      missed ? 'Review ' + lessons[missed].title : l.title,
      missed ? 'Replay your first missed decision.' : l.goal,
      missed ? button('retry:' + missed, 'Review →') : link('play/' + id + '/' + mode, 'Play →'),
    ],
    [
      'change',
      'Try a different hand',
      'Use the same opening with different cards.',
      button('vary:' + id, 'Deal →'),
    ],
    [
      'paper',
      'Take it to the table',
      'Lay out the hand and play it without hints.',
      button('paper:' + id, 'Set up →'),
    ],
  ]
  return `<section class="hero"><div class="art">${image(goal.face === 'Hound' ? 'Gold' : 'Hound') + image(goal.face === 'Liger' ? 'Dancer' : 'Liger') + image(goal.face)}</div>
 ${cue(idle ? 'Welcome back • warm-up' : 'Lunalight • TCG')}
 <h1>${goal.title}</h1><p>${goal.goal}</p>
 <div class="launch">${link(url, active ? 'Resume · ' + (active.path.length + 1) + ' →' : idle ? 'Warm up →' : mode === 'guide' ? 'Play along →' : 'Try alone →', 'primary')}${button('preview:' + goal.id, '▷ Watch')}</div></section>
 ${db.paused ? button('restoreSession', 'Continue ' + esc(lessons[db.paused.id].title) + ' · move ' + (db.paused.path.length + 1), 'option') : ''}
 <div class="line heading"><h2>Today’s practice</h2><p>${tasks.filter(([k]) => completed.includes(k)).length} / 4</p></div>
 <section class="tasks">${tasks.map(([k, t, p, cta], i) => `<div class="line task"><b>${completed.includes(k) ? '✓' : String(i + 1).padStart(2, '0')}</b><div><strong>${t}</strong><p>${p}</p></div>${cta}</div>`).join('')}</section>
 <div class="line heading"><h2>Independent runs</h2>${link('progress', done + ' / ' + order.length + ' →')}</div>
 <div class="track"><div style="width:${(100 * done) / order.length}%"></div></div>
 <p>Two clean days and a different hand earn Adaptable. Watching and hints are tracked separately.</p>
 <div class="heading"><a href="/study.html">Original workbook &amp; notes ↗</a></div>`
}
function daily(k) {
  if (db.daily?.day !== day()) db.daily = { day: day(), items: [] }
  if (!db.daily.items.includes(k)) db.daily.items.push(k)
  db.last = day()
  save()
}
function progress() {
  const due = order.filter((k) => db.stats[k]?.due <= day())
  return (
    saved() +
    cue('Saved on this device') +
    '<h1>Progress</h1><p>' +
    due.length +
    ' due for review. Repeat a clean solo run on another day, then change the hand.</p>' +
    order
      .map((id) => {
        const r = db.stats[id]
        return (
          '<div class="task line"><div><strong>' +
          lessons[id].title +
          '</strong><p>' +
          stage(id) +
          ' · ' +
          (r?.runs || 0) +
          ' runs' +
          (r
            ? ' · ' +
              r.misses +
              ' misses · ' +
              (r.due <= day() ? 'Due now' : 'Review in ' + (r.due - day()) + 'd')
            : '') +
          '</p></div>' +
          button((r?.first ? 'retry:' : 'menu:') + id, r?.first ? 'Retry' : 'Play') +
          '</div>'
        )
      })
      .join('')
  )
}
function paper(id) {
  const l = lessons[id]
  modal(
    cue('Physical practice • ' + l.title) +
      '<h2>Set up your table</h2>' +
      Object.entries(l.setup)
        .filter(([k]) => zones[k])
        .map(([k, v]) => '<p><b>' + zones[k] + '</b> · ' + v.split(' ').map(name).join(', ') + '</p>')
        .join('') +
      '<aside>' +
      l.goal +
      ' Say the next move and why. Try it without help, then check the demonstration.</aside>' +
      button('paperDone', 'I practiced this', 'primary') +
      link('play/' + id + '/watch', 'Compare the line', 'option'),
  )
}
let round
function recall() {
  const bank = course.cardSprint.questions
  const subset = Object.keys(names)
    .map((n) => ({ n, weight: (db.memory?.[n]?.due ?? -1) + Math.random() }))
    .sort((a, b) => a.weight - b.weight)
    .slice(0, 5)
  round = {
    i: 0,
    right: 0,
    cards: subset.map(({ n }) =>
      bank.find((q) => q.card === n && q.kind === (db.memory?.[n]?.level % 2 ? 'rule' : 'job')),
    ),
  }
  showRecall()
}
function showRecall() {
  const q = round.cards[round.i]
  if (!q) {
    if (!round.single) daily('recall')
    return hub(
      '<h1>' +
        round.right +
        ' of ' +
        round.cards.length +
        '</h1><p>Missed cards return sooner. Revisit the artwork and say the effect aloud.</p>' +
        link('today', 'Back to today →', 'option'),
      'today',
    )
  }
  hub(
    `<article class="flash">${cue('Artwork recall • ' + (round.i + 1) + ' / ' + round.cards.length)}<div class="crop">${image(names[q.card])}</div><h2>Name it and recall its job.</h2>${button('reveal', 'Check my answer', 'primary')}</article>`,
    'today',
  )
}
function reveal() {
  const q = round.cards[round.i]
  main.querySelector('.flash').innerHTML =
    cue(q.card) +
    '<h2>' +
    esc(q.prompt) +
    '</h2>' +
    q.options
      .map((t, i) => ({ t, i, r: Math.random() }))
      .sort((a, b) => a.r - b.r)
      .map(({ t, i }) => button('answer:' + i, esc(t), 'option'))
      .join('')
}
function answer(i) {
  const q = round.cards[round.i++],
    ok = i === q.answer
  if (ok) round.right++
  db.memory ??= {}
  const level = ok ? (db.memory[q.card]?.level || 0) + 1 : 0
  db.memory[q.card] = { level, due: day() + [0, 1, 3, 7][Math.min(3, level)] }
  save()
  main.querySelector('.flash').innerHTML =
    cue(ok ? 'Correct' : 'Review this card') +
    '<h2>' +
    esc(q.options[q.answer]) +
    '</h2><p>' +
    esc(q.explain) +
    '</p>' +
    button('continue', 'Next →', 'primary')
}
function deckPage() {
  return (
    cue('40 main · 15 extra · 15 side') +
    '<h1>My deck</h1><input type="search" id="find" placeholder="Find a card…" aria-label="Search your deck"><div class="heading line">' +
    link('recall', 'Artwork practice') +
    '<a href="/lunalight/dueling-nexus.ydk">Download YDK ↓</a></div>' +
    Object.entries({ main: 'Main', extra: 'Extra', side: 'Side' })
      .map(
        ([section, title]) =>
          '<h2>' +
          title +
          '</h2><div class="shelf">' +
          Object.entries(deck[section])
            .map(([n, count]) =>
              button('guidecard:' + names[n], image(names[n]) + count + ' × ' + esc(n)),
            )
            .join('') +
          '</div>',
      )
      .join('')
  )
}
function page(view) {
  if (view === 'recall') return recall()
  if (view === 'deck') {
    hub(deckPage(), view)
    document.querySelector('#find').oninput = (e) =>
      main
        .querySelectorAll('.shelf button')
        .forEach((b) => (b.hidden = !b.textContent.toLowerCase().includes(e.target.value.toLowerCase())))
    return
  }
  if (view === 'progress') return hub(progress(), view)
  if (['practice', 'challenges'].includes(view)) {
    const challenge = view === 'challenges'
    return hub(
      cue(challenge ? 'Respond and recover' : 'Watch • Guided • Assisted • Independent') +
        '<h1>' +
        navigation[view] +
        '</h1>' +
        (challenge
          ? '<p>Scripted opponents. Unlisted routes are outside the exercise. Trickstar is a reconstruction.</p>'
          : '<p>Choose a drill and mode. Some effects resolve together where there are no responses.</p>') +
        (challenge ? '' : practiceBar()) +
        groups
          .filter((g) => challenge === (g === 'Challenges'))
          .map(
            (g) =>
              '<h2 class="heading">' + g + '</h2>' + list(order.filter((k) => lessons[k].group === g)),
          )
          .join('') +
        '<a class="option" href="/study.html#lines">Written combo reference ↗</a>',
      view,
    )
  }
  hub(todayView(), 'today')
}
function launch(id, mode, opts = {}) {
  pause()
  dialog.close()
  history.pushState(null, '', '#play/' + id + '/' + mode)
  begin(id, mode, {
    id,
    mode,
    path: [],
    errors: [],
    seed: Math.floor(Math.random() * 120),
    hints: 0,
    ...opts,
  })
  window.scrollTo(0, 0)
}
function route() {
  free = false
  window.speechSynthesis?.cancel()
  pause()
  dialog.close()
  const [view, id, mode] = location.hash.slice(1).split('/')
  if (family && !['blue', 'puppy'].includes(id)) {
    location.replace('/learn/')
    return
  }
  if (!family && ['blue', 'puppy'].includes(id)) {
    location.replace('/family/' + location.hash)
    return
  }
  if (view === 'table') return table()
  if (['lines', 'library', 'home', 'stage', 'card'].includes(view) || (view === 'play' && !mode)) {
    location.replace('/study.html' + location.hash)
    return
  }
  if (view === 'play' && Object.hasOwn(lessons, id) && Object.hasOwn(modes, mode)) {
    const active = db.session
    begin(id, mode, active?.id === id && active.mode === mode && !active.finished ? active : null)
  } else page(view)
  window.scrollTo(0, 0)
}
function command(cmd) {
  const [op, a, b, c] = cmd.split(':')
  if (op === 'paper') return paper(a)
  if (op === 'paperDone') {
    daily('paper')
    dialog.close()
    return page('today')
  }
  if (op === 'retry') {
    const m = db.stats[a].first
    return launch(a, 'assist', {
      path: structuredClone(m.path),
      changed: m.changed,
      hand: m.hand,
      rewind: true,
    })
  }
  if (op === 'preview') {
    const currentRun = db.session
    if (currentRun && currentRun.id === a && !currentRun.finished && currentRun.mode !== 'watch')
      db.paused = structuredClone(currentRun)
    return launch(
      a,
      'watch',
      currentRun?.id === a ? { hand: currentRun.hand, changed: currentRun.changed } : {},
    )
  }
  if (op === 'restoreSession') {
    const r = db.paused
    delete db.paused
    return launch(r.id, r.mode, r)
  }
  if (op === 'vary') return launch(a, 'solo', { changed: true })
  if (op === 'reveal') return reveal()
  if (op === 'answer') return answer(+a)
  if (op === 'continue') return showRecall()
  if (op === 'guidecard') {
    inspect(a)
    dialog.insertAdjacentHTML('beforeend', button('single:' + a, 'Practice this card', 'primary'))
    return
  }
  if (op === 'single') {
    dialog.close()
    const n = name(a)
    round = {
      i: 0,
      right: 0,
      cards: course.cardSprint.questions.filter((q) => q.card === n),
      single: true,
    }
    return showRecall()
  }
  if (op === 'close') return dialog.close()
  if (op === 'inspect') return inspect(a)
  if (op === 'menu') return menu(a)
  if (op === 'pile') return pile(a)
  if (op === 'card') return card(a, +b)
  if (op === 'map') return showComboMap()
  if (op === 'continueCombo' && !step && canContinue()) {
    return launch('liger', 'guide', {
      path: structuredClone(session.path),
      changed: session.changed,
      hand: session.hand,
    })
  }
  if (op === 'why') {
    session.hints++
    save()
    return modal('<h2>' + step.prompt + '</h2><p>' + step.why + '</p>')
  }
  if (op === 'hint') {
    session.hint = true
    session.hints++
    save()
    return render()
  }
  if (op === 'resolve') {
    if (a === s.chain.at(-1).k) return attempt(current()[0])
    return advance({ label: 'Resolve ' + a, error: 'Resolve the last link first, then work backwards.' })
  }
  if (op === 'select') {
    const opts = ['h', 'm', 's', 'g', 'u'].flatMap((z) => s[z].map((c) => ({ z, ...c })))
    modal(
      '<h2>Which card next?</h2><div class="collection">' +
        opts
          .map((c) =>
            button(
              'try:' + c.z + ':' + c.id,
              image(c.k) + name(c.k) + '<small>' + zones[c.z] + '</small>',
            ),
          )
          .join('') +
        '</div>',
    )
    return
  }
  if (op === 'try') {
    const c = s[a].find((c) => c.id === +b)
    dialog.close()
    if (current()[0].source === a + c.k) return attempt(current()[0], +b)
    return advance({ label: name(c.k), error: 'Outside this route. ' + step.why })
  }
  if (op === 'pick') {
    dialog.close()
    if (session.mode === 'watch') {
      pause()
      return nextFrame()
    }
    return attempt(step.actions[+a], +b || undefined)
  }
  if (op === 'toggle') {
    playing = !playing
    return render()
  }
  if (op === 'speed') {
    db.speed = { 1: 2, 2: 0.5, 0.5: 1 }[db.speed || 1]
    save()
    return render()
  }
  if (op === 'undo') {
    pause()
    session.rewind = true
    session.path.pop()
    session.hint = false
    save()
    return restore()
  }
  if (op === 'restart' || op === 'mode') {
    pause()
    const m = a || session.mode
    history.replaceState(null, '', '#play/' + lesson.id + '/' + m)
    return begin(lesson.id, m, {
      id: lesson.id,
      mode: m,
      path: [],
      errors: [],
      hints: 0,
      changed: session.changed,
      hand: session.hand,
      seed: session.seed,
    })
  }
  if (op === 'state' || op === 'replay')
    return modal(
      (family ? '' : button('bookmark', 'Save position')) +
        '<h2>' +
        (op === 'state' ? 'Effects used' : 'Replay') +
        '</h2>' +
        (op === 'state'
          ? (s.used.map(esc).join('<br>') || 'No recorded uses.') +
            '<p>' +
            esc(s.flags.join(' · ')) +
            '</p>' +
            (s.lock
              ? '<aside>Hound summoned ' +
                esc(name(s.m.find((c) => c.id === s.lock).k)) +
                '. Only Lunalights from Extra while you control this monster face-up.</aside>'
              : '') +
            (s.chain.length
              ? '<h2>Chain</h2>' +
                s.chain
                  .map((l, i) => '<p>' + (i + 1) + ' · ' + esc(l.text) + '</p>')
                  .reverse()
                  .join('')
              : '')
          : s.log.map((l, i) => button('jump:' + i, i + 1 + ' · ' + esc(l))).join('') ||
            'No moves yet.'),
    )
  if (op === 'jump') {
    dialog.close()
    session.rewind = true
    session.path.length = +a
    save()
    return restore()
  }
  if (op === 'settings')
    return modal(
      '<h2>Board settings</h2>' +
        ('speechSynthesis' in window
          ? button('voice', db.voice ? 'Mute coach' : 'Read prompts aloud')
          : '') +
        button('reduce', db.reduce ? 'Enable motion' : 'Reduce motion') +
        button('large', db.large ? 'Standard text' : 'Larger text') +
        button('menu:' + lesson.id, 'Switch practice mode'),
    )
  if (op === 'reduce' || op === 'large') {
    db[op] = !db[op]
    save()
    dialog.close()
    size()
    return
  }
  return more(op, a, b, c)
}
function size() {
  document.body.classList.toggle('large', !!db.large)
}
let drag,
  skip = 0
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('[data-id]')
  if (el) drag = { el, x: e.clientX, y: e.clientY }
})
document.addEventListener('pointermove', (e) => {
  if (!drag) return
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y
  if (Math.hypot(dx, dy) > 10) {
    drag.el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'
    drag.el.classList.add('moving')
  }
})
document.addEventListener('pointerup', (e) => {
  if (drag?.el.classList.contains('moving')) {
    const el = drag.el,
      zone = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop]')?.dataset.drop
    el.style.transform = ''
    el.classList.remove('moving')
    skip = Date.now() + 220
    if (zone && (step || free)) card(el.dataset.zone, +el.dataset.id, zone)
  }
  drag = null
})
document.addEventListener('pointercancel', () => {
  if (drag) {
    drag.el.style.transform = ''
    drag.el.classList.remove('moving')
    drag = null
  }
})
document.addEventListener('click', (e) => {
  if (Date.now() < skip) return
  const cmd = e.target.closest('[data-cmd]')?.dataset.cmd
  if (cmd) command(cmd)
  if (e.target.closest('a')) {
    const hash = e.target.closest('a').hash
    if (hash && hash === location.hash && dialog.open) {
      e.preventDefault()
      const [, id, m] = hash.slice(1).split('/')
      if (id && m) launch(id, m)
    }
    dialog.close()
  }
})
window.onhashchange = route
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
size()
route()
