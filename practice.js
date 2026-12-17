const main=document.querySelector('main')
const key='duel-practice-v1'
const read=()=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}}
const state=read()
function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{document.querySelector('header a:last-child').textContent='Progress in memory only'}}
const load=async file=>(await fetch('/lunalight/'+file+'.json')).json()
const [course,deck,ids,official]=await Promise.all(['curriculum','deck','passcodes','official-ids'].map(load)).catch(error=>{
 main.innerHTML='Could not open the deck. <a href="/">Try again</a>'
 throw error
})
const {lines}=course.fluency
const luna=name=>'Lunalight '+name
const [gold,hound,chick,tiger,wolf,liger,dancer,sheep,marten]=['Gold Leo','Silver Hound','Kaleido Chick','Tiger','Wolf','Liger Dancer','Perfume Dancer','Black Sheep','Yellow Marten'].map(luna)
const ip='I:P Masquerena',sp='S:P Little Knight',rock='Nibiru, the Primal Being',ash='Ash Blossom & Joyous Spring'
const img=name=>'<img src="/shared/cards/'+ids[name]+'.jpg" alt="'+name+'">'
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const tile=(url,name,title,sub)=>`<a class="tile" href="${url}">${ids[name]?img(name):'<b>'+name+'</b>'}<div>${title}<small>${sub}</small></div></a>`
const tag=t=>'<div class="tag">'+t+'</div>'
const primary=(url,t)=>`<a class="primary" href="${url}">${t} →</a>`
const goldPrompts=[
 ['You need Polymerization and a way to summon Chick. What’s the opening?', 'Discard Hound for its own effect','Normal Summon Gold, find Wolf and discard Ash'],
 ['Gold just discarded Hound. How do you get Chick AND recover Hound?', 'Resolve Hound before declaring Gold’s recovery','Wait until the End Phase for both triggers'],
 ['How do you get the Fusion Spell?', 'Discard Sheep to find Heavy Polymerization','Use Gold’s search again'],
 ['Liger needs Leo Dancer by name. What does Chick send?', 'Send Leo Dancer from the Main Deck','Send Hound as cost to trigger another summon'],
 ['Keep the copied name on your field. Which materials make Perfume Dancer?', 'Use Chick and Gold','Use Sheep in the graveyard with regular Polymerization'],
 ['Which play adds a third body without spending your named material?', 'Revive Leo Dancer directly from the graveyard','Use Gold’s recovery again'],
 ['How do you find your final Fusion effect while keeping both defensive cards?', 'Discard Ash to search Tiger','Banish Perfume without discarding'],
 ['You have Wolf. How do you fuse with field and graveyard materials?', 'Normal Summon Wolf as a monster','Activate Wolf in the centre Spell & Trap Zone'],
 ['How do you finish with two defensive cards ready?', 'Leave Imperm in hand beside Ash','Set Ash and hold Imperm']
]
const opener=lines.find(l=>l.id==='gold-hound-wolf')
// Snapshots immediately before each decision in the Gold + Hound opening.
const poly='Polymerization',leo=luna('Leo Dancer'),spell='Luna Light Perfume'
const [,,slayer,,trap]=opener.setup.Hand
const defenses=[ash,trap],back=[slayer,...defenses]
const fusionGY=[gold,hound,sheep,leo,poly]
const boards=[
 [opener.setup.Hand,[],[]],
 [[sheep,...back],[gold],[hound]],
 [[sheep,hound,...back],[gold,chick],[]],
 [[poly,hound,...back],[gold,chick],[sheep]],
 [[poly,hound,...back],[gold,chick],[sheep,leo]],
 [back,[chick,dancer],fusionGY],
 [back,[chick,dancer,gold],[hound,sheep,leo,poly,spell]],
 [[wolf,...defenses],[chick,dancer,gold],[hound,sheep,leo,poly,slayer],[spell]],
 [defenses,[liger],[hound,leo,poly,slayer],[spell,chick,dancer,gold,sheep],[wolf]],
 [[ash],[liger],[hound,leo,poly,slayer],[spell,chick,dancer,gold,sheep],[wolf,trap]]
]
function field(i){
 const [hand,monsters,gy,out=[],scales=[]]=boards[i]
 const row=(name,cards)=>'<div class="zone"><small>'+name+'</small>'+cards.map(n=>'<button data-id="'+ids[n]+'">'+img(n)+'</button>').join('')+(cards.length?'':'—')+'</div>'
 return '<div class="mat">'+row('Field',monsters)+(scales.length?row(i===9?'Wolf + Set':'Scale',scales):'')+row('Hand',hand)+row('GY',gy)+(out.length?row('Banished',out):'')+'<div class="detail" aria-live="polite">Tap a card to check its job.</div></div>'
}
function inspect(){
 for(const b of main.querySelectorAll('[data-id]'))b.onclick=()=>{
 const n=allNames.find(n=>ids[n]==b.dataset.id)
 const detail=b.closest('.mat').querySelector('.detail')
 detail.innerHTML='<strong>'+n+'</strong> · '+course.cardGuides[n].job
 }
}

