import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const output = resolve(root, 'dist');
const files = ['index.html', 'curriculum.json', 'deck.json', 'passcodes.json', 'official-ids.json', 'dueling-nexus.ydk', 'deck-list.md', 'START_HERE.md'];
const sources = ['lunalight', 'blue-eyes'];
function validateFluency(course, deck) {
  if (!course.fluency) return;
  const names = new Set(['main', 'extra', 'side'].flatMap(zone => Object.keys(deck[zone])));
  const lines = new Set(course.fluency.lines.map(line => line.id));
  const require = (condition, message) => { if (!condition) throw new Error(`${course.id}: ${message}`); };
  require(course.fluency.turnQuestions?.length && course.fluency.turnQuestions.every(Boolean), 'missing turn questions');
  for (const group of ['recall', 'lines', 'positions']) {
    const items = course.fluency[group];
    const ids = items.map(item => item.id);
    require(new Set(ids).size === ids.length && ids.every(id => /^[a-z][a-z0-9-]*$/.test(id)), `invalid ${group} IDs`);
    for (const item of items) {
      const refs = group === 'recall' ? [item.card] : item.cards;
      require(refs.length && refs.every(name => names.has(name)), `${item.id}: unknown card`);
      require(!item.practice, `${item.id}: study examples must not assign duels`);
      if (group === 'recall') require(['topic', 'prompt', 'answer', 'trap'].every(key => item[key]), `${item.id}: incomplete recall`);
      else require(item.setup && Object.values(item.setup).every(Boolean), `${item.id}: missing setup`);
      if (group === 'lines') {
        require(['title', 'topic', 'level', 'goal', 'before', 'result', 'branch', 'followUp'].every(key => item[key]), `${item.id}: incomplete line`);
        require(item.steps.length && item.steps.every(step => ['action', 'why', 'check'].every(key => step[key])), `${item.id}: incomplete steps`);
      }
      if (group === 'positions') {
        require(['title', 'topic', 'summary', 'prompt', 'why', 'rule'].every(key => item[key]), `${item.id}: incomplete decision`);
        require(item.options.length === 3 && item.feedback.length === 3 && item.options.every(Boolean) && item.feedback.every(Boolean), `${item.id}: invalid options`);
        require(Number.isInteger(item.answer) && item.answer >= 0 && item.answer < 3, `${item.id}: invalid answer`);
        require(!item.line || lines.has(item.line), `${item.id}: broken related line`);
      }
    }
  }
  const review = course.fluency.gameReview;
  if (review) {
    const destinations = new Set([...lines].map(id => `#line-${id}`).concat(course.fluency.positions.map(p => `#position-${p.id}`)));
    require(['reviewedOn', 'scope', 'strength', 'next', 'limits'].every(key => review[key]), 'incomplete game review');
    require(review.focus.length && review.focus.every(item => ['title', 'observed', 'lesson', 'link', 'label'].every(key => item[key]) && destinations.has(item.link)), 'broken game-review focus');
  }
}
function validateSprint(course, deck) {
  if (!course.cardSprint) return;
  const names = new Set(['main', 'extra', 'side'].flatMap(zone => Object.keys(deck[zone])));
  const questions = course.cardSprint.questions;
  const require = (condition, message) => { if (!condition) throw new Error(`${course.id}: ${message}`); };
  require(new Set(questions.map(q => q.id)).size === questions.length && questions.every(q => /^[a-z][a-z0-9-]*$/.test(q.id)), 'invalid sprint IDs');
  require(questions.every(q => names.has(q.card)) && [...names].every(name => ['job', 'rule'].every(kind => questions.some(q => q.card === name && q.kind === kind))), 'sprint must teach both angles for every deck card');
  require(questions.every(q => q.prompt && q.explain && q.options.length === 4 && new Set(q.options).size === 4 && q.options.every(Boolean) && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4), 'invalid sprint question');
}
function validateLearningPath(course, deck) {
  if (!course.learningPath) return;
  const names = new Set(['main', 'extra', 'side'].flatMap(zone => Object.keys(deck[zone])));
  const chapters = course.learningPath.chapters;
  const ids = new Set(chapters.map(ch => ch.id));
  const require = (condition, message) => { if (!condition) throw new Error(`${course.id}: ${message}`); };
  require(ids.size === chapters.length && [...ids].every(id => /^[a-z][a-z0-9-]*$/.test(id)), 'invalid course IDs');
  require(Object.keys(course.cardGuides).length === names.size && [...names].every(name => course.cardGuides[name]), 'card guides must cover exact deck');
  for (const [name, guide] of Object.entries(course.cardGuides)) require(['job', 'effects', 'caution', 'example'].every(k => guide[k]) && guide.effects.every(Boolean), `${name}: incomplete guide`);
  const lines = new Set(course.fluency.lines.map(x => x.id));
  const positions = new Set(course.fluency.positions.map(x => x.id));
  for (const ch of chapters) {
    require(['title', 'stage', 'goal', 'cards', 'sections', 'example', 'checks'].every(k => ch[k]), `${ch.id}: incomplete chapter`);
    require(ch.cards.every(name => names.has(name)), `${ch.id}: unknown chapter card`);
    require(ch.sections.length && ch.sections.every(s => s.title && s.paragraphs.length && s.paragraphs.every(Boolean)), `${ch.id}: empty explanation`);
    require(['setup', 'steps', 'takeaway'].every(k => ch.example[k]), `${ch.id}: missing example`);
    require(!ch.line || lines.has(ch.line), `${ch.id}: invalid full line`);
    require(ch.positions.every(id => positions.has(id)), `${ch.id}: invalid decision`);
    require(ch.checks.length && ch.checks.every(q => q.prompt && q.hint && (q.kind === 'choice' ? q.options.length === 3 && q.options.every(Boolean) && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 3 && q.explain : q.kind === 'explain' && q.model)), `${ch.id}: invalid exercise`);
  }
  const taught = new Set(chapters.flatMap(ch => ch.cards));
  require([...names].every(name => taught.has(name)), 'all deck cards must have a teaching chapter');
  for (const group of ['recall', 'lines', 'positions']) require(course.fluency[group].every(item => ids.has(item.chapter)), `${group}: missing teaching destination`);
}

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await cp(resolve(root, 'index.html'), resolve(output, 'index.html'));
await cp(resolve(root, 'home.css'), resolve(output, 'home.css'));
await cp(resolve(root, 'sw.js'), resolve(output, 'sw.js'));
await mkdir(resolve(output, 'shared'), { recursive: true });
for (const file of ['app.js', 'style.css']) await cp(resolve(root, 'shared', file), resolve(output, 'shared', file));
await cp(resolve(root, 'shared/cards'), resolve(output, 'shared/cards'), { recursive: true });

