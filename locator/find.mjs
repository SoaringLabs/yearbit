import { execFile } from 'node:child_process';
import { constants } from 'node:fs';
import { access, readdir, realpath, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const tools = {
  codex: { variable: 'CODEX_HOME', fallback: '.codex', dirs: ['sessions', 'archived_sessions'] },
  claude: { variable: 'CLAUDE_CONFIG_DIR', fallback: '.claude', dirs: ['projects'] },
};
const rollout =
  /^rollout-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-[\da-f-]{36}(?:_[\da-f-]{36})?\.jsonl(?:\.zst)?$/i;
const transcript = /^(?:[\da-f-]{36}|agent-[\da-f-]+)\.jsonl$/i;

// lsof -F0 separates fields with NUL. Only keep known file layouts, never process arguments.
export function openHomes(output) {
  const homes = { codex: new Set(), claude: new Set() };
  let command;
  for (const field of output.split('\0')) {
    if (field.startsWith('c')) command = field.slice(1).toLowerCase();
    if (!field.startsWith('n/')) continue;
    const path = field.slice(1);
    let match;
    if (command === 'codex') {
      match =
        path.match(/^(.+)\/state_\d+\.sqlite$/) ||
        path.match(/^(.+)\/(?:archived_)?sessions\/(?:\d{4}\/\d\d\/\d\d\/)?(rollout-[^/]+)$/);
      if (match && (!match[2] || rollout.test(match[2]))) homes.codex.add(match[1]);
    } else if (command === 'claude') {
      match = path.match(/^(.+)\/projects\/[^/]+\/(?:[^/]+\/subagents\/)?([^/]+)$/);
      if (match && transcript.test(match[2])) homes.claude.add(match[1]);
    }
  }
  return Object.entries(homes).flatMap(([tool, paths]) =>
    [...paths].map((path) => ({ path, tool })),
  );
}

async function runningHomes() {
  if (!['darwin', 'linux'].includes(process.platform)) return [];
  const args = [
    '-nP',
    '-a',
    '-u',
    String(process.getuid()),
    '-c',
    'codex',
    '-c',
    'Codex',
    '-c',
    'claude',
    '-c',
    'Claude',
    '-F0pcn',
  ];
  try {
    const { stdout } = await exec(process.platform === 'darwin' ? '/usr/sbin/lsof' : 'lsof', args, {
      timeout: 2500,
      maxBuffer: 4 * 1024 * 1024,
    });
    return openHomes(stdout);
  } catch (err) {
    // lsof may return a partial listing, or be unavailable to the current user.
    return openHomes(err.stdout || '');
  }
}

async function onPath(name, env) {
  for (const dir of (env.PATH || '').split(delimiter).filter(Boolean)) {
    const extensions = process.platform === 'win32' ? ['.exe', '.cmd', '.bat'] : [''];
    for (const ext of extensions) {
      try {
        const file = join(dir, name + ext);
        await access(file, constants.X_OK);
        if ((await stat(file)).isFile()) return true;
      } catch {
        /* Try the next PATH entry. */
      }
    }
  }
  return false;
}

// Restrict traversal to known log layouts. Only inspect filenames, sizes and modification times.
async function inspect(folder, tool) {
  const info = { count: 0, latest: 0, skipped: 0 };
  async function walk(dir, depth) {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      info.skipped++;
      return;
    }
    for (const entry of entries) {
      const name = entry.name;
      if (entry.isDirectory()) {
        const descend =
          tool === 'codex'
            ? [/^\d{4}$/, /^\d\d$/, /^\d\d$/][depth]?.test(name)
            : depth === 0 ||
              (depth === 1 && /^[\da-f-]{36}$/i.test(name)) ||
              (depth === 2 && name === 'subagents');
        if (descend) await walk(join(dir, name), depth + 1);
      } else if (entry.isFile() && (tool === 'codex' ? rollout : transcript).test(name)) {
        try {
          const file = await stat(join(dir, name));
          if (!file.size) continue;
          info.count++;
          info.latest = Math.max(info.latest, file.mtimeMs);
        } catch {
          info.skipped++;
        }
      }
    }
  }
  await walk(folder, 0);
  return info;
}

