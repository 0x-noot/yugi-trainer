(() => {
  'use strict';
  const content = document.getElementById('content');
  const imageBase = document.body.dataset.cardBase || 'cards';
  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const head = (title, sub, pill = '') => `<div class="section-head"><div><h2>${esc(title)}</h2><p>${esc(sub)}</p></div>${pill ? `<span class="pill">${esc(pill)}</span>` : ''}</div>`;

  async function start() {
    const [course, deck, passcodes, officialIds] = await Promise.all(
      ['curriculum.json', 'deck.json', 'passcodes.json', 'official-ids.json'].map(async file => {
        const response = await fetch(file);
        if (!response.ok) throw new Error(`${file}: ${response.status}`);
        return response.json();
      })
    );
    const { lessons, scenarios, roles, featured } = course;
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(course.storageKey) || '{}') || {}; } catch {}
    const validDone = Array.isArray(saved.done) ? saved.done.filter(i => Number.isInteger(i) && i >= 0 && i < lessons.length) : [];
    const state = { ...saved, done: [...new Set(validDone)], routeDone: !!saved.routeDone, notes: typeof saved.notes === 'string' ? saved.notes : '' };
    const sprint = course.cardSprint;
    const sprintKey = `${course.storageKey}-sprint-v1`;
    let sprintHistory = { questions: {}, rounds: 0 };
    try {
      const priorSprint = JSON.parse(localStorage.getItem(sprintKey) || '{}');
      if (priorSprint?.questions && typeof priorSprint.questions === 'object' && !Array.isArray(priorSprint.questions)) sprintHistory.questions = priorSprint.questions;
      if (Number.isInteger(priorSprint?.rounds) && priorSprint.rounds >= 0) sprintHistory.rounds = priorSprint.rounds;
    } catch {}
    let sprintRound = null, sprintTimer = null;
    const sprintSettings = { zone: 'all', length: '10', kind: 'mixed', seconds: '0' };
    const pathway = course.learningPath;
    const workbookKey = `${course.storageKey}-course-v1`;
    let workbook = { chapters: {}, checks: {}, drafts: {} };
    try {
      const old = JSON.parse(localStorage.getItem(workbookKey) || '{}');
      for (const group of ['chapters', 'checks', 'drafts']) {
        if (old?.[group] && typeof old[group] === 'object' && !Array.isArray(old[group])) workbook[group] = old[group];
      }
    } catch {}
    let chapterPart = 0;
    const cardSlug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const fluency = course.fluency;
    const fluencyKey = `${course.storageKey}-fluency-v1`;
    let learned = { recall: {}, positions: {} };
    try {
      const prior = JSON.parse(localStorage.getItem(fluencyKey) || '{}');
      for (const group of ['recall', 'positions']) {
        if (prior?.[group] && typeof prior[group] === 'object' && !Array.isArray(prior[group])) learned[group] = prior[group];
      }
    } catch {}
    let recallQueue = [], recallIndex = 0, recallRevealed = false, lineStep = 0, positionChoice = null;
    let view = 'lessons', lessonIndex = null, choice = null, routeIndex = 0, routeChoice = null, zone = 'main', query = '', coreOnly = true;

    document.title = `${course.title} · Learn the cards and the plan`;
    document.getElementById('brand-name').textContent = course.shortName;
    document.getElementById('brand-mark').textContent = course.mark;
    document.getElementById('hero-title').innerHTML = `${esc(course.hero[0])}<br><em>${esc(course.hero[1])}</em>`;
    document.getElementById('hero-intro').textContent = course.intro;
    document.getElementById('eyebrow').textContent = course.eyebrow;
    document.getElementById('deck-status').textContent = course.deckStatus;
    document.querySelector('[data-view="fluency"]').hidden = !fluency;
    document.querySelector('[data-view="course"]').hidden = !pathway;
    document.querySelector('[data-view="arcade"]').hidden = !sprint;
    if (pathway) {
      document.body.classList.add('guided-academy');
      document.querySelector('[data-view="lessons"] span').textContent = '↳';
      for (const [view, label] of [['arcade','02'], ['fluency','03'], ['route','04'], ['deck','05'], ['notes','06']]) document.querySelector(`[data-view="${view}"] span`).textContent = label;
      document.querySelector('[data-view="lessons"]').childNodes[1].textContent = ' Quick intro ';
      document.querySelector('.progress-label').textContent = 'full-course chapters studied';
      document.querySelector('[data-view="fluency"] small').textContent = 'PRACTISE';
    }
    document.querySelectorAll('[data-academy]').forEach(a => {
      if (a.dataset.academy === course.id) a.setAttribute('aria-current', 'page');
    });

    function save() {
      try { localStorage.setItem(course.storageKey, JSON.stringify(state)); } catch {}
      updateProgress();
    }
    function updateProgress() {
      const n = state.done.length;
      const studied = pathway ? pathway.chapters.filter(ch => workbook.chapters[ch.id]?.studied).length : n;
      const total = pathway ? pathway.chapters.length : lessons.length;
      document.getElementById('progress-number').textContent = `${studied} / ${total}`;
      document.getElementById('lesson-count').textContent = `${n}/${lessons.length}`;
      document.getElementById('progress-fill').style.width = `${100 * studied / total}%`;
      if (pathway) {
        const nextChapter = pathway.chapters.find(ch => !workbook.chapters[ch.id]?.studied);
        document.getElementById('course-count').textContent = `${studied}/${total}`;
        document.getElementById('progress-tip').textContent = nextChapter ? `Continue: ${nextChapter.title}` : 'Course studied. Play Card Sprint, then explore fluency when ready.';
        return;
      }
      const next = lessons.findIndex((_, i) => !state.done.includes(i));
      document.getElementById('progress-tip').textContent = next < 0 ? (fluency ? 'Foundations complete. Continue with Deck fluency: recall, lines and later turns.' : 'Knowledge checks complete. Revisit any lesson or the decision lab.') : `Next: Lesson ${next + 1} · ${lessons[next].title}`;
    }
    function go(hash) {
      if (location.hash === hash) navigate();
      else location.hash = hash;
    }
    function navigate() {
      stopSprintTimer();
      const hash = location.hash.slice(1);
      const match = /^lesson-(\d+)$/.exec(hash);
      lessonIndex = match && Number(match[1]) > 0 && Number(match[1]) <= lessons.length ? Number(match[1]) - 1 : null;
      view = sprint && (hash === 'arcade' || hash === 'arcade-play') ? 'arcade' : pathway && (!hash || hash === 'course' || hash.startsWith('chapter-') || hash.startsWith('guide-') || hash.startsWith('course-stage-')) ? 'course' : fluency && /^(fluency|game-review|recall|lines|positions|line-.+|position-.+)$/.test(hash) ? 'fluency' : lessonIndex !== null ? 'lessons' : ({ decisions: 'route', cards: 'deck', notes: 'notes' }[hash] || 'lessons');
      choice = null; chapterPart = 0;
      lineStep = 0; positionChoice = null;
      document.querySelectorAll('[data-view]').forEach(button => button.classList.toggle('active', button.dataset.view === view));
      render();
      content.focus();
    }
    function render() {
      if (view === 'arcade') renderSprint();
      else if (view === 'course') renderCourse();
      else if (view === 'lessons') lessonIndex === null ? renderLessons() : renderLesson();
      else if (view === 'route') renderRoute();
      else if (view === 'deck') renderDeck();
      else if (view === 'fluency') renderFluency();
      else renderNotes();
    }
    function cardFace([name, kind, description]) {
      return `<article class="spotlight-card"><div class="card-portrait">${passcodes[name] ? `<img src="${imageBase}/${passcodes[name]}.jpg" alt="${esc(name)} card image" loading="eager">` : ''}<span>${esc(course.mark)}</span></div><div><span class="role">${esc(kind)}</span><h3>${esc(name)}</h3><p>${esc(description)}</p>${guideLink(name)} ${officialLink(name)}</div></article>`;
    }
    function officialLink(name) {
      return officialIds[name] ? `<a href="https://www.db.yugioh-card.com/yugiohdb/card_search.action?cid=${officialIds[name]}&amp;ope=2&amp;request_locale=en" target="_blank" rel="noreferrer">Official card text ↗</a>` : '';
    }
    function renderLessons() {
      content.innerHTML = head('Start with a few names', 'Read at your own pace. Every lesson includes a worked example and one knowledge check.', `${lessons.length} SHORT LESSONS`)
        + (pathway ? `<a class="fluency-callout" href="#course"><span class="step-kicker">Your full learning path</span><h3>The introduction is only a beginning.</h3><p>Study 24 detailed chapters with coached practice before independent fluency.</p><strong>Open the full course →</strong></a>` : fluency ? `<a class="fluency-callout" href="#fluency"><span class="step-kicker">After the first 12 lessons</span><h3>Know the opening. Learn the next decision.</h3><p>Recall the cards, follow complete worked lines and study interruptions, follow-up turns and finishing damage.</p><strong>Open Deck fluency →</strong></a>` : '')
        + `<div class="onboarding-note"><strong>Begin here:</strong> ${esc(course.startNote)}</div>`
        + `<div class="lesson-list">${lessons.map((lesson, i) => `<a class="lesson-card" href="#lesson-${i + 1}"><span class="lesson-no">${String(i + 1).padStart(2, '0')}</span><span><span class="stage-label">${esc(lesson.stage)}</span><h3>${esc(lesson.title)}</h3><p>${esc(lesson.subtitle)}</p></span><span class="${state.done.includes(i) ? 'done' : 'notdone'}">${state.done.includes(i) ? '✓ Learned' : 'Open →'}</span></a>`).join('')}</div>`;
    }
    function renderLesson() {
      const lesson = lessons[lessonIndex];
      const order = [[0, 1, 2], [1, 2, 0], [2, 0, 1]][lessonIndex % 3];
      const example = lesson.example;
      content.innerHTML = `<a class="back" href="#lessons">← All lessons</a>` + head(lesson.title, lesson.subtitle, `LESSON ${lessonIndex + 1} / ${lessons.length}`)
        + `<div class="lesson-lead"><span class="stage-label">${esc(lesson.stage)}</span><p>${esc(lesson.lead)}</p></div>`
        + `<div class="step-kicker">Meet these cards</div><div class="spotlight-list">${lesson.cards.map(cardFace).join('')}</div>`
        + `<div class="content-grid">${lesson.blocks.map(([title, text]) => `<article class="card"><h3>${esc(title)}</h3><p>${esc(text)}</p></article>`).join('')}</div>`
        + `<section class="worked-example"><div class="step-kicker">Worked example · read it through</div><h3>${esc(example.title)}</h3><p>${esc(example.setup)}</p><ol>${example.steps.map(step => `<li>${esc(step)}</li>`).join('')}</ol><div class="keyline">${esc(example.takeaway)}</div></section>`
        + `<section class="quiz"><div class="step-kicker">One quick check</div><h3>${esc(lesson.q)}</h3><div class="quiz-options">${order.map(i => `<button class="option ${choice === i ? 'selected' : ''}" data-choice="${i}" aria-pressed="${choice === i}">${esc(lesson.options[i])}</button>`).join('')}</div><div id="feedback" aria-live="polite"></div><div class="actions"><button class="primary" id="check">Check answer</button><button class="secondary" id="next" ${state.done.includes(lessonIndex) ? '' : 'hidden'}>${lessonIndex === lessons.length - 1 ? 'Open decision lab →' : 'Next lesson →'}</button></div></section>`;
      content.querySelectorAll('[data-choice]').forEach(button => button.onclick = () => { choice = Number(button.dataset.choice); renderLesson(); });
      document.getElementById('check').onclick = () => {
        if (choice === null) { document.getElementById('feedback').textContent = 'Choose an answer first.'; return; }
        const good = choice === lesson.answer;
        document.getElementById('feedback').innerHTML = `<div class="feedback ${good ? 'good' : 'bad'}">${good ? 'Correct. ' : 'Try again. '}${esc(lesson.explain)}</div>`;
        if (good) { state.done = [...new Set([...state.done, lessonIndex])]; save(); document.getElementById('next').hidden = false; }
      };
      document.getElementById('next').textContent = lessonIndex === lessons.length - 1 && pathway ? 'Continue to the full course →' : lessonIndex === lessons.length - 1 && fluency ? 'Continue to Deck fluency →' : document.getElementById('next').textContent;
      document.getElementById('next').onclick = () => go(lessonIndex === lessons.length - 1 ? (pathway ? '#course' : fluency ? '#fluency' : '#decisions') : `#lesson-${lessonIndex + 2}`);
    }
    function renderRoute() {
      const done = routeIndex >= scenarios.length;
      content.innerHTML = head('Decision lab', 'Apply what you read to a stated situation. You can revisit any decision.', state.routeDone ? 'CLEARED' : `${scenarios.length} DECISIONS`)
        + `<div class="route-progress">${scenarios.map((_, i) => `<i class="${i < routeIndex ? 'complete' : i === routeIndex && !done ? 'current' : ''}"></i>`).join('')}</div>`;
      if (done) {
        content.innerHTML += `<div class="step-card"><h3>Decision lab complete.</h3><p>Explain one choice in your own words, or revisit the lesson that needed a second attempt.</p><div class="actions"><button class="secondary" id="reset-route">Review again</button><a class="primary button-link" href="#notes">Open study notes →</a></div></div>`;
        document.getElementById('reset-route').onclick = () => { routeIndex = 0; routeChoice = null; renderRoute(); };
        return;
      }
      const scenario = scenarios[routeIndex];
      const order = [[1, 0, 2], [2, 1, 0], [0, 2, 1]][routeIndex % 3];
      content.innerHTML += `<div class="step-card"><div class="step-kicker">${esc(scenario.stage)} · decision ${routeIndex + 1} of ${scenarios.length}</div><h3>${esc(scenario.prompt)}</h3><div class="quiz-options">${order.map(i => `<button class="option ${routeChoice === i ? 'selected' : ''}" data-route="${i}" aria-pressed="${routeChoice === i}">${esc(scenario.options[i])}</button>`).join('')}</div><div id="route-feedback" aria-live="polite"></div><div class="actions"><button class="primary" id="route-check">Check answer</button><button class="secondary" id="route-next" hidden>${routeIndex === scenarios.length - 1 ? 'Finish' : 'Next decision →'}</button></div></div>`;
      content.querySelectorAll('[data-route]').forEach(button => button.onclick = () => { routeChoice = Number(button.dataset.route); renderRoute(); });
      document.getElementById('route-check').onclick = () => {
        if (routeChoice === null) { document.getElementById('route-feedback').textContent = 'Choose an answer first.'; return; }
        const good = routeChoice === scenario.answer;
        document.getElementById('route-feedback').innerHTML = `<div class="feedback ${good ? 'good' : 'bad'}">${good ? 'Correct. ' : 'Try again. '}${esc(scenario.why)}</div>`;
        if (good) document.getElementById('route-next').hidden = false;
      };
      document.getElementById('route-next').onclick = () => {
        routeIndex++; routeChoice = null;
        if (routeIndex === scenarios.length) { state.routeDone = true; save(); }
        renderRoute();
      };
    }
    function renderDeck() {
      const totals = ['main', 'extra', 'side'].map(key => Object.values(deck[key]).reduce((a, b) => a + b, 0)).join(' / ');
      const cards = Object.entries(deck[zone]).filter(([name]) => (name + ' ' + (roles[name] || []).join(' ')).toLowerCase().includes(query.toLowerCase()) && (query || !coreOnly || featured.includes(name)));
      content.innerHTML = head('Card map', 'Look up a name or a job without memorizing the whole list.', totals)
        + `<div class="onboarding-note">${esc(course.deckIntro)}</div>`
        + `<div class="deck-toolbar">${[['main', 'Main'], ['extra', 'Extra'], ['side', 'Side']].map(([key, label]) => `<button class="${zone === key ? 'active' : ''}" data-zone="${key}">${label}</button>`).join('')}<button id="core-toggle" class="${coreOnly ? 'active' : ''}">${coreOnly ? 'Learn first ✓' : 'Every card'}</button><input id="deck-search" type="search" placeholder="Search name or job" aria-label="Search deck" value="${esc(query)}"></div>`
        + `<div class="deck-list">${cards.map(([name, count]) => `<article class="deck-card"><div class="deck-card-top"><div class="deck-art">${passcodes[name] ? `<img src="${imageBase}/${passcodes[name]}.jpg" alt="${esc(name)} card image" loading="lazy">` : ''}</div><div><span class="qty">${count}×</span><span class="name">${esc(name)}</span></div></div><div class="cue">${esc(roles[name]?.[1] || 'Read the full text before choosing this card.')}</div><span class="role">${esc(roles[name]?.[0] || 'Utility')}</span><div class="card-text-link">${guideLink(name)} ${officialLink(name)}</div></article>`).join('') || '<p class="mini">No cards match this view.</p>'}</div>`;
      content.querySelectorAll('[data-zone]').forEach(button => button.onclick = () => { zone = button.dataset.zone; if (zone === 'side') coreOnly = false; renderDeck(); });
      document.getElementById('core-toggle').onclick = () => { coreOnly = !coreOnly; renderDeck(); };
      document.getElementById('deck-search').oninput = event => { query = event.target.value; renderDeck(); const input = document.getElementById('deck-search'); input.focus(); };
    }
    function renderNotes() {
      content.innerHTML = head('Review & study notes', 'Save the explanation that makes a card or decision click for you.', 'YOUR STUDY SPACE')
        + `<div class="content-grid">${course.studyPlan.map(([title, text]) => `<article class="card"><h3>${esc(title)}</h3><p>${esc(text)}</p></article>`).join('')}</div>`
        + `<section class="quiz"><h3>Your notes</h3><p>${esc(course.notesPrompt)}</p><textarea id="notes" maxlength="10000" aria-label="Study notes" placeholder="A card I understand now… A question I still have…">${esc(state.notes)}</textarea><div class="actions"><button class="primary" id="save-notes">Save notes</button><span id="saved-message" aria-live="polite"></span></div></section>`
        + `<section class="study-glossary"><h3>Useful language</h3><dl>${course.glossary.map(([term, definition]) => `<div><dt>${esc(term)}</dt><dd>${esc(definition)}</dd></div>`).join('')}</dl></section>`
        + `<div class="card"><h3>When you choose to practise</h3><p>The saved deck is ready to import after your studies.</p><div class="actions"><a class="primary button-link" href="dueling-nexus.ydk" download>↓ Download Nexus import</a><a href="deck-list.md">Read exact deck list ↗</a></div></div>`;
      document.getElementById('save-notes').onclick = () => { state.notes = document.getElementById('notes').value; save(); document.getElementById('saved-message').textContent = 'Saved in this browser.'; };
    }
    function saveSprint() {
      try { localStorage.setItem(sprintKey, JSON.stringify(sprintHistory)); } catch {}
    }
    function shuffle(items) {
      const copy = [...items];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    }
    function stopSprintTimer() {
      if (sprintTimer !== null) clearInterval(sprintTimer);
      sprintTimer = null;
      if (sprintRound?.deadline && sprintRound.answer === undefined) {
        sprintRound.remainingMs = Math.max(0, sprintRound.deadline - Date.now());
        sprintRound.deadline = null;
      }
    }
    function sprintPool() {
      return sprint.questions.filter(q => (sprintSettings.zone === 'all' || sprintSettings.zone === 'engine' ? sprintSettings.zone === 'all' || /^(Lunalight |Luna Light |Tri-Brigade|Fire Formation|Polymerization|Heavy Polymerization|Foolish Burial)/.test(q.card) : !!deck[sprintSettings.zone][q.card]) && (sprintSettings.kind === 'mixed' || q.kind === sprintSettings.kind));
    }
    function startSprint(mistakes = null) {
      stopSprintTimer();
      const pool = mistakes || sprintPool();
      if (!pool.length) return;
      // One prompt per card per ordinary round. Both question types return over repeated rounds.
      const names = shuffle([...new Set(pool.map(q => q.card))]);
      names.sort((a, b) => {
        const priority = name => {
          const records = pool.filter(q => q.card === name).map(q => sprintHistory.questions[q.id]);
          return records.some(r => r?.lastCorrect === false) ? 0 : records.some(r => !r) ? 1 : 2;
        };
        return priority(a) - priority(b);
      });
      let selected = mistakes ? shuffle(pool) : names.map(name => {
        const questions = shuffle(pool.filter(q => q.card === name));
        questions.sort((a,b) => {
          const rank = q => sprintHistory.questions[q.id]?.lastCorrect === false ? 0 : !sprintHistory.questions[q.id] ? 1 : 2;
          return rank(a) - rank(b);
        });
        return questions[0];
      });
      if (!mistakes && sprintSettings.length !== 'all') selected = selected.slice(0, Number(sprintSettings.length));
      sprintRound = { questions: selected, index: 0, answer: undefined, score: 0, streak: 0, bestStreak: 0, results: [], orders: selected.map(q => shuffle(q.options.map((_, i) => i))), remainingMs: Number(sprintSettings.seconds) * 1000, seconds: Number(sprintSettings.seconds), deadline: null, finished: false };
      go('#arcade-play');
    }
    function renderSprint() {
      if (location.hash === '#arcade-play' && sprintRound) {
        if (sprintRound.finished || sprintRound.index >= sprintRound.questions.length) renderSprintResults();
        else renderSprintQuestion();
        return;
      }
      const seen = new Set(sprint.questions.filter(q => sprintHistory.questions[q.id]).map(q => q.card)).size;
      const missed = sprint.questions.filter(q => sprintHistory.questions[q.id]?.lastCorrect === false);
      const bankCards = new Set(sprint.questions.map(q => q.card)).size;
      content.innerHTML = head('Card Sprint', sprint.intro, 'LEARN → PLAY → FLUENCY')
        + `<section class="sprint-intro"><span class="step-kicker">Small rounds. Quick feedback. Another try.</span><h3>Know the card before the next play.</h3><p>Every card gets a job question and a condition question. Answer with four big choices, build a streak, then read why. New cards and recent misses come first; no duplicate cards in a normal round.</p><div class="sprint-stats"><div><strong>${seen} / ${bankCards}</strong><span>distinct cards seen</span></div><div><strong>${sprint.questions.length}</strong><span>questions to mix</span></div><div><strong>${Number(sprintHistory.rounds || 0)}</strong><span>rounds finished</span></div></div><p class="mini">Your exact 40 / 15 / 15 has ${bankCards} distinct names. Main/Side duplicates share a guide; repeated physical copies do not have different effects.</p></section>`
        + `<section class="card sprint-settings"><h3>Choose your round</h3><div class="sprint-config"><label>Cards<select id="sprint-zone">${[['all','Whole deck'],['engine','Lunalight engine'],['main','Main Deck'],['extra','Extra Deck'],['side','Side Deck']].map(([v,t]) => `<option value="${v}" ${sprintSettings.zone === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>Questions<select id="sprint-length">${[['5','5 · quick warm-up'],['10','10 · standard round'],['20','20 · longer round'],['all','Every selected card']].map(([v,t]) => `<option value="${v}" ${sprintSettings.length === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>Focus<select id="sprint-kind">${[['mixed','Jobs + conditions'],['job','What each card does'],['rule','Rules + common traps']].map(([v,t]) => `<option value="${v}" ${sprintSettings.kind === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>Pace<select id="sprint-seconds">${[['0','Relaxed · no timer'],['30','30 seconds per question'],['20','20 seconds per question']].map(([v,t]) => `<option value="${v}" ${sprintSettings.seconds === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div><div class="actions"><button class="primary" id="sprint-start">Start Card Sprint ✦</button>${sprintRound && !sprintRound.finished ? '<a class="secondary button-link" href="#arcade-play">Resume paused round →</a>' : ''}<button class="secondary" id="sprint-mistakes" ${!missed.length ? 'disabled' : ''}>Replay recent mistakes (${missed.length})</button></div><p class="mini">Correct: 1000 points + up to 500 streak bonus. Timed rounds add up to 500 speed points. No timer by default. Results stay in this browser.</p></section>`
        + `<section class="card"><h3>Where this fits</h3><p>Full course → Card Sprint → Deck fluency. Use this game to make card jobs and conditions familiar, then practise longer lines and board decisions. Scores measure this quiz session, not match skill.</p><div class="actions"><a href="#course">Return to the full course →</a><a href="#fluency">Continue to Deck fluency →</a></div></section>`;
      for (const name of ['zone','length','kind','seconds']) document.getElementById(`sprint-${name}`).onchange = event => { sprintSettings[name] = event.target.value; };
      document.getElementById('sprint-start').onclick = () => startSprint();
      document.getElementById('sprint-mistakes').onclick = () => startSprint(missed);
    }
    function renderSprintQuestion() {
      const round = sprintRound;
      const q = round.questions[round.index];
      const answered = round.answer !== undefined;
      const remaining = round.seconds ? Math.ceil(round.remainingMs / 1000) : null;
      content.innerHTML = `<a class="back" href="#arcade">← Round settings${answered ? '' : ' · pauses timer'}</a>` + head('Card Sprint', `${q.kind === 'job' ? 'Card job' : 'Rule & condition'} · question ${round.index + 1} of ${round.questions.length}`, `✦ ${round.score} POINTS`)
        + `<div class="sprint-hud"><span>Streak <strong>${round.streak} ✦</strong></span><span>${round.seconds ? `<strong id="sprint-clock" role="timer" aria-label="Seconds remaining">${remaining}</strong> seconds` : 'Relaxed · take your time'}</span><span>${round.index + (answered ? 1 : 0)} / ${round.questions.length} answered</span></div><div class="sprint-track"><div style="width:${100 * (round.index + (answered ? 1 : 0)) / round.questions.length}%"></div></div>`
        + `<section class="sprint-question"><div class="sprint-card-face"><img src="${imageBase}/${passcodes[q.card]}.jpg" alt="${esc(q.card)} card image"><div><span class="step-kicker">${esc(course.roles[q.card][0])}</span><p>${esc(q.card)}</p><h3>${esc(q.prompt)}</h3></div></div><div class="sprint-answers">${round.orders[round.index].map((i, visible) => `<button class="sprint-answer tone-${visible} ${answered && i === q.answer ? 'is-correct' : ''} ${answered && i === round.answer && i !== q.answer ? 'is-wrong' : ''}" data-sprint-answer="${i}" ${answered ? 'disabled' : ''}><span class="sprint-symbol" aria-hidden="true">${visible + 1} ${['▲','◆','●','■'][visible]}</span><span>${esc(q.options[i])}</span>${answered && i === q.answer ? '<b>✓ Correct answer</b>' : answered && i === round.answer ? '<b>Your choice</b>' : ''}</button>`).join('')}</div></section>`
        + (answered ? `<section class="sprint-explanation" aria-live="polite"><div class="step-kicker">${round.answer === q.answer ? `+${round.results[round.index].points} points · nice connection` : round.answer === -1 ? 'Time’s up · learn this one' : 'Good one to revisit'}</div><h3>${esc(q.options[q.answer])}</h3><p>${esc(q.explain)}</p><div class="actions"><button class="primary" id="sprint-next">${round.index + 1 === round.questions.length ? 'See round results →' : 'Next card →'}</button>${guideLink(q.card)}</div><p class="mini">Read the explanation before moving on. Wrong answers and timeouts return in mistake replay.</p></section>` : `<p class="mini">Choose one answer (or press 1–4). The next screen explains the rule and the correct choice.</p>`);
      content.querySelectorAll('[data-sprint-answer]').forEach(button => button.onclick = () => answerSprint(Number(button.dataset.sprintAnswer)));
      const next = document.getElementById('sprint-next');
      if (next) next.onclick = () => {
        round.index++; round.answer = undefined; round.remainingMs = round.seconds * 1000;
        if (round.index >= round.questions.length) finishSprint();
        else renderSprintQuestion();
      };
      if (!answered && round.seconds) {
        round.deadline = Date.now() + round.remainingMs;
        sprintTimer = setInterval(() => {
          if (view !== 'arcade' || location.hash !== '#arcade-play' || !sprintRound || sprintRound.answer !== undefined) { stopSprintTimer(); return; }
          round.remainingMs = Math.max(0, round.deadline - Date.now());
          const clock = document.getElementById('sprint-clock');
          if (clock) clock.textContent = String(Math.ceil(round.remainingMs / 1000));
          if (!round.remainingMs) answerSprint(-1);
        }, 200);
      }
    }
    function answerSprint(answer) {
      const round = sprintRound;
      if (!round || round.answer !== undefined || round.finished) return;
      stopSprintTimer();
      const q = round.questions[round.index];
      round.answer = answer;
      const good = answer === q.answer;
      round.streak = good ? round.streak + 1 : 0;
      round.bestStreak = Math.max(round.bestStreak, round.streak);
      const speed = round.seconds ? Math.round(500 * round.remainingMs / (round.seconds * 1000)) : 0;
      const points = good ? 1000 + Math.min(5, round.streak - 1) * 100 + speed : 0;
      round.score += points;
      round.results.push({ id: q.id, correct: good, points, timedOut: answer === -1 });
      const previous = sprintHistory.questions[q.id] || {};
      sprintHistory.questions[q.id] = { attempts: Number(previous.attempts || 0) + 1, correct: Number(previous.correct || 0) + (good ? 1 : 0), lastCorrect: good, lastSeen: Date.now() };
      saveSprint();
      renderSprintQuestion();
      document.querySelector('.sprint-explanation').scrollIntoView({ block: 'nearest' });
    }
    function finishSprint() {
      stopSprintTimer();
      if (!sprintRound.finished) {
        sprintRound.finished = true;
        sprintHistory.rounds = Number(sprintHistory.rounds || 0) + 1;
        saveSprint();
      }
      renderSprintResults();
    }
    function renderSprintResults() {
      const round = sprintRound;
      const correct = round.results.filter(r => r.correct).length;
      const missed = round.questions.filter(q => round.results.some(r => r.id === q.id && !r.correct));
      content.innerHTML = head('Round complete!', `${correct} / ${round.questions.length} correct · ${round.seconds ? 'timed' : 'relaxed'} round`, '✦ KEEP BUILDING')
        + `<section class="sprint-intro sprint-results"><div class="sprint-burst" aria-hidden="true">✦</div><h3>${correct === round.questions.length ? 'Every card connected.' : correct ? 'More cards are becoming familiar.' : 'You have a focused set to learn.'}</h3><div class="sprint-stats"><div><strong>${round.score}</strong><span>points this round</span></div><div><strong>${round.bestStreak}</strong><span>best streak</span></div><div><strong>${missed.length}</strong><span>questions to revisit</span></div></div><p>A short round is a repetition, not a final exam. Read a guide, replay a miss, or come back later. Quiz points do not certify deck mastery.</p><div class="actions"><button class="primary" id="sprint-again">Another round ✦</button><button class="secondary" id="sprint-retry" ${!missed.length ? 'disabled' : ''}>Replay these mistakes</button><a href="#arcade">Change round settings →</a></div></section>`
        + `<section class="card"><h3>Your round review</h3><div class="sprint-review">${round.questions.map((q,i) => `<details><summary>${round.results[i]?.correct ? '✓' : '↻'} ${esc(q.card)} · ${q.kind === 'job' ? 'job' : 'condition'}</summary><p>${esc(q.prompt)}</p><p><strong>${esc(q.options[q.answer])}</strong></p><p>${esc(q.explain)}</p>${guideLink(q.card)}</details>`).join('')}</div></section><div class="actions"><a href="#course">Back to teaching →</a><a href="#fluency">Ready for longer decisions? Deck fluency →</a></div>`;
      document.getElementById('sprint-again').onclick = () => startSprint();
      document.getElementById('sprint-retry').onclick = () => startSprint(missed);
    }

    function saveWorkbook() {
      try { localStorage.setItem(workbookKey, JSON.stringify(workbook)); } catch {}
      updateProgress();
    }
    function guideLink(name) {
      return course.cardGuides?.[name] ? `<a href="#guide-${cardSlug(name)}">Learn this card →</a>` : '';
    }
    function teachingLink(id) {
      const chapter = pathway?.chapters.find(ch => ch.id === id);
      return chapter ? `<div class="teaching-link"><span>Need a slower explanation?</span><a href="#chapter-${esc(id)}">Teach me this: ${esc(chapter.title)} →</a></div>` : '';
    }
    function renderCourse() {
      const hash = location.hash.slice(1);
      if (hash.startsWith('guide-')) { renderGuide(hash.slice(6)); return; }
      const chapter = pathway.chapters.find(ch => `chapter-${ch.id}` === hash);
      if (chapter) { chapterPart = Number(workbook.chapters[chapter.id]?.part || 0); renderChapter(chapter); return; }
      const count = pathway.chapters.filter(ch => workbook.chapters[ch.id]?.studied).length;
      const next = pathway.chapters.find(ch => !workbook.chapters[ch.id]?.studied) || pathway.chapters[0];
      const stages = [...new Set(pathway.chapters.map(ch => ch.stage))];
      content.innerHTML = head(pathway.title, pathway.intro, `${pathway.chapters.length} GUIDED CHAPTERS`)
        + `<section class="course-welcome"><div class="step-kicker">Teaching first. Practice with support. Recall later.</div><h3>You do not need to arrive prepared.</h3><p>The earlier short lessons were an introduction. This course fills in the steps between recognizing a card and playing a whole turn. Keep the explanations open, use hints and read the model answers freely.</p><div class="actions"><a class="primary button-link" href="#chapter-${esc(next.id)}">${count ? 'Continue the course' : 'Begin with the deck plan'} →</a><a href="#lessons">Older 12-lesson introduction</a></div><p class="mini">${count} / ${pathway.chapters.length} chapters studied · ${Object.keys(course.cardGuides).length} card guides · ${pathway.chapters.reduce((n, ch) => n + ch.checks.length, 0)} coached exercises. Study records are not mastery scores.</p></section>`
        + `<nav class="course-stages" aria-label="Course stages">${stages.map((stage, i) => `<a href="#course-stage-${i + 1}" data-stage="${i + 1}">${esc(stage)}</a>`).join('')}</nav>`
        + stages.map((stage, stageIndex) => `<section class="course-stage" id="stage-${stageIndex + 1}"><h3>${esc(stage)}</h3><div class="lesson-list">${pathway.chapters.filter(ch => ch.stage === stage).map(ch => `<a class="lesson-card" href="#chapter-${esc(ch.id)}"><span class="lesson-no">${String(pathway.chapters.indexOf(ch) + 1).padStart(2, '0')}</span><span><h3>${esc(ch.title)}</h3><p>${esc(ch.goal)}</p><span class="mini">Explain → worked example → two coached checks</span></span><span class="${workbook.chapters[ch.id]?.studied ? 'done' : 'notdone'}">${workbook.chapters[ch.id]?.studied ? '✓ Studied' : 'Learn →'}</span></a>`).join('')}</div></section>`).join('')
        + `<section class="card"><h3>Keep reference beside practice</h3><p>The card map links to a plain-language guide for every card in your Main, Extra and Side. The advanced exercises link back to a specific teaching chapter. Your old lesson progress, recall history and notes remain separate.</p><div class="actions"><a href="#cards">Open the card map →</a><a href="#arcade">Play Card Sprint next →</a></div></section>`;
      const stageMatch = /^course-stage-([1-6])$/.exec(hash);
      if (stageMatch) document.getElementById(`stage-${stageMatch[1]}`)?.scrollIntoView({ block: 'start' });
      content.querySelectorAll('[data-stage]').forEach(link => link.onclick = event => {
        event.preventDefault();
        document.getElementById(`stage-${link.dataset.stage}`).scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    function renderGuide(slug) {
      const name = Object.keys(course.cardGuides).find(name => cardSlug(name) === slug);
      if (!name) { go('#cards'); return; }
      const guide = course.cardGuides[name];
      const chapters = pathway.chapters.filter(ch => ch.cards.includes(name));
      const locations = ['main', 'extra', 'side'].filter(zone => deck[zone][name]).map(zone => `${deck[zone][name]} ${zone}`).join(' · ');
      content.innerHTML = `<a class="back" href="#cards">← Card map</a>` + head(name, guide.job, locations)
        + cardFace([name, course.roles[name][0], guide.job]).replace(guideLink(name), '')
        + `<section class="teaching-copy"><h3>How its effects work</h3>${guide.effects.map(p => `<p>${esc(p)}</p>`).join('')}<div class="resource-check"><strong>Common mistake:</strong> ${esc(guide.caution)}</div></section>`
        + `<section class="worked-example"><div class="step-kicker">Put it in context</div><p>${esc(guide.example)}</p></section>`
        + `<section class="card"><h3>Learn it in a turn</h3><div class="guide-chapters">${chapters.map(ch => `<a href="#chapter-${esc(ch.id)}">${esc(ch.title)} →</a>`).join('')}</div></section>`
        + `<p class="mini">Plain-language teaching for the saved list. Official English card text checked November 1, 2026. Open the official text above for the exact wording.</p>`;
    }
    function renderChapter(chapter) {
      const index = pathway.chapters.indexOf(chapter);
      chapterPart = Math.min(chapterPart, 3);
      const labels = ['Understand', 'Worked example', 'Coached practice', 'Review & next'];
      const checked = chapter.checks.filter((_, i) => workbook.checks[`${chapter.id}-${i}`]?.reviewed).length;
      content.innerHTML = `<a class="back" href="#course">← Full course</a>` + head(chapter.title, chapter.goal, `CHAPTER ${index + 1} / ${pathway.chapters.length}`)
        + `<p class="stage-label">${esc(chapter.stage)}</p><nav class="chapter-tabs" aria-label="Chapter steps">${labels.map((label, i) => `<button data-part="${i}" aria-current="${chapterPart === i ? 'step' : 'false'}">${i + 1}. ${label}</button>`).join('')}</nav>`
        + `<div class="chapter-body" id="chapter-body" tabindex="-1">${chapterPart === 0 ?
          `<section class="onboarding-note">Read this first. The next step shows the idea in a concrete position; you do not need to remember it yet.</section>${chapter.sections.map(section => `<section class="teaching-copy"><h3>${esc(section.title)}</h3>${section.paragraphs.map(p => `<p>${esc(p)}</p>`).join('')}</section>`).join('')}<details class="turn-plan"><summary>Card desk · all effects, mistakes and examples</summary><div class="guide-chapters">${chapter.cards.map(name => `<details class="course-card-detail"><summary>${esc(name)}</summary><p><strong>${esc(course.cardGuides[name].job)}</strong></p>${course.cardGuides[name].effects.map(text => `<p>${esc(text)}</p>`).join('')}<div class="resource-check"><strong>Watch for:</strong> ${esc(course.cardGuides[name].caution)}</div><p><strong>Example:</strong> ${esc(course.cardGuides[name].example)}</p>${guideLink(name)} ${officialLink(name)}</details>`).join('')}</div></details>` :
          chapterPart === 1 ? `<section class="worked-example"><div class="step-kicker">Read the model before predicting</div><h3>Starting position</h3><p>${esc(chapter.example.setup)}</p><ol>${chapter.example.steps.map(step => `<li>${esc(step)}</li>`).join('')}</ol><div class="keyline">${esc(chapter.example.takeaway)}</div></section>${chapter.line ? `<div class="teaching-link"><span>When this smaller example makes sense:</span><a href="#line-${esc(chapter.line)}">Study the complete resource-tracked line →</a></div>` : ''}` :
          chapterPart === 2 ? `<div class="onboarding-note"><strong>This is supported practice.</strong> Read the card guides, use hints and reveal the model whenever needed. You can return later without help. Both checks need a reviewed answer before you mark the chapter studied.</div><details class="turn-plan"><summary>Card reference for this practice</summary><div class="guide-chapters">${chapter.cards.map(name => `<div><strong>${esc(name)}</strong><p>${esc(course.cardGuides[name].job)}</p>${guideLink(name)}</div>`).join('')}</div></details>${chapter.checks.map((q, i) => practiceMarkup(chapter, q, i)).join('')}` :
          `<section class="worked-example"><h3>What to take into the next chapter</h3><p>${esc(chapter.example.takeaway)}</p><p class="mini">${checked} / ${chapter.checks.length} checks reviewed. “Studied” means you worked through the chapter, including with help. It is not a proficiency certificate.</p><div class="actions"><button class="primary" id="chapter-studied" ${checked < chapter.checks.length ? 'disabled' : ''}>${workbook.chapters[chapter.id]?.studied ? '✓ Studied · save review' : 'Mark chapter studied'}</button><span id="chapter-saved" aria-live="polite"></span></div>${checked < chapter.checks.length ? '<button class="secondary" id="return-practice">Return to coached practice →</button>' : ''}</section><section class="card"><h3>Optional transfer practice</h3><p>Use these after the explanation feels familiar. Each activity has a model or a link back to teaching.</p><div class="guide-chapters">${chapter.line ? `<a href="#line-${esc(chapter.line)}">Full worked line →</a>` : ''}${chapter.positions.map(id => `<a href="#position-${esc(id)}">${esc(fluency.positions.find(p => p.id === id).title)} →</a>`).join('')}<a href="#cards">Look up any card →</a><a href="#notes">Write a question in notes →</a></div></section>`}</div>`
        + `<div class="actions chapter-navigation"><button class="secondary" id="chapter-prev" ${chapterPart === 0 ? 'disabled' : ''}>← Previous step</button>${chapterPart < 3 ? `<button class="primary" id="chapter-next">${labels[chapterPart + 1]} →</button>` : `<a class="primary button-link" href="${index + 1 < pathway.chapters.length ? '#chapter-' + pathway.chapters[index + 1].id : '#arcade'}">${index + 1 < pathway.chapters.length ? 'Next chapter' : 'Play Card Sprint next'} →</a>`}</div>`
        + `<p class="mini">You may move freely between chapters. Progress and written practice stay in this browser.</p>`;
      const setPart = part => { chapterPart = part; workbook.chapters[chapter.id] = { ...workbook.chapters[chapter.id], part }; saveWorkbook(); renderChapter(chapter); document.getElementById('chapter-body').focus(); document.querySelector('.chapter-tabs').scrollIntoView({ block: 'start' }); };
      content.querySelectorAll('[data-part]').forEach(button => button.onclick = () => setPart(Number(button.dataset.part)));
      document.getElementById('chapter-prev').onclick = () => setPart(Math.max(0, chapterPart - 1));
      const nextButton = document.getElementById('chapter-next');
      if (nextButton) nextButton.onclick = () => setPart(chapterPart + 1);
      const studied = document.getElementById('chapter-studied');
      if (studied) studied.onclick = () => {
        if (checked < chapter.checks.length) return;
        workbook.chapters[chapter.id] = { ...workbook.chapters[chapter.id], studied: true, lastStudied: Date.now() }; saveWorkbook();
        document.getElementById('chapter-saved').textContent = 'Saved. Revisit without help later.';
        studied.textContent = '✓ Studied · save review';
      };
      const backToPractice = document.getElementById('return-practice');
      if (backToPractice) backToPractice.onclick = () => setPart(2);
      if (chapterPart === 2) chapter.checks.forEach((q, i) => bindPractice(chapter, q, i));
    }
    function practiceMarkup(chapter, q, i) {
      const key = `${chapter.id}-${i}`;
      const record = workbook.checks[key];
      return `<section class="quiz coached-check" data-check="${i}"><div class="step-kicker">${i === 0 ? '1 · Recognize the rule' : '2 · Explain and transfer'}</div><h3>${esc(q.prompt)}</h3>
        ${q.kind === 'choice' ? `<div class="quiz-options">${[...q.options.keys()].sort((a,b) => ((a + i + pathway.chapters.indexOf(chapter)) % q.options.length) - ((b + i + pathway.chapters.indexOf(chapter)) % q.options.length)).map(n => `<button class="option" data-practice-choice="${n}" aria-pressed="false">${esc(q.options[n])}</button>`).join('')}</div><button class="primary practice-check">Check and explain</button>` : `<label for="draft-${key}">Try explaining in your own words (optional)</label><textarea id="draft-${key}" class="practice-draft" maxlength="3000" placeholder="What changes, why, and which condition matters?">${esc(workbook.drafts[key] || '')}</textarea>`}
        <details class="practice-hint"><summary>Give me a hint</summary><p>${esc(q.hint)}</p></details>
        <details class="practice-model"><summary>Show a model answer</summary><p>${esc(q.kind === 'choice' ? q.options[q.answer] + '. ' + q.explain : q.model)}</p><p class="mini">Compare the reason, the card condition and the resource. Reading this is part of learning.</p><button class="secondary practice-reviewed">I have compared my answer with the model</button></details>
        <div class="practice-feedback" aria-live="polite">${record?.reviewed ? `<p class="mini">Previously reviewed · ${record.mode === 'independent' ? 'correct choice without help' : 'with support / self-assessed explanation'}. You can practise again.</p>` : ''}</div></section>`;
    }
    function bindPractice(chapter, q, i) {
      const key = `${chapter.id}-${i}`;
      const box = content.querySelector(`[data-check="${i}"]`);
      let selected = null, helped = false;
      const record = mode => {
        const prior = workbook.checks[key] || {};
        workbook.checks[key] = { ...prior, reviewed: true, mode, lastReviewed: Date.now(), attempts: Number(prior.attempts || 0) + 1 };
        saveWorkbook();
      };
      box.querySelectorAll('details').forEach(details => details.ontoggle = () => { if (details.open) helped = true; });
      box.querySelectorAll('[data-practice-choice]').forEach(button => button.onclick = () => {
        selected = Number(button.dataset.practiceChoice);
        box.querySelectorAll('[data-practice-choice]').forEach(b => { b.classList.toggle('selected', b === button); b.setAttribute('aria-pressed', String(b === button)); });
      });
      const check = box.querySelector('.practice-check');
      if (check) check.onclick = () => {
        const feedback = box.querySelector('.practice-feedback');
        if (selected === null) { feedback.textContent = 'Choose an answer, or use the hint and model first.'; return; }
        const correct = selected === q.answer;
        feedback.innerHTML = `<div class="feedback ${correct ? 'good' : 'bad'}"><strong>${correct ? 'Yes. ' : 'Let’s work it through. '}</strong>${esc(q.explain)}${correct ? `<p>Reviewed ${helped ? 'with support' : 'without opening help on this attempt'}. Try explaining why.</p>` : '<p>Use the hint or model, then try again. You can also compare with the model to complete supported study.</p>'}</div>`;
        if (correct) record(helped ? 'supported' : 'independent');
        else helped = true; // The explanation has now taught the answer on this attempt.
      };
      box.querySelector('.practice-reviewed').onclick = () => {
        record('supported');
        box.querySelector('.practice-feedback').innerHTML = '<div class="feedback good">Model reviewed. This counts as supported study; revisit without help later.</div>';
      };
      const draft = box.querySelector('.practice-draft');
      if (draft) draft.oninput = () => { workbook.drafts[key] = draft.value; saveWorkbook(); };
    }

    function saveFluency() {
      try { localStorage.setItem(fluencyKey, JSON.stringify(learned)); } catch {}
    }
    function fluencyNav() {
      return `<div class="fluency-tabs" aria-label="Deck fluency activities">${pathway ? '<a href="#course">Full guided course</a><a href="#arcade">Card Sprint ✦</a>' : ''}<a href="#fluency">Study plan</a>${fluency.gameReview ? '<a href="#game-review">From your games</a>' : ''}<a href="#recall">Card recall</a><a href="#lines">Worked lines</a><a href="#positions">Board decisions</a></div>`;
    }
    function positionPanel(position) {
      return `<dl class="position-state">${Object.entries(position).map(([key, value]) => `<div><dt>${esc(key)}</dt><dd>${esc(Array.isArray(value) ? value.join(' · ') : value)}</dd></div>`).join('')}</dl>`;
    }
    function sourceCards(names) {
      return `<div class="source-cards"><span>Check the text:</span> ${names.map(name => `<span>${esc(name)} ${guideLink(name)} ${officialLink(name)}</span>`).join('')}</div>`;
    }
    function rulingLink(item) {
      return item.ruling ? `<p class="mini"><a href="${esc(item.ruling.url)}" target="_blank" rel="noreferrer">${esc(item.ruling.label)} ↗</a></p>` : '';
    }
    function renderFluency() {
      const hash = location.hash.slice(1);
      if (hash === 'game-review' && fluency.gameReview) { renderGameReview(); return; }
      if (hash === 'recall') { renderRecall(); return; }
      if (hash === 'lines' || hash.startsWith('line-')) { renderLines(hash.slice(5)); return; }
      if (hash === 'positions' || hash.startsWith('position-')) { renderPositions(hash.slice(9)); return; }
      const reviewed = fluency.positions.filter(p => learned.positions[p.id]?.correct).length;
      const due = fluency.recall.filter(c => !learned.recall[c.id] || Number(learned.recall[c.id].due || 0) <= Date.now()).length;
      content.innerHTML = head('Deck fluency', fluency.intro, 'BEYOND THE OPENING') + fluencyNav()
        + (sprint ? `<a class="card sprint-bridge" href="#arcade"><span class="step-kicker">Between the course and fluency</span><h3>Warm up with Card Sprint ✦</h3><p>Quick rounds for all 43 cards. Jobs, conditions, feedback and mistake replays.</p><strong>Play a round →</strong></a>` : '')
        + (pathway ? `<a class="fluency-callout" href="#course"><h3>Need teaching before testing?</h3><p>The full course explains every card and builds the decisions in small steps, with hints and models.</p><strong>Learn step by step →</strong></a>` : '')
        + `<div class="onboarding-note"><strong>Your next step:</strong> ${esc(fluency.startHere)} Your original lesson progress stays separate.</div>`
        + (fluency.gameReview ? `<a class="fluency-callout" href="#game-review"><span class="step-kicker">Reviewed ${esc(fluency.gameReview.reviewedOn)}</span><h3>Study decisions from your saved games</h3><p>Your Gold + Fraktall opening, a Fuwalos coach correction, Cat/Gamma’s response window and later-turn recovery.</p><strong>Open your game review →</strong></a>` : '')
        + `<div class="fluency-stats"><div><strong>${due}</strong><span>recall prompts due</span></div><div><strong>${fluency.lines.length}</strong><span>worked lines to study</span></div><div><strong>${reviewed} / ${fluency.positions.length}</strong><span>board decisions reviewed correctly</span></div></div>`
        + `<div class="content-grid">${fluency.method.map(([title, body]) => `<article class="card"><h3>${esc(title)}</h3><p>${esc(body)}</p></article>`).join('')}</div>`
        + `<div class="fluency-menu"><a class="card" href="#recall"><span class="step-kicker">01 · Retrieve</span><h3>Explain a card without looking</h3><p>${fluency.recall.length} prompts. Say the job, the requirement and the common mistake, then reveal and self-check.</p><strong>Start five-card review →</strong></a><a class="card" href="#lines"><span class="step-kicker">02 · Connect</span><h3>Follow the resources through a line</h3><p>Openings, a stopped search, Tiger resets, two Fusion spells and a real third-turn rebuild.</p><strong>Open worked lines →</strong></a><a class="card" href="#positions"><span class="step-kicker">03 · Choose</span><h3>Decide from a specific position</h3><p>Compare plausible plays. Mistakes return in the review list. Every answer explains the resource or rule behind it.</p><strong>Open board decisions →</strong></a></div>`
        + `<div class="keyline">${esc(fluency.success)}</div>`;
    }
    function renderGameReview() {
      const review = fluency.gameReview;
      content.innerHTML = head('From your games', 'A study path built from the saved Nexus records.', `REVIEWED ${review.reviewedOn}`) + fluencyNav()
        + `<p>${esc(review.scope)}</p><div class="onboarding-note">${esc(review.strength)}</div>`
        + review.focus.map(focus => `<section class="worked-example"><h3>${esc(focus.title)}</h3><p><strong>Recorded:</strong> ${esc(focus.observed)}</p><div class="keyline">${esc(focus.lesson)}</div><p><a href="${esc(focus.link)}">${esc(focus.label)}</a></p></section>`).join('')
        + `<div class="keyline"><strong>Start here:</strong> ${esc(review.next)}</div><p class="mini">${esc(review.limits)}</p>`;
    }
    function prepareRecall(all = false) {
      const due = fluency.recall.filter(c => all || !learned.recall[c.id] || Number(learned.recall[c.id].due || 0) <= Date.now());
      due.sort((a, b) => Number(learned.recall[a.id]?.due || 0) - Number(learned.recall[b.id]?.due || 0));
      recallQueue = due.slice(0, 5); recallIndex = 0; recallRevealed = false;
    }
    function renderRecall() {
      if (!recallQueue.length) prepareRecall();
      const current = recallQueue[recallIndex];
      content.innerHTML = head('Card recall', 'Explain first, reveal second. The self-check records study history, not proven mastery.') + fluencyNav();
      if (!current) {
        content.innerHTML += `<section class="step-card"><h3>${recallQueue.length ? 'Five-card review finished.' : 'No prompts are due right now.'}</h3><p>Repeated recall on different days helps names and requirements become familiar. You can study another set or move to a worked line.</p><div class="actions"><button class="primary" id="recall-more">Review another set</button><a class="secondary button-link" href="#lines">Study a line →</a></div></section>`;
        document.getElementById('recall-more').onclick = () => { prepareRecall(!fluency.recall.some(c => !learned.recall[c.id] || Number(learned.recall[c.id].due || 0) <= Date.now())); renderRecall(); };
        return;
      }
      content.innerHTML += `<div class="step-kicker">${esc(current.topic)} · prompt ${recallIndex + 1} / ${recallQueue.length}</div>`
        + teachingLink(current.chapter) + cardFace([current.card, 'Card to recall', 'Explain its job and requirements before checking the text.'])
        + `<section class="quiz"><h3>${esc(current.prompt)}</h3><p>Answer aloud or jot down your explanation before revealing it.</p><textarea aria-label="Your recall answer" placeholder="Its job is… It needs… I must remember…"></textarea><div class="actions"><button class="primary" id="recall-reveal" aria-expanded="false">Reveal explanation</button></div><div id="recall-answer" hidden><div class="keyline">${esc(current.answer)}</div><p><strong>Watch for:</strong> ${esc(current.trap)}</p><div class="actions"><button class="secondary" id="recall-again">Needs another look</button><button class="primary" id="recall-remembered">Explained it correctly</button></div><p class="mini">Needs another look: available again next session. Correct recall: revisit after 1, 3, then 7 days. Ratings are your own assessment.</p></div></section>`;
      document.getElementById('recall-reveal').onclick = () => {
        recallRevealed = true;
        document.getElementById('recall-answer').hidden = false;
        document.getElementById('recall-reveal').setAttribute('aria-expanded', 'true');
        document.getElementById('recall-reveal').hidden = true;
      };
      const rate = good => {
        if (!recallRevealed) return;
        const old = learned.recall[current.id] || {};
        const count = good ? Math.min(3, Number(old.streak || 0) + 1) : 0;
        learned.recall[current.id] = { streak: count, due: good ? Date.now() + [1, 3, 7][count - 1] * 86400000 : 0, lastReviewed: Date.now(), lastGrade: good ? 'remembered' : 'again' };
        saveFluency(); recallIndex++; recallRevealed = false; renderRecall();
      };
      document.getElementById('recall-again').onclick = () => rate(false);
      document.getElementById('recall-remembered').onclick = () => rate(true);
    }
    function renderLines(id) {
      const line = fluency.lines.find(l => l.id === id);
      if (!line) {
        content.innerHTML = head('Worked lines', 'Study the purpose of each action and where every material goes. All examples use the saved list.') + fluencyNav()
          + `<details class="turn-plan" open><summary>Think through any turn</summary><ol>${fluency.turnQuestions.map(question => `<li>${esc(question)}</li>`).join('')}</ol></details>`
          + `<div class="lesson-list">${fluency.lines.map((l, i) => `<a class="lesson-card" href="#line-${esc(l.id)}"><span class="lesson-no">${i + 1}</span><span><span class="stage-label">${esc(l.topic)} · ${esc(l.level)}</span><h3>${esc(l.title)}</h3><p>${esc(l.goal)}</p></span><span class="notdone">Read →</span></a>`).join('')}</div>`;
        return;
      }
      content.innerHTML = `<a class="back" href="#lines">← Worked lines</a>` + head(line.title, line.goal, line.level) + fluencyNav()
        + `<p class="mini">A worked study example under the stated conditions. It is not an automatic best play for every hand.</p>`
        + teachingLink(line.chapter) + positionPanel(line.setup)
        + `<div class="keyline"><strong>Before revealing:</strong> ${esc(line.before)}</div>`
        + `<ol class="line-steps">${line.steps.slice(0, lineStep).map((s, i) => `<li class="card"><span class="step-kicker">Step ${i + 1}</span><h3>${esc(s.action)}</h3><p>${esc(s.why)}</p><div class="resource-check"><strong>Check:</strong> ${esc(s.check)}</div></li>`).join('')}</ol>`
        + `<div class="actions"><button class="primary" id="line-next" ${lineStep >= line.steps.length ? 'hidden' : ''}>Reveal next step (${Math.min(lineStep + 1, line.steps.length)} / ${line.steps.length})</button><button class="secondary" id="line-all" ${lineStep >= line.steps.length ? 'hidden' : ''}>Show full line</button></div>`
        + (lineStep >= line.steps.length ? `<section class="worked-example"><h3>Where you finish</h3><p>${esc(line.result)}</p><div class="keyline"><strong>Decision point:</strong> ${esc(line.branch)}</div><p><strong>Keep for later:</strong> ${esc(line.followUp)}</p></section>` : '')
        + sourceCards(line.cards);
      document.getElementById('line-next').onclick = () => { lineStep++; renderLines(id); };
      document.getElementById('line-all').onclick = () => { lineStep = line.steps.length; renderLines(id); };
    }
    function renderPositions(id) {
      const scenario = fluency.positions.find(p => p.id === id);
      if (!scenario) {
        const sorted = [...fluency.positions].sort((a, b) => {
          const priority = p => learned.positions[p.id]?.lastCorrect === false ? 0 : learned.positions[p.id]?.correct ? 2 : 1;
          return priority(a) - priority(b);
        });
        content.innerHTML = head('Board decisions', 'Explain your plan before choosing. Questions you missed appear first on your next review.') + fluencyNav()
          + `<div class="lesson-list">${sorted.map((p, i) => `<a class="lesson-card" href="#position-${esc(p.id)}"><span class="lesson-no">${i + 1}</span><span><span class="stage-label">${esc(p.topic)}</span><h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p></span><span class="${learned.positions[p.id]?.correct ? 'done' : 'notdone'}">${learned.positions[p.id]?.lastCorrect === false ? 'Review again' : learned.positions[p.id]?.correct ? '✓ Reviewed' : 'Choose →'}</span></a>`).join('')}</div>`;
        return;
      }
      const index = fluency.positions.indexOf(scenario);
      const order = [[1, 2, 0], [2, 0, 1], [0, 2, 1]][index % 3];
      content.innerHTML = `<a class="back" href="#positions">← All board decisions</a>` + head(scenario.title, scenario.summary, scenario.topic) + fluencyNav()
        + teachingLink(scenario.chapter) + positionPanel(scenario.setup)
        + `<section class="quiz"><h3>${esc(scenario.prompt)}</h3><p>First name your goal, the effects still available and the resource you must preserve.</p><div class="quiz-options">${order.map(i => `<button class="option ${positionChoice === i ? 'selected' : ''}" data-position-choice="${i}" aria-pressed="${positionChoice === i}">${esc(scenario.options[i])}</button>`).join('')}</div><div id="position-feedback" aria-live="polite"></div><div class="actions"><button class="primary" id="position-check">Explain this choice</button><a class="secondary button-link" id="position-next" href="${index + 1 < fluency.positions.length ? '#position-' + fluency.positions[index + 1].id : '#positions'}" hidden>Next decision →</a></div></section>`
        + (scenario.line ? `<p><a href="#line-${esc(scenario.line)}">Study the related worked line →</a></p>` : '')
        + (pathway ? `<details class="turn-plan decision-model"><summary>Show the model answer and reasoning</summary><p><strong>${esc(scenario.options[scenario.answer])}</strong></p><p>${esc(scenario.why)}</p><p>${esc(scenario.rule)}</p><p class="mini">Reading the model is supported study. It does not mark this decision correct.</p></details>` : '')
        + sourceCards(scenario.cards) + rulingLink(scenario);
      content.querySelectorAll('[data-position-choice]').forEach(button => button.onclick = () => {
        positionChoice = Number(button.dataset.positionChoice);
        content.querySelectorAll('[data-position-choice]').forEach(b => { b.classList.toggle('selected', Number(b.dataset.positionChoice) === positionChoice); b.setAttribute('aria-pressed', String(Number(b.dataset.positionChoice) === positionChoice)); });
        document.getElementById('position-feedback').textContent = '';
        document.getElementById('position-next').hidden = true;
      });
      document.getElementById('position-check').onclick = () => {
        if (positionChoice === null) { document.getElementById('position-feedback').textContent = 'Choose a play first.'; return; }
        const good = positionChoice === scenario.answer;
        const previous = learned.positions[scenario.id] || {};
        learned.positions[scenario.id] = { attempts: Number(previous.attempts || 0) + 1, correct: !!previous.correct || good, lastCorrect: good };
        saveFluency();
        document.getElementById('position-feedback').innerHTML = `<div class="feedback ${good ? 'good' : 'bad'}"><strong>${good ? 'Correct. ' : 'Reconsider. '}</strong>${esc(scenario.feedback[positionChoice])}${good ? `<p>${esc(scenario.why)}</p><p><strong>Remember:</strong> ${esc(scenario.rule)}</p>` : ''}</div>`;
        document.getElementById('position-next').hidden = !good;
      };
    }
    document.querySelectorAll('[data-view]').forEach(button => {
      button.onclick = () => go({ arcade: '#arcade', course: '#course', lessons: '#lessons', route: '#decisions', deck: '#cards', notes: '#notes', fluency: '#fluency' }[button.dataset.view]);
      button.disabled = false;
    });
    window.addEventListener('keydown', event => {
      if (view !== 'arcade' || location.hash !== '#arcade-play' || !sprintRound || sprintRound.finished || /^(INPUT|TEXTAREA|SELECT|BUTTON|SUMMARY|A)$/.test(event.target.tagName) || event.ctrlKey || event.metaKey || event.altKey) return;
      if (/^[1-4]$/.test(event.key) && sprintRound.answer === undefined) answerSprint(sprintRound.orders[sprintRound.index][Number(event.key) - 1]);
    });
    window.addEventListener('hashchange', navigate);
    updateProgress(); navigate();
  }
  start().catch(error => {
    content.innerHTML = head('The academy could not load', 'Reload this page. For the local copy, open it through its launcher.') + `<p class="mini">${esc(error.message)}</p>`;
  });
})();
