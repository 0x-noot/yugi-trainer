// Render each trainer step against the same JSON and images shipped to Vercel.
import {readFile, access} from 'node:fs/promises';
import assert from 'node:assert/strict';

const markup = {focus(){}, querySelector(){return {}}, querySelectorAll(){return []},
  insertAdjacentHTML(){},innerHTML:''};
const document = {querySelector:()=>markup,querySelectorAll:()=>[]};
const load = async url => ({json:async()=>JSON.parse(await readFile('dist'+url,'utf8'))});
const source = await readFile('dist/practice.js','utf8');
const inspect = new Function('document','fetch','window','location','scrollTo','localStorage',
  'return (async()=>{'+source+';return {drills,path,boards,state,run,ids,course,questions,deck}})()');
const {drills,path,boards,state,run,ids,course,questions,deck} =
  await inspect(document,load,{}, {hash:''},()=>{}, {});
assert.equal(new Set(path).size,43);
assert.equal(boards.length,10);
for(const name of Object.keys(course.cardGuides)){
  await access('dist/shared/cards/'+ids[name]+'.jpg');
}
for(const board of boards){
  for(const name of board.flat()){
    assert.ok(board.flat().filter(n=>n===name).length <= (deck.main[name]||deck.extra[name]),name);
  }
}
let count=0;
for(const id of [...path,'cards','recall','exam']){
  const items=questions(id);
  assert.ok(items.length && ids[drills[id][1]],id);
  for(const p of items){
    assert.ok(p.model||p.text||p.options?.[p.answer],p.uid);
    state.active={id,keys:[p.uid],i:0};
    run(id);
    assert.doesNotMatch(markup.innerHTML,/undefined|NaN/,p.uid);
    count++;
  }
}
console.log('Rendered',count,'training steps including mixed rounds.');
