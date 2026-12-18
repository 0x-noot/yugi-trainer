import { resetProgress } from '../board/reset.js'
import { tables } from './together.js'
import { worlds, trail, schedule, learn, finished, unlocked, reward, streak } from './trail.js'
import { collection, keys } from './cards.js'
import { lessons, chapters } from './course.js'
import {
  order,
  position,
  lessonStep,
  supports,
  modes,
  nextLesson,
  complete,
  plan,
} from './engine.js'
import { day } from '../board/progress.js'
const $ = (s) => document.querySelector(s),
  main = $('main'),
  nav = $('nav'),
  dialog = $('dialog')
const kit = await fetch('/learn/melffy.json')
  .then((r) => r.json())
  .then(collection)
  .catch((e) => {
    main.innerHTML = '<a href="">Reload your cards</a>'
    throw e
  })
const { cards } = kit
const storage = 'melffy-garden-paris-v1'
let db = { stats: {}, saved: {}, memory: {} },
  run,
  l,
  s,
  st,
  feedback,
  timer,
  playing = false,
  round
try { resetProgress(localStorage) } catch {}
try {
  Object.assign(db, JSON.parse(localStorage.getItem(storage)))
} catch {}
function save() {
  try {
    localStorage.setItem(storage, JSON.stringify(db))
  } catch {
    $('#warning').textContent = 'Progress is temporary in this browser.'
  }
}
const btn = (cmd, label, cls = '') =>
  `<button data-action="${cmd}" class="${cls}">${label}</button>`
const link = (to, label, cls = '') => `<a href="#${to}" class="${cls}">${label}</a>`
const cap = (t) => '<small>' + t + '</small>'
const roll = (arr) => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const official = (c) =>
  'https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=2&request_locale=en&cid=' + c.cid
const stats = (k) =>
  db.stats[k]?.clean
    ? 'On my own'
    : db.stats[k]?.done
      ? 'Practised'
      : db.stats[k]?.watched
        ? 'Watched'
        : ''
