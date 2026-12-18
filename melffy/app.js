import { collection, keys } from './cards.js'
import { lessons, chapters } from './course.js'
import { order, position, lessonStep, supports, modes, nextLesson, complete, plan } from './engine.js'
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
const btn = (cmd, label, cls = '') => `<button data-action="${cmd}" class="${cls}">${label}</button>`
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
const face = (k) =>
  `<span class="cardface"><span class="frame">${scan(k)}</span><b>${k}</b></span>`
const pages = {
  home: 'Today',
  path: 'Lessons',
  practice: 'Practice',
  deck: 'My cards',
  progress: 'Progress',
}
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
      (c.id ? '<button class="enlarge" data-action="zoom" aria-label="Enlarge card" aria-pressed="false">' + scan(k) + '</button>' : scan(k)) +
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
function home() {
  const resume = db.saved[db.last] || Object.values(db.saved).at(-1),
    id = resume?.id || nextLesson(db.stats),
    a = lessons[id],
    done = order.filter((k) => db.stats[k]?.done).length
  const missed = order.find((k) => db.stats[k]?.retry != null)
  const first = !done && !resume
  show(
    `<section class="welcome"><img src="/learn/meadow.svg" alt=""><div>${cap(first ? 'A first duel for Paris' : 'Paris’s practice garden')}<h1>${first ? 'Hello, Paris!' : resume ? 'Welcome back!' : 'Ready, Paris?'}</h1><p>${first ? 'Meet Puppy and learn to play Yu-Gi-Oh! one move at a time. No cards needed.' : a.goal}</p></div>${link('play/' + id + '/' + (resume?.mode || 'guide'), first ? 'Meet Puppy →' : (resume ? 'Resume · ' : 'Next · ') + a.title + ' →', 'primary wide')}</section>
 <div class="heading"><h2>Your path</h2>${link('path', 'All lessons →')}</div>
 <div class="panel">${cap('Chapter ' + a.chapter + ' · ' + chapters[a.chapter - 1].title)}<h3>${a.title}</h3><progress value="${done}" max="${order.length}"></progress><p>${done} of ${order.length} lessons practised</p><div class="pair">${link('play/' + id + '/watch', '▷ Watch first')}${btn('paper:' + id, 'Try on paper')}</div></div>
 ${missed ? btn('retry:' + missed, 'Revisit one tricky move · ' + lessons[missed].title, 'rowlink') : ''}
 <div class="heading"><h2>Do a little more</h2></div>
 ${link('recall', '🌱 Remember three cards →', 'rowlink')}<a href="/learn/#table" class="rowlink">☀ Play together →</a>
 <p class="fine">Your progress stays in this browser. Open My cards to enlarge any card and learn what it does.</p>`,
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
      (resume ? link('play/' + k + '/' + resume.mode, 'Resume move ' + (resume.i + 1), 'rowlink') : '') +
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
      btn('paperDone:' + k, db.stats[k]?.paper ? 'Practise again ✓' : 'We tried this', 'primary wide'),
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
      '" data-action="card:Puppy" class="sample">' + scan('Puppy') + '<span>' +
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
  if (playing && st)
    timer = setTimeout(() => advance(), Math.max(3300, st.why.length * 48) / (db.speed || 1))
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
      '<h1>Paris’s cards</h1><p>Choose a card to learn its job. Tap the picture again to enlarge it.</p><input id="find" type="search" placeholder="Find a card" aria-label="Find a card">' +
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
        (b) => (b.hidden = !b.textContent.toLowerCase().includes(e.target.value.trim().toLowerCase())),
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
  const rank = (k) => (db.memory[k]?.due <= day() ? 0 : !db.memory[k] ? (core.includes(k) ? 1 : 2) : 3)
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
      link('path', 'All lessons →', 'rowlink'),
    'progress',
  )
}
function route() {
  pause()
  dialog.close()
  const [page, id, m] = location.hash.slice(1).split('/')
  if (page === 'play' && Object.hasOwn(lessons, id) && Object.hasOwn(modes, m)) begin(id, m)
  else if (page === 'words') show('<h1>Small dictionary</h1>' + dictionary(), 'practice')
  else if (page === 'hand') hand()
  else {
    const pages = { path, home, practice, progress, deck, recall }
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
    if (location.hash === '#progress') progress()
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
