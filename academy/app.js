(() => {
  'use strict';
  const KEY='lunalight-academy-v2';
  const content=document.getElementById('content');
  const {lessons, scenarios: route, featured} = window.LUNALIGHT_CURRICULUM;
  const roles={
    'Lunalight Gold Leo':['Starter','Search then discard.'], 'Lunalight Masquerade':['Engine','Send Lunalight from Deck on activation turn.'],
    'Lunalight Silver Hound':['Engine','Effect-sent GY trigger; watch Extra Deck restriction.'],
    'Lunalight Black Sheep':['Engine','Find Polymerization or recover a Lunalight.'],
    'Lunalight Kaleido Chick':['Engine','Send from Deck or Extra; can copy a name for Fusion material.'],
    'Luna Light Perfume':['Extension','Revive, or banish from GY and discard to search.'],
    'Lunalight Perfume Dancer':['Fusion','Two Lunalights; searches Luna Light Perfume.'],
    'Lunalight Leo Dancer':['Fusion','Panther Dancer plus two Lunalights.'],
    'Lunalight Liger Dancer':['Finisher','Leo Dancer plus three Lunalights; board wipe and two attacks.'],
    'Lunalight Fusion':['Fusion spell','Conditional one Deck or Extra material.'],
    'Heavy Polymerization':['Fusion spell','Three or more materials; check Extra Deck banish and LP cost.'],
    'Fire Formation - Tenki':['Search','Find a small Beast-Warrior.'],
    'Cosmic Cyclone':['Side','Banish a Spell/Trap.'], 'D.D. Crow':['Side','Banish a GY card.'],
    'Dark Ruler No More':['Side','Monster-board answer; no damage this turn.'],
  };
  Object.assign(roles,{
    'Lunalight Scarlet Tiger':['Extender','Can summon itself after a Lunalight monster effect; read its timing.'],
    'Lunalight Yellow Marten':['Extender','Return a Lunalight card you control to summon itself.'],
    'Lunalight Emerald Bird':['Draw/revive','Send a Lunalight card from hand to draw; effect-sent to GY can revive a small Lunalight.'],
    'Lunalight Wolf':['Pendulum Fusion','Can banish field or GY material for a Lunalight Fusion.'],
    'Lunalight Tiger':['Pendulum extender','Can revive a Lunalight from GY with effects negated.'],
    'Tri-Brigade Fraktall':['GY setup','Send itself to GY to send a small Beast, Beast-Warrior, or Winged Beast from Deck.'],
    'Ash Blossom & Joyous Spring':['Interaction','Answer a qualifying effect that moves a card from Deck.'],
    'Nibiru, the Primal Being':['Interaction','Punish many Summons; read its timing before using it.'],
    'Mulcharmy Fuwalos':['Interaction','Going-second draw tool; read its Special Summon trigger.'],
    'Mulcharmy Purulia':['Interaction','Going-second draw tool with a different trigger from Fuwalos.'],
    'Polymerization':['Fusion spell','Use hand or field monsters as Fusion Material.'],
    'Foolish Burial':['GY setup','Send one monster from Deck to GY.'],
    'Ultimate Slayer':['Board breaker','Answer an Extra Deck monster; verify the matching Extra Deck send.'],
    'Lightning Storm':['Board breaker','Going-second removal; read its activation condition and choose a mode.'],
    'Infinite Impermanence':['Interaction','Negate a face-up opposing monster.'],
    'Lunalight Sabre Dancer':['Fusion option','Read its exact material line and protection before choosing it.'],
    'Lunalight Panther Dancer':['Middle Fusion','Cat Dancer plus one Lunalight.'],
    'Lunalight Cat Dancer':['Simple Fusion','Two Lunalight monsters.'],
    'Brotherhood of the Fire Fist - Tiger King':['Rank 4 utility','Two Level 4 Beast-Warriors can reach a Fire Formation search.'],
    'Time Thief Redoer':['Rank 4 utility','Two Level 4 monsters make a flexible interaction.'],
    'S:P Little Knight':['Link removal','Generic Link utility; check Silver Hound’s restriction first.'],
    'I:P Masquerena':['Link setup','Can Link Summon during the opponent’s turn; check Silver Hound’s restriction.'],
    'Super Starslayer TY-PHON - Sky Crisis':['Emergency Extra','Situational answer to a large opposing board; read its Summon restriction.'],
    'Stardust Dragon - Victim Sanctuary':['Extra Deck utility','Read its material line and effect before using it.'],
    'Effect Veiler':['Side · interaction','Negate an opposing on-field monster effect in the Main Phase.'],
    'Droll & Lock Bird':['Side · searches','Limit repeated adds after the first opponent add.'],
    'Solemn Judgment':['Side · counter trap','Negate an activation or Summon by paying half your Life Points.'],
    'Solemn Warning':['Side · counter trap','Negate a Summon or effect that would Summon; check its LP cost.'],
  });
  let saved, previous; try{saved=JSON.parse(localStorage.getItem(KEY)||'{}');previous=JSON.parse(localStorage.getItem('lunalight-academy-v1')||'{}')}catch{saved={};previous={}}
  const state={done:Array.isArray(saved.done)?saved.done:[],drills:Array.isArray(saved.drills)?saved.drills:[],firstTasks:Array.isArray(saved.firstTasks)?saved.firstTasks:[],routeDone:!!saved.routeDone,notes:typeof saved.notes==='string'?saved.notes:typeof previous.notes==='string'?previous.notes:''};
  let deck=null,passcodes={},view='lessons',lessonIndex=null,choice=null,routeIndex=0,routeChoice=null,zone='main',query='',coreOnly=true;
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state))}catch{} updateProgress()};
  const head=(title,sub,pill='')=>`<div class="section-head"><div><h2>${esc(title)}</h2><p>${esc(sub)}</p></div>${pill?`<span class="pill">${esc(pill)}</span>`:''}</div>`;
  function updateProgress(){
    const n=state.done.length;
    document.getElementById('progress-number').textContent=`${n} / ${lessons.length}`;
    document.getElementById('lesson-count').textContent=`${n}/${lessons.length}`;
    document.getElementById('progress-fill').style.width=`${100*n/lessons.length}%`;
    const next=lessons.findIndex((_,i)=>!state.done.includes(i));
    document.getElementById('progress-tip').textContent=next<0?'Knowledge checks complete. Keep practicing in Nexus.':`Next: Lesson ${next+1} · ${lessons[next].title}`;
  }
  function setView(next){
    view=next;lessonIndex=null;choice=null;
    document.querySelectorAll('[data-view]').forEach(el=>el.classList.toggle('active',el.dataset.view===next));
    render();content.focus();window.scrollTo({top:0,behavior:'smooth'});
  }
  function render(){
    if(view==='lessons')renderLessons();
    else if(view==='first')renderFirst();
    else if(view==='route')renderRoute();
    else if(view==='deck')renderDeck();
    else renderHandoff();
  }
  function renderLessons(){
    if(lessonIndex!==null)return renderLesson();
    content.innerHTML=head('Start at zero','Learn a few names, play a bot duel, then add one layer at a time.',`${lessons.length} SHORT LESSONS`)
      +`<div class="onboarding-note"><strong>First stop:</strong> Lesson 1 teaches only Gold Leo and Perfume Dancer. Keep the “First bot duel” guide beside Nexus. The other names can wait.</div>`
      +`<div class="lesson-list">${lessons.map((l,i)=>`<button class="lesson-card" data-lesson="${i}"><span class="lesson-no">${String(i+1).padStart(2,'0')}</span><span><span class="stage-label">${esc(l.stage)}</span><h3>${esc(l.title)}</h3><p>${esc(l.subtitle)}</p></span><span class="${state.done.includes(i)?'done':'notdone'}">${state.done.includes(i)?'✓ Learned':'Open →'}${state.drills.includes(i)?'<small> · task done</small>':''}</span></button>`).join('')}</div>`;
    content.querySelectorAll('[data-lesson]').forEach(el=>el.onclick=()=>{lessonIndex=Number(el.dataset.lesson);choice=null;renderLesson();content.focus()});
  }
  function cardFace([name,kind,description]){
    const id=passcodes[name];
    const art=id?`<img src="https://images.ygoprodeck.com/images/cards_small/${id}.jpg" alt="${esc(name)} card image" loading="lazy">`:'';
    const official={'Lunalight Gold Leo':21416,'Lunalight Silver Hound':21417,'Lunalight Masquerade':21464,
      'Lunalight Perfume Dancer':21442,'Lunalight Liger Dancer':21441,'Luna Light Perfume':12453}[name];
    return `<article class="spotlight-card"><div class="card-portrait">${art}<span>☾</span></div><div><span class="role">${esc(kind)}</span><h3>${esc(name)}</h3><p>${esc(description)}</p>${official?`<a href="https://www.db.yugioh-card.com/yugiohdb/card_search.action?cid=${official}&ope=2&request_locale=en" target="_blank" rel="noreferrer">Official card text ↗</a>`:''}</div></article>`;
  }
  function renderLesson(){
    const l=lessons[lessonIndex];
    const optionOrder=[[0,1,2],[1,2,0],[2,0,1]][lessonIndex%3];
    content.innerHTML=`<button class="back" id="back">← All lessons</button>`+head(l.title,l.subtitle,`LESSON ${lessonIndex+1} / ${lessons.length}`)
      +`<div class="lesson-lead"><span class="stage-label">${esc(l.stage)}</span><p>${esc(l.lead)}</p></div>`
      +`<div class="step-kicker">Meet today's cards</div><div class="spotlight-list">${l.cards.map(cardFace).join('')}</div>`
      +`<div class="content-grid">${l.blocks.map(([h,p])=>`<article class="card"><h3>${esc(h)}</h3><p>${esc(p)}</p></article>`).join('')}</div>`
      +`<section class="practice-card"><div class="step-kicker">Try this in Dueling Nexus</div><ol>${l.practice.map(step=>`<li>${esc(step)}</li>`).join('')}</ol><button class="secondary" id="mark-drill">${state.drills.includes(lessonIndex)?'✓ Nexus task marked done':'Mark Nexus task done'}</button><p class="mini">Continue whenever you like; come back to mark this after a bot duel.</p></section>`
      +`<section class="quiz"><div class="step-kicker">One quick check</div><h3>${esc(l.q)}</h3><div class="quiz-options">${optionOrder.map(i=>`<button class="option ${choice===i?'selected':''}" data-choice="${i}">${esc(l.options[i])}</button>`).join('')}</div><div id="feedback"></div><div class="actions"><button class="primary" id="check">Check answer</button><button class="secondary" id="next" ${state.done.includes(lessonIndex)?'':'hidden'}>${lessonIndex===lessons.length-1?'Open decision lab →':'Next lesson →'}</button></div></section>`;
    document.getElementById('back').onclick=()=>{lessonIndex=null;renderLessons()};
    content.querySelectorAll('[data-choice]').forEach(el=>el.onclick=()=>{choice=Number(el.dataset.choice);renderLesson()});
    document.getElementById('mark-drill').onclick=()=>{if(!state.drills.includes(lessonIndex))state.drills.push(lessonIndex);save();renderLesson()};
    document.getElementById('check').onclick=()=>{
      const feedback=document.getElementById('feedback');
      if(choice===null){feedback.innerHTML='<div class="feedback bad">Choose an answer first.</div>';return}
      const good=choice===l.answer;
      feedback.innerHTML=`<div class="feedback ${good?'good':'bad'}">${good?'Correct. ':'Try again. '}${esc(l.explain)}</div>`;
      if(good){if(!state.done.includes(lessonIndex))state.done.push(lessonIndex);save();document.getElementById('next').hidden=false}
    };
    document.getElementById('next').onclick=()=>{if(lessonIndex===lessons.length-1)setView('route');else{lessonIndex++;choice=null;renderLesson();content.focus()}};
  }
  function renderFirst(){
    const tasks=[
      'Nexus shows 40 Main, 15 Extra, and 15 Side cards.',
      'I can find Gold Leo in Main and Perfume Dancer in Extra.',
      'I selected Lunalight Coach and opened the Nexus Event Log.',
      'I read all five cards in my opening hand before clicking.',
      'I tried one legal starter or recorded why none appeared.',
      'I wrote down what happened and one name I want to learn next.'
    ];
    content.innerHTML=head('Your first bot duel','Use this beside Nexus. Finishing the duel matters more than winning it.','FIRST 20 MINUTES')
      +`<div class="lesson-lead"><p><strong>Only two names today:</strong> Gold Leo is a Main Deck starter. Perfume Dancer is an Extra Deck Fusion that needs two Lunalights.</p></div>`
      +`<div class="content-grid"><article class="card"><h3>Before the duel</h3><p>Import the YDK and confirm 40 / 15 / 15. Pick Lunalight Coach in the overlay. Keep this page open next to Nexus.</p></article><article class="card"><h3>When your hand appears</h3><p>Read the five cards. If Gold Leo is there, open it and inspect its legal action. Read both the search and discard prompts.</p></article><article class="card"><h3>If Gold Leo is absent</h3><p>That is normal. Read one unfamiliar card, make a legal play Nexus offers, and record what happened. Lesson 2 will teach other opening cards.</p></article><article class="card"><h3>First Fusion goal</h3><p>If Nexus offers a legal Fusion using two Lunalights for Perfume Dancer, try it. If not, write down what was missing. The biggest Dancer is not today's assignment.</p></article></div>`
      +`<section class="practice-card"><div class="step-kicker">First-duel checklist</div><div class="checklist">${tasks.map((task,i)=>`<label class="check"><input type="checkbox" data-first="${i}" ${state.firstTasks.includes(i)?'checked':''}><span>${esc(task)}</span></label>`).join('')}</div><p class="mini">${state.firstTasks.length}/${tasks.length} completed in this browser.</p></section>`
      +`<div class="keyline">Before each click, ask: “What does this spend? What will Nexus ask me to choose next?”</div>`
      +`<div class="actions"><button class="primary" id="go-lesson">Open Lesson 1 →</button><button class="secondary" id="go-notes">Open duel notes</button></div>`;
    content.querySelectorAll('[data-first]').forEach(box=>box.onchange=()=>{
      const i=Number(box.dataset.first);
      state.firstTasks=box.checked?[...new Set([...state.firstTasks,i])]:state.firstTasks.filter(value=>value!==i);
      save();renderFirst();
    });
    document.getElementById('go-lesson').onclick=()=>{setView('lessons');lessonIndex=0;renderLesson()};
    document.getElementById('go-notes').onclick=()=>setView('handoff');
  }
  function renderRoute(){const done=routeIndex>=route.length;content.innerHTML=head('Decision lab','Rules and resource choices, not a duel simulator.',state.routeDone?'CLEARED':`${route.length} DECISIONS`)+`<div class="route-progress">${route.map((_,i)=>`<i class="${i<routeIndex?'complete':i===routeIndex&&!done?'current':''}"></i>`).join('')}</div>`;if(done){content.innerHTML+=`<div class="step-card"><h3>Decision lab complete.</h3><p>Now test varied real hands and interruptions in Nexus. Record what actually happened.</p><div class="actions"><button class="secondary" id="reset">Practice again</button><button class="primary" id="handoff">Go to Nexus handoff →</button></div></div>`;document.getElementById('reset').onclick=()=>{routeIndex=0;routeChoice=null;renderRoute()};document.getElementById('handoff').onclick=()=>setView('handoff');return}const s=route[routeIndex],order=[[1,0,2],[2,1,0],[0,2,1]][routeIndex%3];content.innerHTML+=`<div class="step-card"><div class="step-kicker">${esc(s.stage)} · decision ${routeIndex+1} of ${route.length}</div><h3>${esc(s.prompt)}</h3><div class="quiz-options">${order.map(i=>`<button class="option ${routeChoice===i?'selected':''}" data-route="${i}">${esc(s.options[i])}</button>`).join('')}</div><div id="route-feedback"></div><div class="actions"><button class="primary" id="route-check">Check</button><button class="secondary" id="route-next" style="display:none">${routeIndex===route.length-1?'Finish':'Next decision →'}</button></div></div>`;content.querySelectorAll('[data-route]').forEach(el=>el.onclick=()=>{routeChoice=Number(el.dataset.route);renderRoute()});document.getElementById('route-check').onclick=()=>{if(routeChoice===null)return;const good=routeChoice===s.answer;document.getElementById('route-feedback').innerHTML=`<div class="feedback ${good?'good':'bad'}">${good?'Correct. ':'Try again. '}${esc(s.why)}</div>`;if(good)document.getElementById('route-next').style.display='inline-block'};document.getElementById('route-next').onclick=()=>{routeIndex++;routeChoice=null;if(routeIndex===route.length){state.routeDone=true;save()}renderRoute()}}
  function renderDeck(){
    if(!deck){content.innerHTML=head('Card map','Loading the exact saved list…');return}
    const totals=['main','extra','side'].map(key=>Object.values(deck[key]).reduce((a,b)=>a+b,0)).join(' / ');
    const cards=Object.entries(deck[zone]).filter(([name])=>{
      const matches=(name+' '+(roles[name]||[]).join(' ')).toLowerCase().includes(query.toLowerCase());
      return matches&&(query||!coreOnly||featured.includes(name));
    });
    content.innerHTML=head('Card map','Start with “Learn first.” Open every card when a new name appears in Nexus.',totals)
      +`<div class="onboarding-note"><strong>Learning order:</strong> Gold Leo → Masquerade and Silver Hound → Perfume Dancer and its spell → the larger Dancers. The import still has all 70 cards; you do not have to memorize them today.</div>`
      +`<div class="deck-toolbar">${[['main','Main'],['extra','Extra'],['side','Side']].map(([key,label])=>`<button class="${zone===key?'active':''}" data-zone="${key}">${label}</button>`).join('')}<button id="core-toggle" class="${coreOnly?'active':''}">${coreOnly?'Learn first ✓':'Every card'}</button><input id="deck-search" type="search" placeholder="Search name or job" aria-label="Search deck" value="${esc(query)}"></div>`
      +`<div class="deck-list">${cards.map(([name,count])=>`<article class="deck-card"><div class="deck-card-top"><div class="deck-art">${passcodes[name]?`<img src="https://images.ygoprodeck.com/images/cards_small/${passcodes[name]}.jpg" alt="${esc(name)} card image" loading="lazy">`:''}</div><div><span class="qty">${count}×</span><span class="name">${esc(name)}</span></div></div><div class="cue">${esc(roles[name]?.[1]||'Read its full card text and current Nexus prompt before using it.')}</div><span class="role">${esc(roles[name]?.[0]||'Utility')}</span></article>`).join('')||'<p class="mini">No cards match this view.</p>'}</div>`;
    content.querySelectorAll('[data-zone]').forEach(el=>el.onclick=()=>{zone=el.dataset.zone;if(zone==='side')coreOnly=false;renderDeck()});
    document.getElementById('core-toggle').onclick=()=>{coreOnly=!coreOnly;renderDeck()};
    document.getElementById('deck-search').oninput=e=>{query=e.target.value;const pos=e.target.selectionStart;renderDeck();const input=document.getElementById('deck-search');input.focus();input.setSelectionRange(pos,pos)};
  }
  function renderHandoff(){
    content.innerHTML=head('Nexus practice path','Use each bot duel to learn one more decision.','DUEL → REVIEW → REPEAT')
      +`<div class="content-grid"><article class="card"><h3>1 · Set up once</h3><p>Import the exact YDK in Nexus Deck Editor and check Main 40 / Extra 15 / Side 15. In a duel, set the extension to Lunalight Coach and open its Event Log.</p><p><a href="dueling-nexus.ydk" download>↓ Download import</a> · <a href="COACH_SETUP.md">Coach setup ↗</a></p></article><article class="card"><h3>2 · Duels 1–3: notice</h3><p>Before your first click, read the hand. Find Gold Leo if present. Try a legal first action, then record what Nexus asked you to choose. Winning is optional.</p></article><article class="card"><h3>3 · Duels 4–10: build</h3><p>Practice the search and discard, a Masquerade send, Silver Hound’s restriction, and a Perfume Dancer Fusion. Pick one of those goals per duel.</p></article><article class="card"><h3>4 · Matches: decide</h3><p>Play timed best-of-three bot matches. Record whether you went first or second, your side swaps, and the first decision you would change. Bring that evidence to locals.</p></article></div>`
      +`<section class="quiz"><h3>Your duel notes</h3><p>One line is enough: duel number · first/second · five-card opener · first useful play · where you paused · next thing to practice.</p><textarea id="notes" class="correction-input" maxlength="10000" aria-label="Match notes" placeholder="Duel 1 · first · Gold Leo, ... · searched ... · unsure why ... · next: read Silver Hound">${esc(state.notes)}</textarea><div class="actions"><button class="primary" id="save-notes">Save notes locally</button><span id="saved-message" aria-live="polite"></span></div></section>`;
    document.getElementById('save-notes').onclick=()=>{state.notes=document.getElementById('notes').value;save();document.getElementById('saved-message').textContent='Saved in this browser.'};
  }
  document.querySelectorAll('[data-view]').forEach(el=>el.onclick=()=>setView(el.dataset.view));
  updateProgress();render();
  Promise.all(['deck.json','passcodes.json'].map(path=>fetch(path).then(r=>{if(!r.ok)throw Error(`${path}: ${r.status}`);return r.json()})))
    .then(([deckData,ids])=>{deck=deckData;passcodes=ids;if(view==='deck')renderDeck();else if(view==='lessons'&&lessonIndex!==null)renderLesson()})
    .catch(()=>{if(view==='deck')content.innerHTML=head('Card map','Could not load deck data. Open this academy through its launcher.')});
})();
