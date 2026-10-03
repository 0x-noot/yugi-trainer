import { test, expect } from '@playwright/test';
for (const mobile of [false,true]) {
 test.describe(mobile?'phone':'desktop',()=>{
 test.use({viewport:mobile?{width:390,height:844}:{width:1440,height:1000}});
 test('zero to lesson to owned-deck table and duel',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');await page.screenshot({path:`test-results/${mobile?'phone':'desktop'}-home.png`,fullPage:true});await expect(page.getByRole('heading',{name:/Learn your deck/})).toBeVisible();
 await page.getByRole('button',{name:'Start from zero'}).click();
 await expect(page.getByRole('heading',{name:'Your four familiar jobs'})).toBeVisible();
 await page.getByRole('button',{name:'The longest possible Extra Deck combo'}).click();await expect(page.getByText('Try that again.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Which card starts or supports my position, and which cards interrupt theirs'}).click();await expect(page.getByText('That’s right.',{exact:true})).toBeVisible();
 await page.reload();await page.goto('/#/home');await expect(page.getByText('1/8 lessons · 0/3 table exercises completed')).toBeVisible();
 await page.goto('/#/deck');await expect(page.getByRole('heading',{name:'main deck · 40'})).toBeVisible();await expect(page.getByRole('heading',{name:'11 cards expected October 17–31'})).toBeVisible();
 await page.getByRole('button',{name:'1 Eldlich the Golden Lord'}).click();await expect(page.getByRole('dialog')).toBeVisible();await page.keyboard.press('Escape');
 await page.goto('/#/line?id=current-lode');await expect(page.getByRole('heading',{name:'First flight: Lode into Gil Garth'})).toBeVisible();
 if(mobile) await page.getByRole('button',{name:'Primite Lordly Lode',exact:true}).click();
 await (mobile?page.getByRole('dialog'):page).getByRole('button',{name:/^Primite Lordly Lode: Activate: add/}).click();
 await page.getByRole('button',{name:'Primite Drillbeam',exact:true}).click();
 
 if(!mobile){
 await page.getByRole('button',{name:/^Primite Lordly Lode: Declare/}).click();
 await page.getByRole('button',{name:'Main Monster Zone 1',exact:true}).click();
 await page.getByRole('button',{name:'Set Apophis the Swamp Deity',exact:true}).click();
 await page.getByRole('button',{name:'Set Infinite Impermanence',exact:true}).click();
 await page.getByRole('button',{name:'Finish',exact:true}).click();
 await expect(page.getByText('A body and two responses ready.',{exact:true})).toBeVisible();
 }
 await page.screenshot({path:`test-results/${mobile?'phone':'desktop'}-guided.png`,fullPage:true});
 await page.goto('/#/hands');await expect(page.getByRole('heading',{name:'What does this hand actually do?'})).toBeVisible();
 await page.getByRole('button',{name:'Draw another hand'}).click();
 await page.goto('/#/duel?seed=42');await expect(page.getByRole('heading',{name:'Practice a simulated duel'})).toBeVisible();
 await page.getByRole('radio',{name:'I go first',exact:true}).click();await page.getByRole('button',{name:'Start the duel',exact:true}).click();
 await expect(page.getByLabel('Your hand, 5 cards')).toBeVisible();
 if(mobile) await page.getByRole('button',{name:'Actions, Chain and log',exact:true}).click();
 await expect(page.getByRole('button',{name:'Concede',exact:true})).toBeVisible();
 if(mobile) await page.getByRole('button',{name:'Close',exact:true}).click();
 await page.screenshot({path:`test-results/${mobile?'phone':'desktop'}-duel.png`,fullPage:true});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 if(mobile) await page.getByRole('button',{name:'Actions, Chain and log',exact:true}).click();
 await page.getByRole('button',{name:'Concede',exact:true}).click();
 await page.getByRole('dialog',{name:'Concede this game?',exact:true}).getByRole('button',{name:'Concede',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Defeat',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Rematch',exact:true})).toBeVisible();
 expect(errors).toEqual([]);
 });
 });
}
test('old deck links resolve to the current flight school',async({page})=>{for(const path of ['blue-eyes','deck?profile=target-upgrade','sandbox','locals']){await page.goto('/#/'+path);await expect(page.getByText('Blue-Eyes Tonight',{exact:true})).toHaveCount(0);await expect(page.getByText('Your deck · flight school')).toBeVisible();}});
test('journal saves and persists the learner question',async({page})=>{await page.goto('/#/journal');await page.getByLabel('First uncertain decision').fill('Should I have held Ash?');await page.getByRole('button',{name:'Save field note'}).click();await page.reload();await expect(page.getByText('“Should I have held Ash?”')).toBeVisible();});

test('best-of-three uses the owned side deck and enforces equal swaps',async({page})=>{
 await page.goto('/#/duel?seed=42');await page.getByRole('button',{name:'Best-of-3',exact:true}).click();
 const first=page.getByRole('button',{name:'Go first',exact:true});
 await expect(first.or(page.getByRole('button',{name:'Start game 1',exact:true}))).toBeVisible();
 if(await first.isVisible()) await first.click();
 await page.getByRole('button',{name:'Start game 1',exact:true}).click();
 await page.getByRole('button',{name:'Concede',exact:true}).click();
 await page.getByRole('dialog',{name:'Concede this game?',exact:true}).getByRole('button',{name:'Concede',exact:true}).click();
 await page.getByRole('button',{name:'Go second',exact:true}).click();
 await page.getByRole('button',{name:'Side in one Dark Hole',exact:true}).click();
 await expect(page.getByRole('button',{name:'Confirm side deck',exact:true})).toBeDisabled();
 await page.getByRole('button',{name:'Side out one Solemn Judgment',exact:true}).click();
 await expect(page.getByRole('button',{name:'Confirm side deck',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'Confirm side deck',exact:true}).click();
 await expect(page.getByRole('button',{name:'Start game 2',exact:true})).toBeVisible();
});
