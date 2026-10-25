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
    const state = { done: [...new Set(validDone)], routeDone: !!saved.routeDone, notes: typeof saved.notes === 'string' ? saved.notes : '' };
    let view = 'lessons', lessonIndex = null, choice = null, routeIndex = 0, routeChoice = null, zone = 'main', query = '', coreOnly = true;

    document.title = `${course.title} · Learn the cards and the plan`;
    document.getElementById('brand-name').textContent = course.shortName;
    document.getElementById('brand-mark').textContent = course.mark;
    document.getElementById('hero-title').innerHTML = `${esc(course.hero[0])}<br><em>${esc(course.hero[1])}</em>`;
    document.getElementById('hero-intro').textContent = course.intro;
    document.getElementById('eyebrow').textContent = course.eyebrow;
    document.getElementById('deck-status').textContent = course.deckStatus;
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
      document.getElementById('progress-tip').textContent = next < 0 ? 'Knowledge checks complete. Revisit any lesson or the decision lab.' : `Next: Lesson ${next + 1} · ${lessons[next].title}`;
    }
    function go(hash) {
      if (location.hash === hash) navigate();
      else location.hash = hash;
    }
    function navigate() {
      const hash = location.hash.slice(1);
      const match = /^lesson-(\d+)$/.exec(hash);
      lessonIndex = match && Number(match[1]) > 0 && Number(match[1]) <= lessons.length ? Number(match[1]) - 1 : null;
      view = lessonIndex !== null ? 'lessons' : ({ decisions: 'route', cards: 'deck', notes: 'notes' }[hash] || 'lessons');
      choice = null;
      document.querySelectorAll('[data-view]').forEach(button => button.classList.toggle('active', button.dataset.view === view));
      render();
      content.focus();
    }
    function render() {
      if (view === 'lessons') lessonIndex === null ? renderLessons() : renderLesson();
      else if (view === 'route') renderRoute();
      else if (view === 'deck') renderDeck();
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
      document.getElementById('next').onclick = () => go(lessonIndex === lessons.length - 1 ? '#decisions' : `#lesson-${lessonIndex + 2}`);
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
    document.querySelectorAll('[data-view]').forEach(button => {
      button.onclick = () => go({ lessons: '#lessons', route: '#decisions', deck: '#cards', notes: '#notes' }[button.dataset.view]);
      button.disabled = false;
    });
    window.addEventListener('hashchange', navigate);
    updateProgress(); navigate();
  }
  start().catch(error => {
    content.innerHTML = head('The academy could not load', 'Reload this page. For the local copy, open it through its launcher.') + `<p class="mini">${esc(error.message)}</p>`;
  });
})();
