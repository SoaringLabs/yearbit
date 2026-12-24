import test from 'node:test';
import assert from 'node:assert/strict';
import { report } from '../cli/report.mjs';
import { projectOrder, messageChoices, closest, personalize } from '../web/personality.mjs';

function sample(counts) {
  const messages = Object.entries(counts).flatMap(([project, count]) =>
    Array.from({ length: count }, (_, i) => ({
      t: +new Date(2026, 1, 1 + (i % 3) * 2, 12, i % 60),
      images: 0, project, thread: project,
    })),
  );
  return report({ messages, tokens: 0, cached: 0, agentTokens: 0 }, new Date(2026, 11, 31));
}

test('town guesses keep a unique named winner and stable story indices', () => {
  const { stats, projects } = sample({ A: 60, B: 30, C: 10 });
  const order = projectOrder(stats, projects, () => 0);
  assert.deepEqual(order, [1, 2, 0]);
  assert.equal(projects[0][1], 'A');
  assert.equal(projectOrder({ ...stats, projectQuiz: undefined }, projects), null);
  for (const counts of [{ A: 50, B: 50 }, { A: 100 }, { 本地项目: 100, A: 50, B: 40 }, { A: 5, B: 4 }]) {
    const r = sample(counts);
    assert.equal(projectOrder(r.stats, r.projects), null);
  }
});

test('estimates are distinct, ascending, and allow every winning position', () => {
  for (const messages of [100, 3697, 9999, 10000, 32847, 9987654]) {
    for (let i = 0; i < 4; i++) {
      const choices = messageChoices({ messages, days: 3 }, () => i / 4);
      assert.equal(choices.length, 4);
      assert.ok(choices.every((n, j) => n > (choices[j - 1] ?? 0)));
      assert.deepEqual(choices.filter(n => closest(choices, n, messages)), [choices[i]]);
    }
  }
  for (const n of [100, 200]) assert.ok(closest([100, 200, 500, 1000], n, 150));
});

test('sparse reports skip estimates and calendar copy keeps the answer hidden', () => {
  assert.equal(messageChoices({ days: 2, messages: 250 }), null);
  assert.equal(messageChoices({ days: 10, messages: 99 }), null);
  const { stats } = personalize(sample({ A: 73, B: 50 }));
  assert.doesNotMatch(stats.moment, /123/);
});
