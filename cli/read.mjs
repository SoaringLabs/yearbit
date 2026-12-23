import { codexSession } from './events.mjs';
import { createReadStream } from 'node:fs';
import { readdir, lstat } from 'node:fs/promises';
import { join, basename } from 'node:path';
import { createZstdDecompress } from 'node:zlib';
import { pipeline } from 'node:stream/promises';
import { createHash } from 'node:crypto';

const pattern =
  /^rollout-(\d{4}-\d\d-\d\dT\d\d)-(\d\d)-(\d\d)-([a-f0-9-]{36})(?:_[a-f0-9-]{36})?\.jsonl(?:\.zst)?$/i;
const block = 512 * 1024;
const maxLine = 32 * 1024 * 1024;

// Use the database for disambiguation only. Never open a path supplied by a database row.
async function index(home) {
  const files = await readdir(home).catch(() => []);
  const dbName = files
    .filter((x) => /^state_\d+\.sqlite$/.test(x))
    .sort((a, b) => parseInt(b.slice(6)) - parseInt(a.slice(6)))[0];
  if (!dbName) return new Map();
  let db;
  try {
    const path = join(home, dbName);
    if (!(await lstat(path)).isFile()) return new Map();
    const { DatabaseSync } = await import('node:sqlite');
    db = new DatabaseSync(path, { readOnly: true, allowExtension: false });
    db.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON');
    const rows = db.prepare('SELECT id,rollout_path,created_at FROM threads').iterate();
    return new Map(
      Array.from(rows, (x) => [
        x.id,
        { name: basename(x.rollout_path).replace(/\.zst$/, ''), created: x.created_at * 1000 },
      ]),
    );
  } catch {
    return new Map();
  } finally {
    db?.close();
  }
}

export async function discover(home, until) {
  const state = await index(home),
    files = new Map();
  let skipped = 0;
  async function walk(dir) {
    let list;
    try {
      if (!(await lstat(dir)).isDirectory()) return;
      list = await readdir(dir, { withFileTypes: true });
    } catch (e) {
      if (e.code !== 'ENOENT') skipped++;
      return;
    }
    for (const entry of list) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(path);
        continue;
      }
      if (!entry.isFile() || !/\.jsonl(?:\.zst)?$/i.test(entry.name)) continue;
      const match = pattern.exec(entry.name);
      const id = match?.[4] || path;
      const row = state.get(id);
      const indexed = row?.name === entry.name.replace(/\.zst$/, '');
      const created = indexed
        ? row.created
        : match
          ? Date.parse(match[1] + ':' + match[2] + ':' + match[3])
          : 0;
      if (created > until) continue;
      const old = files.get(id);
      if (old && ((old.indexed && !indexed) || (old.indexed === indexed && old.created >= created)))
        continue;
      try {
        const { size } = await lstat(path);
        if (size) files.set(id, { path, created, size, indexed });
      } catch {
        skipped++;
      }
    }
  }
  for (const dir of ['sessions', 'archived_sessions']) await walk(join(home, dir));
  return { files: [...files.values()], skipped };
}

// Only decode relevant events. Skip large base64 and unrelated output across chunks.
async function readEvents(file, handle) {
  let parts = [],
    size = 0,
    skip = false,
    invalid = 0;
  const wanted = (b) =>
    /"(?:session_meta|token_count|user_message|item_completed|exec_command_end|patch_apply_end)"/.test(
      b.toString('utf8', 0, Math.min(220, b.length)),
    );
  function part(b, final) {
    if (skip) return;
    if (!size && (final || b.length >= 220) && !wanted(b)) {
      skip = true;
      return;
    }
    size += b.length;
    if (size > maxLine) {
      invalid++;
      skip = true;
      return;
    }
    if (!final) {
      parts.push(Buffer.from(b));
      return;
    }
    if (!size) return;
    const line = parts.length ? Buffer.concat([...parts, b], size) : b;
    if (!wanted(line)) return;
    const head = line.toString('utf8', 0, Math.min(380, size));
    if (head.includes('"item_completed"') && !/"(?:UserMessage|CommandExecution)"/.test(head))
      return;
    try {
      handle(JSON.parse(line.toString('utf8')));
    } catch {
      invalid++;
    }
  }
  // Pin the initial byte length so an active session can keep appending safely.
  const input = createReadStream(file.path, { highWaterMark: block, end: file.size - 1 });
  const stages = [input];
  if (file.path.endsWith('.zst')) stages.push(createZstdDecompress({ chunkSize: block }));
  await pipeline(...stages, async (chunks) => {
    for await (const chunk of chunks) {
      let pos = 0;
      while (pos < chunk.length) {
        const end = chunk.indexOf(10, pos);
        if (end < 0) {
          part(chunk.subarray(pos), false);
          break;
        }
        part(chunk.subarray(pos, end), true);
        pos = end + 1;
        skip = false;
        size = 0;
        parts = [];
      }
    }
    if (size) part(Buffer.alloc(0), true);
  });
  return invalid;
}

async function readSession(file, start, end) {
  const parser = codexSession(file, start, end, (text) =>
    createHash('sha256').update(text).digest('hex'),
  );
  return parser.finish(await readEvents(file, parser.accept));
}
export async function collect(input, start, end, notify = () => {}) {
  const sessions = new Set(),
    seen = new Set(),
    cmdSeen = new Set();
  const result = {
    messages: [],
    commands: 0,
    nonzero: 0,
    gitStatus: 0,
    tokens: 0,
    cached: 0,
    agentTokens: 0,
    agentDays: new Set(),
    skipped: input.skipped,
    invalid: 0,
  };
  let done = 0;
  for (const file of input.files) {
    let s;
    try {
      s = await readSession(file, start, end);
    } catch {
      result.skipped++;
    }
    notify(++done);
    if (!s || sessions.has(s.id)) continue;
    sessions.add(s.id);
    result.invalid += s.invalid;
    result.tokens += s.tokens;
    result.cached += s.cached;
    if (s.agent) {
      result.agentTokens += s.tokens;
      for (const date of s.agentDays) result.agentDays.add(date);
    }
    for (const cmd of s.commands) {
      if (cmdSeen.has(cmd.key)) continue;
      cmdSeen.add(cmd.key);
      result.commands++;
      if (cmd.exit != null && cmd.exit !== 0) result.nonzero++;
      if (cmd.git) result.gitStatus++;
    }
    for (const e of s.events) {
      if (seen.has(e.key)) continue;
      seen.add(e.key);
      result.messages.push({ t: e.t, images: e.images, project: s.project, thread: s.id });
    }
  }
  return result;
}
