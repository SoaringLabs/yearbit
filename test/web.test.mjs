import test from 'node:test';
import assert from 'node:assert/strict';
import { zstdCompressSync } from 'node:zlib';
import {
  REPORT_YEAR,
  rollout,
  identify,
  selection,
  combine,
  dropFiles,
  inventory,
} from '../web/files.mjs';
import { scan } from '../web/scan.mjs';
import { isGitStatus } from '../cli/events.mjs';

const uuid = (n) => '00000000-0000-0000-0000-' + String(n).padStart(12, '0');
const filename = (n) => 'rollout-2026-02-01T00-00-00-' + uuid(n) + '.jsonl';
const timestamp = new Date(2026, 1, 1, 14, 10).toISOString();
const base = { timestamp, type: 'event_msg' };
const meta = (n) => ({
  timestamp,
  type: 'session_meta',
  payload: { timestamp, source: 'cli', id: uuid(n), cwd: '/private/user/Reef' },
});
const user = (message = 'secret-message') => ({
  ...base,
  payload: { type: 'user_message', message },
});
const encode = (rows) => rows.map((row) => JSON.stringify(row)).join('\n');
const asFile = (name, rows) =>
  new File([name.endsWith('.zst') ? zstdCompressSync(encode(rows)) : encode(rows)], name);
const sample = asFile(filename(1), [meta(1), user()]);
const folder = (name, children) => ({
  name,
  isDirectory: true,
  createReader() {
    let i = 0;
    return {
      readEntries(cb) {
        cb(children.slice(i, (i += 100)));
      },
    };
  },
});
const entry = (file) => ({ name: file.name, file: (cb) => cb(file) });
const transfer = (...entries) => ({
  items: entries.map((x) => ({ kind: 'file', webkitGetAsEntry: () => x })),
});
const drop = (...entries) =>
  dropFiles(transfer(...entries), new AbortController().signal, () => {});
