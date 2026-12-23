import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultLayout, layouts, settlement } from '../web/settlement.mjs';
import { worlds } from '../web/worlds.mjs';

const state = {
  year: 2026,
  world: 4,
  title: '长跑型造物者',
  companion: '晶石工匠',
  badge: ['火', '长跑健将', 'private badge details', '#ff9759'],
  badgeIcon: 'flame',
  earned: ['owl', 'week'],
  achievement: 'owl',
  stats: {
    days: 224,
    messages: 9060,
    rawTokens: 30176000000,
    topProject: 'private project',
    peakProject: 'private path',
  },
};

test('all three poster styles use the same anonymous snapshot and default to C', () => {
  assert.deepEqual(Object.keys(layouts), ['A', 'B', 'C']);
  assert.equal(defaultLayout, 'C');
  const data = settlement(state);
  assert.deepEqual(
    data.metrics.map((m) => m.value),
    ['224', '9,060', '301.76亿', '2/24'],
  );
  assert.deepEqual(
    data.honors.map((h) => h.name),
    ['长跑健将', '夜行动物'],
  );
  assert.doesNotMatch(JSON.stringify(data), /private/);
  assert.match(data.description, /LV\.5，星际基地，长跑型造物者，晶石工匠/);
  assert.equal(data.filename, 'Yearbit-2026-星际基地');
});

test('changing the displayed world or companion keeps the earned stats and title', () => {
  const original = settlement(state);
  for (const [world, { name }] of worlds.entries()) {
    const result = settlement({ ...state, world, companion: '晨光信使', example: true });
    assert.equal(result.name, name);
    assert.equal(result.companion, '晨光信使');
    assert.equal(result.title, original.title);
    assert.deepEqual(result.metrics, original.metrics);
    assert.deepEqual(result.honors, original.honors);
    assert.match(result.brand, /示例/);
    assert.match(result.filename, /^Demo-/);
  }
});

test('missing usage, legacy snapshots, and opt-out never fabricate an achievement', () => {
  const legacy = settlement({
    ...state,
    earned: undefined,
    stats: { ...state.stats, rawTokens: 0 },
  });
  assert.deepEqual(
    legacy.metrics.map((m) => m.value),
    ['224', '9,060', '未记录', '未统计'],
  );
  assert.equal(legacy.honors.length, 1);
  const empty = settlement({ ...state, earned: [] });
  assert.equal(empty.metrics[3].value, '0/24');
  assert.equal(empty.honors.length, 1);
  const hidden = settlement({ ...state, achievement: null });
  assert.equal(hidden.metrics[3].value, '2/24');
  assert.equal(hidden.honors.length, 1);
  assert.doesNotMatch(hidden.description, /夜行动物/);
});

test('posters use the equipped emblems without publishing personal progress or locked titles', () => {
  const data = settlement({
    ...state,
    achievementProgress: { focus: 634455 },
    achievement: 'week',
  });
  assert.deepEqual(
    data.honors.map((h) => h.icon),
    ['flame', 'flame'],
  );
  assert.equal(data.honors[0].color, '#ff9759');
  assert.doesNotMatch(JSON.stringify(data), /634455|private/);
  assert.equal(settlement({ ...state, achievement: 'month' }).honors.length, 1);
});
