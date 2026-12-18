import { units, stops, nextStop, credit, exercise, streak } from './stars.js'
import { resetProgress } from './reset.js'
import { newMatch, question, playMatch } from './match.js'
import { chapters, explanation, prediction } from './course.js'
import { coachedHand, deal, boardAt, custom, supported, variant } from './sandbox.js'
import { recallQueue, day, levels, recommend, record } from './progress.js'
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
const kits = {
  blue: ['Dragon', 'Sage', 'Roar', 'Veiler'],
  puppy: ['Puppy', 'Kalantosa'],
  sage: ['Sage', 'Veiler'],
  trap: ['Light', 'Dragon'],
}
const family = location.pathname.startsWith('/family/')
if (family) {
  document.title = 'First duel · Practice board'
  document.body.classList.add('garden')
  const animals = await (await fetch('/learn/melffy.json')).json()
  const blue = await (await fetch('/blue-eyes/passcodes.json')).json()
  Object.assign(ids, blue, Object.fromEntries(animals.map((c) => [c.name, c.id])))
  Object.assign(cards, {
    Light: 'True Light',
    Puppy: 'Melffy Puppy',
    Kalantosa: 'Kalantosa, Mystical Beast of the Forest',
    Dragon: 'Blue-Eyes White Dragon',
    Roar: 'Roar of the Blue-Eyed Dragons',
    Sage: 'Sage with Eyes of Blue',
  })
  for (const c of animals)
    course.cardGuides[c.name] = {
      job: c.job,
      effects: [],
      caution: 'Practice with a face-up hand.',
    }
  for (const k of ['Dragon', 'Sage', 'Roar', 'Light'])
    course.cardGuides[cards[k]] = {
      job: {
        Light: 'Continuous Trap · summon Blue-Eyes from hand or Graveyard.',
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
  if (!family) resetProgress(localStorage)
} catch {}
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
const modes = {
  watch: 'Watch',
  guide: 'Guided',
  predict: 'Predict',
  assist: 'Assisted',
  solo: 'Independent',
}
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
  k === 'Visitor'
    ? '<span class="animal"><b>★</b>Visitor</span>'
    : ids[name(k)]
      ? '<img draggable="false" src="/shared/cards/' +
        ids[name(k)] +
        '.jpg" alt="' +
        esc(name(k)) +
        '">'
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
    button('surpriseHand', 'Coached hand', 'primary') +
    button('deal', 'Shuffle & draw five') +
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
  const hand = start.h.map((c) => c.k)
  const fallback = [
    [
      'Imperm',
      'Set Imperm before passing if you want to use it on their turn. Keep its column in mind.',
    ],
    ['Ash', 'Keep Ash for a qualifying effect. Ask what their effect does before responding.'],
    ['Nib', 'Track monsters summoned and wait for a legal Main Phase window.'],
    ['Sheep', 'Check whether Polymerization remains in the Deck before discarding Sheep.'],
    ['Chick', 'Chick can pay a send cost. That alone cannot trigger Hound.'],
    [
      'Wolf',
      'Check which materials are on field or in the Graveyard. Wolf cannot fuse cards from hand.',
    ],
    ['Storm', 'If going second, check their field before committing a face-up card.'],
  ].find(([k]) => hand.includes(k))
  modal(
    '<h2>Starting hand</h2><p>Start a coached line with the same five cards. Your table is saved separately.</p>' +
      (available
        .map((id) =>
          button(
            'same:' + id,
            (['liger', 'tenki'].includes(id) ? 'Full line · ' : 'Setup · ') +
              custom(lessons[id], hand).title,
            'option',
          ),
        )
        .join('') ||
        '<p>No complete match in the library. Other plays may exist.</p><aside>' +
          (fallback
            ? fallback[1]
            : 'Locate your available summons and responses. Say what you would keep for next turn before moving anything.') +
          '</aside>' +
          button('close', 'Try it at the table', 'option')) +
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
    return launch(a, 'guide', { hand, changed: true, transfer: ['tenki', 'liger'].includes(a) })
  }
  if (op === 'draw')
    return s.d.length ? manual('d', s.d[0].id, 'h') : modal('No cards left in Deck.')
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
    db.bookmarks.unshift({
      title,
      note,
      ...structuredClone(free ? { game: db.game } : { session }),
    })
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

function asking() {
  return (
    !lesson?.alt &&
    session?.mode === 'predict' &&
    step &&
    !session.predictions?.[s.log.length]?.done &&
    (lesson.flex
      ? prediction('chain', s.log.length - (lesson.id === 'tenki' ? 1 : 0))
      : prediction(lesson.id, s.log.length))
  )
}
function promptPrediction(q) {
  const result = session.predictions?.[s.log.length]
  const opts = [button('forecast:1', esc(q[1])), button('forecast:2', esc(q[2]))]
  if ((session.seed + s.log.length) % 2) opts.reverse()
  return (
    '<div class="coach forecast">' +
    cue('Predict · ' + (s.log.length + 1) + ' / ' + lesson.steps(s).length) +
    '<h2>' +
    esc(q[0]) +
    '</h2>' +
    (result
      ? '<p role="status">' +
        (result.ok ? 'Correct. ' : 'Review this. ') +
        esc(q[3]) +
        '</p>' +
        button('applyForecast', 'Play the move →', 'primary carry')
      : '<div class="options">' + opts.join('') + '</div>') +
    '</div>'
  )
}
const current = () => step?.actions.filter((a) => !a.error) || []
const guided = () =>
  !asking() && (['guide', 'watch', 'predict'].includes(session.mode) || session.hint)
function tile(c, z) {
  const available = current()[0]?.source === z + c.k
  const active = available && guided()
  return `<button data-cmd="card:${z}:${c.id}" data-id="${c.id}" data-zone="${z}" class="piece ${s.defense && c.k === 'Dragon' ? 'defending' : ''} ${active ? 'lit' : ''}" aria-label="${esc(name(c.k))}">${z === 's' && s.set?.includes(c.k) ? '<span class="back">Set</span>' : image(c.k)}${s.defense && c.k === 'Dragon' ? '<em>DEF</em>' : s.lock === c.id ? '<em>' + (s.copy === c.id ? 'Leo · Lock' : 'Lock') + '</em>' : s.muted?.includes(c.id) ? '<em>Negated</em>' : s.copy === c.id ? '<em>Leo</em>' : s.set?.includes(c.k) && z === 's' ? '<em>Set</em>' : ''}</button>`
}
function row(z, size = 5) {
  const list = []
  for (const c of s[z]) list[c.slot ?? list.length] = c
  return (
    '<div class="slots ' +
    z +
    '">' +
    Array.from(
      { length: size },
      (_, i) =>
        `<div data-drop="${z}" class="${!free && z === 'm' && lesson.id === 'link' && s.log.length === 2 && (s.rightLink ? [2, 4] : [0, 2]).includes(i) ? 'pointed' : ''}">${list[i] ? tile(list[i], z) : '<span>' + (z === 's' ? (family ? 'S/T' : i === 0 || i === 4 ? 'Scale' : 'S/T') : z === 'u' ? 'EX' : 'M' + (i + 1)) + '</span>'}</div>`,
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
 <div class="side">${family ? '<div class="rows"><span>Front</span><span>Back</span></div>' : pileBtn('b') + pileBtn('e') + pileBtn('a')}</div>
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
 <div class="side">${(family ? '' : pileBtn('x')) + pileBtn('g') + pileBtn('d')}</div></div>
 <div class="line ribbon">${button('state', family ? 'Effects used' : 'Summons ' + s.count + ' · Uses ' + s.used.filter((x) => x !== 'Normal Summon').length)}<b>${s.lock ? 'Extra · Lunalights only' : s.copy ? 'Chick counts as Leo' : s.flags.at(-1) || 'Hand · ' + s.h.length}</b></div>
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
  if (lesson.id === 'link' && s.log.length === 1)
    return (
      '<div class="options">' +
      button('pick:0', 'Choose zones', guided() ? 'primary' : '') +
      '</div>'
    )
  if (!guided() && s.chain.length > 1 && current()[0]?.pop) {
    return (
      '<div class="options">' +
      s.chain
        .map((l, i) => button('resolve:' + l.k, 'Resolve link ' + (i + 1) + ' · ' + l.k))
        .join('') +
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
  if (asking()) return promptPrediction(asking())
  const watch = session.mode === 'watch'
  const coaching =
    guided() && (session.mode !== 'watch' || !playing) && explanation(lesson, step, s)
  const mapped = coaching && step.stage != null
  const label = session.star
    ? guided()
      ? 'Play along'
      : 'Your move'
    : mapped
      ? ['Set up Chick', 'First Fusion', 'Liger'][step.stage]
      : modes[session.mode]
  return `<div class="coach"><div class="line">${cue(label + ' · ' + (session.star ? s.log.length - starNode().start + 1 + ' / ' + (starNode().end - starNode().start) : s.log.length + 1 + ' / ' + lesson.steps(s).length))}
 ${mapped ? button('map', 'Combo map') : coaching ? button('goal', 'Goal') : ''}
 ${button('why', 'Why?')}${!guided() ? button('hint', 'Hint') : ''}</div>
 <h2>${esc(session.mode === 'solo' && !session.hint && (step.actions.length === 1 || step.actions.every((a) => a.source)) ? lesson.goal : step.prompt)}</h2>
 <p role="status" id="notice">${esc(coaching || s.log.at(-1) || (lesson.id === 'gold' ? 'Experimental route • not independently verified.' : lesson.id === 'trickstar' ? 'Rival has a 4,000 DEF Token and a Normal Summoned Candina.' : 'Tap a card to inspect it or use the controls below.'))}</p>
 ${watch ? '<div class="options">' + button('toggle', playing ? 'Ⅱ Pause' : '▶ Play', 'primary') + button('pick:0', 'Step →') + button('speed', (db.speed || 1) + '×') + '</div>' : choices()}</div>`
}
function render() {
  if (session.star) return starRender()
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
      replay.slot,
    )
  advance(current()[0])
}
function canContinue() {
  return (
    !lesson.alt &&
    lesson.id === 'chain' &&
    session.mode === 'guide' &&
    (!session.changed || session.hand) &&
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
    (lesson.flex
      ? '<p>Still in hand · ' + (s.h.map((c) => esc(name(c.k))).join(', ') || 'None') + '</p>'
      : '') +
    (carry
      ? (session.hand?.includes('Poly')
          ? '<p>Polymerization is already in hand. Use Sheep and Hound as materials and keep Gold on the field.</p>'
          : '<p>Next, use Black Sheep to find Polymerization and fuse Gold and Hound into Perfume Dancer.</p>') +
        button('continueCombo', 'Continue from this board →', 'primary carry')
      : '') +
    '<p>' +
    (session.mode === 'predict'
      ? 'Predictions ' +
        Object.values(session.predictions || {}).filter((r) => r.ok).length +
        '/' +
        Object.keys(session.predictions || {}).length
      : stage(lesson.id)) +
    ' · ' +
    session.errors.length +
    ' misses · ' +
    session.hints +
    ' hints</p>' +
    (session.errors.length && !family && db.stats[lesson.id]?.first
      ? button('retry:' + lesson.id, 'Replay first miss', 'option')
      : '') +
    '<div class="options">' +
    (!family && session.mode === 'solo' && !session.changed
      ? button('vary:' + lesson.id, 'Change the hand')
      : '') +
    (session.mode === 'guide'
      ? button('mode:predict', 'Predict')
      : session.mode === 'predict'
        ? button('mode:assist', 'With hints')
        : '') +
    button('mode:solo', 'Try alone', carry ? '' : 'primary') +
    (family
      ? '<a href="/learn/#table">Play together</a><a href="/learn/">All lessons</a>'
      : link('practice', 'All drills')) +
    '</div></div>'
  )
}
let picks = []
function deviation(label, kind = 'route') {
  session.errors.push({ at: s.log.length, label, kind, expected: current()[0]?.label })
  save()
}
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
      (!action.anyDiscard &&
        picks
          .map((c) => c.z + c.k)
          .sort()
          .join() !== want.sort().join())
    ) {
      if (ready) deviation(picks.map((c) => name(c.k)).join(', '), 'materials')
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
let zoneAction
function zoneQuiz(action, id) {
  const link = lesson.id === 'link' && s.log.length === 1
  const scale = ['hTiger>s', 'hWolf>s'].includes(action.moves)
  if (!link && !scale) return false
  const right = s.u[0]?.slot === 1
  const answers = link
    ? right
      ? [2, 4]
      : [0, 2]
    : [0, 4].filter((i) => !s.s.some((c) => c.slot === i))
  const chosen = []
  const draw = () => {
    modal(
      cue(link ? 'Link arrows' : 'Pendulum Zone') +
        '<h2>' +
        (link
          ? 'Tap the two zones I:P points to.'
          : 'Where can you activate ' + name(action.source.slice(1)) + '?') +
        '</h2>' +
        (link
          ? '<div class="zonequiz"><div style="grid-column:' +
            (right ? 4 : 2) +
            '">' +
            image('IP') +
            '</div></div>'
          : '') +
        '<div class="zonequiz">' +
        Array.from({ length: 5 }, (_, i) =>
          button(
            'slot:' + i,
            link ? 'M' + (i + 1) : s.s.some((c) => c.slot === i) ? 'Full' : 'S' + (i + 1),
            chosen.includes(i) ? 'chosen' : guided() && answers.includes(i) ? 'suggest' : '',
          ),
        ).join('') +
        '</div><p id="zoneMsg" role="status">' +
        (link
          ? 'Read the two red arrows from the Extra Monster Zone.'
          : 'These are your five Spell & Trap Zones.') +
        '</p>',
    )
  }
  zoneAction = (i) => {
    if (!answers.includes(i)) {
      deviation('Zone ' + (i + 1), 'zone')
      save()
      dialog.querySelector('#zoneMsg').textContent = link
        ? 'Follow the two downward diagonals. Try again.'
        : 'Use a vacant zone at either end. The middle three cannot hold a scale.'
      return
    }
    if (link && !chosen.includes(i)) chosen.push(i)
    if (link && chosen.length < 2) return draw()
    dialog.close()
    advance(action, id, [], link ? undefined : i)
  }
  draw()
  return true
}
function attempt(action, id) {
  if (action && !action.error && session.mode !== 'watch' && zoneQuiz(action, id)) return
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
            const isGold =
              ['Hound', 'Sheep'].includes(action.search) && s.chain.at(-1)?.k === 'Gold'
            const illegal =
              isGold &&
              (!name(options[i]).startsWith('Lunalight ') ||
                options[i] === 'Gold' ||
                ['Mask', 'Fusion'].includes(options[i]))
            deviation(name(options[i]), illegal ? 'illegal search' : 'search')
            const tip = dialog.querySelector('#tip')
            tip.textContent =
              name(options[i]) +
              (illegal
                ? ' cannot be searched by Gold. Choose another Lunalight monster. We need '
                : isGold
                  ? ' is legal, but changes this line. We need '
                  : ' is outside this line. We need ') +
              name(action.search) +
              '. ' +
              step.why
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

function advance(action, id, selected = [], slot) {
  if (!action || !step) return
  if (action.error) {
    session.errors.push({ at: s.log.length, label: action.label })
    main.querySelector('#notice').textContent = action.error
    save()
    return
  }
  const old = positions(),
    before = s
  s = runStep(s, action, id, selected, slot)
  if (
    session.mode === 'watch' &&
    !session.replay &&
    !db.autoplay &&
    ((!before.chain.length && s.chain.length) || s.chain.length === 2)
  )
    pause()
  session.path.push({ label: action.label, id, selected, slot })
  session.hint = false
  save()
  render()
  animate(before, s, old)
}
function restore() {
  s = play(deck, names, lesson, session.path, session.carry)
  render()
}
function begin(id, mode, existing) {
  free = false
  db.checkpoints ??= {}
  const prior = db.session
  if (
    prior &&
    !prior.finished &&
    prior.path.length &&
    !prior.review &&
    prior.mode !== 'watch' &&
    prior !== existing
  )
    db.checkpoints[prior.id + '-' + prior.mode] = structuredClone(prior)
  delete db.checkpoints[id + '-' + mode]
  db.last ??= day()
  if (family) deck.main = Object.fromEntries(kits[id].map((k) => [cards[k], 1]))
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
  if (asking() || (session?.star && !step)) return inspect(c.k)
  if (free) return drop ? manual(z, id, drop) : offer(z, c)
  const a = current().find((a) => a.source === z + c.k)
  if (drop) {
    if (a?.moves.split(' ').includes(z + c.k + '>' + drop) && session.mode !== 'watch')
      attempt(a, id)
    else if (main.querySelector('#notice'))
      main.querySelector('#notice').textContent =
        'That move isn’t covered at this point. Try a listed action.'
  } else if (a && guided() && session.mode !== 'watch') {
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
const navigation = { today: 'Train', practice: 'Practice', progress: 'Progress' }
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
  main.innerHTML = `<div class="page"><header class="line">${link('today', '<span>☾</span> Lunalight Academy', 'brand')}<a href="/melffy/">Paris · Melffy ↗</a></header>${html}
 <nav>${Object.entries(navigation)
   .map(([k, t]) => link(k, t, section === k ? 'active' : ''))
   .join('')}</nav></div>`
}
function starNode() {
  return stops.find((n) => n.key === session.star)
}
function prefix(n) {
  const path = structuredClone(db.positions?.[n.key] || [])
  while (path.length < n.start) {
    const board = play(deck, names, lessons[n.id], path)
    const action = lessons[n.id].steps(board)[path.length].actions.find((a) => !a.error)
    path.push({ label: action.label })
  }
  return path
}
function train(chosen) {
  pause()
  dialog.close()
  free = false
  const n = chosen || nextStop(db)
  if (!db.trip) {
    db.trip = {
      transferCheck: (db.days?.[day()] || 0) % 3 === 2 && !db.skills?.[n.key]?.passed,
      variation: !!(db.skills?.[n.key]?.passed && db.skills[n.key].clean),
      star: n.key,
      id: n.id,
      mode: db.skills?.[n.key]?.passed ? 'solo' : 'guide',
      path: prefix(n),
      errors: [],
      hints: 0,
      seed: Math.floor(Math.random() * 1000),
      phase: 'read',
    }
  }
  session = db.trip
  if (n.id === 'defend' && db.ligerBoard && !session.carry) {
    const carry = structuredClone(db.ligerBoard)
    Object.assign(carry, {
      o: ['Normal', 'Special', 'Special', 'Spell'].map((k, i) => ({ k, id: 71 + i })),
      log: [],
      flags: ['Opponent activates a Spell'],
      turn: 'Rival • Main 1',
      count: 0,
      used: [],
    })
    session.carry = carry
  }
  lesson = lessons[session.id]
  save()
  restore()
  window.scrollTo(0, 0)
}
function decide(n) {
  const option = (value, i) =>
    button(
      'decide:' + i,
      value.startsWith('@') ? image(value.slice(1)) + esc(name(value.slice(1))) : esc(value),
    )
  const items = [option(n.right, 0), option(n.wrong, 1)]
  if (session.seed % 2) items.reverse()
  return (
    '<div class="coach decision">' +
    cue((n.variation ? 'Changed scenario · ' : 'Decision · ') + units[n.unit][0]) +
    '<h2>' +
    esc(n.q) +
    '</h2>' +
    (session.answer != null
      ? '<p role="status">' +
        (session.answer ? 'Reconsider that. ' : 'Exactly. ') +
        esc(n.why) +
        '</p>' +
        button(
          'execute',
          session.variation ? 'Back to this board →' : 'Play the position →',
          'primary carry',
        )
      : '<div class="options">' + items.join('') + '</div>') +
    '</div>'
  )
}
function settle(n) {
  if (n.key === 'liger-16') db.ligerBoard = structuredClone(s)
  session.xp = credit(db, n, session)
  const next = stops[stops.indexOf(n) + 1]
  if (next?.id === n.id && !db.skills[next.key]?.passed) {
    db.positions ??= {}
    db.positions[next.key] = structuredClone(session.path)
  }
  session.finished = true
  delete db.trip
  save()
}
function starCoach(n) {
  if (session.phase === 'read') return decide(exercise(n, session.variation))
  if (!step) {
    if (n.id === 'damage' && s.log.length >= 5 && s.opp > 0)
      return (
        '<div class="coach"><h2>400 LP short</h2><p>Two attacks total 7,600. Revisit Hound’s trigger before committing to battle.</p>' +
        button('repairDamage', 'Replay the decision', 'primary carry') +
        '</div>'
      )
    if (session.transferCheck && session.transferAnswer == null) {
      const v = exercise(n, true)
      const label = (x) => (x.startsWith('@') ? name(x.slice(1)) : x)
      const opts = [
        button('transfer:0', esc(label(v.right))),
        button('transfer:1', esc(label(v.wrong))),
      ]
      if (session.seed % 3) opts.reverse()
      return (
        '<div class="coach decision">' +
        cue('Change one condition') +
        '<h2>' +
        esc(v.q) +
        '</h2><div class="options">' +
        opts.join('') +
        '</div></div>'
      )
    }
    if (!session.finished) settle(n)
    const next = nextStop(db)
    return (
      '<div class="coach earned">' +
      cue(
        '+' +
          session.xp +
          ' XP · ' +
          (session.errors.length
            ? 'Corrected'
            : session.hints || session.mode === 'guide'
              ? 'Practised'
              : 'Independent'),
      ) +
      '<h2>' +
      n.title +
      ' ✓</h2><p>' +
      esc(
        session.transferCheck
          ? (session.transferAnswer ? 'Review · ' : 'Correct · ') + exercise(n, true).why
          : n.why,
      ) +
      '</p>' +
      (db.days[day()] === 3 ? link('today', 'Daily goal reached · finish', 'primary carry') : '') +
      (n.key === 'side-1'
        ? link('locals', 'Final assessment · locals warm-up', 'primary carry')
        : button(
            'advanceStar',
            'Next · ' + next.title + ' →',
            db.days[day()] === 3 ? 'option' : 'primary carry',
          )) +
      (n.key === 'imperm-5' ? link('ambush', 'Test a hidden response', 'option') : '') +
      '</div>'
    )
  }
  return coach()
}
function starRender() {
  const n = starNode()
  const done = s.log.length >= n.end || !lesson.steps(s)[s.log.length]
  step = done || session.phase === 'read' ? null : lesson.steps(s)[s.log.length]
  const progress =
    (s.log.length - n.start + (session.phase === 'read' ? 0 : 1)) / (1 + n.end - n.start)
  main.innerHTML = `<div class="board flight"><div class="line toolbar">${link('today', '‹ Train')}<strong>${esc(n.title)}</strong>${button('settings', '⋯')}</div>
 <div class="track"><div style="width:${progress * 100}%"></div></div>${field()}<section class="controls">${starCoach(n)}
 ${step ? '<div class="line foot">' + (s.log.length > n.start ? button('undo', '↶ Back') : button('state', 'Effects used')) + button('resetStar', 'Retry section') + '</div>' : ''}</section></div>`
  save()
  if (step && db.voice && window.speechSynthesis) {
    speechSynthesis.cancel()
    speechSynthesis.speak(new SpeechSynthesisUtterance(main.querySelector('.coach h2').textContent))
  }
}
function starAction(op, a) {
  if (op === 'repeatStar') {
    if (db.trip)
      return modal(
        '<h2>Training in progress</h2>' + link('train', 'Resume your saved decision', 'option'),
      )
    history.pushState(null, '', '#train')
    return train(stops.find((n) => n.key === a))
  }
  if (op === 'advanceStar') return train()
  const n = starNode()
  if (op === 'transfer') {
    session.transferAnswer = +a
    if (+a) deviation(exercise(n, true).wrong, 'changed condition')
    return render()
  }
  if (op === 'decide' && session.answer == null) {
    session.answer = +a
    if (+a) deviation(exercise(n, session.variation).wrong, 'decision')
    return render()
  }
  if (op === 'execute') {
    session.phase = 'play'
    if (session.answer) session.hint = true
    return render()
  }
  if (op === 'repairDamage') {
    delete db.trip
    return train(stops.find((t) => t.key === 'damage-0'))
  }
  if (op === 'resetStar') {
    session.path.length = n.start
    session.rewind = true
    session.hint = false
    return restore()
  }
}

function sky(db, unit) {
  const stars = units.map((_, i) => [12 + i * 34, [52, 31, 43, 13, 36, 55, 27, 41, 14][i]])
  const points = stars.map((p) => p.join(',')).join(' ')
  return `<svg class="sky" viewBox="0 0 296 70" role="img" aria-label="Chapter ${unit + 1} of nine">
 <polyline points="${points}" stroke="#756e99" stroke-width="1.5" fill="none" stroke-dasharray="4 4"/>
 ${stars
   .map(([x, y], i) => {
     const lit = i === unit || stops.some((n) => n.unit === i && db.skills?.[n.key]?.passed)
     return `<g transform="translate(${x} ${y})">${i === unit ? '<circle r="12" fill="#fbd39022" stroke="#ffd398"/>' : ''}<path d="M0 -9 Q1 -1 8 0 Q1 1 0 9 Q-1 1 -8 0 Q-1 -1 0 -9" fill="${lit ? '#ffdb9f' : '#827ea5'}"/></g>`
   })
   .join('')}</svg>`
}
function pulse() {
  return `<div class="pulse"><b>✦ ${db.xp || 0} XP</b><span>${streak(db)} day streak</span><span>Today ${Math.min(3, db.days?.[day()] || 0)} / 3</span></div>`
}
function dashboard() {
  const states = ['New', 'Practised', 'Independent', 'Retained', 'Adaptable']
  const stats = db.skills || {}
  const independent = stops.filter((n) => stats[n.key]?.level >= 2)
  const badges = [
    ['First dance', stats['liger-6']],
    ['Perfume Dancer', stats['liger-10']],
    ['Moonlight Fusion', stats['liger-15']?.level >= 2],
    ['Chain control', stats['liger-6']?.level >= 2],
    ['Read the room', independent.filter((n) => n.unit === 6).length >= 3],
    ['Perfect lethal', stats['damage-2']?.level >= 2],
    ['Back in rhythm', db.coldDone],
    ['Match ready', db.localBest >= 7],
  ]
  return (
    pulse() +
    '<h1>Decision mastery</h1>' +
    sky(db, nextStop(db).unit) +
    '<p>' +
    independent.length +
    ' of ' +
    stops.length +
    ' played independently. Retain a skill on two separate days and solve a changed question to earn Adaptable.</p>' +
    '<div class="medals">' +
    badges
      .map(
        ([label, ok]) =>
          '<span class="' + (ok ? 'won' : '') + '">' + (ok ? '✦ ' : '○ ') + label + '</span>',
      )
      .join('') +
    '</div>' +
    units
      .map(([title], i) => {
        const group = stops.filter((t) => t.unit === i)
        return (
          '<details class="record"><summary>' +
          title +
          ' · ' +
          group.filter((t) => stats[t.key]).length +
          '/' +
          group.length +
          '</summary>' +
          group
            .map((t) => {
              const rec = stats[t.key]
              return (
                '<div class="skillrow"><span>' +
                t.title +
                (rec?.miss
                  ? '<small>Revisit · ' + esc(rec.miss.replace(/^@/, '')) + '</small>'
                  : '') +
                '</span>' +
                (rec ? button('repeatStar:' + t.key, states[rec.level] + ' ↻') : 'New') +
                '</div>'
              )
            })
            .join('') +
          '</details>'
        )
      })
      .join('') +
    '<p class="fine">One missed day is protected. Saved in this browser.</p>' +
    link('records', 'Drill history & saved positions →', 'option')
  )
}

function needsReturn() {
  return (
    !db.trip &&
    (db.cold || (db.trainDay != null && day() - db.trainDay >= 7 && db.coldDone !== day()))
  )
}
const quickSets = {
  cold: ['liger-0', 'liger-6', 'liger-15'],
  locals: [
    'liger-0',
    'liger-2',
    'liger-4',
    'liger-10',
    'liger-16',
    'ash-5',
    'damage-0',
    'trickstar-0',
    'side-0',
  ],
  ambush: ['ash-0', 'ash-5', 'ash-10'],
}
function quick(mode) {
  free = false
  pause()
  db[mode] ??= {
    at: 0,
    miss: [],
    seed: Math.floor(Math.random() * 100),
    rival: Math.random() < 0.5 ? 'ash' : 'imperm',
  }
  const r = db[mode]
  let keys = quickSets[mode]
  if (mode === 'ambush' && r.rival === 'imperm') keys = ['imperm-0', 'imperm-5']
  const key = keys[r.at]
  const n = stops.find((n) => n.key === key)
  const title = {
    cold: 'Back after a break',
    locals: 'Locals warm-up',
    ambush: 'Unknown response',
  }[mode]
  const toolbar =
    '<div class="line toolbar">' +
    link('today', '‹ Train') +
    '<strong>' +
    title +
    '</strong>' +
    cue(r.at + 1 + ' / ' + keys.length) +
    '</div>'
  if (!n) {
    const correct = keys.length - r.miss.length
    if (mode === 'cold') db.coldDone = day()
    if (mode === 'locals') db.localBest = Math.max(db.localBest || 0, correct)
    if (r.miss.length) db.priority = r.miss[0]
    delete db[mode]
    save()
    const focus = nextStop(db)
    hub(
      cue(title) +
        '<h1>' +
        correct +
        ' / ' +
        keys.length +
        ' first tries</h1><p>' +
        (r.miss.length
          ? 'Revisit ' + stops.find((t) => t.key === r.miss[0]).title + '.'
          : 'Every decision was correct.') +
        '</p>' +
        link('train', 'Continue · ' + focus.title + ' →', 'primary carry') +
        (mode === 'locals'
          ? '<h2 class="heading">Now with your cards</h2><aside>Lay out Gold, Hound, Slayer, Ash and Imperm. Announce the discard and both triggers. Play to Liger without help, then point to the two cards paying for Hound. Shuffle and explain a plan for five real hands.</aside>' +
            link('play/liger/solo', 'Run the complete turn', 'option') +
            link('match', 'Best of three · decision quiz', 'option')
          : '') +
        (mode === 'ambush'
          ? link('play/' + r.rival + '/solo', 'Play the whole response →', 'option')
          : ''),
      'practice',
    )
    return
  }
  session = { mode: 'assist', path: [], errors: [], hints: 0 }
  lesson = lessons[n.id]
  step = null
  const at = mode === 'ambush' && r.at === 0 ? (r.reveal ? 3 : 2) : n.start
  const path = prefix({ ...n, start: at, key: 'demo' })
  s = play(deck, names, lesson, path)
  const hide = mode === 'ambush' && r.at === 0 && !r.reveal
  let content
  if (hide)
    content =
      '<h2>Gold’s search is link 1.</h2><p>Pause and ask for a response. Keep the Deck closed.</p>' +
      button('unmask:' + mode, 'Any response?', 'primary carry')
  else {
    const option = (v, i) =>
      button(
        'quickPick:' + mode + ':' + i,
        v.startsWith('@') ? image(v.slice(1)) + esc(name(v.slice(1))) : esc(v),
      )
    const choices = [option(n.right, 0), option(n.wrong, 1)]
    if ((r.seed + r.at) % 2) choices.reverse()
    const after = r.answer != null
    content =
      cue(
        n.id === 'trickstar'
          ? 'Reconstructed board · Token 4,000 DEF'
          : mode === 'ambush'
            ? lessons[n.id].title
            : 'Decide without hints',
      ) +
      '<h2>' +
      esc(n.q) +
      '</h2>' +
      (after
        ? '<p role="status">' +
          (r.answer ? 'Review · ' : 'Correct · ') +
          esc(n.why) +
          '</p>' +
          button('quickNext:' + mode, 'Continue →', 'primary carry')
        : '<div class="options">' + choices.join('') + '</div>')
  }
  main.innerHTML =
    '<div class="board flight">' +
    toolbar +
    field() +
    '<section class="controls"><div class="coach decision">' +
    content +
    '</div></section></div>'
  save()
  window.scrollTo(0, 0)
}
function quickAction(op, mode, i) {
  const r = db[mode]
  if (!r) return
  if (op === 'unmask') r.reveal = true
  else if (op === 'quickNext') {
    if (r.answer == null) return
    r.at++
    delete r.answer
  } else if (r.answer == null) {
    r.answer = +i
    if (r.answer)
      r.miss.push(
        quickSets[mode][r.at].replace(/^ash-/, mode === 'ambush' ? r.rival + '-' : 'ash-'),
      )
  }
  quick(mode)
}

function academy() {
  const n = nextStop(db) || { title: 'Read the hand', unit: 0 }
  const [unit, face, goal] = units[n.unit]
  const active =
    db.session?.path?.length && !db.session.finished && !db.session.star && !db.trip
      ? db.session
      : null
  const cold = !active && needsReturn()
  const heading = cold ? 'Find your rhythm' : active ? lessons[active.id].title : n.title
  const cta = cold ? 'cold' : active ? 'play/' + active.id + '/' + active.mode : 'train'
  return `${pulse()}<section class="hero night"><div class="art">${image('Hound') + image('Liger') + image(face)}</div>
 ${cue('Chapter ' + (n.unit + 1) + ' · ' + unit)}<h1>${esc(heading)}</h1><p>${cold ? 'Three decisions. Pick up where your memory needs a refresh.' : active ? lessons[active.id].goal : goal}</p>
 ${link(cta, cold ? 'Check my recall →' : active || db.trip ? 'Resume →' : db.skills?.[n.key] ? 'Refresh →' : db.rounds ? 'Continue →' : 'Start training →', 'primary carry')}</section>
 <section class="starpath"><div class="line"><h2>Your constellation</h2>${link('journey', 'View path →')}</div>${sky(db, n.unit)}
 ${stops
   .filter((t) => t.unit === n.unit)
   .map(
     (t) =>
       `<div class="trackrow ${t.key === n.key ? 'now' : ''}"><b>${db.skills?.[t.key]?.passed ? '✓' : t.key === n.key ? '✦' : '○'}</b>${t.title}</div>`,
   )
   .join('')}</section>
 ${Object.values(db.checkpoints || {})
   .filter((r) => !r.star && r.path.length)
   .map((r) =>
     link(
       'play/' + r.id + '/' + r.mode,
       'Resume ' + lessons[r.id].title + ' · move ' + (r.path.length + 1),
       'option',
     ),
   )
   .join('')}
 ${db.paused ? button('restoreSession', 'Resume saved drill', 'option') : ''}
 ${link('practice', 'More practice', 'option')}`
}
function journey() {
  const next = nextStop(db)
  return (
    cue('Lunalight Academy') +
    '<h1>Your constellation</h1>' +
    sky(db, next?.unit || 0) +
    units
      .map(
        ([title, k, g], i) =>
          `<section class="chapter"><div class="line">${image(k)}<div>${cue('Chapter ' + (i + 1))}<h2>${title}</h2><p>${g}</p></div></div>
 ${stops
   .filter((x) => x.unit === i)
   .map((x) =>
     x.key === next?.key
       ? link('train', 'Continue · ' + x.title, 'primary carry')
       : db.skills?.[x.key]?.passed
         ? button('repeatStar:' + x.key, '✓ ' + x.title, 'option')
         : '<p>○ ' + x.title + '</p>',
   )
   .join('')}</section>`,
      )
      .join('')
  )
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
  const mode =
    !stat || stat.level === 1 ? 'guide' : stat.level === 2 && !stat.questions ? 'predict' : 'solo'
  const goal = active ? lessons[active.id] : idle ? lessons.chain : l
  const url = active
    ? 'play/' + active.id + '/' + active.mode
    : idle
      ? 'play/chain/guide'
      : 'play/' + id + '/' + mode
  const done = order.filter((k) => db.stats[k]?.level >= 3).length
  const missed = order.find((k) => db.stats[k]?.first)
  const nextSkill = order.find((k) => !db.stats[k] && k !== id && k !== active?.id)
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
      'Try a changed setup or a new decision.',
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
 <div class="launch">${link(url, active ? 'Resume · ' + (active.path.length + 1) + ' →' : idle ? 'Warm up →' : mode === 'guide' ? 'Play along →' : mode === 'predict' ? 'Predict →' : 'Try alone →', 'primary')}${button('preview:' + goal.id, '▷ Watch')}</div></section>
 <div class="shortcuts">${button('warm', idle ? 'Start a warm-up' : 'Back after a break?')}${nextSkill && Object.keys(db.stats).length ? button('menu:' + nextSkill, 'Next skill · ' + lessons[nextSkill].title) : ''}</div>
 ${Object.values(db.checkpoints || {})
   .filter((r) => lessons[r.id] && r.path.length && r.id !== db.paused?.id)
   .map((r) =>
     link(
       'play/' + r.id + '/' + r.mode,
       'Resume ' + lessons[r.id].title + ' · ' + modes[r.mode] + ' · move ' + (r.path.length + 1),
       'option',
     ),
   )
   .join('')}
 ${db.paused ? button('restoreSession', 'Continue ' + esc(lessons[db.paused.id].title) + ' · move ' + (db.paused.path.length + 1), 'option') : ''}
 <a class="pathentry" href="#path">Learning path <span>7 chapters →</span></a>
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
function skills() {
  return (
    '<h2>Skills</h2><p>Clean solo runs out of independent attempts since this update. Predictions count first answers.</p>' +
    chapters
      .map(([title, k, goal, ids], i) => {
        const sum = (key) => ids.reduce((n, id) => n + (db.stats[id]?.[key] || 0), 0)
        const n = i
          ? sum('unassisted')
          : Object.values(db.memory || {}).filter((m) => m.level > 0).length
        const total = i ? sum('solo') : Object.keys(names).length
        const questions = sum('questions')
        return (
          '<div class="skill"><div class="line"><strong>' +
          title +
          '</strong>' +
          cue(total ? n + ' / ' + total : 'New') +
          '</div><progress value="' +
          n +
          '" max="' +
          (total || 1) +
          '"></progress><p>' +
          (i
            ? questions
              ? sum('correct') + ' / ' + questions + ' predictions correct'
              : 'No predictions yet'
            : 'Cards recalled') +
          '</p></div>'
        )
      })
      .join('')
  )
}
function progress() {
  const due = order.filter((k) => db.stats[k]?.due <= day())
  return (
    cue('Saved on this device') +
    '<h1>Progress</h1>' +
    skills() +
    saved() +
    (db.results?.length
      ? '<h2>Recent matches</h2>' +
        db.results
          .slice(0, 3)
          .map(
            (r) =>
              '<p>' +
              r.wins +
              ' – ' +
              r.losses +
              ' · ' +
              (r.misses.length
                ? r.misses.map((id) => lessons[id].title).join(', ')
                : 'Clean match') +
              '</p>',
          )
          .join('')
      : '') +
    '<h2>Review schedule</h2><p>' +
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
        .map(
          ([k, v]) => '<p><b>' + zones[k] + '</b> · ' + v.split(' ').map(name).join(', ') + '</p>',
        )
        .join('') +
      '<aside>' +
      l.goal +
      ' Say the next move and why. Try it without help, then check the demonstration.</aside>' +
      button('paperDone', 'I practiced this', 'primary') +
      link('play/' + id + '/watch', 'Compare the line', 'option'),
  )
}
let round
function recall(warm = false) {
  const bank = course.cardSprint.questions
  const focus = lessons[recommend(db.stats, order)]
  const core = ['Gold', 'Hound', 'Sheep', 'Chick', 'Poly']
  const priority = (
    warm ? core : [focus.face, ...(focus.setup.h || '').split(' ').slice(0, 2), ...core]
  ).map(name)
  const subset = warm ? core.map(name) : recallQueue(Object.keys(names), db.memory || {}, priority)
  round = {
    i: 0,
    right: 0,
    warm,
    cards: subset.map((n) =>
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
        (round.warm ? link('play/chain/guide', 'Rehearse the opening', 'option') : '') +
        link('today', 'Back to today →', 'option'),
      'today',
    )
  }
  hub(
    `<article class="flash">${cue('Artwork recall • ' + (round.i + 1) + ' / ' + round.cards.length)}<div class="crop">${image(names[q.card])}</div><h2>Name it and recall its job.</h2>${button('reveal', 'I named it', 'primary') + button('forgot', 'Show the name', 'option')}</article>`,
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
  if (ok && !round.forgot) round.right++
  db.memory ??= {}
  const level = ok && !round.forgot ? (db.memory[q.card]?.level || 0) + 1 : 0
  db.memory[q.card] = { level, due: day() + [0, 1, 3, 7][Math.min(3, level)] }
  save()
  main.querySelector('.flash').innerHTML =
    cue(
      round.forgot && ok ? 'Effect correct · review the name' : ok ? 'Correct' : 'Review this card',
    ) +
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
function pathPage() {
  const nextChapter = db.memory
    ? chapters.findIndex((c) => c[3].includes(recommend(db.stats, order)))
    : 0
  return (
    cue('Lunalight · seven chapters') +
    '<h1>Learning path</h1><p>Watch a turn, play along, then try Predict before going solo.</p>' +
    chapters
      .map(([title, k, goal, ids], i) => {
        const n = ids.filter((id) => db.stats[id]?.level >= 3).length
        return (
          '<details class="chapter" ' +
          (i === nextChapter ? 'open' : '') +
          '><summary>' +
          image(k) +
          '<div>' +
          cue('Chapter ' + (i + 1) + (i ? ' · ' + n + '/' + ids.length + ' solo' : '')) +
          '<strong>' +
          title +
          '</strong><p>' +
          goal +
          '</p></div></summary>' +
          (i
            ? list(ids)
            : '<div class="options">' +
              link('recall', 'Practise five cards', 'primary') +
              link('deck', 'Browse cards') +
              '</div>') +
          (i === 6 ? link('match', 'Play a best of three →', 'option') + practiceBar() : '') +
          '</details>'
        )
      })
      .join('')
  )
}
function matchPage() {
  const m = db.match
  const done = m?.stage === 'done'
  const strip = (cards) =>
    '<div class="matchcards">' +
    cards.map((k) => button('inspect:' + k, image(k))).join('') +
    '</div>'
  const score = m ? m.wins + ' – ' + (m.round - m.wins) : ''
  let html = ''
  if (!m || done) {
    const missed = m?.history.filter((x) => !x.ok) || []
    html =
      cue('Best of three · scripted positions') +
      '<h1>' +
      (done ? (m.wins === 2 ? 'Match won' : 'Match review') + ' · ' + score : 'Open play') +
      '</h1>' +
      strip(['Gold', 'Hound', 'Liger']) +
      (done
        ? '<p>' +
          m.history.filter((x) => x.ok).length +
          ' of ' +
          m.history.length +
          ' decisions correct, including sideboarding. Restore your original deck.</p>'
        : '<p>Win two rounds. Each starts from a fresh board. Get two of three decisions right to win a round. Sideboarding is practice only.</p>') +
      button('matchStart', done ? 'Play another match' : 'Start match', 'primary carry') +
      (missed.length
        ? '<h2>Rehearse a missed decision</h2>' +
          missed
            .map((r) => link('play/' + r.drill + '/guide', esc(r.text) + ' →', 'option'))
            .join('')
        : '')
  } else if (m.stage === 'reveal') {
    html =
      cue('Game 1 · hidden response') +
      '<h1>Gold just activated.</h1>' +
      strip(['Gold', 'Mask', 'Poly', 'Ash', 'Imperm']) +
      '<p>Gold is on the field. The other four cards are in hand. Ask your opponent for a response before you search.</p>' +
      button('matchNext', 'Any response?', 'primary carry')
  } else {
    const q = question(m),
      answers = [
        button('matchAnswer:yes', q.good, 'option'),
        button('matchAnswer:no', q.other, 'option'),
      ]
    if (m.flip[m.history.length]) answers.reverse()
    html =
      cue(
        m.stage === 'side'
          ? 'Between games · ' + score
          : 'Game ' + (m.round + 1) + ' · decision ' + (m.at + 1) + ' / 3 · ' + score,
      ) +
      '<h2>' +
      [
        'Gold Leo’s search',
        'Trickstar rematch · reconstruction',
        m.last === 'close' ? 'Finish the duel' : 'Protect your board',
      ][m.round] +
      '</h2>' +
      strip(q.cards) +
      '<h2>' +
      q.text +
      '</h2>' +
      (m.feedback
        ? '<aside role="status"><strong>' +
          (m.feedback.ok ? 'Correct' : 'Review') +
          ' · ' +
          q.good +
          '</strong><p>' +
          q.why +
          '</p></aside>' +
          button('matchNext', 'Continue →', 'primary carry')
        : answers.join(''))
  }
  hub('<section class="matchbox">' + html + '</section>', 'challenges')
  window.scrollTo(0, 0)
}
function page(view) {
  if (Object.hasOwn(quickSets, view)) return quick(view)
  if (view === 'journey') return hub(journey(), 'today')
  if (view === 'classic') return hub(todayView(), 'practice')
  if (view === 'train') return train()
  if (view === 'match') return matchPage()
  if (view === 'path') return hub(pathPage(), 'practice')
  if (view === 'warm') return recall(true)
  if (view === 'recall') return recall()
  if (view === 'deck') {
    hub(deckPage(), view)
    document.querySelector('#find').oninput = (e) =>
      main
        .querySelectorAll('.shelf button')
        .forEach(
          (b) => (b.hidden = !b.textContent.toLowerCase().includes(e.target.value.toLowerCase())),
        )
    return
  }
  if (view === 'records') return hub(progress(), 'progress')
  if (view === 'progress') return hub(dashboard() + saved(), view)
  if (['practice', 'challenges'].includes(view)) {
    const challenge = view === 'challenges'
    return hub(
      cue(challenge ? 'Respond and recover' : 'Watch • Guided • Assisted • Independent') +
        '<h1>' +
        (challenge ? 'Challenges' : 'Practice') +
        '</h1>' +
        (challenge
          ? '<p>Scripted opponents. Unlisted routes are outside the exercise. Trickstar is a reconstruction.</p>'
          : '<p>Choose a drill and mode. Some effects resolve together where there are no responses.</p>') +
        (challenge
          ? link(
              'match',
              db.match && db.match.stage !== 'done'
                ? 'Resume match →'
                : 'Open play · best of three →',
              'option',
            )
          : link('locals', 'Locals warm-up · 9 decisions →', 'primary carry') +
            link('ambush', 'Unknown response · play through it', 'option') +
            link('match', 'Best of three · decision quiz', 'option') +
            link('journey', 'Nine-chapter path', 'option') +
            link('deck', 'My deck', 'option') +
            link('challenges', 'Interruptions & matches', 'option') +
            link('recall', 'Five cards from memory', 'option') +
            link('classic', 'Original practice dashboard', 'option') +
            link('path', 'Drill library · seven groups', 'option') +
            practiceBar()) +
        groups
          .filter((g) => challenge === (g === 'Challenges'))
          .map(
            (g) =>
              '<h2 class="heading">' +
              g +
              '</h2>' +
              list(order.filter((k) => lessons[k].group === g)),
          )
          .join('') +
        '<a class="option" href="/study.html#lines">Written combo reference ↗</a>',
      view,
    )
  }
  hub(academy(), 'today')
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
  if (family && !Object.hasOwn(kits, id)) {
    location.replace('/learn/')
    return
  }
  if (!family && Object.hasOwn(kits, id)) {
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
    begin(
      id,
      mode,
      active?.id === id && active.mode === mode && !active.finished
        ? active
        : db.checkpoints?.[id + '-' + mode],
    )
  } else page(view)
  window.scrollTo(0, 0)
}
function command(cmd) {
  const [op, a, b, c] = cmd.split(':')
  if (['quickPick', 'quickNext', 'unmask'].includes(op)) return quickAction(op, a, b)
  if (
    [
      'transfer',
      'repeatStar',
      'advanceStar',
      'decide',
      'execute',
      'repairDamage',
      'resetStar',
    ].includes(op)
  )
    return starAction(op, a)
  if (op === 'matchStart' || op === 'matchNext' || op === 'matchAnswer') {
    if (op === 'matchStart') db.match = newMatch()
    else {
      const m = db.match
      playMatch(m, op === 'matchAnswer' ? a === 'yes' : undefined)
      if (m.stage === 'done') {
        db.results ??= []
        db.results.unshift({
          day: day(),
          wins: m.wins,
          losses: m.round - m.wins,
          misses: m.history.filter((r) => !r.ok).map((r) => r.drill),
        })
        db.results = db.results.slice(0, 20)
      }
    }
    save()
    return matchPage()
  }
  if (op === 'warm') {
    history.pushState(null, '', '#warm')
    window.scrollTo(0, 0)
    return recall(true)
  }
  if (op === 'forecast' && asking()) {
    const ok = a === '1'
    session.predictions ??= {}
    if (!session.predictions[s.log.length]) {
      if (!ok) session.errors.push({ at: s.log.length, label: asking()[2], prediction: true })
      session.predictions[s.log.length] = { ok }
    }
    save()
    return render()
  }
  if (op === 'applyForecast' && asking()) {
    session.predictions[s.log.length].done = true
    save()
    return render()
  }
  if (op === 'slot') return zoneAction(+a)
  if (op === 'paper') return paper(a)
  if (op === 'paperDone') {
    daily('paper')
    dialog.close()
    location.hash = 'classic'
    return page('classic')
  }
  if (op === 'retry') {
    const m = db.stats[a].first
    return launch(a, m.prediction ? 'predict' : 'assist', {
      retry: true,
      path: structuredClone(m.path),
      changed: m.changed,
      hand: m.hand,
      rewind: true,
    })
  }
  if (op === 'preview') {
    const currentRun = db.session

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
  if (op === 'surpriseHand') {
    const { id, hand } = coachedHand(deck, names)
    return modal(
      cue('Practice deal · includes a starter and Hound') +
        '<h2>Plan your opening</h2><div class="hand">' +
        hand.map((k) => '<div style="width:18%">' + image(k) + '</div>').join('') +
        '</div><p>Which card starts the turn? What can you skip? Choose a mode to play this hand.</p><div class="options">' +
        ['guide', 'predict', 'solo']
          .map((m) =>
            button(
              'playHand:' + id + ':' + m + ':' + hand.join(','),
              modes[m],
              m === 'guide' ? 'primary' : '',
            ),
          )
          .join('') +
        '</div>' +
        button('surpriseHand', 'Deal again'),
    )
  }
  if (op === 'playHand') return launch(a, b, { hand: c.split(','), changed: true, transfer: true })
  if (op === 'vary') {
    if (['liger', 'tenki'].includes(a)) {
      const key = a === 'liger' ? 'Gold' : 'Tenki'
      const hand = shuffle([
        key,
        'Hound',
        ...shuffle([
          ['Poly', 'Ash', 'Storm'],
          ['Wolf', 'Ash', 'Imperm'],
          ['Poly', 'Wolf', 'Nib'],
        ])[0],
      ])
      return launch(a, 'solo', { hand, changed: true, transfer: true })
    }
    return launch(a, 'solo', { changed: true, transfer: true })
  }
  if (op === 'reveal') return reveal()
  if (op === 'answer') return answer(+a)
  if (op === 'forgot') {
    round.forgot = true
    return reveal()
  }
  if (op === 'continue') {
    round.forgot = false
    return showRecall()
  }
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
      transfer: session.transfer,
      hand: session.hand,
    })
  }
  if (op === 'goal')
    return modal(
      cue('Your objective') +
        '<h2>' +
        esc(lesson.title) +
        '</h2><p>' +
        esc(lesson.goal) +
        '</p><p>' +
        esc(lesson.summary) +
        '</p>' +
        button('close', 'Back to the board', 'primary'),
    )
  if (op === 'why') {
    if (!guided()) session.hints++
    save()
    return modal(
      cue('Why this move') +
        '<h2>' +
        esc(step.prompt) +
        '</h2><p>' +
        esc(step.why) +
        '</p><aside>' +
        esc(lesson.goal) +
        '</aside>' +
        button('close', 'Back to the board', 'primary'),
    )
  }
  if (op === 'hint') {
    session.hint = true
    session.hints++
    save()
    return render()
  }
  if (op === 'resolve') {
    if (a === s.chain.at(-1).k) return attempt(current()[0])
    return advance({
      label: 'Resolve ' + a,
      error: 'Resolve the last link first, then work backwards.',
    })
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
    main.querySelector('#notice').textContent =
      'That card is outside this route. Try another card or ask for a hint.'
    deviation(name(c.k), 'selection')
    return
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
  if (op === 'autoplay') {
    db.autoplay = !db.autoplay
    save()
    dialog.close()
    return
  }
  if (op === 'speed') {
    db.speed = { 1: 2, 2: 0.5, 0.5: 1 }[db.speed || 1]
    save()
    return render()
  }
  if (op === 'undo') {
    if (session.star && s.log.length <= starNode().start) return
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
      transfer: session.transfer,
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
  if (op === 'jump' && session.star && +a < starNode().start) return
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
        button('autoplay', db.autoplay ? 'Pause at new Chains' : 'Watch without pauses') +
        button('reduce', db.reduce ? 'Enable motion' : 'Reduce motion') +
        button('large', db.large ? 'Standard text' : 'Larger text') +
        (session.star ? '' : button('menu:' + lesson.id, 'Switch practice mode')),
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