const opening=goldPrompts.map(([prompt,...wrong],i)=>{
 const step=opener.steps[i]
 return {snapshot:i,prompt,context:i?opener.steps[i-1].check:opener.setup.Turn,
 options:[i===1?'Declare Hound first, then Gold targeting Hound':step.action,...wrong],answer:0,
 explain:step.why+' '+step.check}
})
function q(card,context,prompt,correct,a,b,explain,zone){
 return {card,context,prompt,options:[correct,a,b],answer:0,explain,zone}
}
const drills={
 recall:['Card warm-up',gold,'Five effects from your Main Deck',[]],
 opening:['Gold Leo to Liger',liger,'Nine decisions from one opening hand',opening],
 chains:['Build a Chain',hound,'Order two triggers and respond to Ash',[
 q(gold,'You Normal Summon Gold Leo. Its search is Chain Link 1. Your opponent discards Ash Blossom as Link 2. Both players pass.','What resolves first?','Ash Blossom','Gold Leo','Both at once','Build upward, resolve backward. Ash negates the effect. Gold stays on the field, but you neither search nor discard. Its search is spent.'),
 q(hound,'Rewind. This time Gold resolves. You add Sheep, then discard Hound. Gold is still face-up.','When can you use Hound and Gold’s recovery?','On a new Chain after the search finishes','Between adding Sheep and discarding','Only after another summon','Never insert an effect during resolution. Check triggers afterward. Here both are your optional triggers, so you can order them together before fast responses.'),
 q(hound,'You declare Hound as Link 1 and Gold targeting Hound as Link 2. No responses.','Resolve this Chain.','Return Hound to hand, then summon Chick from Deck','Summon Chick, then return Hound','Hound fails because it moved','Gold resolves first. Hound already activated legally and can resolve even after moving. While this Chick stays face-up under your control, only Lunalights can come from your Extra Deck.'),
 q(ash,'Same Chain. Gold’s recovery at Link 2 only adds from the graveyard.','Can Ash respond directly to Link 1 now?','No, the latest effect is Gold’s recovery','Yes, choose either link','Yes, after Gold resolves','Ash must respond directly to a qualifying effect. It cannot reach past Gold. Other legal fast effects could still respond. Once both players pass, resolve without adding links.')
 ]],
 scales:['Pendulum zones',tiger,'Place Tiger and fuse with Wolf',[
 q(tiger,'Your field is empty. You want Tiger’s revival effect. M means Monster Zone. S/T means Spell & Trap Zone.','Tap either legal slot for Tiger as a Spell.','Outer slot','','','The two ends of your five Spell & Trap Zones double as Pendulum Zones. Activate Tiger from hand as a Spell. Read its upper Pendulum text. One scale is enough to use this effect.',[5,9]),
 q(tiger,'Tiger revives Gold Leo from your graveyard (GY).','What can this Gold do?','Serve as Fusion Material','Search normally','Attack this turn','Tiger negates its effects, prevents attacks and destroys it in the End Phase. Use the body before then. Marten can bounce Tiger, letting you activate Tiger again.'),
 q(wolf,'Tiger has scale 5 and Wolf has scale 1. Both are active.','Which Levels can you Pendulum Summon from hand into open Main Monster Zones?','2, 3 and 4','1 through 5','Only 1 and 5','Once per turn in your Main Phase you can Pendulum Summon eligible monsters strictly between the scales. Wolf’s Fusion effect is separate. You can use it with Wolf alone.'),
 q(wolf,'A Pendulum Monster Card on the field would normally be sent to the GY.','Where does it usually go?','Face-up in the Extra Deck','Back into the Main Deck','Always banished','A discard from hand still goes to the GY normally. Pendulum Summoning from the face-up Extra Deck needs an Extra Monster Zone or a Main Monster Zone a Link points to.')
 ]],
 links:['Link Summoning',ip,'Make I:P and use its arrows',[
 q(ip,'Your face-up Gold and Chick are free of restrictions. I:P is Link-2 and requires two non-Link monsters.','How do you summon I:P?','Send both face-up monsters as Link Materials','Overlay them and keep them underneath','Add their Levels to make 2','In your Main Phase send the materials to the GY here. No Fusion Spell. Link Rating counts material contributions, not Levels. Links have no DEF and stay in Attack Position.'),
 q(ip,'Both Extra Monster Zones (EX) are open. No Link arrows point at your field.','Tap a legal destination for I:P from the Extra Deck.','Either EX','','','Use one free Extra Monster Zone. An arrow pointing to a Main Monster Zone can also open it for Link Summons. Fusions such as Perfume Dancer can go directly to a free Main Monster Zone.',[10,11]),
 q(ip,'I:P sits in the left EX over M2. Its arrows point diagonally down-left and down-right.','Tap a Main Monster Zone it opens.','M1 or M3','','','Follow the arrow tips from I:P. Either M1 or M3 works while that arrow is present. You do not normally get both Extra Monster Zones.',[0,2]),
 q(sp,'Opponent’s Main Phase. You have I:P and Gold. No locks. I:P’s Quick Effect resolves. S:P needs two Effect Monsters.','Can they make Link-2 S:P?','Yes, count I:P as one and Gold as one','No, I:P must count as two','No, both must be Links','A Link Material can count as one or its own Link Rating. Use the vacated EX. S:P used a Link, so its on-summon banish is available. Using that effect costs your direct attacks this turn.'),
 q(hound,'Hound summoned Chick and you still control that Chick face-up.','Can you Link Summon I:P using Chick now?','No, the restriction still applies','Yes, sending Chick lifts the lock first','Yes, if the other material is Gold','You must be allowed to attempt the Summon. First use Chick in a legal Lunalight Fusion. Recheck restrictions and remaining bodies afterward.')
 ]],
 turns:['Read the turn',rock,'Go second against Trickstar and plan damage',[
 q(ash,'Going first. Both players open five.','Where do you get to Normal Summon Gold?','Main Phase 1 after Draw and Standby','During the first draw','Main Phase 2 on turn one','First player skips the first draw and cannot battle that turn. Normally you get one Normal Summon or Set. Build your field, set Imperm and check End Phase effects.'),
 q(rock,'Going second against Trickstar. Your opponent has Normal or Special Summoned five monsters this turn. It is still their Main Phase.','What does Nibiru count?','Monsters summoned, even if some left','Five monsters still on the field','Five separate Special Summon actions','Count monsters, including simultaneous summons. At a legal response window you can Tribute as many face-up monsters as possible on both fields, summon Nibiru and give them a Token. Check your own field first.'),
 q(dancer,'Practice position inspired by your match. You have Nibiru and Perfume Dancer. The opponent has a large Defense Position Token from Nibiru.','Before entering battle, what do you check?','Token DEF, removal and actual damage','Count both attacks as direct damage','Assume the Token disappears next turn','The Token stays. Attacking Defense Position normally deals no damage to them. Liger can destroy a Special Summoned Token. Its wipe leaves Normal Summoned Trickstar Candina on the field.'),
 q(liger,'You draw for turn going second. After Standby and Main Phase 1 you clear their field. They have 8000 LP.','Do two direct 3800 attacks finish the game?','No, they have 400 LP left','Yes, exactly 8000','Yes, Liger attacks three times','Check damage before battle. After battle use Main Phase 2 to set up defense, then End Phase. On their turn check your live responses, including Hound plus a Lunalight Fusion in the GY.')
 ]]
}
drills.start=['Meet Gold Leo',gold,'Start with one card and one decision',[
 {card:gold,title:'Start with Gold Leo',text:'Draw five cards from your Main Deck. Imagine one is Gold Leo. In your first Main Phase, place it face-up in Attack Position in a Monster Zone. That uses your usual one Normal Summon for the turn.'},
 {card:gold,title:'Search, then discard',text:'When you summon Gold Leo, you can search your Deck for another Lunalight monster. Show it, add it to your hand, then discard a card to your Graveyard (GY). You can even discard the monster you just found.'},
 q(gold,'You summoned Gold Leo. Its effect resolves.','Which move is legal?','Find Silver Hound, then discard it','Find a second Gold Leo','Discard first, then decide what to find','Gold must find a different Lunalight monster. The discard happens as part of the effect.'),
 {card:hound,title:'Why throw away Hound?',text:'Hound rewards you for sending it to the GY by an effect. It can bring a different Lunalight monster straight from your Deck onto the field. This is a Special Summon. You already used your Normal Summon, and that’s fine.'},
 q(hound,'Gold discarded Hound. You choose Kaleido Chick with Hound.','Where does Chick go?','From Deck to field','From Deck to hand','From hand to GY','Search means add to hand. Hound Special Summons instead. Say the moves aloud with your cards. Gold searches, Gold discards, Hound summons.')
]]
const setup=obj=>Object.entries(obj).map(([k,v])=>k+' · '+[v].flat().join(', ')).join('\n')
const titles=['Your win condition','Read the field','Choose a discard','Costs and effects','Hound’s restriction','Your first Fusion','Two different Perfumes','Copy Leo Dancer','Pick a Fusion effect','Count your materials','Reuse Tiger','Other starters','Recover with Masquerade','Go first','Respond on their turn','Recover from Ash','Go second','Play turn three','Check for lethal','Extra Deck choices','Side between games','Gold and Fraktall','Save a negate']
const chapters=course.learningPath.chapters
titles.forEach((title,i)=>{
 const c=chapters[i]
 drills['lesson'+i]=[title,c.cards[0],c.goal,[
 ...c.sections.filter(s=>s.title!=='How to study this course').map((s,j)=>({card:c.cards[j%c.cards.length],title:s.title,text:s.paragraphs.join('\n\n')})),
 {title:'At the table',text:[c.example.setup,...c.example.steps,c.example.takeaway].join('\n\n')},
 ...c.checks
 ]]
})
const lineNames=['Gold + Fraktall','Gold + Hound','After Ash Blossom','Tiger + Marten','Lunalight Fusion','Heavy Polymerization','Rebuild on turn three','From defense to lethal','Keep Hound live']
lines.forEach((l,i)=>{
 drills['line'+i]=[lineNames[i],l.cards[0],l.goal,[
 {title:'Set up your cards',text:setup(l.setup)+'\n\n'+l.before},
 ...l.steps.map((s,j)=>({snapshot:i===1?j:undefined,prompt:'What would you do next?',context:j?l.steps[j-1].check:setup(l.setup),model:s.action+'\n\n'+s.why+'\n\n'+s.check})),
 {snapshot:i===1?9:undefined,title:'Check your field',text:[l.result,l.branch,l.followUp].join('\n\n')}
 ]]
})
const positions=course.fluency.positions.map(p=>({...p,context:setup(p.setup),explain:p.why+' '+p.rule}))
;['Play through disruption','Manage your resources','Break a board','Protect your lead','Close the game'].forEach((name,i)=>{
 drills['test'+i]=[name,[hound,marten,wolf,liger,dancer][i],'Read the position and choose a play',positions.slice(i*5,i===4?26:i*5+5)]
})
const stages=[
 ['First moves','start lesson0 lesson1 lesson2 lesson3 chains lesson4'],
 ['Build a Fusion','lesson5 lesson6 lesson7 scales lesson8 lesson9 line1 opening'],
 ['Find another route','lesson10 line3 lesson11 lesson12 lesson13 lesson14 lesson15 line2 test0 test1'],
 ['Play a full match','turns lesson16 line4 line5 lesson17 line6 lesson18 line7 links lesson19 lesson20'],
 ['Play from memory','lesson21 line0 lesson22 line8 test2 test3 test4']
].map(([name,list])=>[name,list.split(' ')])
const path=stages.flatMap(s=>s[1])
const bank=course.cardSprint.questions
const allNames=Object.keys(course.cardGuides)
const pool={}
for(const [id,d] of Object.entries(drills))d[3].forEach((p,i)=>pool[p.uid=id+'-'+i]=p)
for(const p of bank)pool[p.uid='card-'+p.id]=p
drills.review=['Review mistakes',hound,'Retry missed decisions',[]]
drills.cards=['Full deck recall',marten,'Five questions across all three decks',[]]
drills.exam=['Match test',sp,'Ten shuffled positions without hints',[]]
state.paused??={}
state.done??={}
state.pending??={}
state.stats??={}
const due=()=>Object.keys(state.pending).filter(k=>pool[k])
function questions(id){
 if(id==='review')return due().slice(0,10).map(k=>pool[k])
 if(id==='exam')return shuffle(positions).slice(0,10)
 if(['recall','cards'].includes(id)){
 const group=shuffle(bank.filter(p=>id==='cards'||deck.main[p.card]))
 const seen=new Set()
 return group.sort((a,b)=>(state.stats[a.uid]||0)-(state.stats[b.uid]||0)).filter(q=>!seen.has(q.card)&&seen.add(q.card)).slice(0,5)
 }
 return drills[id][3]
}
const done=id=>state.paused[id]||state.active?.id===id?'Resume · ':state.done[id]?'✓  ':''
const cardTile=id=>tile('#play/'+id,drills[id][1],done(id)+drills[id][0],drills[id][2])
const nextId=()=>path.find(k=>!state.done[k])||'exam'
const count=list=>list.filter(id=>state.done[id]).length
const bar=(i,n)=>`<div class="track"><div style="width:${100*i/n}%"></div></div>`
function home(){
 const id=state.active?.id||Object.keys(state.paused).at(-1)||nextId(),d=drills[id]
 const stage=stages.find(s=>s[1].includes(id))
 const n=count(path)
 return `<section class="hero"><div class="fan">${img(hound)+img(liger)+img(d[1]===hound?gold:d[1])}</div>
 ${tag('Lunalight • '+(stage?'Stage '+(stages.indexOf(stage)+1):'Practice'))}
 <h1>${d[0].replace('Gold Leo','Gold&nbsp;Leo')}</h1><p>${d[2]}</p>
 ${primary('#play/'+id,state.active||state.paused[id]?'Resume practice':n?'Continue training':'Start training')}</section>
 <div class="between"><h2>Training path</h2><small>${n} / ${path.length} complete</small></div>
 <div class="stack" style="margin-top:0">${stages.map(([title,list],i)=>tile('#stage/'+i,'0'+(i+1),title,count(list)+' of '+list.length+' complete')).join('')}</div>
 <h2>Quick practice</h2><div class="grid">${[...(due().length?['review']:[]),'recall','chains','scales','links','turns','exam'].map(cardTile).join('')}</div>
 <p class="foot">Practice and notes stay in this browser. Completion records study. Test yourself again without hints to check recall.</p>`
}
function board(p){
 const extra=p.zone[0]===10
 const locked=p.zone[0]===0
 const cell=(i,t,enabled)=>enabled?`<button data-cell="${i}">${t}</button>`:'<span>'+t+'</span>'
 return '<div class="board"><i></i>'+cell(10,locked?'I:P ↙ ↘':'EX',extra)+'<i></i>'+cell(11,'EX',extra)+'<i></i>'+
 Array.from({length:10},(_,i)=>cell(i,i<5?'M'+(i+1):'S/T '+(i-4),!extra||i<5)).join('')+'</div>'
}
const safe=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const paragraphs=t=>'<p>'+safe(t).replaceAll('\n','<br>')+'</p>'
function screen(html,short=true){
 main.innerHTML=short?'<div class="study">'+html+'</div>':html
 main.focus({preventScroll:true})
 scrollTo(0,0)
}
function run(id){
 if(state.active?.id!==id){
 if(state.active)state.paused[state.active.id]=state.active
 const qs=questions(id)
 if(!qs.length){delete state.paused[id];return go('home')}
 state.active=state.paused[id]||{id,keys:qs.map(p=>p.uid),i:0,correct:0,attempts:0,misses:[],help:0}
 delete state.paused[id]
 save()
 }
 const a=state.active,p=pool[a.keys[a.i]],total=a.keys.length
 const title=drills[id][0]
 if(!p)return finish(a)
 const order=p.options?shuffle(p.options.map((_,i)=>i)):[]
 const controls=p.zone?board(p):p.options?'<div class="choices">'+order.map(i=>`<button data-choice="${i}">${safe(p.options[i])}</button>`).join('')+'</div>':p.model?'<button class="primary" id="show">Show the play</button>':''
 screen(`<div class="between"><a href="#home">‹ Pause</a><small>${a.i+1} / ${total}</small></div>${bar(a.i,total)}
 ${tag(title)}
 ${p.card?'<div class="identity">'+img(p.card)+'<strong>'+p.card+'</strong></div>':''}
 ${p.snapshot!==undefined?field(p.snapshot):''}
 ${p.context?'<div class="panel">'+paragraphs(p.context)+'</div>':''}
 <h2>${safe(p.title||p.prompt)}</h2>
 ${p.text?paragraphs(p.text):''}
 ${p.model?'<small>Say your answer or play it with your cards before revealing.</small>':''}
 ${p.hint?'<details><summary>Get a hint</summary>'+paragraphs(p.hint)+'</details>':''}
 ${controls}<div aria-live="polite" id="feedback"></div>`)
 inspect()
 const area=document.querySelector('#feedback')
 const next=a.i+1===total?'See results':'Next'
 function record(ok){
 a.attempts++
 if(ok){a.correct++;delete state.pending[p.uid];state.stats[p.uid]=(state.stats[p.uid]||0)+1}
 else{a.misses.push(p.uid);state.pending[p.uid]=true;state.stats[p.uid]=0}
 advance()
 }
 function advance(){
 a.i++;save();run(id)
 }
 function proceed(fn){
 area.insertAdjacentHTML('beforeend','<button class="primary" id="next">'+next+' →</button>')
 area.querySelector('button').onclick=fn
 }
 if(p.text)return proceed(advance)
 if(p.model){
 document.querySelector('#show').onclick=e=>{
 e.target.hidden=true
 area.innerHTML='<div class="panel">'+tag('Compare your answer')+paragraphs(p.model)+'</div><div class="row"><button id="retry">Review later</button><button id="got">I got it →</button></div>'
 area.querySelector('#retry').onclick=()=>record(false)
 area.querySelector('#got').onclick=()=>record(true)
 area.scrollIntoView({block:'nearest'})
 }
 return
 }
 let usedHint=false
 const hintBox=main.querySelector('details')
 if(hintBox)hintBox.ontoggle=()=>{usedHint=true}
 const buttons=main.querySelectorAll('[data-choice],[data-cell]')
 const valid=btn=>p.zone?p.zone.includes(+btn.dataset.cell):+btn.dataset.choice===p.answer
 buttons.forEach(btn=>btn.onclick=()=>{
 const ok=valid(btn)
 buttons.forEach(b=>{b.disabled=true;if(valid(b))b.classList.add('good')})
 if(!ok)btn.classList.add('bad')
 const hint=usedHint
 const reason=p.feedback?.[+btn.dataset.choice]||''
 area.innerHTML='<div class="panel">'+tag(ok?'Correct':'Try this next time')+paragraphs([reason,p.explain].filter(Boolean).join(' '))+'</div>'
 proceed(()=>{if(hint)a.help++;record(ok)})
 area.scrollIntoView({block:'nearest'})
 })
}
function finish(a){
 const {id,correct,attempts,misses}=a
 const passed=correct===attempts&&!a.help
 if(passed)state.done[id]=true
 state.active=null
 save()
 const next=Object.keys(state.paused).at(-1)||nextId()
 screen(tag(drills[id][0])+'<h1>'+correct+' / '+attempts+'</h1>'+paragraphs((passed?'Round clear. ':a.help?'Try this again without hints. ':'Review the missed plays, then try the full round again. ')+(id.startsWith('line')||id.startsWith('lesson')?'Includes self-checked answers.':'') )+
 (misses.length&&id!=='review'?primary('#play/review','Review mistakes'):passed&&next!==id?primary('#play/'+next,drills[next][0]):'')+
 '<div class="stack"><button id="again">Repeat this round ↻</button><a href="#home">Back to practice</a></div>')
 document.querySelector('#again').onclick=()=>run(id)
}
function deckView(){
 screen(tag('40 Main • 15 Extra • 15 Side')+'<h1>My deck</h1><div class="row"><a href="/lunalight/dueling-nexus.ydk" download>Download YDK ↓</a><a href="#play/cards">Quiz me →</a></div><input type="search" aria-label="Search cards" placeholder="Find a card…"><div id="results"></div>',false)
 const filter=()=>{
 const term=main.querySelector('input').value.toLowerCase()
 document.querySelector('#results').innerHTML=['main','extra','side'].map(zone=>{
 const cards=Object.entries(deck[zone]).filter(([name])=>name.toLowerCase().includes(term))
 return cards.length?'<h2>'+zone[0].toUpperCase()+zone.slice(1)+'</h2><div class="grid">'+cards.map(([name,n])=>tile('#card/'+ids[name],name,name,n+' × '+zone)).join('')+'</div>':''
 }).join('')||'<p>No matching cards.</p>'
 }
 main.querySelector('input').oninput=filter
 filter()
}
function guide(name){
 const g=course.cardGuides[name]
 screen('<a href="#deck">‹ My deck</a><div class="identity">'+img(name)+'<h2>'+name+'</h2></div>'+tag('Your goal')+paragraphs(g.job)+'<div class="panel">'+g.effects.map(paragraphs).join('')+'</div>'+tag('At the table')+paragraphs(g.example)+'<h2>Watch for this</h2>'+paragraphs(g.caution)+'<div class="stack"><a href="https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=2&cid='+official[name]+'&request_locale=en">Official card text ↗</a><a href="/shared/cards/'+ids[name]+'.jpg">Enlarge card ↗</a></div>')
}
function library(){
 screen(tag('Study tools')+'<h1>Library</h1><div class="grid">'+['turns','chains','scales','links','cards','exam'].map(cardTile).join('')+'</div><h2>Match notes</h2><textarea aria-label="Match notes" placeholder="What did I open? Where did I get stuck? What will I try next?"></textarea><small>Saved on this device</small><h2>References</h2><div class="stack"><a href="https://www.yugioh-card.com/en/play/fast-effect-timing/">Konami • Fast effect timing ↗</a><a href="https://www.yugioh-card.com/en/play/2021_rules_update/">Konami • Extra Deck zones ↗</a><a href="/blue-eyes/">Blue-Eyes / Primite academy ↗</a><a href="/lunalight/#course">Previous workbook &amp; history ↗</a></div>',false)
 const notes=main.querySelector('textarea')
 try{notes.value=state.notes??JSON.parse(localStorage.getItem(course.storageKey)||'{}').notes??''}catch{}
 notes.oninput=()=>{state.notes=notes.value;save()}
}
function go(id){location.hash=id}
function router(){
 const [page,arg]=location.hash.slice(1).split('/')
 const current=page==='play'&&(arg==='opening'||arg?.startsWith('line'))?'lines':page==='card'?'deck':['lines','deck','library'].includes(page)?page:'home'
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+current))
 if(page==='play'&&Object.hasOwn(drills,arg))return run(arg)
 if(page==='deck')return deckView()
 if(page==='library')return library()
 const name=allNames.find(n=>String(ids[n])===arg)
 if(page==='card'&&name)return guide(name)
 if(page==='stage'&&stages[+arg]){
 const [title,list]=stages[+arg]
 return screen('<a href="#home">‹ Training path</a><h1>'+title+'</h1>'+bar(count(list),list.length)+'<div class="stack">'+list.map(cardTile).join('')+'</div>')
 }
 if(page==='lines')return screen(tag('Play along • physical deck')+'<h1>Combo practice</h1><p>Lay out the starting hand. Call each play from memory, then check the field before moving on.</p><div class="stack">'+cardTile('opening')+[1,2,3,0,4,5,6,7,8].map(i=>cardTile('line'+i)).join('')+'</div>')
 screen(home(),false)
}
window.onhashchange=router
router()
