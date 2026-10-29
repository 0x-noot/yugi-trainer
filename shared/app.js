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
    document.querySelectorAll('[data-academy]').forEach(a => {
      if (a.dataset.academy === course.id) a.setAttribute('aria-current', 'page');
    });

    function save() {
      try { localStorage.setItem(course.storageKey, JSON.stringify(state)); } catch {}
      updateProgress();
    }
    function updateProgress() {
      const n = state.done.length;
      document.getElementById('progress-number').textContent = `${n} / ${lessons.length}`;
      document.getElementById('lesson-count').textContent = `${n}/${lessons.length}`;
      document.getElementById('progress-fill').style.width = `${100 * n / lessons.length}%`;
      const next = lessons.findIndex((_, i) => !state.done.includes(i));
      document.getElementById('progress-tip').textContent = next < 0 ? (fluency ? 'Foundations complete. Continue with Deck fluency: recall, lines and later turns.' : 'Knowledge checks complete. Revisit any lesson or the decision lab.') : `Next: Lesson ${next + 1} · ${lessons[next].title}`;
    }
    function go(hash) {
      if (location.hash === hash) navigate();
      else location.hash = hash;
    }
    function navigate() {
      const hash = location.hash.slice(1);
      const match = /^lesson-(\d+)$/.exec(hash);
      lessonIndex = match && Number(match[1]) > 0 && Number(match[1]) <= lessons.length ? Number(match[1]) - 1 : null;
      view = fluency && /^(fluency|game-review|recall|lines|positions|line-.+|position-.+)$/.test(hash) ? 'fluency' : lessonIndex !== null ? 'lessons' : ({ decisions: 'route', cards: 'deck', notes: 'notes' }[hash] || 'lessons');
      choice = null;
      lineStep = 0; positionChoice = null;
      document.querySelectorAll('[data-view]').forEach(button => button.classList.toggle('active', button.dataset.view === view));
      render();
      content.focus();
    }
    function render() {
      if (view === 'lessons') lessonIndex === null ? renderLessons() : renderLesson();
      else if (view === 'route') renderRoute();
      else if (view === 'deck') renderDeck();
      else if (view === 'fluency') renderFluency();
      else renderNotes();
    }
    function cardFace([name, kind, description]) {
      return `<article class="spotlight-card"><div class="card-portrait">${passcodes[name] ? `<img src="${imageBase}/${passcodes[name]}.jpg" alt="${esc(name)} card image" loading="eager">` : ''}<span>${esc(course.mark)}</span></div><div><span class="role">${esc(kind)}</span><h3>${esc(name)}</h3><p>${esc(description)}</p>${officialLink(name)}</div></article>`;
    }
    function officialLink(name) {
      return officialIds[name] ? `<a href="https://www.db.yugioh-card.com/yugiohdb/card_search.action?cid=${officialIds[name]}&amp;ope=2&amp;request_locale=en" target="_blank" rel="noreferrer">Official card text ↗</a>` : '';
    }
    function renderLessons() {
      content.innerHTML = head('Start with a few names', 'Read at your own pace. Every lesson includes a worked example and one knowledge check.', `${lessons.length} SHORT LESSONS`)
        + (fluency ? `<a class="fluency-callout" href="#fluency"><span class="step-kicker">After the first 12 lessons</span><h3>Know the opening. Learn the next decision.</h3><p>Recall the cards, follow complete worked lines and study interruptions, follow-up turns and finishing damage.</p><strong>Open Deck fluency →</strong></a>` : '')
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
      document.getElementById('next').textContent = lessonIndex === lessons.length - 1 && fluency ? 'Continue to Deck fluency →' : document.getElementById('next').textContent;
      document.getElementById('next').onclick = () => go(lessonIndex === lessons.length - 1 ? (fluency ? '#fluency' : '#decisions') : `#lesson-${lessonIndex + 2}`);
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
        + `<div class="deck-list">${cards.map(([name, count]) => `<article class="deck-card"><div class="deck-card-top"><div class="deck-art">${passcodes[name] ? `<img src="${imageBase}/${passcodes[name]}.jpg" alt="${esc(name)} card image" loading="lazy">` : ''}</div><div><span class="qty">${count}×</span><span class="name">${esc(name)}</span></div></div><div class="cue">${esc(roles[name]?.[1] || 'Read the full text before choosing this card.')}</div><span class="role">${esc(roles[name]?.[0] || 'Utility')}</span><div class="card-text-link">${officialLink(name)}</div></article>`).join('') || '<p class="mini">No cards match this view.</p>'}</div>`;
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
    function saveFluency() {
      try { localStorage.setItem(fluencyKey, JSON.stringify(learned)); } catch {}
    }
    function fluencyNav() {
      return `<div class="fluency-tabs" aria-label="Deck fluency activities"><a href="#fluency">Study plan</a>${fluency.gameReview ? '<a href="#game-review">From your games</a>' : ''}<a href="#recall">Card recall</a><a href="#lines">Worked lines</a><a href="#positions">Board decisions</a></div>`;
    }
    function positionPanel(position) {
      return `<dl class="position-state">${Object.entries(position).map(([key, value]) => `<div><dt>${esc(key)}</dt><dd>${esc(Array.isArray(value) ? value.join(' · ') : value)}</dd></div>`).join('')}</dl>`;
    }
    function sourceCards(names) {
      return `<div class="source-cards"><span>Check the text:</span> ${names.map(name => `<span>${esc(name)} ${officialLink(name)}</span>`).join('')}</div>`;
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
        + cardFace([current.card, 'Card to recall', 'Explain its job and requirements before checking the text.'])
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
        + positionPanel(line.setup)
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
        + positionPanel(scenario.setup)
        + `<section class="quiz"><h3>${esc(scenario.prompt)}</h3><p>First name your goal, the effects still available and the resource you must preserve.</p><div class="quiz-options">${order.map(i => `<button class="option ${positionChoice === i ? 'selected' : ''}" data-position-choice="${i}" aria-pressed="${positionChoice === i}">${esc(scenario.options[i])}</button>`).join('')}</div><div id="position-feedback" aria-live="polite"></div><div class="actions"><button class="primary" id="position-check">Explain this choice</button><a class="secondary button-link" id="position-next" href="${index + 1 < fluency.positions.length ? '#position-' + fluency.positions[index + 1].id : '#positions'}" hidden>Next decision →</a></div></section>`
        + (scenario.line ? `<p><a href="#line-${esc(scenario.line)}">Study the related worked line →</a></p>` : '')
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
      button.onclick = () => go({ lessons: '#lessons', route: '#decisions', deck: '#cards', notes: '#notes', fluency: '#fluency' }[button.dataset.view]);
      button.disabled = false;
    });
    window.addEventListener('hashchange', navigate);
    updateProgress(); navigate();
  }
  start().catch(error => {
    content.innerHTML = head('The academy could not load', 'Reload this page. For the local copy, open it through its launcher.') + `<p class="mini">${esc(error.message)}</p>`;
  });
})();
