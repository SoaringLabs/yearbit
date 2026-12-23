import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { unitLabel, languages, chooseLanguage, setLanguage, t, localDate } from '../web/i18n.mjs';
import en from '../web/en.mjs';
import ja from '../web/ja.mjs';
import ko from '../web/ko.mjs';
import traditional from '../web/zh-Hant.mjs';
import { report } from '../cli/report.mjs';
import { localizeReport } from '../web/localize-report.mjs';
import { worlds, tokenAmount, worldIndex } from '../web/worlds.mjs';
import { cast } from '../service/companions.js';
import { achievements } from '../web/achievements.mjs';
import { settlement, layouts } from '../web/settlement.mjs';
import { stories } from '../web/stories.mjs';

afterEach(() => setLanguage('zh-CN'));
test('switching language keeps query and fragment and returns English to /', (ctx) => {
  const routes = [];
  for (const [key, value] of Object.entries({
    location: { search: '?ref=share', hash: '#recap' },
    history: { replaceState: (_, __, url) => routes.push(url) },
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    ctx.after(() =>
      previous ? Object.defineProperty(globalThis, key, previous) : delete globalThis[key],
    );
  }
  for (const code of ['zh-CN', 'zh-Hant', 'ja', 'ko', 'en']) chooseLanguage(code);
  assert.deepEqual(
    routes,
    ['/zh-CN', '/zh-TW', '/ja', '/ko', '/'].map((path) => path + '?ref=share#recap'),
  );
});
test('every locale covers UI keys, static markup and the same interpolation slots', () => {
  const slots = (s) => s.match(/\{\d+\}/g)?.sort() || [];
  for (const dict of [ko, ja, traditional]) {
    assert.deepEqual(Object.keys(dict).sort(), Object.keys(en).sort());
  }
  for (const key in en)
    for (const dict of [en, ko, ja, traditional]) {
      assert.ok(dict[key].trim(), key);
      assert.deepEqual(slots(dict[key]), slots(key), key);
    }
  for (const dir of ['web', 'service'])
    for (const file of readdirSync(dir).filter((f) => /\.m?js$/.test(f))) {
      const source = readFileSync(dir + '/' + file, 'utf8');
      for (const [, key] of source.matchAll(/\b(?:t|unitLabel)\(\s*'([^']+)'/g))
        assert.ok(Object.hasOwn(en, key), key);
    }
  const html = readFileSync('web/index.html', 'utf8');
  for (const [raw] of html.matchAll(/[^<>"]*\p{Script=Han}[^<>"]*/gu)) {
    const key = raw.trim().replace(/\s+/g, ' ');
    assert.ok(Object.hasOwn(en, key), key);
  }
});
test('switching a saved report keeps its data and project names intact across five languages', () => {
  const project = '夜行动物 {0} $&';
  const messages = Array.from({ length: 18 }, (_, i) => ({
    t: +new Date(2026, 0, 1 + Math.floor(i / 2), i + 1),
    images: i % 2,
    project,
    thread: 't' + i,
  }));
  const raw = report(
    { messages, tokens: 1e9, cached: 5000, agentTokens: 0 },
    new Date(2026, 11, 31),
  );
  const copy = structuredClone(raw);
  const snapshots = new Set();
  for (const code of Object.keys(languages)) {
    setLanguage(code);
    const view = localizeReport(raw);
    assert.equal(view.projects[0][1], project);
    assert.equal(view.stats.messages, 18);
    assert.ok(cast.some((p) => p.title === view.title));
    const poster = settlement({
      year: 2026,
      world: 2,
      title: view.title,
      companion: cast[0].name,
      badge: view.badges[0],
      earned: ['owl'],
      achievement: 'owl',
      stats: view.stats,
    });
    assert.ok(!poster.description.includes(project));
    assert.ok(poster.description.includes(achievements.owl[0]));
    snapshots.add(poster.description);
    assert.equal(Object.keys(layouts).length, 3);
    if (code === 'en' || code === 'ko') {
      const visible = [
        view.projects,
        view.badges.map((b) => b.slice(1)),
        view.diary.map((d) => d?.note),
        view.stats.overview,
        poster.description,
      ];
      assert.doesNotMatch(JSON.stringify(visible).replaceAll(project, ''), /\p{Script=Han}/u);
    }
  }
  assert.equal(snapshots.size, 5);
  assert.deepEqual(raw, copy);
});
test('localized dates and token labels keep exact unlock boundaries', () => {
  for (const [code, unit] of Object.entries({
    'zh-CN': '1亿',
    'zh-Hant': '1億',
    en: '100M',
    ja: '1億',
    ko: '1억',
  })) {
    setLanguage(code);
    assert.equal(tokenAmount(1e8), unit);
    for (const { min } of worlds.slice(1)) {
      assert.equal(tokenAmount(min - 1), '<' + tokenAmount(min));
      assert.equal(worldIndex(min - 1) + 1, worldIndex(min));
    }
  }
  setLanguage('en');
  assert.equal(localDate('1 月 3 日，周六'), 'Jan 3, Saturday');
  assert.match(stories[1]({ late: '3 月 4 日凌晨 2:07' }), /Mar 4 2:07/);
  assert.equal(t('第 {0} 站', 2), 'Stop 2');
});

test('single items use singular labels in English', () => {
  setLanguage('en');
  assert.equal(unitLabel('条消息', 1), 'message');
  assert.equal(unitLabel('条消息', 0), 'messages');
  assert.equal(unitLabel('个文件', 1), 'file');
  assert.equal(unitLabel('天在这里', 1), 'day this year');
});
test('the standalone locator uses the terminal locale without scanning archives', () => {
  for (const [tag, path] of Object.entries({
    zh_CN: '路径',
    zh_TW: '路徑',
    en_US: 'path',
    ja_JP: 'パス',
    ko_KR: '경로',
  })) {
    const output = execFileSync(process.execPath, ['locator/main.mjs', '--help'], {
      encoding: 'utf8',
      env: { ...process.env, LC_ALL: tag + '.UTF-8', LANG: tag + '.UTF-8' },
    });
    assert.ok(output.includes('--codex-home ' + path), tag);
  }
});

test('recap sentences inflect each count without changing a project name or markup', () => {
  setLanguage('en');
  const key = '{0} 段对话，{1} 条消息。准备好重温这一年了吗？';
  assert.match(t(key, 1, 2), /^1 chat, 2 messages\./);
  assert.match(t(key, '0', '1'), /^0 chats, 1 message\./);
  assert.equal(t('活跃了 {0} 天', 1), 'Active on 1 day');
  assert.equal(t('有 {0} 个周末日留下了足迹', 1), 'Active on 1 weekend day');
  assert.equal(unitLabel('Token', 1), 'token');
  assert.equal(
    unitLabel('{0} 记录了 {1} 条命令', 1, 'commands', '<em>1</em>'),
    'commands logged <em>1</em> command',
  );
  const project = '1 messages {0} $&';
  assert.equal(
    t('这天聊到了 {0} 个项目，其中 {1} 条消息给了 {2}。', 2, 1, project),
    'You worked on 2 projects that day and sent 1 message about ' + project + '.',
  );
});

test('import copy and diary times follow local word order and clock conventions', () => {
  const late = '3 月 4 日凌晨 0:07';
  setLanguage('en');
  assert.equal(localDate(late), 'Mar 4 12:07 AM');
  setLanguage('zh-Hant');
  assert.equal(localDate(late), late);
  assert.equal(localDate('3 月 4 日早上 6:30'), '3 月 4 日早上 6:30');
  assert.equal(localDate('1 月 3 日，周六'), '1 月 3 日，週六');
  setLanguage('ja');
  assert.equal(localDate(late), '3月4日 00:07');
  assert.equal(t('正在翻阅 {0} 年的存档', 2026), '2026年の記録を読み込み中…');
  setLanguage('ko');
  assert.equal(t('正在翻阅 {0} 年的存档', 2026), '2026년 기록을 읽고 있어요…');
  assert.match(t('跨过 {0} 次午夜，最忙的是{1}', 12, '저녁'), /시간대는 저녁$/);
  assert.match(stories[1]({ late }), /메시지를 보냈/);
});

test('every locale distinguishes all annual personality titles', () => {
  const keys = Object.keys(en).filter((key) => key.endsWith('造物者'));
  assert.ok(keys.length >= 12);
  for (const code of Object.keys(languages)) {
    setLanguage(code);
    assert.equal(new Set(keys.map((key) => t(key))).size, keys.length, code);
  }
});
