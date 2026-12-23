import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, chmod, realpath, symlink, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { choices, locate, openHomes, revealCommand } from '../locator/find.mjs';

const uuid = '00000000-0000-0000-0000-000000000001';
const file = 'rollout-2026-12-01T12-00-00-' + uuid;
async function setup(t) {
  const home = await realpath(await mkdtemp(join(tmpdir(), 'ai recap test-')));
  t.after(() => rm(home, { recursive: true, force: true }));
  return { home, env: {}, running: [] };
}
async function create(path, body = 'metadata only') {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, body);
}

test('default and custom homes coexist, archived and compressed logs are separate', async (t) => {
  const options = await setup(t);
  const custom = join(options.home, 'new profile');
  options.env.CODEX_HOME = custom;
  const log = join(custom, 'sessions/2026/12/01', file + '_' + uuid + '.jsonl.zst');
  await create(log);
  await chmod(log, 0);
  await create(join(custom, 'sessions/2026/12/01/other.jsonl'));
  await create(join(custom, 'archived_sessions', file + '.jsonl'));
  await create(join(options.home, '.codex/sessions', file + '.jsonl'));
  await create(join(options.home, '.codex/auth.json'));
  options.running = [{ tool: 'codex', path: custom }];
  const result = await locate(options);
  assert.equal(result.installed.codex, false);
  assert.equal(result.folders.length, 3);
  assert.ok(result.folders.every((x) => x.count === 1));
  assert.deepEqual(result.folders[0].sources, ['进程线索', 'CODEX_HOME']);
  assert.equal(result.folders[2].sources[0], '默认目录');
  assert.doesNotMatch(JSON.stringify(result), /metadata only|auth\.json|rollout-/);
});

test('Claude projects and agent files, latest modification time, PATH and symlink deduplication', async (t) => {
  const options = await setup(t);
  const root = join(options.home, '.claude');
  const dir = join(root, 'projects', '-my-project');
  const log = join(dir, uuid + '.jsonl');
  await create(log);
  await create(join(dir, uuid, 'subagents/agent-deadbeef.jsonl'));
  await create(join(dir, 'agent-abc.jsonl'), '');
  await create(join(dir, 'unrelated.jsonl'));
  await utimes(log, 2000000000, 2000000000);
  const alias = join(options.home, 'linked config');
  await symlink(root, alias, 'dir');
  await symlink(root, join(dir, 'loop'), 'dir');
  options.env.CLAUDE_CONFIG_DIR = alias;
  options.env.PATH = join(options.home, 'bin');
  const cmd = join(options.env.PATH, process.platform === 'win32' ? 'claude.cmd' : 'claude');
  await create(cmd, 'should never run');
  await chmod(cmd, 0o755);
  const result = await locate(options);
  assert.equal(result.installed.claude, true);
  assert.equal(result.folders.length, 1);
  assert.equal(result.folders[0].count, 2);
  assert.equal(result.folders[0].latest, 2000000000000);
  assert.deepEqual(result.folders[0].sources, ['CLAUDE_CONFIG_DIR', '默认目录']);
});

test('process hints require recognized tool and log layout; no command arguments used', () => {
  const text = [
    'p42',
    'ccodex',
    '\nf4',
    'n/tmp/home A/state_5.sqlite',
    '\nf5',
    'n/tmp/home A/sessions/2026/12/01/' + file + '.jsonl',
    '\np43',
    'cclaude',
    '\nf6',
    'n/tmp/home B/projects/-workspace/' + uuid + '.jsonl',
    '\nf7',
    'n/tmp/other/projects/-workspace/settings.json',
    '\np44',
    'ccodex-fake',
    '\nf8',
    'n/tmp/ignored/state_5.sqlite',
  ].join('\0');
  assert.deepEqual(openHomes(text), [
    { tool: 'codex', path: '/tmp/home A' },
    { tool: 'claude', path: '/tmp/home B' },
  ]);
});

test('missing environment override is reported even when a default or specified home exists', async (t) => {
  const options = await setup(t);
  options.env.CODEX_HOME = join(options.home, 'missing');
  options.extra = { codex: join(options.home, 'custom') };
  await create(join(options.extra.codex, 'sessions', file + '.jsonl'));
  const result = await locate(options);
  assert.equal(result.folders.length, 1);
  assert.deepEqual(result.folders[0].sources, ['指定目录']);
  assert.match(result.warnings[0], /CODEX_HOME/);
});

test('does not guess from an empty, unreadable or unrelated directory', async (t) => {
  const options = await setup(t);
  const folder = join(options.home, '.codex/sessions');
  await create(join(folder, 'unrelated.jsonl'));
  await create(join(folder, file + '.jsonl'), '');
  assert.deepEqual((await locate(options)).folders, []);
  if (process.platform === 'win32' || process.getuid() === 0) return;
  await chmod(folder, 0);
  try {
    const result = await locate(options);
    assert.equal(result.folders.length, 0);
    assert.equal(result.warnings.length, 1);
  } finally {
    await chmod(folder, 0o700);
  }
});

test('passes paths as a single Finder argument without shell expansion', () => {
  const path = '/tmp/space ; $(example)/sessions';
  assert.deepEqual(revealCommand(path, 'darwin'), ['/usr/bin/open', ['-R', path]]);
});

test('macOS combines sibling folders once, keeps both single choices and uses a single Finder request', async (t) => {
  const options = await setup(t);
  const root = join(options.home, '.codex');
  options.env.CODEX_HOME = root;
  const paths = ['sessions', 'archived_sessions'].map((kind) => join(root, kind));
  for (const path of paths) await create(join(path, file + '.jsonl'));
  await create(join(root, 'other', file + '.jsonl'));
  const result = await locate(options);
  const menu = choices(result, 'darwin');
  assert.equal(menu.length, 3);
  assert.equal(menu[0].kind, 'both');
  assert.equal(menu[0].count, 2);
  assert.deepEqual(menu[0].paths, paths);
  assert.deepEqual(menu.slice(1), result.folders);
  const [bin, args] = revealCommand(menu[0].paths, 'darwin');
  assert.equal(bin, '/usr/bin/osascript');
  assert.deepEqual(args.slice(-2), paths);
  assert.ok(!args[3].includes(root));
  for (const os of ['win32', 'linux']) assert.deepEqual(choices(result, os), result.folders);
});

test('never combines different profiles or pairs an empty directory', async (t) => {
  const options = await setup(t);
  options.env.CODEX_HOME = join(options.home, 'profile');
  await create(join(options.env.CODEX_HOME, 'archived_sessions', file + '.jsonl'));
  await create(join(options.home, '.codex/sessions', file + '.jsonl'));
  await create(join(options.home, '.codex/archived_sessions', file + '.jsonl'), '');
  const result = await locate(options);
  assert.equal(result.folders.length, 2);
  assert.deepEqual(choices(result, 'darwin'), result.folders);
});
