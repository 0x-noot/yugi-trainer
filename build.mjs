import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const output = resolve(root, 'dist');
const files = ['index.html', 'curriculum.json', 'deck.json', 'passcodes.json', 'official-ids.json', 'dueling-nexus.ydk', 'deck-list.md', 'START_HERE.md'];
const sources = ['lunalight', 'blue-eyes'];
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
