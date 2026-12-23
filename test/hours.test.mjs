import test from 'node:test';
import assert from 'node:assert/strict';
import { hourLabel, periodOf } from '../service/hours.js';

test('the four sections cover all hours in order, with six columns per section', () => {
  const hours = Array.from({ length: 24 }, (_, hour) => hour);
  assert.deepEqual(
    hours.map(periodOf),
    ['凌晨', '上午', '下午', '晚上'].flatMap((period) => Array(6).fill(period)),
  );
  assert.equal(new Set(hours.map(hourLabel)).size, 24);
});

test('hour labels distinguish midnight, noon and the two halves of the day', () => {
  assert.equal(hourLabel(0), '午夜 0 点');
  assert.equal(hourLabel(1), '凌晨 1 点');
  assert.equal(hourLabel(6), '上午 6 点');
  assert.equal(hourLabel(12), '中午 12 点');
  assert.equal(hourLabel(13), '下午 1 点');
  assert.equal(hourLabel(18), '晚上 6 点');
  assert.equal(hourLabel(23), '晚上 11 点');
});
