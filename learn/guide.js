// Each screen teaches one idea before asking the learner to try it.
const blue = 89631139, sage = 8240199, roar = 17725109, ash = 14558127
const veiler = 97268402, light = 62089826, book = 14087893
const photo = (id, name) => `<img src="/shared/cards/${id}.jpg" alt="${name}">`
const show = (id, name, detail) => `<div class="figure">${photo(id,name)}<div><b>${name}</b><small>${detail}</small></div></div>`
const dragon = show(blue,'Blue-Eyes White Dragon','ATK 3000 · DEF 2500')
const wizard = show(sage,'Sage with Eyes of Blue','Level 1 · ATK 0 · DEF 1500')
const spell = show(roar,'Roar of the Blue-Eyed Dragons','Normal Spell · Green frame')
const trap = show(light,'True Light','Continuous Trap · Pink frame')
const steps = (title, text, visual, ask, right, wrong, tip, why) =>
  ({title,text,visual,ask,right,wrong,tip,why})
const lesson = (name, goal, ...pages) => ({name,goal,pages})
const path = [
 lesson('Meet your first card','Read a monster and find the goal',
  steps('What’s a duel?','You and a friend each start with 8,000 Life Points, or LP. You take turns playing cards. The usual way to win is to bring the other player’s LP to zero.',dragon,'What are you trying to bring down?','Their Life Points','The number of cards in my hand','Think of LP as a health bar.','Monsters like Blue-Eyes help you do that by attacking.'),
  steps('Read the bottom line','ATK means attack power. DEF means defense power. For now, ignore the rest of the text.',dragon,'How much attack power does Blue-Eyes have?','3,000 ATK','2,500 ATK','Look at the number after ATK.','2,500 is its defense. You only need one number at a time.'),
  steps('Count the stars','The stars above the picture tell you a monster’s Level. A low Level often makes a monster easier to play.',wizard,'Which number is Sage’s Level?','1','1,500','The star is above the picture. DEF is below.','Sage is Level 1. Next you’ll put it on the table.')),
 lesson('Set up the table','Draw five and place your first monster',
  steps('Start with five','Shuffle your Main Deck, the pile you draw from. Each player draws five cards into their hand. Keep them hidden in a normal duel. You can show each other while learning.','','How many cards do you start with?','Five','Eight','The 8 in 8,000 belongs to your Life Points.','Your hand is where you hold cards until you play them. The field is the table between you.'),
  steps('Meet your field','Your five front spaces hold monsters. The five spaces closest to you hold Spells and Traps. A Summon puts a monster on the field.',wizard,'Tap a front space to Normal Summon Sage.','front','back','Try any space marked M in the top row.','Sage goes face-up and upright in Attack Position. You can decline its optional effect for now.'),
  steps('Where used cards go','The Graveyard, often written GY, is your face-up discard pile. Keep it beside the field. Some cards can come back from there.',spell,'Roar is a Normal Spell. Where does it usually go after it finishes?','My Graveyard','Back into my hand','A used Normal Spell usually goes into the face-up pile.','Each player has their own Graveyard. The Deck and the Graveyard are different places.')),
 lesson('Take your first turn','Walk through the phases in order',
  steps('Draw and Standby','A turn has parts called phases. Both players already have five cards. The player going first skips drawing on their first Draw Phase. Standby follows. If nothing asks to happen there, move on.','','You go first. Do you draw a sixth card now?','No, keep five','Yes, draw one','Going first is the exception.','Starting with the second player’s turn, normally draw one at the start of each turn.'),
  steps('Main Phase 1','Now you can play cards. Normally, once per turn you can Normal Summon a monster face-up in Attack Position OR Set one face-down sideways in Defense Position.',wizard,'You already Normal Summoned Sage. Can you use your regular monster Set too?','No, I used my one choice','Yes, one of each','Both actions share the same allowance.','You can still play Spells and Set Traps. Special Summons use other rules.'),
  steps('Finish turn one','The first player cannot enter the Battle Phase on turn one. Go straight from Main Phase 1 to the End Phase. Resolve anything due, then pass the turn.','','You went first and finished playing cards. What comes next?','End Phase','Battle Phase','The very first turn has no battle.','On later turns you can enter the Battle Phase, then Main Phase 2, then the End Phase. If you skip battle, skip Main Phase 2 too.')),
 lesson('Bring out Blue-Eyes','Compare a Tribute with a Special Summon',
  steps('A bigger monster','For a regular face-up Normal Summon, Levels 1–4 usually need no Tribute. Levels 5–6 need one and Level 7 or more needs two. To Tribute, give up monsters on your field, usually sending them to the Graveyard.',dragon,'Blue-Eyes is Level 8. How many Tributes does it normally need?','Two','One','Level 8 is above 6.','A Tribute Summon uses your Normal Summon for the turn.'),
  steps('Let a Spell do it','A Special Summon uses a card effect or special procedure. With no monsters out, Roar can bring Blue-Eyes White Dragon from your Deck straight into Defense Position. You don’t need two Tributes.',spell,'Did Roar spend your Normal Summon?','No, it was a Special Summon','Yes, all Summons count together','Look at the kind of Summon.','You can still Normal Summon Sage. Roar limits Extra Deck summons to Dragons for the rest of this turn.'),
  steps('Turn the card sideways','Upright means Attack Position. Sideways means Defense Position. A monster in Defense Position cannot attack. You normally cannot manually change its position the turn you summon it.',dragon,'Roar just brought out Blue-Eyes. Can it attack right away?','No, it’s defending','Yes, it has 3,000 ATK','High ATK does not change its position.','On your next turn, if it is still there, you can usually turn it upright in your Main Phase.')),
 lesson('Try a battle','See how attacks change Life Points',
  steps('A direct attack','It’s your second turn. Blue-Eyes is upright. In your Battle Phase, if your opponent has no monsters, you can usually attack them directly. Subtract your ATK from their LP.',dragon,'They have 8,000 LP. What remains after a direct attack?','5,000','3,000','8,000 minus 3,000.','Your opponent loses 3,000. You keep your monster.'),
  steps('Attack against attack','Both monsters are upright. Compare ATK. The weaker monster is destroyed and its player loses the difference.',dragon,'Blue-Eyes attacks a 2,000 ATK monster. How much damage gets through?','1,000','3,000','Subtract 2,000 from 3,000.','Their monster goes to the Graveyard. They lose 1,000 LP.'),
  steps('Attack against defense','The other monster is sideways. Compare your ATK to its DEF. If you beat its DEF, you usually destroy it without dealing damage to that player.',dragon,'You attack a 1,500 DEF monster. How much damage gets through normally?','Zero','1,500','The defender protects their player.','If DEF is higher instead, you lose the difference and both monsters normally stay. Equal ATK and DEF means neither is destroyed.')),
 lesson('Spells and Traps','Learn what to play now and what to save',
  steps('Play a Normal Spell','Green cards are Spells. To activate a Normal Spell, play it face-up from your hand in your Main Phase when nothing else is happening.',spell,'Tap a Spell & Trap space to play Roar.','back','front','Use one of the five S/T spaces closest to you.','Announce the Spell, give your opponent a chance to respond, then carry out its effect if nothing stops it.'),
  steps('Prepare a Trap','Pink cards are Traps. Set one face-down in your back row. Usually you must wait until a later turn and meet the condition written on it before flipping it face-up.',trap,'You just Set True Light. When can you normally use it?','On a later turn','Immediately this turn','Think of a Trap as a surprise you prepare.','You can often use Traps on your opponent’s turn. Continuous Traps like True Light stay on the field after activation.'),
  steps('Look for lightning','Quick-Play Spells have a lightning symbol. Play one from hand during your own turn at a legal moment, or Set it first to use on another turn.',show(book,'Book of Moon','Quick-Play Spell · Lightning symbol'),'It’s their turn. Where can you normally play Book of Moon from?','My back row, Set last turn','Directly from my hand','The hand option normally only works on your own turn.','A Set Quick-Play Spell cannot normally activate the turn you Set it. Other Spell symbols are in the table guide.')),
 lesson('Solve a Chain','Put two effects in order, then resolve them',
  steps('Announce, then pause','Activating means saying what you want to use. Resolving means doing what it says. When Sage is Normal Summoned, its optional effect can find a Level 1 LIGHT Tuner other than Sage in your Deck and put it in your hand. That’s called a search.',wizard,'Say “Sage effect. Any response?” What should you do before searching?','Wait for an answer','Take the card straight away','Your opponent gets a chance to respond.','If they pass and you pass, resolve the search. Effect Veiler is one legal card to find.'),
  steps('Add a response','This time they discard Ash Blossom from hand to stop the search. Each activation is a Chain Link. Sage went first, so it is Link 1. Ash is Link 2. Both players pass.',show(ash,'Ash Blossom & Joyous Spring','A monster that can respond from the hand.'),'The last link resolves first. Tap it.','chain2','chain1','Look for the larger number.','Ash resolves first and negates the search. Negate means stop an effect from working.'),
  steps('Finish the Chain','Ash has finished. Now go back to Link 1. Nobody adds more effects while the Chain resolves.','<div class="chain"><b class="spent">2 · Ash negated the search</b><b>1 · Sage tries to search</b></div>','What happens to Sage?','It stays, but I don’t search','It is destroyed','Ash stopped the search. It said nothing about destruction.','You can still play other cards. A Chain Link is just a step in a response sequence. Link Monsters are a different topic.')),
 lesson('Your first Melffy play','Make Puppy run home and call a friend',
  steps('Meet Puppy','During your own End Phase, you can Special Summon Melffy Puppy from your hand. Put Puppy sideways in Defense Position. Now it’s your friend’s turn.',show(20003027,'Melffy Puppy','Returns to hand'),'When can Puppy jump out of your hand with its own effect?','My End Phase','Their Draw Phase','Puppy comes out just before you pass.','You can start with just this one move. Keep Kalantosa in the Deck.'),
  steps('Watch for a Summon','Your friend Normal Summons a monster with no effect. Puppy can return to your hand, then bring out a small Beast from the Deck. Pick Kalantosa, Mystical Beast of the Forest.',show(97317530,'Kalantosa','Called from the Deck'),'Where does Puppy go?','Back to my hand','Into my Graveyard','Puppy runs home.','Puppy is safe in your hand for your next End Phase. Kalantosa is now on the field.'),
  steps('A new Chain','Puppy has finished. Kalantosa was Special Summoned by a Beast’s effect, so it can now start a new Chain. Pick a card on the field. If nobody stops you, destroy it.','','When does Kalantosa activate?','After Puppy finishes','In the middle of Puppy’s effect','Finish one Chain before starting the next.','You can remove their monster. Destroying it does not automatically cancel an effect it already activated.')),
 lesson('Stack two Beasts','Optional • Meet the Extra Deck',
  steps('Meet the Extra Deck','It’s a separate pile of special monsters you can summon when you meet their requirements. Keep it face-down beside your field. You don’t draw from it.','','Where do you look for Melffy of the Forest?','Extra Deck','My opening hand','It starts outside the Main Deck.','Its black frame means it is an Xyz monster. Say “ex-seez.”'),
  steps('Make a stack','In your Main Phase, Normal Summon Nimble Beaver and use its effect to bring out another Beaver from your Deck. Both are Level 2. Stack them face-up under Melffy of the Forest from your Extra Deck. That’s an Xyz Summon.',show(68353324,'Nimble Beaver','Level 2'),'What do you match for this Summon?','Two Level 2 monsters','Two monsters with the same ATK','Look at their stars.','The cards underneath are called materials. They are no longer separate monsters on your field.'),
  steps('Use a material','Detach means take one card from underneath and usually put it in your Graveyard. Detach one from Forest to find a Melffy card in your Deck.',show(30439101,'Melffy of the Forest','Rank 2'),'You want to try Puppy again. Which card should you find?','Melffy Puppy','Nimble Beaver','The search needs Melffy in the name.','Add Puppy to your hand, shuffle the Deck, and use Puppy during your End Phase. You’ve joined two plays together.'))
]

