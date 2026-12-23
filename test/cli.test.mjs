import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { zstdCompressSync } from 'node:zlib';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { discover, collect } from '../cli/read.mjs';
import { report } from '../cli/report.mjs';
import { setTimeout as sleep } from 'node:timers/promises';

const start = +new Date(2024, 0, 1),
  end = +new Date(2025, 0, 1) - 1;
const id = '00000000-0000-0000-0000-000000000001';
const t = +new Date(2024, 1, 29, 23, 57);
const event = (payload, time = t, type = 'event_msg') =>
  JSON.stringify({ type, payload, timestamp: new Date(time).toISOString() });
const head = (id, source = 'cli') =>
  event({ id, source, cwd: '/private/secret-folder/Pixel' }, t, 'session_meta');
const user = (text, ms = t) =>
  event(
    {
      type: 'item_completed',
      item: { type: 'UserMessage', content: [{ text, type: 'text' }, { type: 'image' }] },
    },
    ms,
  );
const tokens = (total, last) =>
  event({
    type: 'token_count',
    info: { total_token_usage: { total_tokens: total }, last_token_usage: { total_tokens: last } },
  });
const contents = [
  head(id),
  user('sensitive text'),
  user('sensitive text'),
  user('Automation: skip'),
  user('future', end + 50),
  user('next', t + 5 * 60000),
  tokens(100, 20),
  tokens(150, 50),
  tokens(9, 9),
  event({
    type: 'item_completed',
    item: { type: 'CommandExecution', id: 'cmd1', command: 'git status', exit_code: 1 },
  }),
].join('\n');
async function setup(ctx) {
  const home = await mkdtemp(join(tmpdir(), 'codex-recap-'));
  ctx.after(() => rm(home, { recursive: true, force: true }));
  for (const name of ['sessions', 'archived_sessions']) await mkdir(join(home, name));
  return home;
}
test('streams local and compressed logs, ignores child instructions, no raw content in report', async (ctx) => {
  const home = await setup(ctx);
  await writeFile(join(home, 'sessions/a.jsonl'), contents);
  await writeFile(
    join(home, 'archived_sessions/b.jsonl.zst'),
    zstdCompressSync([head('agent', { subagent: {} }), user('not human'), tokens(9, 9)].join('\n')),
  );
  await writeFile(join(home, 'sessions/c.jsonl.zst'), 'corrupt');
  const data = await collect(await discover(home, end), start, end);
  const result = report(data, end);
  assert.equal(result.stats.days, 2);
  assert.equal(result.stats.midnights, 1);
  assert.equal(result.stats.rawTokens, 88);
  assert.equal(result.stats.commands, 1);
  assert.equal(result.stats.nonzero, 1);
  assert.equal(result.stats.messages, 2);
  assert.equal(result.stats.streak, 2);
  assert.equal(result.diary.length, 366);
  assert.equal(result.diary[59].images, 1);
  assert.equal(result.projects.length, 1);
  assert.equal(result.coverage.skipped, 1);
  assert.doesNotMatch(JSON.stringify(result), /sensitive text|secret-folder|not human|cmd1/);
});
test('SQLite picks the indexed generation when available, otherwise newest file wins', async (ctx) => {
  const home = await setup(ctx);
  const old = 'rollout-2024-02-29T12-00-00-' + id + '.jsonl';
  const latest = 'rollout-2024-02-29T14-00-00-' + id + '_' + id + '.jsonl';
  for (const f of [old, latest]) await writeFile(join(home, 'sessions', f), contents);
  assert.equal((await discover(home, end)).files[0].path, join(home, 'sessions', latest));
  const db = new DatabaseSync(join(home, 'state_5.sqlite'));
  db.exec('CREATE TABLE threads (id TEXT, rollout_path TEXT, created_at INTEGER)');
  db.prepare('INSERT INTO threads VALUES (?,?,?)').run(id, old, t / 1000);
  db.close();
  const input = await discover(home, end);
  assert.equal(input.files.length, 1);
  assert.equal(input.files[0].path, join(home, 'sessions', old));
});
test(
  'CLI uses CODEX_HOME, serves only allowlisted resources and restricts the origin',
  { timeout: 12000 },
  async (ctx) => {
    const home = await setup(ctx);
    await writeFile(
      join(home, 'archived_sessions/fixture.jsonl'),
      [head('other'), event({ type: 'user_message', message: 'private prompt' })].join('\n'),
    );
    const proc = spawn(
      process.execPath,
      ['cli/main.mjs', '--no-open', '--year', '2024', '--port', '0'],
      { env: { ...process.env, CODEX_HOME: home } },
    );
    ctx.after(() => proc.kill());
    const [chunk] = await once(proc.stdout, 'data');
    const base = chunk.toString().match(/http:\/\/127\.0\.0\.1:\d+/)[0];
    let response;
    for (let i = 0; i < 30; i++) {
      response = await fetch(base + '/api/recap');
      if (response.status !== 202) break;
      await sleep(30);
    }
    const r = await response.json();
    assert.equal(r.cutoff, '2024-12-31');
    assert.equal(r.stats.messages, 1);
    assert.equal(r.stats.topProject, 'Pixel');
    assert.doesNotMatch(JSON.stringify(r), /private prompt|secret-folder/);
    assert.equal((await fetch(base + '/hours.js')).status, 200);
    for (const path of ['/snapshot.json', '/cli/main.mjs', '/service/snapshot.json', '/sessions'])
      assert.equal((await fetch(base + path)).status, 404);
    assert.equal(
      (await fetch(base + '/api/recap', { headers: { Origin: 'https://example.org' } })).status,
      403,
    );
    assert.equal((await fetch(base + '/api/recap', { method: 'POST' })).status, 405);
  },
);