test('drop collects every batch from sessions and archived_sessions and rejects configuration roots', async () => {
  const items = Array.from({ length: 205 }, (_, i) => entry(asFile(filename(i), [meta(i)])));
  const result = await drop(
    folder('sessions', [folder('2026', items)]),
    folder('archived_sessions', [entry(sample)]),
  );
  assert.equal(result.length, 206);
  assert.equal(result.at(-1).kind, 'archived_sessions');
  assert.equal(combine(result, result).length, 206);
  assert.equal(identify('auth.json', 'sessions'), undefined);
  await assert.rejects(drop(folder('.codex', [entry(sample)])), /sessions/);
  assert.throws(
    () => selection([{ webkitRelativePath: '.claude/settings.json' }], true),
    /projects/,
  );
  assert.equal(selection([sample]).length, 1);
  assert.equal(
    selection(
      [{ name: filename(1), size: 10, webkitRelativePath: 'sessions/2026/02/01/' + filename(1) }],
      true,
    )[0].kind,
    'sessions',
  );
});
test('a mixed drop and separate additions produce the same source totals and report', async () => {
  const archive = asFile(filename(2), [meta(2), user('archive')]);
  const claude = asFile(uuid(3) + '.jsonl', [
    { type: 'user', timestamp, sessionId: uuid(3), uuid: uuid(4), message: { content: 'hello' } },
  ]);
  const folders = [
    folder('sessions', [entry(sample)]),
    folder('archived_sessions', [entry(archive)]),
    folder('projects', [folder('demo', [entry(claude)])]),
  ];
  const all = await drop(...folders);
  const codex = await drop(...folders.slice(0, 2));
  const projects = await drop(folders[2]);
  const separate = combine(combine(projects, codex), projects);
  assert.deepEqual(inventory(separate), inventory(all));
  assert.deepEqual(inventory(all), {
    rows: [
      { kind: 'sessions', count: 1, bytes: sample.size },
      { kind: 'archived_sessions', count: 1, bytes: archive.size },
      { kind: 'projects', count: 1, bytes: claude.size },
    ],
    bytes: sample.size + archive.size + claude.size,
    codex: true,
    claude: true,
  });
  for (const records of [all, separate]) {
    const result = await scan(records, REPORT_YEAR);
    assert.deepEqual(result.sources, ['Claude Code', 'Codex']);
    assert.equal(result.stats.messages, 3);
  }
  for (const [records, expected] of [
    [codex, [true, false]],
    [codex.slice(1), [true, false]],
    [projects, [false, true]],
    [[], [false, false]],
  ]) {
    const state = inventory(records);
    assert.deepEqual([state.codex, state.claude], expected);
  }
});
test('selected files without messages this year do not count as a second report source', async () => {
  const old = asFile(uuid(7) + '.jsonl', [
    {
      type: 'user',
      timestamp: '2025-02-04T09:00:00Z',
      sessionId: uuid(7),
      uuid: uuid(8),
      message: { content: 'old' },
    },
  ]);
  const records = selection([sample, old]);
  assert.equal(inventory(records).claude, true);
  assert.deepEqual((await scan(records, REPORT_YEAR)).sources, ['Codex']);
});
test('aborted drop cannot repopulate a reset selection', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    dropFiles(transfer(folder('projects', [])), controller.signal, () => {}),
    { name: 'AbortError' },
  );
});
test('WASM, cross-folder versions, legacy messages, commands and clean report output', async () => {
  const newer = filename(1)
    .replace('T00', 'T01')
    .replace('.jsonl', '_' + uuid(3) + '.jsonl.zst');
  assert.equal(rollout.exec(newer)[4], uuid(1));
  const latest = asFile(newer, [
    meta(1),
    user(),
    {
      ...base,
      payload: { type: 'exec_command_end', call_id: 'hidden', command: 'git status', exit_code: 1 },
    },
    {
      ...base,
      payload: {
        type: 'token_count',
        info: {
          last_token_usage: { total_tokens: 21, cached_input_tokens: 1 },
          total_token_usage: { total_tokens: 99 },
        },
      },
    },
  ]);
  const result = await scan(
    [
      { file: sample, kind: 'sessions' },
      { file: latest, kind: 'archived_sessions' },
    ],
    2026,
    () => {},
    { wasm: true, now: +new Date(2026, 3, 1) },
  );
  assert.equal(result.stats.messages, 1);
  assert.equal(result.stats.gitStatus, 1);
  assert.equal(result.stats.nonzero, 1);
  assert.equal(result.stats.rawTokens, 21);
  assert.equal(result.coverage.duplicates, 1);
  assert.equal(result.stats.topProject, 'Reef');
  assert.deepEqual(result.sources, ['Codex']);
  assert.doesNotMatch(
    JSON.stringify(result),
    /secret-message|private|00000000-|hidden|rollout-|git status/,
  );
});
test('mixed sources omit Claude tool results, sidechain prompts and repeated usage', async () => {
  const common = { sessionId: uuid(4), timestamp, cwd: '/private/user/Seaside' };
  const assistant = {
    parentUuid: uuid(12),
    ...common,
    message: {
      id: 'response',
      content: [
        { type: 'text', text: 'a'.repeat(500) },
        { type: 'tool_use', name: 'Bash', id: 'c', input: { command: 'echo private' } },
      ],
      usage: {
        input_tokens: 3,
        output_tokens: 4,
        cache_creation_input_tokens: 5,
        cache_read_input_tokens: 9,
      },
    },
    type: 'assistant',
  };
  const prompt = {
    ...common,
    uuid: uuid(11),
    type: 'user',
    message: { content: [{ type: 'text', text: 'claude prompt' }, { type: 'image' }] },
  };
  const claude = asFile(uuid(4) + '.jsonl', [
    prompt,
    { ...prompt, uuid: 'other', isSidechain: true },
    { ...prompt, uuid: 'meta', isMeta: true },
    { ...prompt, uuid: 'tool', message: { content: [{ type: 'tool_result' }] } },
    assistant,
    assistant,
  ]);
  const result = await scan(selection([claude, sample]), 2026);
  assert.equal(result.stats.messages, 2);
  assert.equal(result.stats.threads, 2);
  assert.equal(result.stats.commands, 1);
  assert.equal(result.stats.rawTokens, 21);
  assert.equal(result.stats.rawCached, 9);
  assert.deepEqual(result.achievements, ['duo', 'quick']);
  assert.equal(result.diary.filter(Boolean)[0].images, 1);
  assert.deepEqual(result.sources, ['Claude Code', 'Codex']);
  assert.doesNotMatch(JSON.stringify(result), /claude prompt|private|secret-message/);
});
test('the 2026 edition keeps only local 2026 messages even when opened next year', async () => {
  assert.equal(REPORT_YEAR, 2026);
  const file = asFile(filename(1), [
    meta(1),
    { ...user('last minute'), timestamp: new Date(2026, 11, 31, 23, 59).toISOString() },
    { ...user('next year'), timestamp: new Date(2027, 0, 1).toISOString() },
  ]);
  const result = await scan(selection([file]), REPORT_YEAR, () => {}, {
    now: +new Date(2027, 0, 2),
  });
  assert.equal(result.stats.messages, 1);
  assert.equal(result.cutoff, '2026-12-31');
  assert.equal(result.dates.length, 365);
});

test('bad files isolated, calendar uses local year, and empty selections cannot invent data', async () => {
  const corrupt = new File(['wrong format'], filename(7) + '.zst');
  const result = await scan(selection([sample, corrupt]), 2026, () => {}, {
    wasm: true,
    now: +new Date(2026, 2, 1),
  });
  assert.equal(result.coverage.skipped, 1);
  assert.equal(result.dates.length, 60);
  assert.equal(result.stats.days, 1);
  await assert.rejects(scan(selection([sample]), 2025), /empty/);
  await assert.rejects(scan(selection([corrupt]), 2026), /unreadable/);
  assert.ok(isGitStatus(['/bin/zsh', '-lc', 'cd /tmp && git status --short']));
  assert.ok(!isGitStatus('echo "git status"'));
});