const main = document.querySelector('main')
const key = 'first-duel-garden-v1'
let state = {favorites:[],done:[], at:{}, owned:[], last:0}
try { Object.assign(state,JSON.parse(localStorage.getItem(key))) } catch {}
function save(){
  try { localStorage.setItem(key,JSON.stringify(state)) }
  catch { document.querySelector('#storage').textContent='Progress is temporary' }
}
function draw(content){
  main.innerHTML = content
  main.focus({preventScroll:true})
  window.scrollTo(0,0)
}
const tag = s => '<div class="tag">'+s+'</div>'
const link = (url,t) => '<a class="cta" href="'+url+'">'+t+' →</a>'
const hero = (title,info,action) => `<section class="hero"><img src="/learn/meadow.svg" alt="">
 ${tag('Beginner lessons')}<h1>${title}</h1><p>${info}</p>${action}</section>`
const boards={4:['blue','Try a Blue-Eyes battle'],5:['trap','Set your first Trap'],6:['sage','Respond with Ash'],7:['puppy','Call a friend with Puppy']}
function boardLink(i){
 const b=boards[i]
 return b?'<a class="link fieldtry" href="/family/#play/'+b[0]+'/guide"><i>▶</i><div>'+b[1]+'<small>Play on the board</small></div></a>':''
}
function home(){
  let next = state.last
  if(state.done.includes(next)) next = path.findIndex((_,i)=>!state.done.includes(i))
  const fresh = !state.done.length && !Object.keys(state.at).length
  draw(hero(fresh?'Your first duel':path[next]?.name || 'Ready to play',
    fresh?'Learn one move at a time. No cards or timer needed.':path[next]?.goal || 'Try a short practice duel together with your own cards.',
    next<0?link('#table','Play together'):link('#lesson-'+next, fresh?'Start here':state.at[next]?'Resume lesson':'Next lesson'))+
    `<div class="row"><h2>Your lessons</h2><small>${state.done.length} of ${path.length} done</small></div>
    <p>Pause whenever you like. Tap any lesson to replay it.</p><div class="stack">`+
    path.map(({name,goal},i)=>`<a class="link ${state.done.includes(i)?'done':''}" href="#lesson-${i}"><i>${state.done.includes(i)?'✓':i+1}</i><div>${name}<small>${goal}</small></div></a>`+boardLink(i)).join('')+
    '</div>'+'<h2>Later, when you’re curious</h2>'+extras())
}
function choices(p, i, j){
  if(['front','back'].includes(p.right)){
    return '<div class="board"><small>Opponent’s side ↑</small><div class="slots">'+
      Array.from({length:10},(_,k)=>`<button data-pick="${k<5?'front':'back'}" aria-label="${k<5?'Monster':'Spell or Trap'} space ${k%5+1}">${k<5?'M':'S/T'}</button>`).join('')+
      '</div><small>Your side · Tap a slot or drag the card here</small></div>'
  }
  if(p.right==='chain2') return '<div class="chain"><button data-pick="chain2">2 · Ash responds</button><button data-pick="chain1">1 · Sage searches</button></div>'
  const options=[p.right,p.wrong]
  if((i+j)%2===0) options.reverse()
  return '<div class="stack">'+options.map(o=>`<button data-pick="${o}">${o}</button>`).join('')+'</div>'
}
function lessonView(i){
  const l = path[i], j = state.at[i] || 0, p = l.pages[j]
  state.last = i
  state.at[i] = j
  save()
  const damage = i===4 ? [3000,1000,0][j] : null
  draw(`<div class="row"><a href="#path">‹ Pause</a><small>Step ${j+1} of ${l.pages.length}</small></div>
  <progress value="${j+1}" max="${l.pages.length}"></progress>
  ${tag(l.name)}<h1>${p.title}</h1><p>${p.text}</p>${p.visual}
  ${damage===null?'':'<div class="box"><b id="lp">Opponent · 8,000 LP</b><div class="rail"><div class="life" style="width:100%"></div></div></div>'}
  <h2>${p.ask}</h2>${choices(p,i,j)}
  <div class="feedback" aria-live="polite"></div>
  <div class="row"><button id="prev" ${j?'':'hidden'}>‹ Back</button><button id="tip">Show a hint</button></div>`)
  const area = main.querySelector('.feedback')
  const buttons = [...main.querySelectorAll('[data-pick]')]
  const reveal = html => {
    area.innerHTML=html
    area.scrollIntoView({block:'nearest'})
  }
  main.querySelector('#tip').onclick=()=>reveal('<article>'+p.tip+'</article>')
  main.querySelector('#prev').onclick=()=>{state.at[i]=j-1;lessonView(i)}
  function check(b){
    if(b.disabled)return
    buttons.forEach(el=>el.classList.remove('wrong'))
    if(b.dataset.pick!==p.right){
      b.classList.add('wrong')
      reveal('<article class="wrong">'+p.tip+' Try again.</article>')
      return
    }
    b.classList.add('answer')
    buttons.forEach(el=>el.disabled=true)
    if(b.closest('.slots')){
      const card = main.querySelector('.figure img')
      b.replaceChildren(card)
      card.draggable=false
    }
    if(p.right==='chain2') b.classList.add('spent')
    if(damage!==null){
      main.querySelector('.life').style.width=(8000-damage)/80+'%'
      main.querySelector('#lp').textContent='Opponent · '+(8000-damage).toLocaleString('en-US')+' LP'
    }
    main.querySelector('#tip').hidden=true
    const last = j===l.pages.length-1
    if(last){
      if(!state.done.includes(i))state.done.push(i)
      delete state.at[i]
      save()
    }
    reveal('<article><b>'+(last?'Lesson complete':'That’s right')+'</b><p>'+p.why+'</p></article>'+
      (last?link(path[i+1]?'#lesson-'+(i+1):'#table',path[i+1]?.name||'Play together')+'<a class="back" href="#path">All lessons</a>':'<button class="cta" id="next">Next →</button>'))
    if(last&&boards[i])area.insertAdjacentHTML('afterbegin',boardLink(i))
    if(!last)area.querySelector('#next').onclick=()=>{state.at[i]=j+1;lessonView(i)}
  }
  buttons.forEach(b=>{
    b.onclick=()=>check(b)
    if(b.closest('.slots')){
      b.ondragover=e=>e.preventDefault()
      b.ondrop=e=>{e.preventDefault();if(e.dataTransfer.getData('text/plain')==='lesson-card')check(b)}
    }
  })
  const image=main.querySelector('.figure img')
  if(image && main.querySelector('.slots')){
    image.ondragstart=e=>e.dataTransfer.setData('text/plain','lesson-card')
  }
}
function extras(){
  return [
    ['Spell symbols','No symbol means Normal. A lightning bolt means Quick-Play. An infinity sign means Continuous and stays in play. A cross means Equip and attaches to a monster. A compass means Field and uses its own Field Zone. A flame marks a Ritual Spell.'],
    ['Trap symbols','Normal Traps usually go to the Graveyard after use. Continuous Traps stay face-up. A curved arrow means Counter Trap. Only another Counter Trap can respond directly to one. Always check the activation condition.'],
    ['Fusion and Ritual','Fusion monsters have a purple frame and start in the Extra Deck. A Fusion effect such as Polymerization combines the listed materials. Ritual monsters have a blue frame and usually start in the Main Deck. A Ritual Spell explains which monsters to offer.'],
    ['Synchro and Tuner','A Tuner is a monster marked Tuner. For a typical Synchro Summon, add the Levels of a Tuner and the required non-Tuners to match the white monster’s Level. Melffy Pinny has a special trick that lets it use Melffys in hand.'],
    ['Link Monsters','A dark blue Link Monster has arrows and a Link Rating instead of DEF. Check its material requirements. For example, Spirit with Eyes of Blue needs one Level 4 or lower Dragon or Spellcaster. Use a free Extra Monster Zone or a Main Monster Zone a Link points to. Link Monsters cannot be in Defense Position.'],
    ['Pendulum cards','A Pendulum Monster can also be played as a Spell at either end of the back row. Read the upper effect there. With two scales you can normally Pendulum Summon once per turn in your Main Phase. Scales 1 and 5 allow Levels 2, 3 and 4. You won’t need this for the Melffy list.']
  ].map(([title,t])=>'<details><summary>'+title+'</summary><p>'+t+'</p></details>').join('')
}
function together(){
  const plays=[
    ['Pass the phone','One person takes Sage. Give the other person Ash Blossom. Leave Effect Veiler in the Deck. Play twice and switch roles.'],
    ['Prepare True Light','Put True Light face-down. Pass the turn. Your friend says “Main Phase, no effects.” Flip True Light, ask for a response, then summon Blue-Eyes from hand. Leave the Trap face-up.'],
    ['Puppy and a friend','Use Puppy and Kalantosa, or two labelled slips of paper. Put Puppy out in your End Phase. Your partner summons an ordinary monster. Return Puppy and bring out Kalantosa. Finish that Chain. Start a new one to destroy the monster.'],
    ['Sort three cards','Put Blue-Eyes White Dragon, Roar and a Trap face-up on the table. Take turns pointing out the monster, the green Spell and the pink Trap. Use any similar cards you have.'],
    ['Play one turn','Put Blue-Eyes in the Deck. Start with Roar in hand and an empty field. Activate Roar, pause to ask for a response, then bring Blue-Eyes out sideways. Shuffle the Deck. Put Roar in the Graveyard. Pass.'],
    ['Practice a battle','Your friend takes a turn and leaves their field empty. Draw one. In your Main Phase, turn Blue-Eyes upright. Enter battle and attack directly. Count down from 8,000 to 5,000. Swap roles.'],
    ['Try a response','Start over. Give one player Sage and the other Ash Blossom. Keep Effect Veiler in the Deck. First let Sage search for Veiler. Reset, then use Ash from hand to stop the search. Say “two, then one” as you resolve the Chain.'],
    ['Try a real duel','Shuffle both Main Decks, start at 8,000 LP and draw five each. Choose who goes first. Show your hands for this teaching game and allow takebacks. Try one turn each before adding any complicated combos.']
  ]
  draw(tag('Practice together')+'<h1>At the kitchen table</h1><p>Use your Blue-Eyes cards and a spare Ash Blossom. These are short practice setups. No Melffy purchase needed.</p><div id="script"></div><h2>Keep beside your cards</h2><div class="box"><b>Draw → Standby → Main 1 → Battle → Main 2 → End</b><p>First turn of the duel? Skip the draw, Battle and Main 2. Normally one Normal Summon or monster Set per turn.</p><p>When an effect starts, ask “Any response?” Resolve from the last response back to the first.</p></div>'+extras())
  function page(i){
    const [title,desc]=plays[i]
    main.querySelector('#script').innerHTML=`<section class="box">${tag('Exercise '+(i+1)+' of '+plays.length)}<h2>${title}</h2><p>${desc}</p>
    <div class="row"><button id="earlier" ${i?'':'hidden'}>Back</button><button id="later">${i===plays.length-1?'Start over':'Next exercise →'}</button></div></section>`
    if(i===0){
      const panel=main.querySelector('#script .box')
      const prompts=['Player one · Normal Summon Sage. Say “Sage effect. Any response?” Pass the phone.','Player two · Secretly choose how to reply.']
      const turn=document.createElement('div');panel.append(turn)
      const paint=(text,buttons)=>{turn.innerHTML='<article>'+text+'</article>';for(const [label,fn] of buttons){const b=document.createElement('button');b.textContent=label;b.onclick=fn;turn.append(b)}}
      const reveal=ash=>paint(ash?'Player two · Discard Ash and announce it. Hand the phone back.':'Player two · Say “no response.” Hand the phone back.',[['Player one is ready',()=>paint(ash?'Which card resolves first?':'What does Sage find?',(ash?['Sage','Ash Blossom']:['Effect Veiler','Another Sage']).map((answer,j)=>[answer,()=>paint(j===Number(ash)?ash?'Correct. Resolve Ash, then finish Sage without searching.':'Correct. Add Veiler and shuffle.':ash?'Resolve Ash first. Sage stays on the field but the search stops.':'Find Effect Veiler. Sage cannot search another Sage.',[['Switch roles',()=>page(0)]] )]))]])
      paint(prompts[0],[['Pass to player two',()=>paint(prompts[1],[['Respond with Ash',()=>reveal(true)],['Pass',()=>reveal(false)]])]])
    }
    main.querySelector('#earlier').onclick=()=>page(i-1)
    main.querySelector('#later').onclick=()=>page((i+1)%plays.length)
  }
  page(0)
}
async function shop(){
  draw(tag('Casual deck • 40 Main / 9 Extra')+'<h1>Melffy checklist</h1><p>Start with Puppy and Kalantosa. Tick a row once you have all copies. Tap a name to see the card in Konami’s database. Any English TCG printing works.</p>'+
    '<div class="row downloads"><a href="/learn/Melffy.txt" download>Text list ↓</a><a href="/learn/Melffy.ydk" download>Deck file ↓</a></div>'+
    '<div class="box"><b id="count"></b><p>Try these first: Puppy calls Kalantosa. Two Beavers make Forest. Joyous Melffys lets you attack directly.</p><a class="back" href="#lesson-7">Practice Puppy →</a></div><details><summary>Three ways to start</summary><p><b>One friend.</b> Hold Puppy until your End Phase. Leave Kalantosa in the Deck for their turn.</p><p><b>Footsteps.</b> Set your Traps first. Activate Footsteps to find Puppy, Catty and Wally. You go straight to the End Phase. Only Melffy Special Summons are allowed that entire turn. Puppy can call Kalantosa on their turn.</p><p><b>Two Beavers.</b> On a turn without Footsteps, Normal Summon Beaver to call another. Put Forest on top, detach one and find Puppy.</p></details><h2>Favourite cards</h2><p id="stars"></p><div id="list">Getting cards…</div>')
  const list=main.querySelector('#list')
  try{
    const cards=await (await fetch('/learn/melffy.json')).json()
    if(!list.isConnected)return
    const update=()=>{
      main.querySelector('#stars').textContent=cards.filter(c=>state.favorites.includes(c.id)).map(c=>c.name).join(' • ')||'Tap a heart to remember a favourite. This is separate from what you own.'
      const n=cards.reduce((sum,c)=>sum+(state.owned.includes(c.id)?c.n:0),0)
      main.querySelector('#count').textContent=n+' of 49 cards collected'
    }
    list.innerHTML=cards.map(({name,n,id,job,code,section},i)=>
      (section!==cards[i-1]?.section?'<h2>'+section+'</h2>':'')+
      `<div class="shop"><input type="checkbox" aria-label="Have all copies of ${name}" value="${id}" ${state.owned.includes(id)?'checked':''}>${photo(id,name)}<div><a href="https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=1&request_locale=en&keyword=${encodeURIComponent(name)}" target="_blank" rel="noopener">${n} × ${name} ↗</a><small>${job}</small><small>Example print · ${code}</small></div><button class="fav" aria-label="Favourite ${name}" aria-pressed="${state.favorites.includes(id)}" data-card="${id}">${state.favorites.includes(id)?'♥':'♡'}</button></div>`).join('')
    list.querySelectorAll('.fav').forEach(b=>b.onclick=()=>{
      const id=+b.dataset.card
      const yes=!state.favorites.includes(id)
      state.favorites=yes?[...state.favorites,id]:state.favorites.filter(k=>k!==id)
      b.textContent=yes?'♥':'♡'
      b.setAttribute('aria-pressed',String(yes))
      update();save()
    })
    list.onchange=()=>{
      state.owned=[...list.querySelectorAll(':checked')].map(el=>+el.value)
      update();save()
    }
    update()
  }catch{list.textContent='Checklist unavailable. The text download above has every card.'}
}
function route(){
  const hash=location.hash.slice(1), match=/^lesson-(\d+)$/.exec(hash)
  const tab=['table','melffy'].includes(hash)?hash:'path'
  document.querySelectorAll('nav a').forEach(a=>{
    if(a.hash==='#'+tab)a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  })
  if(match && path[+match[1]])lessonView(+match[1])
  else if(tab==='table')together()
  else if(tab==='melffy')shop()
  else home()
}
window.onhashchange=route
route()