export async function locate({
  home = homedir(),
  env = process.env,
  extra = {},
  running,
  translate = (key) => key,
} = {}) {
  const candidates = new Map();
  const pairs = new Map();
  const warnings = [];
  const installed = {};
  const live = running ?? (await runningHomes());
  for (const [tool, { variable, fallback, dirs }] of Object.entries(tools)) {
    installed[tool] = await onPath(tool, env);
    const roots = [
      ...live.filter((x) => x.tool === tool).map((x) => [x.path, '进程线索']),
      [extra[tool], '指定目录'],
      [env[variable], variable],
      [join(home, fallback), '默认目录'],
    ];
    for (const [root, source] of roots) {
      if (!root) continue;
      const found = [];
      for (const kind of dirs) {
        const path = resolve(root, kind);
        let canonical;
        try {
          canonical = await realpath(path);
        } catch (err) {
          if (err.code !== 'ENOENT') warnings.push(translate('无法访问') + ' ' + path);
          continue;
        }
        const key = tool + ':' + canonical;
        let item = candidates.get(key);
        if (!item) {
          const info = await inspect(canonical, tool);
          if (info.skipped) warnings.push(translate('部分文件或目录无法读取') + ' ' + path);
          item = { tool, kind, path: canonical, sources: [], ...info };
          candidates.set(key, item);
        }
        if (item.count) found.push(item);
        if (!item.sources.includes(source)) item.sources.push(source);
      }
      if (
        found.length === 2 &&
        found[0] !== found[1] &&
        dirname(found[0].path) === dirname(found[1].path)
      ) {
        pairs.set(found[0].path, found);
      }
      if (!found.length && source !== '默认目录' && source !== '进程线索')
        warnings.push(
          translate(source) + ' ' + translate('未找到匹配的存档，请检查') + ' ' + resolve(root),
        );
    }
  }
  const folders = [...candidates.values()]
    .filter((x) => x.count)
    .sort(
      (a, b) =>
        Number(b.sources.includes('进程线索')) - Number(a.sources.includes('进程线索')) ||
        b.latest - a.latest,
    );
  return { installed, folders, pairs: [...pairs.values()], warnings };
}

export function choices({ folders, pairs }, platform = process.platform) {
  if (platform !== 'darwin') return folders;
  const byFolder = new Map();
  for (const pair of pairs) {
    for (const folder of pair) byFolder.set(folder, pair);
  }
  const result = [];
  for (const folder of folders) {
    const pair = byFolder.get(folder);
    if (pair) {
      const [sessions, archive] = pair;
      result.push({
        kind: 'both',
        paths: [sessions.path, archive.path],
        count: sessions.count + archive.count,
        latest: Math.max(sessions.latest, archive.latest),
      });
      for (const item of pair) byFolder.delete(item);
    }
    result.push(folder);
  }
  return result;
}

// Ask Finder to reveal both URLs in one operation. Paths are separate arguments, never code.
const selectBoth = `function run(paths) {
  ObjC.import('AppKit');
  var urls = paths.map(function (path) { return $.NSURL.fileURLWithPathIsDirectory(path, true); });
  $.NSWorkspace.sharedWorkspace.activateFileViewerSelectingURLs($(urls));
  // Give AppKit time to deliver the asynchronous request before osascript exits.
  $.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.6));
}`;

export function revealCommand(path, platform = process.platform) {
  if (platform === 'darwin' && Array.isArray(path))
    return ['/usr/bin/osascript', ['-l', 'JavaScript', '-e', selectBoth, ...path]];
  if (platform === 'darwin') return ['/usr/bin/open', ['-R', path]];
  if (platform === 'win32') return ['explorer.exe', ['/select,', path]];
  return ['xdg-open', [dirname(path)]];
}
