import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { readingFacts, readingStories, stories } from '../web/stories.mjs';

const message = (day, hour, extra = {}) => ({
  t: +new Date(2026, 0, day, hour, 7),
  thread: 'one',
  project: 'private-name',
  images: 0,
  ...extra,
});

test('discoveries use local dates and distinct days, independent of file order', () => {
  const facts = readingFacts();
  facts.add(message(4, 5, { images: 3 }), true);
  facts.add(message(3, 8), false);
  assert.equal(facts.snapshot().shared, 0);
  assert.equal(facts.snapshot().night, 0);
  facts.add(message(4, 3, { thread: 'two', project: 'second' }), false);
  facts.add(message(4, 4, { thread: 'two', images: 1 }), false);
  const s = facts.snapshot();
  assert.equal(s.late, '1 月 4 日凌晨 3:07');
  assert.equal(s.early, '1 月 4 日早上 5:07');
  assert.equal(s.night, 2);
  assert.equal(s.weekends, 2);
  assert.equal(s.shared, 1);
  assert.equal(s.switched, '1 月 4 日');
  assert.equal(s.together, s.switched);
  assert.equal(s.images, 4);
  assert.equal(s.maxImages, 3);
  assert.equal(s.maxThread, 2);
  assert.equal(s.days, 2);
  assert.doesNotMatch(JSON.stringify(s), /private-name|second/);
});

test('single-platform sessions skip absent facts, respect pacing and pick up new discoveries', () => {
  const next = readingStories({ codex: false, claude: true });
  const facts = readingFacts();
  assert.equal(next({ messages: 0 }, 0), undefined);
  facts.add(message(2, 8), true);
  const start = { ...facts.snapshot(), messages: 1 };
  assert.match(next(start, 100), /正在按日期整理/);
  assert.equal(next(start, 3499), undefined);
  assert.match(next(start, 3500), /小狐狸/);
  assert.equal(next(start, 7000), undefined);
  facts.add(message(2, 3), true);
  assert.match(next({ ...facts.snapshot(), messages: 2 }, 7100), /凌晨 3:07/);
});

test('a rich scan can show every template once, with fresh values and no repeated milestone', () => {
  const reactions = [];
  const next = readingStories({ codex: true, claude: true }, (icon) => reactions.push(icon));
  const facts = readingFacts();
  for (let i = 0; i < 365; i++) {
    facts.add(message(i + 1, i % 24, { project: 'p' + (i % 50), images: 2 }), false);
    facts.add(message(i + 1, 10, { thread: 'two' }), true);
  }
  for (let i = 0; i < 100; i++) facts.add(message(1, 11), true);
  const state = { ...facts.snapshot(), messages: 830, commands: 220, gitStatus: 49 };
  const partial = { ...state, months: 8, hours: 17 };
  const lines = stories.map((_, i) => next(i < 26 ? partial : state, i * 3400));
  assert.ok(lines.every((line) => line && !/undefined|NaN/.test(line)));
  assert.equal(new Set(lines).size, stories.length);
  const template = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
  const icons = [...template.matchAll(/data-icon="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(reactions.length, lines.length);
  assert.deepEqual(new Set(reactions), new Set(icons));
  assert.equal(lines.filter((line) => line.includes('攒够')).length, 1);
  assert.ok(lines.some((line) => line.includes('500 条')));
  assert.equal(next({ ...state, messages: 10001 }, 200000), undefined);
});

test('reactions follow the displayed discovery, including skipped and throttled stories', () => {
  const seen = [];
  const next = readingStories({ codex: true, claude: false }, (icon) => seen.push(icon));
  const progress = { messages: 120, maxImages: 6, late: '1 月 4 日凌晨 3:07' };
  next(progress, 0);
  next(progress, 1500);
  assert.deepEqual(seen, ['book']);
  assert.match(next(progress, 3400), /凌晨/);
  assert.match(next(progress, 6800), /小相册/);
  assert.match(next(progress, 10200), /攒够/);
  assert.deepEqual(seen, ['book', 'sleep', 'photo', 'star']);
});