function scan(k) {
  const c = cards[k]
  return c.id
    ? `<img class="scan" draggable="false" src="/shared/cards/${c.id}.jpg" alt="${c.name}">`
    : '<span class="token Monster"><b>Practice<br>monster</b></span>'
}
const face = (k) => `<span class="cardface"><span class="frame">${scan(k)}</span><b>${k}</b></span>`
const pages = { home: 'Adventure', deck: 'Friends', progress: 'Garden' }
function show(html, tab) {
  document.body.classList.toggle('lesson', !tab)
  nav.hidden = !tab
  nav.innerHTML = Object.entries(pages)
    .map(([k, v]) => link(k, v, k === tab ? 'here' : ''))
    .join('')
  main.innerHTML = html
}
function pause() {
  clearTimeout(timer)
  playing = false
  window.speechSynthesis?.cancel()
  const toggle = $('[data-action="play"]')
  if (toggle) toggle.textContent = 'Play'
}
function modal(html) {
  pause()
  dialog.innerHTML = btn('close', '×', 'close') + html
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
function profile(k) {
  const c = cards[k]
  modal(
    '<div class="portrait">' +
      (c.id
        ? '<button class="enlarge" data-action="zoom" aria-label="Enlarge card" aria-pressed="false">' +
          scan(k) +
          '</button>'
        : scan(k)) +
      '</div>' +
      cap(c.type + (c.atk != null ? ' · ' + c.family : '')) +
      '<h2>' +
      c.name +
      '</h2>' +
      (c.atk != null ? '<strong>ATK ' + c.atk + ' · DEF ' + c.def + '</strong>' : '') +
      '<p>' +
      c.text +
      '</p>' +
      (c.cid
        ? '<a class="rowlink" target="_blank" rel="noopener" href="' +
          official(c) +
          '">Read the official card text ↗</a>'
        : '') +
      btn('close', 'Back', 'primary wide'),
  )
}
function icon(k) {
  return '<span class="bubble" aria-hidden="true">' + scan(k) + '</span>'
}
function row(k) {
  const a = lessons[k]
  return btn(
    'menu:' + k,
    icon(a.face) +
      '<span>' +
      cap(stats(k) || a.steps.length + ' moves') +
      '<b>' +
      a.title +
      '</b></span><em>›</em>',
    'lessonrow',
  )
}
function gardenArt() {
  const places = [
    [40, 121],
    [286, 113],
    [105, 93],
    [351, 106],
    [172, 129],
    [66, 69],
    [320, 60],
    [242, 90],
    [130, 130],
    [211, 64],
  ]
  const buds = trail.filter((n) => finished(db, n)).length
  return `<svg class="gardenArt" viewBox="0 0 390 152" role="img" aria-label="${buds} activities completed">
 <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#d5ebee"/><stop offset="1" stop-color="#fff3cc"/></linearGradient>
 <g id="tree"><rect x="-3" y="-41" width="6" height="42" rx="3" fill="#966850"/><path d="M0-77Q-11-76-20-40Q-28-14 0-14Q26-14 20-39Q12-77 0-77" fill="#397963"/><path d="M-10-46Q-7-60 0-65" stroke="#7cb886" stroke-width="6" stroke-linecap="round" fill="none"/></g>
 <g id="bud"><path d="M0 0v-9M0-4L-4-7" stroke="#377863" stroke-width="1.5"/><circle cy="-10" r="4" fill="currentColor"/><circle cy="-10" r="1.6" fill="#ffca66"/></g></defs>
 <rect width="390" height="152" fill="url(#sky)"/><circle cx="308" cy="37" r="22" fill="#ffce77"/>
 <path d="M0 90Q80 3 204 80T390 39V152H0" fill="#a8cfa4"/>
 <path d="M0 77Q110 137 218 82T390 94V152H0" fill="#78b68e"/>
 <path d="M0 116Q160 76 390 122V152H0" fill="#b9da91"/>
 <path d="M190 152Q260 130 192 112T171 86Q110 101 159 116T115 152" fill="#ffedb3"/>
 <use href="#tree" x="14" y="101"/><use href="#tree" x="377" y="90"/>
 ${unlocked(db, 3) ? '<ellipse cx="302" cy="132" rx="61" ry="13" fill="#8acfd0"/><path d="M284 131h18m15 4h16" stroke="white" stroke-width="2"/>' : ''}
 ${places.map(([x, y], w) => (unlocked(db, w) ? `<use href="#tree" transform="translate(${x} ${y}) scale(${0.6 + (w % 3) * 0.15})"/>` : '')).join('')}
 ${Array.from({ length: buds }, (_, i) => `<use href="#bud" x="${9 + ((i * 73) % 370)}" y="${112 + ((i * 17) % 39)}" color="${['#fff9df', '#f8adc0', '#ffe173'][i % 3]}"/>`).join('')}</svg>`
}
function daily() {
  const today = day(),
    count = db.days?.[today] || 0
  return `<div class="daily"><span>✿ ${db.xp || 0} XP</span><span>${streak(db, today)} day streak</span><span>Today ${Math.min(count, 3)} / 3</span></div>`
}
function together(w, i) {
  const [title, id, pieces, coach, paris, check] = tables[w]
  const directions = [coach, paris, check]
  const names = ['Partner setup', 'Paris’s turn', 'Check together']
  const action = ['Pass to Paris →', 'We played it →', 'Finish together ✓']
  modal(
    cap(names[i]) +
      '<h2>' +
      title +
      '</h2>' +
      (i === 0
        ? '<div class="kit">' +
          pieces
            .split(' ')
            .filter(Boolean)
            .map((k) => scan(k))
            .join('') +
          '</div>'
        : '') +
      '<p>' +
      directions[i] +
      '</p>' +
      (i === 0 && pieces
        ? '<p class="fine">Missing cards? Use labelled slips for this drill. Let Paris decide before giving hints.</p>'
        : '') +
      btn(i < 2 ? 'duo:' + w + ':' + (i + 1) : 'togetherDone:' + w, action[i], 'primary wide'),
  )
}
function coaching() {
  return (
    '<details><summary>Play together</summary><p>Pass the phone to your partner. Use real cards or paper slips.</p>' +
    tables
      .map(([title, id], w) =>
        unlocked(db, w)
          ? btn('duo:' + w + ':0', (db.stats[id]?.paper ? '✓ ' : '') + title, 'rowlink')
          : '',
      )
      .join('') +
    '<details><summary>Partner notes</summary><p>Ask “What changed?” and give Paris a moment. Let her move her own cards.</p>' +
    (trail
      .filter((n) => db.skills?.[n.key]?.level === 0)
      .map((n) => '<p>' + n.title + ' · ' + n.why + '</p>')
      .join('') || '<p>Focus on ' + nextStop().title + '.</p>') +
    '</details></details>'
  )
}
function garden() {
  const today = day()
  const week = Array.from({ length: 7 }, (_, i) => today - i).filter((t) => db.days?.[t]).length
  const done = trail.filter((n) => finished(db, n))
  const badges = [
    ['First steps', db.stats.hello?.done],
    ['Puppy pal', db.stats.puppy?.done],
    ['Chain keeper', db.skills?.['chain-3']?.level > 0],
    ['Star collector', db.stats.pinny?.done],
    ['Best friends', Object.values(db.stats).some((s) => s.paper)],
    ['Match day', unlocked(db, 8)],
  ]
  show(
    daily() +
      gardenArt() +
      '<h1>Paris’s garden</h1><p>Each new activity grows a flower. Finish a world to plant a tree and welcome a friend.</p>' +
      cap('This week · ' + week + ' of 4 practice days') +
      '<progress aria-label="Weekly goal" max="4" value="' +
      Math.min(4, week) +
      '"></progress><p class="fine">Last seven days. One missed day is protected automatically. Your flowers stay forever.</p>' +
      '<div class="badges">' +
      badges
        .map(
          ([title, yes]) =>
            `<span class="${yes ? 'earned' : ''}">${yes ? '✿' : '○'} ${title}</span>`,
        )
        .join('') +
      '</div>' +
      coaching() +
      '<h2>Skills · ' +
      done.length +
      ' / ' +
      trail.length +
      '</h2>' +
      worlds
        .map(
          ([title, friend], i) =>
            `<details><summary>${icon(friend)}${title}</summary>${trail
              .filter((n) => n.world === i)
              .map((n) => {
                const v = db.skills?.[n.key]
                return `<p class="skill">${n.title}<b>${!finished(db, n) ? 'Ahead' : !v ? 'Practised' : v.due <= today ? 'Revisit' : v.level >= 3 ? 'Confident' : v.level ? 'Growing' : 'With help'}</b></p>`
              })
              .join('')}</details>`,
        )
        .join('') +
      '<details><summary>More ways to practise</summary>' +
      link('path', 'Full lessons & modes', 'rowlink') +
      link('practice', 'Hands & practice tools', 'rowlink') +
      link('history', 'Previous lesson records', 'rowlink') +
      '</details><p class="fine">Saved in this browser on this device.</p>',
    'progress',
  )
}
function friends() {
  const joined = worlds.filter((_, w) => unlocked(db, w))
  return (
    '<h1>Forest friends</h1>' +
    (joined.length
      ? '<div class="friends">' +
        joined.map(([title, k]) => btn('card:' + k, scan(k) + cards[k].name)).join('') +
        '</div>'
      : '<p>Finish Meet Puppy to welcome your first friend. Explore every card below.</p>') +
    '<h2>Paris’s cards</h2>'
  )
}

function home() {
  const n = nextStop()
  const stops = trail.filter((x) => x.world === n.world)
  const index = stops.indexOf(n)
  const resume =
    db.trip || (db.saved[n.id]?.i >= n.start && db.saved[n.id]?.i < n.end && !db.saved[n.id]?.hand)
  const review = finished(db, n)
  const start = !review && !index && n.world === 0 && !resume
  show(
    `${daily()}<section class="welcome"><img src="/learn/meadow.svg" alt="">
  ${cap(n.world === 9 ? 'Optional · Beyond the forest' : 'World ' + (n.world + 1) + ' · ' + worlds[n.world][0])}
  <h1>${start ? 'Hello, Paris!' : 'Welcome back, Paris'}</h1>
  <p>${start ? 'Learn your first move with Puppy. No cards needed.' : lessons[n.id].goal}</p>
  ${link('trail', (start ? '' : resume ? 'Resume · ' : review ? 'Refresh · ' : 'Continue · ') + n.title + ' →', 'primary wide')}</section>
  <div class="heading"><h2>${review ? 'Today’s review' : 'Your trail'}</h2>${cap(stops.filter((x) => finished(db, x)).length + ' / ' + stops.length)}</div>
  <ol class="trail">${stops.map((x, i) => `<li class="${i === index ? 'now' : ''}"><span>${finished(db, x) ? '✓' : i + 1}</span>${x.title}</li>`).join('')}</ol>`,
    'home',
  )
}
function path() {
  const next = lessons[nextLesson(db.stats)].chapter
  show(
    cap('Paris’s course') +
      '<h1>From your first card</h1><p>Start at the top. The last chapter is optional. Take as many tries as you like.</p>' +
      chapters
        .map(
          (ch, i) =>
            `<details ${i + 1 === next ? 'open' : ''}><summary>${icon(ch.face)}<span>${cap('Chapter ' + (i + 1) + ' · ' + ch.ids.filter((id) => db.stats[id]?.done).length + '/' + ch.ids.length)}<b>${ch.title}</b></span></summary><p>${ch.goal}</p>${ch.ids.map(row).join('')}</details>`,
        )
        .join('') +
      link('words', 'Look up a word →', 'rowlink'),
    'path',
  )
}
function menu(k) {
  const a = lessons[k],
    resume = db.saved[k]
  modal(
    cap('Chapter ' + a.chapter + ' · ' + a.steps.length + ' moves') +
      '<h2>' +
      a.title +
      '</h2><p>' +
      a.goal +
      '</p>' +
      (resume
        ? link('play/' + k + '/' + resume.mode, 'Resume move ' + (resume.i + 1), 'rowlink')
        : '') +
      Object.keys(modes)
        .map((m, i) =>
          btn(
            'start:' + k + ':' + m,
            '<b>' +
              modes[m] +
              '</b><span>' +
              [
                'See each move and why it works',
                'Watch the cards move with pauses',
                'Choose first, then see why',
                'Try the whole lesson without clues',
              ][i] +
              '</span>',
            'mode' + (!i ? ' recommended' : ''),
          ),
        )
        .join('') +
      btn('paper:' + k, 'Practise with real cards', 'rowlink'),
  )
}
function paper(k) {
  modal(
    cap('At the table') +
      '<h2>' +
      lessons[k].title +
      '</h2><p>' +
      lessons[k].table +
      '</p><p>Missing a card? Write its name on a slip of paper and play face-up together.</p>' +
      btn(
        'paperDone:' + k,
        db.stats[k]?.paper ? 'Practise again ✓' : 'We tried this',
        'primary wide',
      ),
  )
}
const place = {
  h: 'Your hand',
  m: 'Your monsters',
  s: 'Spells & Traps',
  o: 'Their monsters',
  x: 'Underneath',
  g: 'Graveyard',
  b: 'Banished',
  e: 'Extra Deck',
  d: 'Deck',
  z: 'Their Graveyard',
  r: 'Their hand',
}
function tile(c, z) {
  if (l.id === 'hello')
    return (
      '<button data-card="' +
      c.id +
      '" data-action="card:Puppy" class="sample">' +
      scan('Puppy') +
      '<span>' +
      cap('★★ · Level 2') +
      '<strong>Melffy Puppy</strong><span class="power">ATK 300 · DEF 100</span></span></button>'
    )
  const k = c.k,
    hide = (z === 's' && (s.set === true || s.set === k)) || (z === 'm' && s.hidden)
  const defense = z === 'm' && s.defend?.split(' ').includes(k)
  const focus = st && helping() && st.choices[0] === '@' + k
  const can =
    st &&
    !feedback &&
    run.mode !== 'watch' &&
    st.choices.includes('@' + k) &&
    z === 'h' &&
    st.choices.every((x) => s.h.some((v) => v.k === x.slice(1)))
  return `<button class="piece ${focus ? 'focus' : ''} ${defense ? 'defense' : ''}" data-card="${c.id}" data-action="${can ? 'choose:' + st.choices.indexOf('@' + k) : 'card:' + k}" aria-label="${hide ? 'Set card' : cards[k].name}">${hide ? '<span class="token down">✿<b>Set</b></span>' : face(k)}${defense ? '<em>DEF</em>' : z === 'o' && s.stopped ? '<em>Stopped</em>' : z === 'm' && s.muted?.split(' ').includes(k) ? '<em>Negated</em>' : ''}</button>`
}
function zone(z) {
  const few = s[z].length || !['m', 's'].includes(z)
  const canPlace = st && l.id === 'hello' && run.i === 3 && run.mode !== 'watch' && !feedback
  if (canPlace && ['m', 's'].includes(z))
    return (
      '<div class="zone ' +
      z +
      '"><small>' +
      place[z] +
      '</small>' +
      btn(
        'choose:' + (z === 'm' ? 0 : 1),
        z === 'm' ? 'Place Puppy here · front' : 'Place Puppy here · back',
        'landing',
      ) +
      '</div>'
    )
  return `<div class="zone ${z}" data-zone="${z}"><small>${place[z]}</small><div>${few ? s[z].map((c) => tile(c, z)).join('') : '<span class="empty">' + (z === 'm' ? 'Front row' : 'Back row') + '</span>'}</div></div>`
}
function board() {
  let top = ''

  if (s.diagram)
    top =
      s.diagram === 'link'
        ? '<div class="diagram">↙　Link-2　↘<br>①　②　③　④　⑤</div>'
        : '<div class="diagram">Scale 1　◇　◇　◇　Scale 5</div>'
  return `<div class="mat"><div class="score"><b>Paris · ${s.lp.toLocaleString('en-US')}</b><span>${s.phase}</span><b>Friend · ${s.opp.toLocaleString('en-US')}</b></div>
 ${top}${s.o.length ? zone('o') : ''}${
   s.links.length
     ? '<div class="links">' +
       s.links
         .map((x, i) => '<div><b>' + (i + 1) + '</b> ' + x + '</div>')
         .reverse()
         .join('') +
       '</div>'
     : ''
 }
 ${!s.diagram && l.id !== 'other' ? zone('m') : ''}${s.x.length ? zone('x') : ''}${s.s.length || (l.id === 'hello' && run.i === 3) || ['spells', 'trap', 'direct', 'round', 'recover'].includes(l.id) ? zone('s') : ''}
 ${s.h.length ? zone('h') : ''}
 ${
   l.id === 'hello'
     ? ''
     : '<div class="piles">' +
       ['d', 'e', 'g', 'b', 'z']
         .filter((z) => s[z].length || z === 'g')
         .map((z) => btn('pile:' + z, place[z] + ' ' + s[z].length))
         .join('') +
       '</div>'
 }</div>`
}
function helping() {
  return run.mode === 'guide' || run.mode === 'watch' || run.hint
}
function choices() {
  const watch = run.mode === 'watch'
  if (watch)
    return (
      '<div class="pair">' +
      btn('play', playing ? 'Pause' : 'Play', 'primary') +
      btn('step', 'One move →') +
      btn('speed', (db.speed || 1) + '×') +
      '</div>'
    )
  if (feedback)
    return (
      '<p role="status" class="result">' +
      feedback +
      '</p>' +
      btn('continue', 'See it happen →', 'primary wide')
    )
  const order = st.choices.map((_, i) => i)
  if ((run.seed + run.i) % 2) order.reverse()
  return (
    '<div class="pair answers">' +
    order
      .map((i) => {
        const label = st.choices[i],
          k = label.startsWith('@') ? label.slice(1) : null
        return btn(
          'choose:' + i,
          k ? icon(k) + cards[k].name.split(',')[0] : label,
          i === 0 && helping() ? 'primary' : '',
        )
      })
      .join('') +
    '</div>'
  )
}
function begin(id, mode, fresh = false, at = 0, hand = null, review = false) {
  const old = db.saved[id]
  run =
    !fresh && old?.mode === mode
      ? old
      : {
          id,
          mode,
          i: at,
          missed: [],
          seed: Math.floor(Math.random() * 1000),
          hints: 0,
          hand,
          start: at,
          review: review || at > 0,
        }
  if ((mode === 'watch' || run.review) && old && old.mode !== mode) run.preview = true
  l = lessons[id]
  playing = mode === 'watch' && !run.i
  feedback = ''
  render()
}
function snapshot() {
  return new Map(
    [...document.querySelectorAll('[data-card]')].map((el) => [
      el.dataset.card,
      el.getBoundingClientRect(),
    ]),
  )
}
function render(motion = false) {
  clearTimeout(timer)
  const old = motion ? snapshot() : null
  s = position(kit, l.id, run.i, run.hand)
  st = lessonStep(l.id, run.i, run.hand)
  const finished = !st
  if (finished) {
    pause()
    if (!run.finished) {
      run.finished = true
      db.stats[l.id] = complete(db.stats[l.id], run, day())
      if (!run.preview) delete db.saved[l.id]
    }
  } else if (!run.preview && !run.finished) {
    db.saved[l.id] = run
    db.last = l.id
  }
  save()
  const teaching = st && (helping() || (st.choices.length === 1 && run.mode !== 'solo'))
  show(
    `<div class="bar">${link('path', '‹ Lessons')}<b>${l.title}</b>${btn('options', '•••')}</div><progress max="${l.steps.length}" value="${run.i}"></progress><div class="scene">${board()}<section class="coach">${
      finished
        ? summary()
        : `
 <div class="line">${cap(modes[run.mode] + ' · ' + (run.i + 1) + ' / ' + l.steps.length)}${btn('goal', 'Goal')}${!teaching ? btn('hint', 'Hint') : ''}${btn('words', 'Help')}</div>
 <h2>${st.prompt}</h2>
 ${teaching && !feedback ? '<p>' + st.why + '</p>' : ''}
 ${choices()}<div id="tip" role="status"></div>`
    }</section></div>
 <div class="bar lower">${btn('undo', '↶ Back')}${btn('restart', 'Restart')}${btn('listen', 'Read aloud')}</div>`,
    '',
  )
  animateCards(old)
  if (playing && st)
    timer = setTimeout(() => advance(), Math.max(3300, st.why.length * 48) / (db.speed || 1))
}
function animateCards(old) {
  if (old && !db.reduce && !matchMedia('(prefers-reduced-motion: reduce)').matches)
    for (const el of document.querySelectorAll('[data-card]')) {
      const b = el.getBoundingClientRect(),
        a = old.get(el.dataset.card)
      if (a && (a.x !== b.x || a.y !== b.y))
        el.animate(
          [
            { transform: 'translate(' + (a.x - b.x) + 'px,' + (a.y - b.y) + 'px)' },
            { transform: 'none' },
          ],
          { duration: 360, easing: 'ease-out' },
        )
      else if (!a)
        el.animate(
          [
            { opacity: 0, transform: 'translateY(-14px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 320 },
        )
    }
}
function nextStop() {
  return schedule(db, day())
}
function enterTrail() {
  const n = nextStop()
  if (!db.trip || db.trip.key !== n.key) {
    const saved = db.saved[n.id]
    const review = !!finished(db, n)
    const i =
      saved && !saved.hand && saved.mode === 'guide' && saved.i >= n.start && saved.i < n.end
        ? saved.i
        : n.start
    db.trip = {
      key: n.key,
      i,
      review,
      stage: review ? 'test' : i === n.start ? 'demo' : 'guide',
      mistakes: [],
      attempt: 0,
      picks: [],
      seed: Math.floor(Math.random() * 1000),
    }
  }
  run = db.trip
  l = lessons[n.id]
  feedback = ''
  drawStop()
}
function drawStop(move = false) {
  clearTimeout(timer)
  const old = move ? snapshot() : null
  const n = nextStop(),
    demo = run.stage === 'demo',
    test = run.stage === 'test'
  const step = l.steps[run.i]
  run.mode = demo ? 'watch' : 'guide'
  st = test ? null : step
  s = position(kit, n.id, run.i)
  save()
  let content
  if (demo) {
    const sample = l.steps.slice(n.start, n.end).findIndex((x) => x.moves)
    const at = sample < 0 ? n.start : n.start + sample
    const action = l.steps[at]
    s = position(kit, n.id, at + (run.shown ? 1 : 0))
    st = action
    const intro = {
      'hello-0': [
        'Meet your first monster',
        'This is Melffy Puppy. You and a friend each start a duel with 8,000 Life Points. See both scores above? The aim is to bring theirs to zero.',
      ],
      'hello-3': [
        'From hand to field',
        'Your hand is the cards you hold. Watch Puppy move into the front row. Putting a monster on the field like this is called a summon.',
      ],
      'puppy-0': [
        'Puppy has a special trick',
        'Imagine a new turn. At the end of your turn, called the End Phase, Puppy can jump out of your hand. Sideways means Puppy is defending.',
      ],
      'puppy-4': [
        'A friend to the rescue',
        'Puppy is back in your hand. Kalantosa came from the Deck and can now destroy a card. Watch the other monster leave the field.',
      ],
      'setup-0': [
        'Set up the table',
        'Your Deck is a stack you draw cards from. The Extra Deck sits separately and holds special monsters.',
      ],
      'locals-3': [
        'One last round',
        'A match is usually best of three. Each duel starts fresh. After this example, you’ll plan an opening with four decisions on your own.',
      ],
      'chain-3': [
        'Last in, first out',
        'Pretend each response goes on a stack. Take the top one off first, then work your way down.',
      ],
      'forest-2': [
        'Stack matching Levels',
        'An Xyz monster is a black card from your Extra Deck. Put Forest on top of both Beavers. Those cards underneath are called materials.',
      ],
    }[n.key]
    const [title, text] = intro || [
      sample < 0 ? n.title : action.prompt,
      sample < 0 ? n.why : action.why,
    ]
    content =
      cap(sample < 0 ? 'Discover' : 'Watch the field') +
      '<h2>' +
      title +
      '</h2><p>' +
      text +
      '</p>' +
      btn('takeTurn', 'My turn →', 'primary wide')
    if (sample >= 0 && !run.shown) {
      const demoRun = run
      timer = setTimeout(() => {
        if (run === demoRun && run.stage === 'demo' && location.hash === '#trail') {
          run.shown = true
          drawStop(true)
        }
      }, 1150)
    }
  } else if (run.stage === 'result') {
    st = null
    content =
      cap('On the field') +
      '<h2>' +
      n.title +
      '</h2><p>' +
      l.steps[run.i - 1].why +
      '</p>' +
      btn('check', 'Try it yourself →', 'primary wide')
  } else if (test) {
    content = quiz(n)
  } else {
    content =
      cap('Play along · ' + (run.i - n.start + 1) + ' of ' + (n.end - n.start)) +
      '<h2>' +
      step.prompt +
      '</h2><p>' +
      step.why +
      '</p>' +
      choices()
  }
  show(
    `<div class="bar"><a href="#home">‹ Save & exit</a><b>${n.title}</b>${btn('tools', 'Help')}</div>
    <progress aria-label="Activity" value="${test ? n.end - n.start + 1 : demo ? 0 : run.i - n.start + 1}" max="${n.end - n.start + 2}"></progress>
    <div class="scene trek">${test ? '' : board()}<section class="coach">${content}<div id="tip" role="status"></div></section></div>`,
    '',
  )
  animateCards(old)
  if (!move || test) window.scrollTo(0, 0)
  const bottom = $('.coach').getBoundingClientRect().bottom
  if (bottom > innerHeight && $('.coach').offsetHeight < innerHeight)
    window.scrollBy(0, bottom - innerHeight + 8)
  save()
}
function quiz(n) {
  const pool = n.wrong ? [n.answers[0], n.wrong] : [...n.answers]
  const label = (a) =>
    a.startsWith('@')
      ? scan(a.slice(1)) + '<span>' + cards[a.slice(1)].name.split(',')[0] + '</span>'
      : a
  const order = pool.map((_, i) => i)
  if (!run.shuffle || run.shuffle.length !== order.length) run.shuffle = roll(order)
  const missions = {
    'setup-3': ['Which is the pink Trap?', 'Now find a green Spell.', 'Who is a monster?'],
    'locals-3': [
      'You go first. Who can bring another copy of itself from your Deck?',
      'Two Level 2 Beavers are on your field. Who can you make to search for a Melffy?',
      'Detach one material. Who can you find to call two friends after your turn?',
      'Wally comes out in the End Phase. They summon. Who can Wally bring with Catty to call Kalantosa later?',
    ],
  }[n.key]
  const sequence = !n.wrong
  const slots = sequence
    ? '<div class="steps">' +
      pool
        .map(
          (a, i) =>
            `<span>${i + 1} · ${i < run.picks.length ? (a.startsWith('@') ? a.slice(1) : a) : '…'}</span>`,
        )
        .join('') +
      '</div>'
    : ''
  const heading =
    cap(
      run.review
        ? 'A quick refresher'
        : missions
          ? n.title + ' · ' + (run.picks.length + 1) + ' of ' + missions.length
          : sequence
            ? 'Tap in order'
            : 'Your turn',
    ) +
    '<h2>' +
    (missions?.[run.picks.length] || n.q) +
    '</h2>'
  if (n.key === 'hello-0')
    return (
      heading +
      '<div class="spot">' +
      scan('Puppy') +
      btn('pick:0', '<span>300 ATK</span>') +
      btn('pick:1', '<span>100 DEF</span>') +
      '</div>'
    )
  if (['hello-3', 'trap-0'].includes(n.key)) {
    const k = n.id === 'hello' ? 'Puppy' : 'Device'
    return (
      heading +
      '<div class="targets">' +
      ['Front row', 'Back row'].map((a) => btn('pick:' + pool.indexOf(a), a, 'drop')).join('') +
      '<div class="drag" draggable="true">' +
      scan(k) +
      '</div>Tap a row or drag the card to it.</div>'
    )
  }
  const visual = {
    'chain-3': '1 · Beaver summons a friend<br>2 · Ash responds',
    'chain-2': 'Beaver activates. Your friend responds with Ash.',
    'wally-5': '1 · Puppy returns<br>2 · Catty returns',
    'direct-3': '8,000 LP − 400 ATK',
    'damage-0': '1,000 ATK − 400 ATK',
    'damage-2': 'Their 1,000 ATK → Your 1,400 DEF',
    'forest-2': '★★ &nbsp; + &nbsp; ★★ &nbsp; → &nbsp; Rank ?',
    'pinny-2': 'Tuner ★★ &nbsp; + &nbsp; ★★ &nbsp; → &nbsp; Level ?',
  }[n.key]
  const picture = visual ? '<div class="example">' + visual + '</div>' : ''
  const available = run.shuffle.filter((i) => !run.picks.includes(i))
  if (missions && (n.id !== 'setup' || run.picks.length === 2)) {
    const distractor =
      n.id === 'setup' ? '@Book' : ['@Pony', '@Merry', '@Pinny', '@Kalantosa'][run.picks.length]
    pool.push(distractor)
    available.splice(run.seed % (available.length + 1), 0, pool.length - 1)
    run.extraChoice = pool.at(-1)
  }
  return (
    heading +
    picture +
    slots +
    '<div class="pair answers task">' +
    available.map((i) => btn('pick:' + i, label(pool[i]))).join('') +
    '</div>'
  )
}
document.addEventListener('dragstart', (e) => {
  if (e.target.closest('.drag')) e.dataTransfer.setData('text/plain', 'place')
})
document.addEventListener('dragover', (e) => {
  if (e.target.closest('.drop')) e.preventDefault()
})
document.addEventListener('drop', (e) => {
  const target = e.target.closest('.drop')
  if (target && e.dataTransfer.getData('text/plain') === 'place') {
    e.preventDefault()
    target.click()
  }
})
document.addEventListener('pointerdown', (e) => {
  const card = e.target.closest('.drag')
  if (!card || e.pointerType === 'mouse') return
  card.setPointerCapture(e.pointerId)
  card.onpointermove = (m) => {
    card.style.transform = `translate(${m.clientX - e.clientX}px,${m.clientY - e.clientY}px)`
  }
  card.onpointercancel = () => {
    card.style.transform = ''
    card.onpointermove = null
  }
  card.onpointerup = (m) => {
    card.onpointercancel()
    document.elementFromPoint(m.clientX, m.clientY)?.closest('.drop')?.click()
  }
})
function passStop() {
  const n = nextStop()
  const before = unlocked(db, n.world)
  learn(db, n, run, day())
  const xp = reward(db, day(), run.review)
  if (!run.review && n.end === l.steps.length) {
    db.stats[n.id] = { ...db.stats[n.id], done: true, due: day() + 1 }
    if (!db.saved[n.id]?.hand && db.saved[n.id]?.mode === 'guide') delete db.saved[n.id]
  }
  delete db.trip
  save()
  const joined = !before && unlocked(db, n.world)
  const enough = db.days[day()] === 3
  const bonus = n.world === 8 && joined && worlds.slice(0, 9).every((_, w) => unlocked(db, w))
  const complete = trail.every((x) => finished(db, x))
  show(
    `<section class="panel finish">${cap('Well played, Paris · +' + xp + ' XP')}
  ${joined ? '<div class="arrival">' + scan(n.friend) + '</div><h1>' + cards[n.friend].name + ' joined!</h1>' : '<h1>' + n.title + ' ✓</h1>'}
  <p>${n.why}</p>${daily()}
  ${enough ? '<p>Daily goal reached. Your garden will be here tomorrow.</p>' : ''}
  ${bonus ? '<p>You finished the main path! Beyond the forest is optional.</p>' : ''}
  ${complete ? link('progress', 'Visit your completed garden →', 'primary wide') : enough || bonus ? link('home', 'Finish for today', 'primary wide') : ''}
  ${complete ? '' : btn('go', bonus ? 'Explore bonus lessons →' : 'Continue →', enough || bonus ? 'secondary' : 'primary wide')}
  ${joined ? btn('duo:' + n.world + ':0', 'Play together · ' + tables[n.world][0], 'rowlink') : ''}
  </section>`,
    '',
  )
  window.scrollTo(0, 0)
}
function explain(wrong, why, count) {
  const tip = $('#tip')
  const name = wrong?.startsWith('@') ? cards[wrong.slice(1)].name : wrong
  tip.innerHTML = '<b>' + name + '?</b> ' + why
  if (count >= 2) {
    tip.innerHTML += btn('showMe', 'Show me again', 'wide')
    const target = $('[data-action="pick:' + run.picks.length + '"]')
    target?.classList.add('helped')
  }
  save()
  tip.scrollIntoView({ block: 'nearest' })
}
function trailAction(op, k) {
  if (op === 'go') {
    enterTrail()
    return
  }
  if (!db.trip) return
  const n = nextStop()
  if (op === 'tools') {
    modal(
      '<h2>' +
        n.title +
        '</h2><p>' +
        l.goal +
        '</p>' +
        btn('speak', 'Read aloud', 'rowlink') +
        btn('words', 'Look up a word', 'rowlink') +
        btn('motion', db.reduce ? 'Allow movement' : 'Reduce motion', 'rowlink') +
        btn('size', db.large ? 'Standard text' : 'Larger text', 'rowlink'),
    )
  }
  if (op === 'speak') {
    dialog.close()
    if (window.speechSynthesis)
      speechSynthesis.speak(new SpeechSynthesisUtterance($('.coach').innerText))
    else modal('<p>Speech is unavailable in this browser.</p>')
  }
  if (op === 'showMe') {
    run.stage = 'demo'
    run.shown = false
    run.picks = []
    run.i = n.start
    drawStop()
  }
  if (op === 'check') {
    run.stage = 'test'
    drawStop()
  }
  if (op === 'takeTurn') {
    run.stage = 'guide'
    drawStop()
  }
  if (op === 'choose' && run.stage === 'guide') {
    if (+k !== 0) {
      run.mistakes.push(run.i)
      save()
      const hint = {
        'Use every card':
          'A duel can end with cards still in your hand. Watch the Life Points at the top. Bring your friend’s total down to zero.',
        '100 DEF': 'DEF protects Puppy when it defends. Find ATK just before it.',
        '300 stars': '300 is attack power. Count the gold stars under the name instead.',
        'Back row': 'That is where Spells and Traps go. Puppy is a monster, so try the front.',
      }[st.choices[k]]
      explain(st.choices[k], hint || st.why, run.mistakes.filter((i) => i === run.i).length)
      return
    }
    if (++run.i === n.end) {
      run.stage = st.moves ? 'result' : 'test'
    }
    drawStop(true)
  }
  if (op === 'pick' && run.stage === 'test') {
    if (+k !== run.picks.length) {
      run.attempt++
      save()
      explain(n.wrong || n.answers[k] || run.extraChoice, n.why, run.attempt)
      return
    }
    run.picks.push(+k)
    if (run.picks.length === n.answers.length) passStop()
    else drawStop()
  }
}
function summary() {
  const next = order[order.indexOf(l.id) + 1]
  return (
    cap(
      run.mode === 'watch'
        ? 'Demonstration complete'
        : run.review
          ? 'Review complete'
          : 'Lesson complete',
    ) +
    '<h2>' +
    l.title +
    '</h2><p>' +
    l.goal +
    '</p>' +
    (run.mode === 'watch'
      ? ''
      : cap(
          l.steps.length -
            run.start -
            run.missed.length +
            ' / ' +
            (l.steps.length - run.start) +
            ' first tries · ' +
            run.hints +
            ' hints',
        )) +
    (run.missed.length ? btn('retry:' + l.id, 'Revisit the tricky move', 'rowlink') : '') +
    (run.mode === 'watch'
      ? btn('start:' + l.id + ':guide', 'Play along →', 'primary wide')
      : run.review
        ? link('practice', 'More practice →', 'primary wide')
        : next
          ? link('play/' + next + '/guide', 'Next · ' + lessons[next].title + ' →', 'primary wide')
          : link('practice', 'Practise a hand →', 'primary wide')) +
    '<div class="pair">' +
    btn('menu:' + l.id, 'Try another mode') +
    btn('paper:' + l.id, 'On paper') +
    '</div>'
  )
}
function advance() {
  if (!st) return
  if (playing && st.patch.links?.length) pause()
  run.i++
  run.hint = false
  feedback = ''
  render(true)
}
function choose(i) {
  if (!st || feedback) return
  if (i !== 0) {
    if (!run.missed.includes(run.i)) run.missed.push(run.i)
    save()
    $('#tip').textContent = 'Try again. ' + st.why
    return
  }
  if (run.mode === 'predict' && !helping() && st.choices.length > 1) {
    feedback = 'That works. ' + st.why
    render()
    return
  }
  advance()
}
const words = {
  'ATK, DEF and ties':
    'When equal positive ATK monsters battle, both are destroyed. At zero against zero neither is destroyed. Matching a defender’s DEF causes no damage or destruction in an ordinary battle.',
  'Changing position':
    'A monster usually cannot manually change position the same turn it was summoned or Set, after declaring an attack, or more than once in a turn. Card effects can change this.',
  'Taking a turn':
    'In an open Main Phase you may normally play a monster, activate an effect, Set a card or ask to change phases. Pause for triggers and fast responses after each play.',
  'Spell symbols':
    'No icon means Normal. A bolt means Quick-Play. An infinity sign means Continuous. A cross marks Equip, a compass marks Field and a flame marks Ritual. Traps can be Normal, Continuous or Counter.',
  'Attributes and Types':
    'Puppy is an EARTH Beast. Pinny is a WATER Beast and a Tuner. A requirement for a Beast cares about Type. A requirement for a Melffy checks the card name.',
  'Damage Step':
    'Once battle reaches damage, many common responses are unavailable. A face-down defender flips up before calculation. Resolve eligible effects at their proper times and check unclear timing with a judge.',
  'Duel & match':
    'One game is a duel. Usually the first to win two duels wins the match. Start each duel with five cards and 8,000 Life Points each.',
  'Deck & hand':
    'Your Deck is the face-down draw pile. Your hand is the cards only you see. Draw from the top. A search lets you choose a specified card, then shuffle.',
  'Field & zones':
    'There are five Main Monster Zones in front and five Spell and Trap Zones behind them. The Field Zone is separate. Two Extra Monster Zones sit between players.',
  'Card types':
    'Monsters have ATK. Their type, like Beast, is different from their Attribute, like EARTH. Spells are green. Traps are pink. A Normal Monster has no effect.',
  'ATK & DEF':
    'Upright means attacking. Sideways means defending. ATK against ATK deals the difference to the weaker side. Equal positive ATK destroys both. DEF protects you from ordinary battle damage.',
  'Turn order':
    'Draw → Standby → Main 1 → Battle → Main 2 → End. The first player skips their first draw and Battle Phase. Main 2 requires a Battle Phase.',
  'Normal Summon & Set':
    'Usually once per turn in your Main Phase, summon upright or Set a monster sideways face-down. A Spell or Trap Set goes face-down in your back row.',
  'Special Summon':
    'A card or procedure brings a monster out. You can usually choose face-up Attack or Defense Position unless instructed otherwise. Check limits on your cards.',
  'Graveyard & banishment':
    'The Graveyard (GY) holds used and destroyed cards, usually face-up. Keep banished cards in a separate pile. Effects must say where they can reach.',
  'Activation & resolution':
    'Announce the effect and handle any costs and targets. Pause for responses. Carry out what the effect says when it resolves.',
  'Trigger & Chain':
    'A trigger needs an event, like a summon. Add legal effects as links. When both players pass, resolve newest first. Finish the whole Chain before starting another.',
  'Timing & speed':
    'The turn player usually acts first when the game is open. After a link, the other player gets the next fast response. Normal Spells usually start Chains. Quick effects and most Traps can respond. Only Counter Traps can respond directly to Counter Traps.',
  'Once per turn':
    'Some effects are limited by card name across all copies. Others apply to just that face-up copy. Check whether the text limits use or activation.',
  'Costs & targets':
    'A cost is paid when you activate. A target is chosen then too. Negation usually does not refund a cost. Look for the semicolon before the effect resolves.',
  'Destroy, discard, return':
    'Destroy normally sends a card to the Graveyard. Discard from hand when instructed. Return a monster to its owner’s hand, or to Extra for Extra Deck monsters.',
  'Extra Deck':
    'Up to 15 extra monsters. Black Xyz stack materials. White Synchros add Levels. Purple Fusions use listed materials. Dark blue Links use ratings and arrows.',
  'Tokens & materials':
    'Tokens represent monsters created by effects and disappear when they leave the field. Xyz materials are underneath a card. They do not occupy monster spaces.',
  'Side Deck':
    'An optional separate pile of up to 15 cards. Between duels swap equal numbers, keeping pile sizes. Restore the original list after the match. This starter list has no Side Deck.',
  'At the table':
    'Ask “Any response?” after an activation. It is okay to read a card. Pause and ask a judge when unsure. Never change what is on the table while waiting.',
}
const dictionary = () =>
  Object.entries(words)
    .map(([k, v]) => '<details><summary>' + k + '</summary><p>' + v + '</p></details>')
    .join('') +
  '<a class="rowlink" href="https://www.yugioh-card.com/en/rulebook/" target="_blank" rel="noopener">Official rulebook ↗</a><a class="rowlink" href="https://www.yugioh-card.com/en/play/fast-effect-timing/" target="_blank" rel="noopener">Response timing ↗</a><a class="rowlink" href="https://www.yugioh-card.com/en/limited/" target="_blank" rel="noopener">Forbidden & Limited List ↗</a>'
function deck() {
  show(
    cap('40 Main · 9 Extra') +
      friends() +
      '<p>Choose a card to learn its job. Tap the picture again to enlarge it.</p><input id="find" type="search" placeholder="Find a card" aria-label="Find a card">' +
      ['Monsters', 'Spells', 'Traps', 'Extra']
        .map(
          (section) =>
            '<h2>' +
            section +
            '</h2><div class="catalog">' +
            keys
              .filter((k) => cards[k].section === section)
              .map((k) =>
                btn(
                  'card:' + k,
                  face(k) +
                    '<span>' +
                    cap(cards[k].n + ' × ' + cards[k].type) +
                    '<b>' +
                    cards[k].name +
                    '</b></span>',
                  'lessonrow',
                ),
              )
              .join('') +
            '</div>',
        )
        .join('') +
      '<a href="/learn/#melffy" class="rowlink">Collection checklist →</a><div class="pair"><a href="/learn/Melffy.txt">Text list</a><a href="/learn/Melffy.ydk" download>Download YDK</a></div>',
    'deck',
  )
  $('#find').oninput = (e) =>
    document
      .querySelectorAll('.catalog button')
      .forEach(
        (b) =>
          (b.hidden = !b.textContent.toLowerCase().includes(e.target.value.trim().toLowerCase())),
      )
}
function practice() {
  show(
    cap('A few minutes at a time') +
      '<h1>Practice</h1><section class="panel"><h2>What can I do with five?</h2><p>Draw from your actual 40 cards. Pick a plan before checking the openings.</p>' +
      btn('deal', 'Deal five →', 'primary wide') +
      (db.hand ? link('hand', 'See my last hand', 'rowlink') : '') +
      '</section>' +
      link('recall', 'Three cards from memory →', 'rowlink') +
      link('words', 'Look up a word →', 'rowlink') +
      '<a class="rowlink" href="/learn/#table">Pass the phone · play together →</a><h2>Try a surprise</h2><p>Practise a decision from a lesson you have already seen.</p>' +
      btn('challenge', 'Give me a situation', 'primary wide') +
      '<h2>Favourite plays</h2>' +
      ['puppy', 'forest', 'wally', 'pinny', 'round', 'recover'].map(row).join(''),
    'practice',
  )
}
function hand(revealed = false) {
  if (!db.hand)
    db.hand = roll(
      Object.keys(kit.deck.main).flatMap((n) => Array(kit.deck.main[n]).fill(kit.names[n])),
    ).slice(0, 5)
  save()
  const options = plan(db.hand, kit)
  show(
    cap('Opening practice · five cards') +
      '<h1>Find a first move</h1><div class="panel"><div class="dealt">' +
      db.hand.map((k) => btn('card:' + k, face(k))).join('') +
      '</div><p>Assume you go first. Say which card you would use first and which one you would keep. Tap any card to read it.</p>' +
      (!revealed ? btn('plans', 'Check my options', 'primary wide') : '') +
      '</div>' +
      (revealed
        ? '<h2>Possible plans</h2><p>Choose one plan. Some starters belong on different turns. You can practise with your deal wherever it fits.</p>' +
          (options
            .map(
              ([id, k, text]) =>
                '<div class="panel"><b>' +
                cards[k].name +
                '</b><p>' +
                text +
                '</p>' +
                (supports(kit, id, db.hand)
                  ? btn('same:' + id, 'Play these five →', 'rowlink')
                  : link('play/' + id + '/guide', 'See an example setup →', 'rowlink')) +
                '</div>',
            )
            .join('') ||
            '<p>No covered opening here. Read each card, consider a Set or a defensive play and try another hand.</p>')
        : '') +
      btn('deal', 'Shuffle and deal again', 'rowlink'),
    'practice',
  )
}
function recall() {
  const core = ['Puppy', 'Beaver', 'Device', 'Book', 'Catty', 'Wally', 'Kalantosa', 'Forest']
  const rank = (k) =>
    db.memory[k]?.due <= day() ? 0 : !db.memory[k] ? (core.includes(k) ? 1 : 2) : 3
  round = {
    at: 0,
    score: 0,
    keys: roll(keys)
      .sort((a, b) => rank(a) - rank(b))
      .slice(0, 3),
  }
  flash()
}
function flash() {
  const k = round.keys[round.at]
  if (!k) {
    show(
      '<section class="panel"><h1>' +
        round.score +
        ' out of 3</h1><p>Missed cards come back sooner. Find them in the physical Deck and say what they do.</p>' +
        link('practice', 'Back to practice', 'primary wide') +
        '</section>',
      'practice',
    )
    return
  }
  const other = roll(keys).find((x) => x !== k && cards[x].section === cards[k].section) || 'Book'
  show(
    cap('Memory · ' + (round.at + 1) + ' / 3') +
      '<section class="panel"><div class="portrait">' +
      face(k) +
      '</div><h2>' +
      cards[k].name +
      '</h2><p>What job does this card do?</p><div id="reply">' +
      roll([k, other])
        .map((x) => btn('answer:' + x, cards[x].job, 'rowlink'))
        .join('') +
      '</div></section>',
    'practice',
  )
}
function progress() {
  const done = order.filter((k) => db.stats[k]?.done),
    due = order.filter((k) => db.stats[k]?.due <= day())
  show(
    cap('Saved in this browser') +
      '<h1>Your garden</h1><div class="panel"><h2>' +
      done.length +
      ' of ' +
      order.length +
      ' lessons</h2><progress value="' +
      done.length +
      '" max="' +
      order.length +
      '"></progress><p>' +
      done.filter((k) => db.stats[k].clean).length +
      ' completed independently · ' +
      order.filter((k) => db.stats[k]?.paper).length +
      ' tried on paper</p></div>' +
      Object.values(db.saved)
        .map((r) =>
          link(
            'play/' + r.id + '/' + r.mode,
            'Resume ' + lessons[r.id].title + ' · move ' + (r.i + 1),
            'rowlink',
          ),
        )
        .join('') +
      '<h2>Revisit</h2>' +
      (order
        .filter((k) => db.stats[k]?.retry != null)
        .map((k) => btn('retry:' + k, 'Try the missed move · ' + lessons[k].title, 'rowlink'))
        .join('') || '<p>No missed decisions waiting.</p>') +
      '<h2>Due today</h2>' +
      (due.map(row).join('') || '<p>Your next reviews will appear here.</p>') +
      link('path', 'All lessons →', 'rowlink') +
      link('practice', 'Practice tools', 'rowlink'),
    'progress',
  )
}
function route() {
  pause()
  dialog.close()
  const [page, id, m] = location.hash.slice(1).split('/')
  if (page === 'trail') enterTrail()
  else if (page === 'play' && Object.hasOwn(lessons, id) && Object.hasOwn(modes, m)) begin(id, m)
  else if (page === 'words') show('<h1>Small dictionary</h1>' + dictionary(), 'practice')
  else if (page === 'hand') hand()
  else {
    const pages = { path, home, practice, progress: garden, history: progress, deck, recall }
    ;(Object.hasOwn(pages, page) ? pages[page] : home)()
  }
  window.scrollTo(0, 0)
}
function launch(k, m, i = 0, hand = null, review = false) {
  dialog.close()
  pause()
  history.pushState(null, '', '#play/' + k + '/' + m)
  begin(k, m, true, i, hand, review)
  window.scrollTo(0, 0)
}
document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-action]')
  if (!target) {
    if (e.target.closest('a') && dialog.open) dialog.close()
    return
  }
  const [op, k, m] = target.dataset.action.split(':')
  if (
    location.hash === '#trail' &&
    ['takeTurn', 'showMe', 'check', 'choose', 'pick', 'go', 'speak', 'tools'].includes(op)
  ) {
    trailAction(op, k)
    return
  }
  if (op === 'duo') together(+k, +m)
  if (op === 'togetherDone') {
    const id = tables[k][1]
    db.stats[id] ??= {}
    db.stats[id].paper = true
    save()
    dialog.close()
    if (location.hash === '#progress') garden()
    else {
      const button = main.querySelector('[data-action="duo:' + k + ':0"]')
      if (button) button.textContent = '✓ Practised together'
    }
  }
  if (op === 'menu') menu(k)
  if (op === 'start')
    launch(k, m, 0, l?.id === k && document.body.classList.contains('lesson') ? run?.hand : null)
  if (op === 'retry') launch(k, 'predict', db.stats[k].retry, db.stats[k].missedHand, true)
  if (op === 'card') profile(k)
  if (op === 'paper') paper(k)
  if (op === 'paperDone') {
    db.stats[k] ??= {}
    db.stats[k].paper = true
    save()
    dialog.close()
    if (location.hash === '#progress') garden()
  }
  if (op === 'zoom') {
    const button = $('dialog .enlarge')
    button.setAttribute('aria-pressed', button.getAttribute('aria-pressed') !== 'true')
    dialog.scrollTop = 0
  }
  if (op === 'close') dialog.close()
  if (op === 'choose' && run.mode !== 'watch') choose(+k)
  if (op === 'continue') advance()
  if (op === 'step') {
    pause()
    advance()
  }
  if (op === 'play') {
    playing = !playing
    render()
  }
  if (op === 'speed') {
    db.speed = db.speed === 2 ? 0.5 : db.speed === 0.5 ? 1 : 2
    save()
    render()
  }
  if (op === 'restart') launch(l.id, run.mode, run.start, run.hand, run.review)
  if (op === 'undo' && run.i > run.start) {
    pause()
    run.i--
    run.rewind = true
    run.hint = false
    feedback = ''
    render(true)
  }
  if (op === 'hint') {
    run.hints++
    run.hint = true
    render()
  }
  if (op === 'words') modal('<h2>Look up a word</h2>' + dictionary())
  if (op === 'goal')
    modal(
      cap('This lesson') +
        '<h2>' +
        l.title +
        '</h2><p>' +
        l.goal +
        '</p>' +
        btn('paper:' + l.id, 'Try on paper', 'rowlink'),
    )
  if (op === 'options')
    modal(
      '<h2>Board settings</h2>' +
        btn('menu:' + l.id, 'Change practice mode', 'rowlink') +
        btn('motion', db.reduce ? 'Turn on motion' : 'Reduce motion', 'rowlink') +
        btn('size', db.large ? 'Standard text' : 'Larger text', 'rowlink') +
        btn('paper:' + l.id, 'On paper', 'rowlink'),
    )
  if (op === 'motion' || op === 'size') {
    const field = op === 'size' ? 'large' : 'reduce'
    db[field] = !db[field]
    document.body.classList.toggle('large', !!db.large)
    save()
    dialog.close()
  }
  if (op === 'listen') {
    pause()
    if (window.speechSynthesis)
      window.speechSynthesis.speak(
        new SpeechSynthesisUtterance(
          st ? st.prompt + (helping() || feedback ? ' ' + st.why : '') : l.goal,
        ),
      )
    else modal('<p>Speech is unavailable in this browser.</p>')
  }
  if (op === 'pile')
    modal(
      '<h2>' +
        place[k] +
        '</h2><p>' +
        s[k].length +
        ' cards here. Piles are shown for learning.</p>' +
        [...new Set(s[k].map((c) => c.k))]
          .map((x) => btn('card:' + x, icon(x) + cards[x].name, 'lessonrow'))
          .join(''),
    )
  if (op === 'deal') {
    delete db.hand
    if (location.hash === '#hand') {
      hand()
      window.scrollTo(0, 0)
    } else location.hash = 'hand'
  }
  if (op === 'plans') hand(true)
  if (op === 'same') launch(k, 'guide', 0, db.hand)
  if (op === 'challenge') {
    const eligible = order.filter(
      (x) => db.stats[x]?.done && lessons[x].steps.some((a, i) => i && a.choices.length > 1),
    )
    const id = roll(eligible)[0] || 'hello'
    const i = roll(
      lessons[id].steps.map((a, i) => (i && a.choices.length > 1 ? i : 0)).filter(Boolean),
    )[0]
    launch(id, 'predict', i)
  }
  if (op === 'answer') {
    const id = round.keys[round.at],
      ok = k === id
    if (ok) round.score++
    const level = ok ? (db.memory[id]?.level || 0) + 1 : 0
    db.memory[id] = { level, due: day() + [0, 1, 3, 7][Math.min(3, level)] }
    save()
    $('#reply').innerHTML =
      '<h3>' +
      (ok ? 'You got it.' : 'Remember this one') +
      '</h3><p>' +
      cards[id].text +
      '</p>' +
      btn('nextFlash', 'Next →', 'primary wide')
  }
  if (op === 'nextFlash') {
    round.at++
    flash()
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.onhashchange = route
document.body.classList.toggle('large', !!db.large)
route()
