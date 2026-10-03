/** Effects for the physically assembled October 2 deck. Sources: cards/currentCardData.ts. */
import { allCards, getCard } from '../../../cards';
import { register, setSupport, type Ctx } from '../types';
import { targetFrom, opts, canAffect, hasTarget, destroyBy } from '../helpers';
import { rememberTarget, sameTarget } from './handtraps';
import { summonWindowFor } from './counters';
import { registerContinuous, registerRestriction, addRestriction } from '../../continuous';
import { specialSummon, summonSelfAsTrapMonster, canSummonTrapMonster, negateSummon, payLP } from '../../commands';
import { allFieldCards, fieldMonsters, faceUpMonsters, spellTrapsControlled, inMonsterZone, isOnField, isNormalMonsterNow, toGY, toHand, toDeck, shuffleDeck, banish, currentAtk, data, hoptKey } from '../../state';
import { registerXyz, registerProcedure, detachCost, attachMaterials } from '../../summon';
import type { GameState, PlayerId } from '../../types';
const field = (s: GameState) => [...allFieldCards(s, 0), ...allFieldCards(s, 1)].map(c => c.uid);
const monsters = (s: GameState) => [...fieldMonsters(s, 0), ...fieldMonsters(s, 1)].map(c => c.uid);
const target = (ctx: Ctx, pool: string[], title: string) => { const u = targetFrom(ctx, pool, title); ctx.data.target = u; rememberTarget(ctx,u); return u; };
const validTarget = (ctx: Ctx) => { const u = ctx.data.target as string; return sameTarget(ctx,u) && canAffect(ctx,u,true) ? u : null; };
const flip = (s: GameState, u: string) => { const c=s.cards[u]; if (getCard(c.cardId).monsterKind === 'link') return; c.faceUp=false; c.position='defense'; c.negated=undefined; c.softOpt=[]; c.mem=undefined; c.atkMod=0; c.defMod=0; };
const faceup = (s: GameState) => [...faceUpMonsters(s,0), ...faceUpMonsters(s,1)].filter(c => getCard(c.cardId).monsterKind !== 'link').map(c=>c.uid);
register([
 {id:'book-moon',cardId:'book-of-moon',label:'Target 1 face-up monster; change it to face-down Defense Position',kind:'spell',from:['hand','set'],opt:'none',tags:[],speed:2,
 condition:(s,c,p)=>hasTarget(s,p,c.uid,faceup(s)),activate:ctx=>{target(ctx,faceup(ctx.s),'Turn which monster face-down?');},resolve:ctx=>{const u=validTarget(ctx);if(u&&ctx.s.cards[u].faceUp)flip(ctx.s,u);}},
 {id:'dark-hole',cardId:'dark-hole',label:'Destroy all monsters on the field',kind:'spell',from:['hand','set'],opt:'none',tags:['destroy'],speed:1,condition:s=>monsters(s).length>0,resolve:ctx=>{for(const u of monsters(ctx.s))destroyBy(ctx,u);}},
 {id:'torrential',cardId:'torrential-tribute',label:'When a monster is Summoned: destroy all monsters',kind:'trap',from:['set'],opt:'none',tags:['destroy'],speed:2,
 condition:s=>(['quick','response','trigger'].includes(s.window?.kind??'')) && s.events.slice(s.openCursor).some(e=>e.t==='summon') && !s.battle,
 resolve:ctx=>{for(const u of monsters(ctx.s))destroyBy(ctx,u);}},
 {id:'eldlich-send',cardId:'eldlich-the-golden-lord',label:'Send Eldlich and 1 Spell/Trap from hand to GY; target 1 field card and send it to GY',kind:'ignition',from:['hand'],opt:'hard',tags:[],speed:1,
 condition:(s,c,p)=>s.players[p].hand.some(u=>getCard(s.cards[u].cardId).cardType!=='monster')&&hasTarget(s,p,c.uid,field(s)),
 activate:ctx=>{const u=ctx.choose<string>('Send 1 Spell/Trap from your hand',opts(ctx.s,ctx.s.players[ctx.player].hand.filter(u=>data(ctx.s,u).cardType!=='monster')));toGY(ctx.s,ctx.card.uid);toGY(ctx.s,u);target(ctx,field(ctx.s),'Target 1 card to send to GY');},
 resolve:ctx=>{const u=validTarget(ctx);if(u)toGY(ctx.s,u,{byEffect:true,byPlayer:ctx.player});}},
 {id:'eldlich-return',cardId:'eldlich-the-golden-lord',label:'Send 1 Spell/Trap you control to GY; return Eldlich to hand, then optionally summon a Zombie',kind:'ignition',from:['gy'],opt:'hard',tags:['gyToHand','specialSummon'],speed:1,
 condition:(s,c,p)=>spellTrapsControlled(s,p).length>0,
 activate:ctx=>{const u=ctx.choose<string>('Send 1 Spell/Trap you control',opts(ctx.s,spellTrapsControlled(ctx.s,ctx.player).map(c=>c.uid)));toGY(ctx.s,u);},
 resolve:ctx=>{if(ctx.card.loc.zone!=='gy')return;toHand(ctx.s,ctx.card.uid);const pool=ctx.s.players[ctx.player].hand.filter(u=>data(ctx.s,u).monsterType==='Zombie');if(!pool.length||!ctx.s.players[ctx.player].mmz.includes(null))return;const u=ctx.choose<string|null>('Special Summon a Zombie?', [...opts(ctx.s,pool),{label:'Do not summon',value:null}]);if(u&&specialSummon(ctx,u,{choosePosition:true}))ctx.s.cards[u].mem={...ctx.s.cards[u].mem,eldlichUntil:ctx.s.turn+(ctx.s.turnPlayer===ctx.player?1:0)};}}
]);
for(const id of ['angel-statue-azurune','statue-of-anguish-pattern'])register([{id:id+'-summon',cardId:id,label:'Special Summon this Trap as an Effect Monster',kind:'trap',from:['set'],opt:'none',tags:['specialSummon'],speed:2,condition:(s,c,p)=>canSummonTrapMonster(s,p,id),resolve:ctx=>{summonSelfAsTrapMonster(ctx);}}]);
register([
 {id:'azurune-negate',cardId:'angel-statue-azurune',label:'Send a Continuous Trap monster to GY; negate their Special Summon',kind:'quick',from:['field'],opt:'soft',tags:['negate','destroy'],speed:2,negatesSummon:true,
 condition:(s,c,p)=>inMonsterZone(c)&&summonWindowFor(s,p,true)&&fieldMonsters(s,p).some(m=>!!m.trapMonster&&getCard(m.cardId).trapKind==='continuous'),
 activate:ctx=>{const u=ctx.choose<string>('Send a Continuous Trap monster to GY',opts(ctx.s,fieldMonsters(ctx.s,ctx.player).filter(m=>m.trapMonster&&data(ctx.s,m.uid).trapKind==='continuous').map(m=>m.uid)));toGY(ctx.s,u);},resolve:ctx=>{negateSummon(ctx.s,'Angel Statue - Azurune');}},
 {id:'azurune-battle',cardId:'angel-statue-azurune',label:'Destroyed by battle: destroy the monster that destroyed this card',kind:'trigger',from:['gy','banished'],opt:'none',tags:['destroy'],speed:1,
 trigger:(e,c)=>e.t==='battleResult'&&e.destroyed.includes(c.uid),resolve:ctx=>{const e=ctx.batch.find(e=>e.t==='battleResult'&&e.destroyed.includes(ctx.card.uid));if(e?.t==='battleResult'){const u=e.attacker===ctx.card.uid?e.target:e.attacker;if(u&&isOnField(ctx.s.cards[u]))destroyBy(ctx,u);}}},
 {id:'anguish-destroy',cardId:'statue-of-anguish-pattern',label:'A card is summoned from your Spell/Trap Zone: target and destroy 1 card',kind:'trigger',from:['field'],opt:'none',tags:['destroy'],speed:1,
 trigger:(e,c)=>e.t==='summon'&&e.uid!==c.uid&&(e.from==='stz'||e.from==='pzone')&&e.player===c.controller&&inMonsterZone(c),condition:(s,c,p)=>hasTarget(s,p,c.uid,field(s)),activate:ctx=>{target(ctx,field(ctx.s),'Destroy which card?');},resolve:ctx=>{const u=validTarget(ctx);if(u)destroyBy(ctx,u);}}
]);
registerContinuous([{id:'anguish-protect',cardId:'statue-of-anguish-pattern',where:'monsterZone',label:'Cannot be targeted by opposing effects while another Trap monster is controlled',cannotBeTargeted:(s,self,t,src)=>self.uid===t.uid&&!!self.trapMonster&&src.player!==self.controller&&fieldMonsters(s,self.controller).some(c=>c.uid!==self.uid&&!!c.trapMonster&&getCard(c.cardId).cardType==='trap'&&c.cardId!=='paleozoic-olenoides')}]);
// The declaration picker covers the simulator's card pool, not the entire printed card game.
const declare = (ctx: Ctx) => ctx.choose<string>('Declare a Monster Card name',allCards().filter(c=>c.cardType==='monster').map(c=>({label:c.name,value:c.name})));
registerRestriction({id:'goat-effects',forbidActivation:(s,p,c,e,r)=>inMonsterZone(c)&&getCard(c.cardId).name===r.data?.name&&e.kind!=='trap'? 'The Black Goat Laughs prevents this field monster effect this turn':null});
register([
 {id:'goat-summon',cardId:'the-black-goat-laughs',label:'Declare a monster name; neither player can Special Summon it except from GY this turn',kind:'trap',from:['set'],opt:'hard',optKey:'goat',tags:[],speed:2,activate:ctx=>{ctx.data.name=declare(ctx);},resolve:ctx=>{for(const p of ctx.s.players)p.flags.turnMem.goatSummonNames=[...((p.flags.turnMem.goatSummonNames as string[])??[]),ctx.data.name];}},
 {id:'goat-effects',cardId:'the-black-goat-laughs',label:'Banish from GY; declare a monster name whose field effects cannot activate this turn',kind:'quick',from:['gy'],opt:'hard',optKey:'goat',tags:[],speed:2,activate:ctx=>{banish(ctx.s,ctx.card.uid);ctx.data.name=declare(ctx);},resolve:ctx=>{for(const p of [0,1] as PlayerId[])addRestriction(ctx.s,p,'goat-effects',{data:{name:ctx.data.name}});}},
 {id:'olenoides-destroy',cardId:'paleozoic-olenoides',label:'Target 1 Spell/Trap on the field; destroy it',kind:'trap',from:['set'],opt:'none',tags:['destroy'],speed:2,condition:(s,c,p)=>hasTarget(s,p,c.uid,[...spellTrapsControlled(s,0),...spellTrapsControlled(s,1)].filter(x=>x.uid!==c.uid).map(x=>x.uid)),activate:ctx=>{target(ctx,[...spellTrapsControlled(ctx.s,0),...spellTrapsControlled(ctx.s,1)].filter(x=>x.uid!==ctx.card.uid).map(x=>x.uid),'Target a Spell/Trap');},resolve:ctx=>{const u=validTarget(ctx);if(u)destroyBy(ctx,u);}},
 {id:'olenoides-revive',cardId:'paleozoic-olenoides',label:'Chain to a Trap Card activation: summon this from GY as a Normal Monster',kind:'quick',from:['gy'],opt:'none',tags:['specialSummon','ssFromGY'],speed:2,
 condition:(s,c,p)=>{const l=s.chain.at(-1);return !!l&&l.cardActivation&&l.cardType==='trap'&&!s.chain.some(x=>x.uid===c.uid&&x.effectId==='olenoides-revive')&&s.players[p].mmz.includes(null);},
 resolve:ctx=>{if(ctx.card.loc.zone!=='gy')return;specialSummon(ctx,ctx.card.uid,{asTrapNormal:true,choosePosition:true,banishIfLeaves:true});}}
]);
registerContinuous([{id:'paleo-immunity',cardId:'paleozoic-olenoides',where:'monsterZone',unnegatable:true,unaffected:(s,self,t,src)=>self.uid===t.uid&&!!self.trapMonster&&!!src.monsterEffect}]);
const normalPool=(s:GameState,p:PlayerId)=>[...faceUpMonsters(s,p).filter(c=>isNormalMonsterNow(s,c.uid)).map(c=>c.uid),...s.players[p].gy.filter(u=>data(s,u).monsterKind==='normal')];
register([
 {id:'roar-activate',cardId:'primite-roar',label:'Pay 2000 LP; protect a declared Normal Monster name and your Primite monsters from battle',kind:'spell',from:['hand','set'],opt:'none',tags:['specialSummon','ssFromDeck'],speed:2,
 condition:(s,c,p)=>s.players[p].lp>2000,
 activate:ctx=>{payLP(ctx,2000);ctx.data.name=ctx.choose<string>('Declare a Normal Monster name',allCards().filter(c=>c.monsterKind==='normal').map(c=>({label:c.name,value:c.name})));},
 resolve:ctx=>{const s=ctx.s;const f=s.players[ctx.player].flags;const until=s.turn+(s.turnPlayer===ctx.player?1:0);f.duelMem.roarProtection=[...((f.duelMem.roarProtection as {name:string;until:number}[])??[]),{name:ctx.data.name,until}];
 if(!fieldMonsters(s,ctx.player).length){const u=s.players[ctx.player].deck.find(u=>data(s,u).name===ctx.data.name);if(u&&ctx.choose<boolean>('Special Summon the declared Normal Monster?', [{label:'Summon from Deck',value:true},{label:'Do not summon',value:false}]))specialSummon(ctx,u,{position:'defense'});}}},
 {id:'roar-gy',cardId:'primite-roar',label:'Opponent Normal Summons: banish Roar; target your Normal Monster, then banish a monster with lower ATK',kind:'trigger',from:['gy'],opt:'none',tags:['banish'],speed:1,
 trigger:(e,c)=>e.t==='summon'&&(e.kind==='normal'||e.kind==='tribute')&&e.player!==c.owner,
 condition:(s,c,p)=>normalPool(s,p).some(u=>monsters(s).some(m=>currentAtk(s,m)<currentAtk(s,u))),
 activate:ctx=>{banish(ctx.s,ctx.card.uid);const u=targetFrom(ctx,normalPool(ctx.s,ctx.player),'Target your Normal Monster');ctx.data.target=u;ctx.data.zone=ctx.s.cards[u].loc.zone;rememberTarget(ctx,u);},
 resolve:ctx=>{const t=ctx.data.target as string;if(ctx.s.cards[t]?.loc.zone!==ctx.data.zone)return;if(ctx.data.zone!=='gy'&&!sameTarget(ctx,t))return;const pool=monsters(ctx.s).filter(u=>currentAtk(ctx.s,u)<currentAtk(ctx.s,t));if(pool.length){const u=ctx.choose<string>('Banish a monster with lower ATK',opts(ctx.s,pool));if(canAffect(ctx,u))banish(ctx.s,u,{byPlayer:ctx.player});}}}
]);
const CASTEL='castel-the-skyblaster-musketeer';registerXyz(CASTEL,{text:'2 Level 4 monsters',min:2,max:2,level:4});
for(const mode of [1,2])register([{id:'castel-'+mode,cardId:CASTEL,label:mode===1?'Detach 1; turn a face-up monster face-down':'Detach 2; shuffle another face-up card into the Deck',kind:'ignition',from:['field'],opt:'hard',optKey:'castel',tags:[],speed:1,condition:(s,c,p)=>c.materials.length>=mode&&hasTarget(s,p,c.uid,mode===1?faceup(s):field(s).filter(u=>u!==c.uid&&s.cards[u].faceUp)),activate:ctx=>{detachCost(ctx,mode);target(ctx,mode===1?faceup(ctx.s):field(ctx.s).filter(u=>u!==ctx.card.uid&&ctx.s.cards[u].faceUp),'Target a face-up card');},resolve:ctx=>{const u=validTarget(ctx);if(u&&ctx.s.cards[u].faceUp){if(mode===1)flip(ctx.s,u);else{const owner=ctx.s.cards[u].owner;toDeck(ctx.s,u);shuffleDeck(ctx.s,owner);}}}}]);
const ZEUS='divine-arsenal-aa-zeus-sky-thunder';registerXyz(ZEUS,{text:'2 Level 12 monsters',min:2,max:2,level:12});
registerProcedure([{id:'zeus-overlay',cardId:ZEUS,label:'Xyz Summon over your Xyz Monster after an Xyz Monster battled this turn',from:['extra'],kind:'xyz',condition:(s,p)=>!!s.players[p].flags.turnMem.xyzBattled&&!s.players[p].hopt.includes(hoptKey('ZEUS','overlay'))&&faceUpMonsters(s,p).some(c=>getCard(c.cardId).monsterKind==='xyz'),perform:ctx=>{const u=ctx.choose<string>('Use your Xyz Monster',opts(ctx.s,faceUpMonsters(ctx.s,ctx.player).filter(c=>data(ctx.s,c.uid).monsterKind==='xyz').map(c=>c.uid)));const c=ctx.s.cards[u];const zone={...c.loc};const mats=c.materials.slice();c.materials=[];attachMaterials(ctx.s,ctx.card.uid,[u]);ctx.card.materials.push(...mats);ctx.s.players[ctx.player].hopt.push(hoptKey('ZEUS','overlay'));return{zone,materials:[u]};}}]);
register([
 {id:'zeus-send',cardId:ZEUS,label:'Detach 2; send all other cards on the field to GY',kind:'quick',from:['field'],opt:'none',tags:[],speed:2,condition:(s,c)=>c.materials.length>=2,activate:ctx=>{detachCost(ctx,2);},resolve:ctx=>{for(const u of field(ctx.s))if(u!==ctx.card.uid&&canAffect(ctx,u))toGY(ctx.s,u,{byEffect:true,byPlayer:ctx.player});}},
 {id:'zeus-attach',cardId:ZEUS,label:'Another card you control is destroyed: attach a card from hand, Deck or Extra Deck',kind:'trigger',from:['field'],opt:'soft',tags:[],speed:1,trigger:(e,c)=>e.t==='destroy'&&e.uid!==c.uid&&e.player===c.controller&&(e.by==='battle'||e.byPlayer!==c.controller),resolve:ctx=>{if(!inMonsterZone(ctx.card))return;const p=ctx.s.players[ctx.player];const pool=[...p.hand,...p.deck,...p.extra];if(pool.length){const u=ctx.choose<string>('Attach 1 card as material',opts(ctx.s,pool));attachMaterials(ctx.s,ctx.card.uid,[u]);}}}
]);
for(const id of ['book-of-moon','dark-hole','torrential-tribute','eldlich-the-golden-lord','angel-statue-azurune','statue-of-anguish-pattern','primite-roar',CASTEL,ZEUS])setSupport(id,'full');
setSupport('the-black-goat-laughs','partial','Name declarations are limited to monsters in this simulator’s card database.');
setSupport('paleozoic-olenoides','partial','Summon, removal and immunity implemented; face-down trap-monster resets use the engine’s simplified handling.');
