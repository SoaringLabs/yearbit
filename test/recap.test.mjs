import test from 'node:test';
import assert from 'node:assert/strict';
import { scan } from '../web/scan.mjs';
import { selection, REPORT_YEAR } from '../web/files.mjs';
import { saveRecap, restoreRecap, clearRecap } from '../web/recap.mjs';
import { readingScore } from '../web/reading.mjs';

const id = '00000000-0000-0000-0000-000000000123';
const timestamp = REPORT_YEAR + '-03-10T08:00:00Z';
const file = new File(
  [
    JSON.stringify({
      type: 'user',
      timestamp,
      sessionId: id,
      uuid: id,
      cwd: '/secret/root/Willow',
      message: { content: 'private text' },
    }),
  ],
  id + '.jsonl',
);
const report = await scan(selection([file]), REPORT_YEAR, undefined, {
  now: +new Date(REPORT_YEAR, 11, 31),
});

function browser(t) {
  const values = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  return values;
}

test('reopening restores only the last report, never logs, handles or a demo', (t) => {
  const values = browser(t);
  assert.equal(restoreRecap('navigate'), null);
  assert.equal(saveRecap({ ...report, records: [file], raw: 'private text' }), true);
  assert.equal(saveRecap({ ...report, example: true }), false);
  const json = values.get('yearbit.recap');
  assert.doesNotMatch(json, /private text|secret\/root|000000000123|records|jsonl/);
  const restored = restoreRecap('navigate');
  assert.deepEqual(restored.stats, JSON.parse(JSON.stringify(report.stats)));
  assert.deepEqual(restored.diary, report.diary);
  assert.deepEqual(restored.sources, ['Claude Code']);
  assert.equal(saveRecap({ ...report, coverage: { ...report.coverage, skipped: 2 } }), true);
  assert.equal(restoreRecap('back_forward').coverage.skipped, 2);
  assert.equal(values.size, 1);
});

test('explicit reload and reimport remove the recap and keep the sound preference', (t) => {
  const values = browser(t);
  values.set('yearbit.sound', 'on');
  saveRecap(report);
  assert.equal(restoreRecap('reload'), null);
  assert.equal(restoreRecap('navigate'), null);
  saveRecap(report);
  clearRecap();
  assert.equal(restoreRecap('navigate'), null);
  assert.deepEqual([...values], [['yearbit.sound', 'on']]);
});

test('invalid, outdated, and blocked storage safely fall back to manual import', (t) => {
  const values = browser(t);
  for (const value of [
    '{',
    '{}',
    JSON.stringify({ ...report, version: 0 }),
    JSON.stringify({ ...report, version: 1, cutoff: '2025-12-31' }),
    JSON.stringify({ ...report, version: 1, diary: [] }),
  ]) {
    values.set('yearbit.recap', value);
    assert.equal(restoreRecap('navigate'), null);
    assert.equal(values.size, 0);
  }
  saveRecap(report);
  localStorage.setItem = () => {
    throw Error('quota exceeded');
  };
  assert.equal(saveRecap(report), false);
  assert.equal(restoreRecap('navigate'), null);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw Error('disabled');
    },
  });
  assert.equal(saveRecap(report), false);
  assert.equal(restoreRecap('navigate'), null);
  clearRecap();
});

test('reading motifs follow progress without bursts, idle loops or a second voice for solo imports', () => {
  for (const duo of [false, true]) {
    const phrases = [];
    const tick = readingScore(duo, (notes) => phrases.push(notes), 0);
    tick(12, 200);
    tick(24, 900);
    assert.equal(phrases.length, 0);
    tick(25, 1500);
    tick(25, 6500);
    assert.equal(phrases.length, 1);
    tick(26, 6600);
    tick(80, 6800);
    tick(99, 8500);
    assert.equal(phrases.length, 3);
    assert.ok(phrases.every((notes) => notes.length === (duo ? 4 : 3)));
    assert.ok(phrases.at(-1)[1][1] > phrases[0][1][1]);
  }
});

test('saved reports carry earned keys, accept older snapshots, and reject unrecognized achievements', (t) => {
  browser(t);
  assert.ok(Array.isArray(report.achievements));
  saveRecap({ ...report, achievements: ['week', 'owl'] });
  assert.deepEqual(restoreRecap('navigate').achievements, ['week', 'owl']);
  saveRecap({ ...report, achievements: undefined });
  assert.equal(restoreRecap('navigate').stats.messages, 1);
  saveRecap({ ...report, achievements: ['constructor'] });
  assert.equal(restoreRecap('navigate'), null);
});

test('collection counters round trip as numbers, with older snapshots still readable', (t) => {
  const values = browser(t);
  saveRecap(report);
  assert.deepEqual(restoreRecap('navigate').achievementProgress, report.achievementProgress);
  saveRecap({ ...report, achievementProgress: undefined });
  assert.deepEqual(restoreRecap('navigate').achievements, report.achievements);
  for (const invalid of [{ week: -1 }, { maker: 'secret' }, { outside: 10 }, [], null]) {
    values.set(
      'yearbit.recap',
      JSON.stringify({ ...report, version: 1, achievementProgress: invalid }),
    );
    assert.equal(restoreRecap('navigate'), null);
  }
});

test('old reports remain readable and invalid profile slots cannot reach the renderer', (t) => {
  const values = browser(t);
  saveRecap(report);
  const old = JSON.parse(values.get('yearbit.recap'));
  delete old.stats.profile;
  values.set('yearbit.recap', JSON.stringify(old));
  assert.equal(restoreRecap('navigate').title, report.title);
  for (const matches of [[], [55], [1, 1], [0, 1, 2, 3, 4]]) {
    const broken = structuredClone(report);
    broken.stats.profile.matches = matches;
    saveRecap(broken);
    assert.equal(restoreRecap('navigate'), null);
  }
});
