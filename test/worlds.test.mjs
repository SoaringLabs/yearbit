import test from 'node:test';
import assert from 'node:assert/strict';
import { report } from '../cli/report.mjs';
import { earned, achievements } from '../web/achievements.mjs';
import { worlds, worldIndex, tokenAmount } from '../web/worlds.mjs';

test('raw tokens unlock each world exactly at its threshold, even near rounding boundaries', () => {
  assert.equal(worldIndex(undefined), 0);
  assert.equal(worldIndex(0), 0);
  assert.equal(tokenAmount(0), '未记录');
  for (const [index, threshold] of [0, 1e8, 1e9, 5e9, 1e10, 5e10].entries()) {
    assert.equal(worlds[index].min, threshold);
    assert.equal(worldIndex(threshold), index);
    if (index) {
      assert.equal(worldIndex(threshold - 1), index - 1);
      assert.equal(tokenAmount(threshold - 1), '<' + threshold / 1e8 + '亿');
    }
  }
  assert.equal(tokenAmount(31450751726), '314.51亿');
  assert.equal(worlds[worldIndex(31450751726)].name, '星际基地');
  assert.equal(worldIndex(1e12), 5);
});

const message = (day, hour = 12, thread = 'Codex1', project = 'A', seconds = 0) => ({
  t: +new Date(2026, 0, day, hour, 0, seconds),
  thread,
  project,
  images: 0,
});
const make = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
function unlock(messages, extra = {}) {
  const data = {
    messages,
    commands: 0,
    gitStatus: 0,
    tokens: 0,
    agentTokens: 0,
    cached: 0,
    ...extra,
  };
  return earned(data, report(data, +new Date(2026, 11, 31)));
}

test('hidden achievements count local dates, not repeated events or elapsed hours', () => {
  assert.deepEqual(unlock([message(2)]), []);
  assert.deepEqual(unlock([message(2, 3), message(1, 23)]), ['last']);
  assert.deepEqual(unlock([message(2, 3, 'Codex2'), message(1, 23)]), []);
  assert.deepEqual(unlock([message(1), message(29)]), []);
  assert.deepEqual(unlock([message(1), message(30)]), ['saga']);
  assert.deepEqual(unlock([message(1), message(31)]), ['saga']);
  assert.deepEqual(unlock([message(1), message(32)]), ['back', 'saga']);
  assert.deepEqual(unlock([message(1), message(91)]), ['back', 'saga']);
  assert.deepEqual(unlock([message(1), message(92)]), ['back', 'revive', 'saga']);
  assert.deepEqual(unlock(make(30, () => message(1, 5))), []);
  assert.deepEqual(unlock(make(300, (i) => message(i + 1, 7))), [
    'bird',
    'week',
    'month',
    'year',
    'serial',
    'saga',
    'weekend',
  ]);
  assert.deepEqual(unlock(make(24, (i) => message(1, i))), ['clock', 'newyear']);
  assert.deepEqual(unlock(make(100, () => message(2, 4))), []);
  assert.deepEqual(unlock(make(101, () => message(2, 4))), ['owl']);
});

test('project, photo, and tool milestones exclude unknown project names and use raw ratios', () => {
  assert.deepEqual(unlock(make(30, (i) => message(1, 12, 'Codex1', 'p' + i))), [
    'maker',
    'octopus',
  ]);
  assert.deepEqual(
    unlock(make(500, (i) => ({ ...message(2, 12, 'Codex1', i < 450 ? 'A' : 'B'), images: 2 }))),
    ['focus', 'photos', 'serial', 'peak'],
  );
  assert.deepEqual(unlock(make(500, () => message(2, 12, 'Codex1', '本地项目'))), [
    'serial',
    'peak',
  ]);
  assert.deepEqual(
    unlock([message(1)], { tokens: 1e6, agentTokens: 99999, commands: 9999, gitStatus: 999 }),
    [],
  );
  assert.deepEqual(
    unlock([message(1)], { tokens: 1e6, agentTokens: 1e5, commands: 10000, gitStatus: 1000 }),
    ['lead', 'status', 'commander'],
  );
  assert.equal(Object.keys(achievements).length, 24);
});

test('two sources can be simultaneous without claiming a shared project or date', () => {
  assert.deepEqual(unlock([message(2), message(2, 12, 'Claude Code1', 'A', 60)]), [
    'duo',
    'quick',
    'team',
  ]);
  assert.deepEqual(unlock([message(2), message(2, 12, 'Claude Code1', 'B', 61)]), ['duo']);
  assert.deepEqual(
    unlock([message(2, 23, 'Codex1', '本地项目', 3599), message(3, 0, 'Claude Code1', '本地项目')]),
    ['quick'],
  );
});