for (const id of sources) {
  const source = resolve(root, 'academies', id);
  const deck = JSON.parse(await readFile(resolve(source, 'deck.json'), 'utf8'));
  const ids = JSON.parse(await readFile(resolve(source, 'passcodes.json'), 'utf8'));
  const course = JSON.parse(await readFile(resolve(source, 'curriculum.json'), 'utf8'));
  const totals = ['main', 'extra', 'side'].map(zone => Object.values(deck[zone]).reduce((sum, count) => sum + count, 0));
  if (totals.join('/') !== '40/15/15') throw new Error(`${id}: unexpected counts ${totals.join('/')}`);
  const expected = ['#main', ...Object.entries(deck.main).flatMap(([name, n]) => Array(n).fill(String(ids[name]))), '#extra', ...Object.entries(deck.extra).flatMap(([name, n]) => Array(n).fill(String(ids[name]))), '!side', ...Object.entries(deck.side).flatMap(([name, n]) => Array(n).fill(String(ids[name])))];
  const ydk = (await readFile(resolve(source, 'dueling-nexus.ydk'), 'utf8')).trim().split(/\r?\n/).filter(line => !line.startsWith('#created'));
  if (JSON.stringify(ydk) !== JSON.stringify(expected)) throw new Error(`${id}: YDK differs from deck.json/passcodes.json`);
  for (const lesson of course.lessons) {
    if (!lesson.example || lesson.practice || /\bbot\b/i.test(JSON.stringify(lesson))) throw new Error(`${id}: lesson is not study-only`);
  }
  validateFluency(course, deck);
  validateLearningPath(course, deck);
  validateSprint(course, deck);
  const target = resolve(output, id);
  await mkdir(target, { recursive: true });
  for (const file of files) {
    if (file === 'index.html') {
      const html = (await readFile(resolve(source, file), 'utf8')).replace('href="style.css"', 'href="../shared/style.css"').replace('src="app.js"', 'src="../shared/app.js"').replace('data-card-base="cards"', 'data-card-base="../shared/cards"').replaceAll('https://yugi-trainer.vercel.app/', '/');
      await writeFile(resolve(target, file), html);
    } else await cp(resolve(source, file), resolve(target, file));
  }
  console.log(`Built ${course.title}: ${totals.join('/')}, ${course.lessons.length} lessons, ${course.scenarios.length} decisions.`);
}
await cp(resolve(root, 'practice.js'), resolve(output, 'practice.js'));
await cp(resolve(root, 'learn'), resolve(output, 'learn'), { recursive: true });
await cp('board', resolve(output,'board'), {recursive:true})
await cp('study.html', resolve(output,'study.html'))
await mkdir(resolve(output,'family'), {recursive:true})
// Relative imports stay within one release even if a deployment switches mid-load.
const digest = createHash('sha256');
for (const file of (await readdir('board')).sort()) {
  if (/\.(js|css)$/.test(file)) digest.update(file).update(await readFile(resolve('board', file)));
}
const assets = 'board-' + digest.digest('hex').slice(0, 16);
await cp('board', resolve(output, assets), {recursive:true});
const entry = (await readFile('index.html','utf8')).replaceAll('/board/', '/'+assets+'/');
for (const page of ['index.html', 'family/index.html']) await writeFile(resolve(output, page), entry);

// Paris shares the board's movement rules while keeping her own deck and progress.
const gardenHash=createHash('sha256').update(assets)
for(const file of (await readdir('melffy')).sort())gardenHash.update(await readFile(resolve('melffy',file)))
const gardenAssets='garden-'+gardenHash.digest('hex').slice(0,16)
await mkdir(resolve(output,gardenAssets))
for(const file of ['app.js','cards.js','engine.js','trail.js','together.js','course-map.js','course.js','style.css']){
 const content=(await readFile(resolve('melffy',file),'utf8')).replaceAll('../board/','../'+assets+'/')
 await writeFile(resolve(output,gardenAssets,file),content)
}
await mkdir(resolve(output,'melffy'))
const garden=(await readFile('melffy/index.html','utf8')).replaceAll('/melffy/','/'+gardenAssets+'/')
await writeFile(resolve(output,'melffy/index.html'),garden)
await writeFile(resolve(output,'blue-eyes/index.html'),'<!doctype html><meta charset="utf-8"><title>Melffy Garden</title><script>location.replace("/melffy/")</script><a href="/melffy/">Open Paris’s Melffy Garden</a>')
