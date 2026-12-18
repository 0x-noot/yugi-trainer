export const units = [
  ['Read the hand', 'Gold', 'Pick a starter and a discard before you spend anything.'],
  ['Gold & Hound', 'Hound', 'Bring out Chick and recover Hound. Resolve both trigger orders.'],
  ['First Fusion', 'Dancer', 'Make Perfume Dancer and keep Chick for Liger.'],
  ['Finish the dance', 'Liger', 'Use Wolf and leave a Spell or Trap response ready.'],
  ['Scales & Links', 'Tiger', 'Reset a scale and recognise when a Link play is available.'],
  ['Find another start', 'Bird', 'Reach a familiar position from a different opening.'],
  ['Play through disruption', 'Ash', 'Rebuild your plan after the opponent responds.'],
  ['Close or defend', 'Wolf', 'Calculate lethal damage or preserve your next turn.'],
  ['Road to Derpy Cards', 'Cosmic', 'Rehearse a Trickstar rematch and side for game two.'],
]
// Board steps are exclusive ends. Adjacent stops on the same line share the exact played prefix.
const lines = [
  [
    0,
    'liger',
    [
      '1|Find the starter|Which monster opens this hand without another effect?|@Gold|@Hound|Normal Summon Gold. Keep Hound in hand so Gold can discard it by effect.',
      '2|Name the objective|What are we trying to put on the field first through Hound?|@Chick|@Liger|Hound summons from the Main Deck. Chick gives us Leo’s name for the final Fusion.',
      '4|Search and discard|Which card do you want Gold to discard to summon from Deck?|@Hound|@Slayer|Find Black Sheep for Polymerization. Send Hound by effect to unlock Chick.',
    ],
  ],
  [
    1,
    'liger',
    [
      '6|Build the Chain|Which of these can go first with no opposing response?|Either trigger|Only Hound|Both are optional triggers you control. If Gold goes first, Hound will resolve before Gold.',
      '8|Work backwards|Hound has activated. If Gold returns it to hand first, does it still summon?|Yes|No|It already activated in the Graveyard. Returning Hound does not negate it.',
    ],
  ],
  [
    2,
    'liger',
    [
      '10|Prepare two effects|Which Fusion name do you need Chick to copy for Liger?|@Leo|@Panther|Send Leo from Extra as cost. Chick can substitute its name as Fusion Material. Sheep finds Polymerization.',
      '11|Protect Chick|Which monster should stay on the field for the last Fusion?|@Chick|@Gold|Fuse Gold and Hound into Perfume Dancer. Chick is your named material for Liger.',
      '12|Two Perfumes|Which card can revive Gold?|@Perfume|@Dancer|Perfume Dancer searches the Spell. Luna Light Perfume is the card that revives.',
    ],
  ],
  [
    3,
    'liger',
    [
      '13|Choose the revival|To keep a response in the Graveyard, who comes back?|@Gold|@Hound|Gold is Fusion Material. Leave Hound beside Leo for a later activation.',
      '14|Find the finisher|Which card fuses from the field and Graveyard as a scale?|@Wolf|@Tiger|Banish Perfume and discard a spare card to find Wolf. Tiger revives instead.',
      '15|Place Wolf|How many scales do you need for Wolf’s Fusion effect?|One|Two|You are activating a Pendulum effect. This is not a Pendulum Summon.',
      '16|Make Liger|What should remain in the Graveyard after Wolf resolves?|Hound and Leo|Gold and Sheep|Use Chick as Leo alongside Gold, Perfume Dancer and Sheep. Save the real Leo for Hound.',
      '18|Pass with answers|Which effect can negate a Spell activation on the field?|@Hound|@Liger|Banish Hound and a Lunalight Fusion from your Graveyard. Liger clears Special Summoned monsters.',
    ],
  ],
  [
    4,
    'tiger',
    [
      '2|A live scale|Tiger revives Gold. Can you use the revived monster as Fusion Material?|Yes|No|Its effects are negated, but its name and type still matter.',
      '4|Reset the scale|Who can return Tiger to your hand here?|@Marten|@Sheep|Marten can return a face-up Lunalight card. Playing Tiger again creates a fresh scale.',
      '6|Revive twice|Would the same face-up Tiger get another revival without leaving its zone?|No|Yes|This revival is once per turn on that copy. Resolve the bounce before using Tiger again.',
    ],
  ],
  [
    4,
    'link',
    [
      '1|Check the lock|If Chick summoned by Hound were still face-up under your control, could you make I:P?|No|Yes|Only Lunalights from Extra while you control that face-up monster. This separate board has no lock.',
      '2|Follow the arrows|From the left Extra Monster Zone, which direction do I:P’s arrows point?|Down the diagonals|Straight down|Trace both lower arrows into the Main Monster Zones.',
      '3|Use their Main Phase|What do you keep alongside I:P on this board?|@Sheep|@Wolf|Sheep and I:P are two Effect Monsters. Count I:P as one for S:P.',
    ],
  ],
  [
    5,
    'tenki',
    [
      '1|Tenki as a starter|Which search puts you back on the main line with Hound?|@Gold|@Tiger|Tenki finds Gold. Your Normal Summon remains available.',
      '5|Convert the search|What enables Hound to trigger here?|Gold discards by effect|Paying a discard cost|A discard as cost would not trigger Hound.',
      '9|Rebuild the board|What card can Gold recover while you start Hound’s effect?|@Hound|@Tenki|Target Hound in your Graveyard. Tenki is a Continuous Spell.',
      '13|Reach Perfume again|Which effect finds Polymerization in this hand?|@Sheep|@Chick|Sheep trades itself for the Spell. Chick handles the Fusion name.',
      '16|A crowded back row|Can you activate Wolf in the middle if Tenki occupies an edge?|No|Yes|Choose the other open edge. Tenki does not turn a middle zone into a scale.',
      '19|Check your resources|Does setting Imperm increase your summon count?|No|Yes|Setting a Trap and placing a scale are not monster summons.',
    ],
  ],
  [
    5,
    'fraktall',
    [
      '3|Fraktall sends Hound|After Fraktall sends Hound from Deck, is your Normal Summon available?|Yes|No|Fraktall sends itself from hand as cost. Its effect sends Hound from the Deck.',
    ],
  ],
  [
    5,
    'mask',
    [
      '3|Masquerade access|On which turn can Masquerade use its Deck send?|The turn it is activated|Every turn it stays up|Activate the Spell, then use the effect to send Hound this turn.',
    ],
  ],
  [
    5,
    'burial',
    [
      '3|Cost or effect?|Which send can trigger Hound?|@Foolish|@Chick|Burial sends by effect. Chick sends for cost before its effect resolves.',
    ],
  ],
  [
    5,
    'bird',
    [
      '4|Draw before triggering|When can Hound start its Chain after Bird sends it?|After the draw|Before the draw|Resolve Bird completely, then check triggers.',
    ],
  ],
  [
    5,
    'double',
    [
      '5|Two copies of Gold|What should you save as material for Perfume Dancer?|Second Gold|Chick|Discard the searched Sheep and get it back. Both Golds can become materials.',
      '9|A second engine|With Gold already summoned, what can still send Hound from Deck here?|@Fraktall|@Sheep|Keep your second Gold. Fraktall lets you reach Chick without another Normal Summon.',
      '12|Two Gold materials|Which pair preserves the copied name?|Gold and Gold|Gold and Chick|Keep Chick on the field. Revive a Gold with Perfume.',
      '17|Finish from a changed hand|Is Wolf a Fusion Spell you activate from your hand here?|No|Yes|Activate Wolf as a scale first, then use its Pendulum effect.',
    ],
  ],
  [
    6,
    'ash',
    [
      '5|A response to Gold|Gold’s search is negated by Ash. Do you discard anyway?|No|Yes|Both parts belong to the same effect. The discard is not a cost.',
      '10|Recover through Ash|Can Gold’s separate recovery effect still work?|Yes|No|Ash stopped the search only. Use Masquerade to send Hound by effect.',
      '13|Save the spare Spell|You still have Polymerization. Which monster must remain for the named material?|@Chick|@Gold|Fuse Gold and Hound. Keep Chick ready for Liger.',
    ],
  ],
  [
    6,
    'imperm',
    [
      '5|A different negate|Does Imperm only negate the search on this face-up Gold?|No|Yes|It negates that monster’s effects through the turn. The recovery will not work normally.',
      '9|Use what remains|Who still summons from the Deck after Masquerade sends it?|@Hound|@Gold|Use Hound. Choose materials you actually have instead of relying on Gold’s recovery.',
    ],
  ],
  [
    6,
    'veiler',
    [
      '3|Chick gets targeted|When Veiler resolves, where is the Leo sent by Chick?|Graveyard|Extra Deck|The cost is paid when Chick activates. Negation does not refund it.',
      '5|Change the endpoint|Can the negated Chick still substitute Leo’s name?|No|Yes|The cost was paid but the name change did not apply. Settle for Perfume Dancer here.',
    ],
  ],
  [
    6,
    'crow',
    [
      '5|Protect a target|Which card in the Graveyard is Gold targeting on this line?|@Hound|@Sheep|Gold needs that target when it resolves. Hound has its own separate effect.',
      '9|Crow takes Hound|After Crow banishes Hound, what still works?|Hound summons Chick|Gold recovers Hound|Crow does not negate the activated effect. Gold loses its target.',
    ],
  ],
  [
    6,
    'droll',
    [
      '4|Play without searching|Under Droll, which action can still work?|Send Hound from Deck|Search with Gold|Fraktall sends, then Hound summons. Neither adds a card from the Deck to hand.',
    ],
  ],
  [
    6,
    'nib',
    [
      '3|Count to five|Four monsters summoned. Does activating Wolf as a scale make five?|No|Yes|Placing Wolf does not count. The Liger you summon next is unaffected by Nibiru’s effect.',
    ],
  ],
  [
    7,
    'damage',
    [
      '2|Find the last 400|Two Liger attacks for 3,800 each. Is that enough for 8,000?|No|Yes|You are 400 short. Use Hound to bring out Gold for 600.',
      '6|Take the opening|How much damage can you deal after clearing this board?|8200|7600|Add Gold’s 600 to both Liger attacks.',
    ],
  ],
  [
    7,
    'heavy',
    [
      '2|Price of Heavy|They only have a Normal Summon. Which Spell can use Leo from Extra here?|@Heavy|@Fusion|Heavy can use one from Extra here. Budget 3,500 LP. The Normal Summon survives Liger.',
    ],
  ],
  [
    7,
    'defend',
    [
      '2|Split your answers|Which response stops a Spell activation on the field?|@Hound|@Liger|Use Hound and Leo for the Spell. Save Liger to destroy Special Summoned monsters.',
      '6|Next turn lethal|Can Sabre boost Liger on the turn Sabre was sent to the Graveyard?|No|Yes|Wait until a later turn. Add 3,000 ATK before attacking.',
    ],
  ],
  [
    7,
    'restart',
    [
      '4|Reuse Masquerade|Why return Masquerade to hand?|Activate it again|Draw a card|A fresh activation enables the Deck send. Perfume Dancer can return it.',
      '7|Rebuild Liger|Which continuous card lets this Fusion use one material from the Graveyard?|@Mask|@Tenki|Masquerade supplies one Graveyard material. Save Hound and Leo.',
    ],
  ],
  [
    8,
    'trickstar',
    [
      '2|The Token problem|Nibiru attacks 4,000 DEF with 3,000 ATK. What happens?|Lose 1000 LP|Destroy the Token|Stay in Main Phase. This reconstruction starts with Nibiru and Perfume Dancer.',
      '4|Keep track of burn|After spending 3,500 of 6,100 LP, what remains?|2600|3600|The Token was Special Summoned. Candina was Normal Summoned and survives Liger.',
    ],
  ],
  [
    8,
    'side',
    [
      '1|Side for back row|You saw heavy back row. Which card can banish a Set Trap?|@Cosmic|@Veiler|In this exercise exchange two Slayers for two Cyclones and keep deck sizes unchanged.',
      '2|Restore the list|When do you undo the swaps for the next opponent?|After the match|After the next opening draw|Restore your original Main, Extra and Side Decks before the next match.',
    ],
  ],
]
export const stops = []
for (const [unit, id, entries] of lines) {
  let start = stops.at(-1)?.id === id ? stops.at(-1).end : 0
  for (const line of entries) {
    const [end, title, q, right, wrong, why] = line.split('|')
    stops.push({ unit, id, start, end: +end, title, q, right, wrong, why, key: id + '-' + start })
    start = +end
  }
}
import { day } from './progress.js'
import { twists } from './course.js'
export function nextStop(db, t = day()) {
  const skills = db.skills || {}
  const find = (k) => stops.find((n) => n.key === k)
  const fresh = stops.find((n) => !skills[n.key]?.passed)
  const due = stops
    .filter((n) => skills[n.key]?.due <= t)
    .sort((a, b) => skills[a.key].due - skills[b.key].due)
  return (
    find(db.trip?.star) ||
    find(db.priority) ||
    due.find((n) => skills[n.key].retry && skills[n.key].after <= db.rounds) ||
    (db.reviewDay !== t && due.find((n) => !skills[n.key].retry)) ||
    fresh ||
    due[0] ||
    [...stops].sort((a, b) => skills[a.key].due - skills[b.key].due)[0]
  )
}
const changed = {
  'liger-0': [
    'Suppose Tenki replaces Gold. What should it find here?',
    '@Gold',
    '@Tiger',
    'Gold can discard Hound while searching Sheep.',
  ],
  'liger-1': [
    'If Hound were sent by Chick as cost, could Hound summon from Deck?',
    'No',
    'Yes',
    'Hound needs to be sent by effect.',
  ],
  'liger-2': [
    'Sheep is already in hand but Hound is missing. What should Gold find to start both triggers?',
    '@Hound',
    '@Wolf',
    'Add Hound, then discard it to trigger both effects.',
  ],
  'liger-4': [
    'What if Ash is likely? Which order prevents Ash chaining directly to Hound?',
    'Hound then Gold',
    'Gold then Hound',
    'Gold’s recovery becomes link two. Ash cannot respond directly to link one.',
  ],
  'liger-6': [
    'Gold is link one and Hound is link two. What resolves first?',
    'Summon Chick',
    'Recover Hound',
    'Reverse the links. The summon resolves before the recovery.',
  ],
  'liger-8': [
    'Polymerization is already drawn. Which job can you skip?',
    'Sheep’s search',
    'Chick’s copy',
    'You still need Leo’s name. Sheep can become material instead.',
  ],
  'liger-10': [
    'With Poly already drawn, which pair lets Gold stay on board with Chick?',
    'Sheep and Hound',
    'Gold and Sheep',
    'Use Sheep as material instead of discarding it for Poly.',
  ],
  'liger-11': [
    'Both copies of the revival Spell are in hand. Search another?',
    'No',
    'Yes',
    'No copy is left in the Deck. Use the Spell in hand.',
  ],
  'liger-12': [
    'You fused Sheep and Hound instead. Who can Perfume revive while saving your negate?',
    '@Sheep',
    '@Hound',
    'Keep Hound beside the real Leo.',
  ],
  'liger-13': [
    'Wolf is already in hand. Do you need to discard for it?',
    'Save the discard',
    'Search again',
    'There is only one Wolf in the list.',
  ],
  'liger-14': [
    'Your left edge is occupied. Where can Wolf go as a scale?',
    'Right edge',
    'Middle',
    'A free outer Spell & Trap Zone is required.',
  ],
  'liger-15': [
    'Can Wolf use a Sheep that is still in hand?',
    'No',
    'Yes',
    'Wolf uses the field and Graveyard.',
  ],
  'liger-16': [
    'Their Spell effect activates in the Graveyard. Can Hound negate it?',
    'No',
    'Yes',
    'Hound needs the activation on the field.',
  ],
  link: [
    'You used the right Extra Monster Zone. Which pair does I:P open?',
    'M3 and M5',
    'M1 and M3',
    'Trace the lower diagonals from above M4.',
  ],
  double: [
    'Both copies of Gold are in hand. Can each use its own search this turn?',
    'No',
    'Yes',
    'The once per turn is by name.',
  ],
  tenki: [
    'They respond with Droll after Tenki resolves. Can you still search with Gold?',
    'No',
    'Yes',
    'You cannot add from Main Deck to hand under Droll.',
  ],
}
export function exercise(n, variation) {
  const v = changed[n.key] || changed[n.id] || twists[n.id]
  if (!variation || !v) return n
  const [q, right, wrong, why] = v
  return { ...n, q, right, wrong, why, variation: true }
}
export function credit(db, n, r, t = day()) {
  db.skills ??= {}
  db.days ??= {}
  db.rounds = (db.rounds || 0) + 1
  const old = db.skills[n.key] || {}
  const clean = !r.errors.length && !r.rewind && !r.hints
  const independent = clean && r.mode === 'solo'
  const dates = [...new Set([...(old.dates || []), ...(independent ? [t] : [])])]
  const adapted = !!old.adapted || (independent && !!r.variation)
  const level = dates.length >= 2 && adapted ? 4 : dates.length >= 2 ? 3 : dates.length ? 2 : 1
  const interval = independent ? [1, 3, 7, 14, 30][Math.min(dates.length - 1, 4)] : 1
  const retry = !clean && !old.retry
  db.skills[n.key] = {
    passed: true,
    level,
    dates,
    adapted,
    clean,
    tries: (old.tries || 0) + 1,
    due: t + (retry ? 0 : interval),
    retry,
    after: db.rounds + 1,
    miss: clean ? null : r.errors[0]?.label || 'With help',
  }
  if (old.passed) db.reviewDay = t
  if (db.priority === n.key) delete db.priority
  db.trainDay = t
  db.days[t] = (db.days[t] || 0) + 1
  const xp = independent ? 20 : clean ? 15 : 10
  db.xp = (db.xp || 0) + xp
  return xp
}
export function streak(db, t = day()) {
  let i = db.days?.[t] ? t : t - 1,
    total = 0,
    grace = true
  while (db.days?.[i] || (grace && db.days?.[i - 1])) {
    if (db.days[i]) total++
    else grace = false
    i--
  }
  return total
}
