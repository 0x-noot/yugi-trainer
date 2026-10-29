import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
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
