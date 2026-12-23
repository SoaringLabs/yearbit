import test from 'node:test';
import assert from 'node:assert/strict';
import { report } from '../cli/report.mjs';
import { cast, nextPartner } from '../service/companions.js';

test('every report title recommends a distinct companion, in existing priority order', () => {
  const scenarios = [
    [30, 1, '晨光信使'],
    [29, 1, '晶石工匠'],
    [5, 5, '星图探险家'],
    [30, 4, '像素魔法师'],
  ];
  const seen = new Set();
  for (const [days, projects, expected] of scenarios) {
    const messages = Array.from({ length: days }, (_, i) => ({
      t: +new Date(2026, 0, 1 + i, 12),
      project: 'project-' + (i % projects),
      images: 0,
      thread: 'thread-' + i,
    }));
    const { title } = report({ messages, tokens: 0, cached: 0 }, +new Date(2026, 1, 1));
    const matches = cast.filter((entry) => entry.title === title);
    assert.equal(matches.length, 1);
    assert.equal(matches[0].name, expected);
    seen.add(title);
  }
  assert.equal(seen.size, cast.length);
});

test('all four companions can be reached in either direction from any starting title', () => {
  for (const start of cast.keys()) {
    for (const step of [-1, 1]) {
      let index = start;
      const seen = new Set();
      for (let i = 0; i < cast.length; i++) {
        index = nextPartner(index, step);
        seen.add(cast[index].name);
      }
      assert.equal(index, start);
      assert.equal(seen.size, 4);
    }
  }
});