test('refreshes one stale dropped file once, without double counting already parsed messages', async () => {
  const stale = {
    name: sample.name,
    size: sample.size,
    stream() {
      throw new DOMException('changed', 'NotReadableError');
    },
  };
  let calls = 0;
  const entry = { name: sample.name, file: (cb) => cb(++calls === 1 ? stale : sample) };
  const dropped = await drop(folder('sessions', [entry]));
  const { reopen } = await import('../web/files.mjs');
  const result = await scan(dropped, 2026, () => {}, { reopen: (i) => reopen(dropped[i].file) });
  assert.equal(result.stats.messages, 1);
  assert.equal(result.coverage.skipped, 0);
  assert.equal(calls, 2);
});

test('folder re-selection reads only missing files and preserves the original cutoff', async () => {
  let reads = 0;
  const first = {
    name: sample.name,
    size: sample.size,
    stream() {
      reads++;
      return sample.stream();
    },
  };
  const missing = {
    name: filename(2),
    size: 10,
    stream() {
      throw Error('read failed');
    },
  };
  const replacement = asFile(filename(2), [
    meta(2),
    user('recovered'),
    { ...user('too late'), timestamp: new Date(2026, 4, 4).toISOString() },
  ]);
  const result = await scan(selection([first, missing]), 2026, () => {}, {
    now: +new Date(2026, 3, 1),
    repair: async (indices, kind, read) => {
      assert.deepEqual(indices, [1]);
      assert.equal(kind, 'sessions');
      assert.equal(read, 1);
      return new Map([[1, replacement]]);
    },
  });
  assert.equal(result.stats.messages, 2);
  assert.equal(result.coverage.read, 2);
  assert.equal(result.coverage.skipped, 0);
  assert.equal(reads, 1);
  const partial = await scan(selection([first, missing]), 2026, () => {}, {
    repair: async () => new Map(),
  });
  assert.equal(partial.coverage.skipped, 1);
  assert.equal(partial.stats.messages, 1);
});

test('single-day imports shorten the recap without inventing a work pattern', async () => {
  const { personalize, collaboration } = await import('../web/personality.mjs');
  const solo = personalize(await scan(selection([sample]), 2026));
  assert.equal(solo.stats.shortRecap, true);
  assert.equal(solo.stats.rawTokens, 0);
  assert.deepEqual(solo.stats.profile.matches, [3]);
  assert.equal(solo.title, '新生型造物者');
  assert.equal(solo.projects.length, 1);
  assert.doesNotMatch(collaboration(solo.stats).join(' '), /命令|子代理|左右开弓/);
});

test('single and dual archives match on observed days, with no agent match from a one-off spike', async () => {
  const { personalize, collaboration, traits } = await import('../web/personality.mjs');
  const at = (i) => new Date(2026, 1, 1 + Math.floor(i / 2), 14, 12 + i).toISOString();
  const prompts = Array.from({ length: 12 }, (_, i) => ({
    type: 'user',
    uuid: uuid(200 + i),
    sessionId: uuid(7),
    timestamp: at(i),
    cwd: '/private/Seed',
    message: { content: 'hidden text' },
  }));
  const assistant = (i) => ({
    type: 'assistant',
    sessionId: uuid(7),
    timestamp: at(i),
    isSidechain: true,
    message: { id: 'agent-' + i, content: [], usage: { input_tokens: 900000, output_tokens: 20 } },
  });
  const files = (indexes) => asFile(uuid(7) + '.jsonl', [...prompts, ...indexes.map(assistant)]);
  const scanFiles = async (...items) =>
    personalize(await scan(selection(items), 2026, undefined, { now: +new Date(2026, 11, 31) }));
  const spike = await scanFiles(files([0, 1]));
  assert.equal(spike.stats.profile.agentDays, 1);
  assert.equal(spike.stats.shortRecap, false);
  assert.ok(!spike.stats.profile.matches.includes(7));
  const ongoing = files([0, 2, 4, 4]);
  const solo = await scanFiles(ongoing);
  assert.equal(solo.stats.profile.agentDays, 3);
  assert.equal(solo.stats.rawTokens, 2700060);
  assert.equal(solo.stats.profile.matches[0], 7);
  assert.equal(collaboration(solo.stats)[0], '小队协作');
  const mixed = await scanFiles(sample, ongoing);
  assert.equal(mixed.stats.profile.shared, 1);
  assert.equal(collaboration(mixed.stats)[0], '左右开弓');
  assert.deepEqual(traits(mixed.stats).slice(0, 2), ['双平台协作', '小队协作']);
  assert.doesNotMatch(JSON.stringify(mixed), /hidden text|secret-message|private\/|agent-0/);
});
