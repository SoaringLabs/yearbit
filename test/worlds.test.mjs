import test from 'node:test';
import assert from 'node:assert/strict';
import { report } from '../cli/report.mjs';
import {
  achievementReport,
  collectionCounters,
  progressFor,
  achievements,
} from '../web/achievements.mjs';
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
function inspectAchievements(messages, extra = {}) {
  const data = {
    messages,
    commands: 0,
    gitStatus: 0,
    tokens: 0,
    agentTokens: 0,
    cached: 0,
    ...extra,
  };
  const recap = report(data, +new Date(2026, 11, 31));
  const { achievements, achievementProgress } = achievementReport(data, recap);
  const counters = collectionCounters({ ...recap, achievementProgress });
  return {
    achievements,
    achievementProgress,
    progress: (id) => progressFor(id, counters, recap.stats),
  };
}
function unlock(messages, extra) {
  return inspectAchievements(messages, extra).achievements;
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

test('the collection uses distinct dates, session maxima and full days between visits', () => {
  const result = inspectAchievements([
    message(1, 5),
    message(1, 6),
    message(2, 7),
    message(3, 11, 'Codex2', 'B'),
    message(3, 12, 'Codex3', 'C'),
    message(32, 13),
    message(32, 14, 'Codex4', '本地项目'),
  ]);
  assert.equal(result.progress('bird').detail, '2 / 30 天');
  assert.equal(result.progress('maker').detail, '3 / 30 个');
  assert.equal(result.progress('octopus').detail, '2 / 8 个项目');
  assert.equal(result.progress('back').detail, '28 / 30 天');
  assert.equal(result.progress('revive').detail, '29 / 90 天');
  assert.equal(result.progress('saga').caption, '最长会话跨度 32 天');
  assert.equal(result.progress('serial').detail, '4 / 200 条消息');
  assert.equal(result.progress('newyear').ratio, undefined);
  assert.deepEqual(progressFor('bird', undefined, {}), {});
  assert.ok(Object.values(result.achievementProgress).every(Number.isFinite));
  assert.doesNotMatch(JSON.stringify(result.achievementProgress), /Codex|本地项目/);
});

test('shown progress agrees with unlocks at both compound thresholds', () => {
  const run = (count, extra) =>
    inspectAchievements(
      make(count, (i) => message(1, 10, 'Codex1', i < 450 ? 'A' : 'B')),
      extra,
    );
  const below = run(499, { tokens: 999999, agentTokens: 500000 });
  assert.ok(below.progress('focus').ratio < 1);
  assert.ok(below.progress('lead').ratio < 1);
  const exact = run(500, { tokens: 1000000, agentTokens: 100000 });
  assert.equal(exact.progress('focus').ratio, 1);
  assert.equal(exact.progress('lead').ratio, 1);
  const missed = run(501, { tokens: 1000000, agentTokens: 99999 });
  assert.equal(missed.progress('lead').caption, '子代理占比 9.9%');
  assert.ok(missed.progress('focus').ratio < 1);
  for (const result of [below, exact, missed]) {
    for (const id of Object.keys(achievements)) {
      const { ratio } = result.progress(id);
      if (ratio !== undefined) assert.equal(result.achievements.includes(id), ratio >= 1, id);
    }
  }
});

test('earlier recaps can recover nine counters without guessing session or project totals', () => {
  const messages = [message(4, 1), { ...message(4, 2), images: 8 }, message(5, 12)];
  const data = { messages, gitStatus: 15, commands: 60, agentTokens: 0, tokens: 0, cached: 0 };
  const recap = report(data, +new Date(2026, 11, 31));
  assert.deepEqual(collectionCounters(recap), {
    owl: 2,
    clock: 3,
    week: 2,
    month: 2,
    year: 2,
    peak: 2,
    status: 15,
    commander: 60,
    photos: 8,
  });
  const fresh = achievementReport(data, recap);
  const counters = collectionCounters({ ...recap, ...fresh });
  assert.equal(Object.keys(counters).length, 19);
  assert.deepEqual(
    Object.keys(counters).filter((id) => !Object.hasOwn(achievements, id)),
    [],
  );
});
