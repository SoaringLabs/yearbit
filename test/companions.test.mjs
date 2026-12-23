import test from 'node:test';
import assert from 'node:assert/strict';
import { report } from '../cli/report.mjs';
import { cast, nextPartner } from '../service/companions.js';
import { personalize, collaboration, evidence, wish } from '../web/personality.mjs';
import { setLanguage, languages } from '../web/i18n.mjs';
import { localizeReport } from '../web/localize-report.mjs';

function sample(n, modify = () => ({}), options = {}) {
  const messages = Array.from({ length: n }, (_, i) => ({
    t: +new Date(2026, 0, 1 + i, 12),
    thread: 'Codex' + i,
    project: '本地项目',
    images: 0,
    ...modify(i),
  }));
  return report(
    { messages, tokens: 0, cached: 0, agentTokens: 0, ...options },
    new Date(2026, 11, 31),
  );
}
test('all twelve slots can be recommended from independent evidence', () => {
  const scenarios = [
    sample(30),
    sample(24, (i) => ({ project: 'A', t: +new Date(2026, 0, 1 + (i % 8), 12) })),
    sample(12, (i) => ({ project: 'P' + (i % 6) })),
    sample(1),
    sample(12, (i) => ({ t: +new Date(2026, 0, 1 + i, 2) })),
    sample(40, (i) => ({ t: +new Date(2026, 0, 1 + Math.min(i, 7), 14) })),
    sample(20, (i) => ({
      project: 'P' + (i % 2),
      t: +new Date(2026, 0, 1 + Math.floor(i / 2), 14),
    })),
    sample(12, undefined, { tokens: 2e6, agentTokens: 1e6, agentDays: new Set([1, 2, 3, 4]) }),
    sample(12, () => ({ images: 1 })),
    sample(36, (i) => ({ thread: 'Codex' + (i % 3), t: +new Date(2026, 0, 1 + (i % 11), 10) })),
    sample(12, (i) => ({ t: +new Date(2026, 0, 3 + 7 * i, 12) })),
    sample(12, (i) => ({ t: +new Date(2026, 0, 1 + i + (i > 5 ? 100 : 0), 12) })),
  ];
  assert.equal(new Set(cast.map((c) => c.name)).size, 12);
  for (const [id, r] of scenarios.entries()) {
    assert.equal(r.stats.profile.matches[0], id, r.title);
    assert.equal(r.title, id === 3 ? '新生型造物者' : cast[id].title);
    assert.ok(evidence(id, r.stats));
    assert.ok(wish(id));
  }
});
test('the shortlist is bounded and keyboard navigation cannot leave it', () => {
  const make = () =>
    sample(120, (i) => ({
      project: 'P' + (i % 2),
      images: 1,
      t: +new Date(2026, 0, 1 + Math.floor(i / 6), 2),
      thread: 'Codex' + (i % 4),
    }));
  const matches = make().stats.profile.matches;
  assert.equal(new Set(matches).size, 4);
  assert.deepEqual(matches, make().stats.profile.matches);
  for (const list of [matches, [3], [7, 10]])
    for (const step of [-1, 1]) {
      let id = list[0];
      for (let n = 0; n < list.length; n++) {
        id = nextPartner(id, step, list);
        assert.ok(list.includes(id));
      }
      assert.equal(id, list[0]);
    }
});
test('no invented expertise for unknown projects, isolated night, or missing agent history', () => {
  const r = sample(12, (i) => ({ t: +new Date(2026, 0, 1 + i, i ? 12 : 1) }), {
    tokens: 2e6,
    agentTokens: 1e6,
  });
  assert.deepEqual(r.stats.profile.matches, [3]);
  assert.equal(r.stats.profile.stops.length, 0);
  assert.equal(r.title, '像素造物者');
  assert.ok(collaboration(r.stats));
});
test('stories stay localized, deduplicate stops and preserve the original snapshot', () => {
  const r = sample(60, (i) => ({
    project: 'P' + (i % 6),
    t: +new Date(2026, 0, 1 + i + (i > 29 ? 45 : 0), 11),
  }));
  const original = structuredClone(r);
  try {
    for (const code of Object.keys(languages)) {
      setLanguage(code);
      const view = personalize(localizeReport(r));
      assert.equal(new Set(view.projects.map((p) => p[1])).size, 4);
      assert.equal(view.diary[75].note, view.stats.moment);
      if (code === 'en' || code === 'ko')
        assert.doesNotMatch(
          JSON.stringify([
            view.projects,
            view.stats.moment,
            cast,
            cast.map((_, id) => [wish(id), evidence(id, r.stats)]),
          ]),
          /\p{Script=Han}/u,
        );
    }
  } finally {
    setLanguage('zh-CN');
  }
  assert.deepEqual(r, original);
});
test('first spark survives a simultaneous streak start and growth compares two observed windows', () => {
  const r = sample(70, (i) => ({ t: +new Date(2026, 0, 1 + (i < 20 ? i * 3 : i + 40), 12) }));
  const v = personalize(r);
  assert.equal(v.diary[0].star, '初次点亮');
  assert.deepEqual(v.stats.profile.trend, [10, 28]);
  assert.match(v.stats.moment, /10.*28/);
  const streak = personalize(sample(31));
  assert.equal(streak.diary[0].star, '初次点亮');
  assert.match(streak.diary[0].note, /31/);
});
