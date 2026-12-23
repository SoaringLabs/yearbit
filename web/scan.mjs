import { achievementReport } from './achievements.mjs';
import { createDecoder } from '../experiment/web/zstd.js';
import { codexSession, isGitStatus, userEvent, project } from '../cli/events.mjs';
import { report } from '../cli/report.mjs';
import { lines } from './lines.mjs';
import { rollout } from './files.mjs';
import { readingFacts } from './stories.mjs';

function fingerprint(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return text.length + '-' + hash;
}

function claudeSession(file, start, end) {
  const agent = file.name.startsWith('agent-');
  const events = [],
    commands = [],
    usage = [];
  let valid = false;
  function accept(row) {
    const { type, message, timestamp, sessionId } = row;
    if (!['assistant', 'user'].includes(type) || !message || !sessionId) return;
    valid = true;
    const t = Date.parse(timestamp);
    if (!(t >= start && t <= end)) return;
    const side = agent || row.isSidechain || !!row.agentId;
    const content = message.content;
    const blocks = Array.isArray(content) ? content : [];
    if (type === 'user') {
      if (
        side ||
        row.isMeta ||
        row.isCompactSummary ||
        row.sourceToolAssistantUUID ||
        row.isVisibleInTranscriptOnly ||
        blocks.some((x) => x.type === 'tool_result')
      )
        return;
      const text =
        typeof content === 'string'
          ? content
          : blocks
              .filter((x) => x.type === 'text')
              .map((x) => x.text)
              .join(' ');
      const event = userEvent(
        text,
        blocks.filter((x) => x.type === 'image').length,
        t,
        fingerprint,
      );
      if (event)
        events.push({
          ...event,
          key: row.uuid || event.key,
          thread: sessionId,
          project: project(row),
        });
      return;
    }
    const u = message.usage;
    if (u && !row.isApiErrorMessage) {
      const cached = +u.cache_read_input_tokens || 0;
      const tokens =
        (+u.input_tokens || 0) +
        (+u.output_tokens || 0) +
        cached +
        (+u.cache_creation_input_tokens || 0);
      if (Number.isSafeInteger(tokens) && tokens > 0)
        usage.push({ key: message.id || row.requestId || row.uuid || t, tokens, cached, side, t });
    }
    for (const block of blocks) {
      if (block.type === 'tool_use' && ['Bash', 'PowerShell'].includes(block.name))
        commands.push({ key: block.id || row.uuid || t, git: isGitStatus(block.input?.command) });
    }
  }
  return {
    accept,
    finish() {
      if (!valid) throw Error('missing metadata');
      return { events, commands, usage };
    },
  };
}

async function read(file, parser, claude, decoder, tick) {
  const info = { invalid: 0 };
  const wanted = claude
    ? (head) =>
        head.includes('"parentUuid"') || /"(?:type|role)"\s*:\s*"(user|assistant)"/.test(head)
    : (head) =>
        head.includes('"session_meta"') ||
        (head.includes('"event_msg"') &&
          /"(token_count|user_message|exec_command_end|UserMessage|CommandExecution)"/.test(head));
  const reader = lines(parser.accept, info, wanted);
  const compressed = file.name.endsWith('.zst');
  let stream = file.stream();
  if (compressed && !decoder) stream = stream.pipeThrough(new DecompressionStream('zstd'));
  const source = stream.getReader();
  let first = true,
    position = 0;
  try {
    while (true) {
      const { done, value } = await source.read();
      if (done) break;
      if (compressed && decoder) {
        for (let i = 0; i < value.length; i += 65536) {
          reader.push(decoder.decompressStream(value.subarray(i, i + 65536), first).buf);
          first = false;
        }
      } else reader.push(value);
      if (!compressed || decoder) tick((position += value.length));
    }
    reader.finish();
    return { ...parser.finish(), invalid: info.invalid };
  } finally {
    await source.cancel().catch(() => {});
  }
}

export async function scan(
  records,
  year,
  notify = () => {},
  { now = Date.now(), wasm = false, reopen, repair } = {},
) {
  const start = +new Date(year, 0, 1),
    end = Math.min(now, +new Date(year + 1, 0, 1) - 1);
  const latest = new Map();
  const data = {
    messages: [],
    commands: 0,
    nonzero: 0,
    gitStatus: 0,
    tokens: 0,
    cached: 0,
    agentTokens: 0,
    agentDays: new Set(),
    skipped: 0,
    invalid: 0,
  };
  let duplicates = 0;
  for (const [index, { file, kind }] of records.entries()) {
    const m = rollout.exec(file.name);
    const created = m ? Date.parse(m[1] + ':' + m[2] + ':' + m[3]) : 0;
    if (created > end) continue;
    const key = m ? 'codex:' + m[4] : 'claude:' + file.name;
    const prev = latest.get(key);
    if (prev) duplicates++;
    if (
      !prev ||
      created > prev.created ||
      (created === prev.created && file.lastModified > prev.file.lastModified)
    )
      latest.set(key, { file, created, kind, index });
  }
  const queue = [...latest.values()].sort((a, b) => b.file.lastModified - a.file.lastModified);
  const total = queue.reduce((n, x) => n + x.file.size, 0);
  try {
    new DecompressionStream('zstd');
  } catch {
    wasm = true;
  }
  const decoder =
    wasm && queue.some((x) => x.file.name.endsWith('.zst')) ? await createDecoder() : null;
  const seen = new Set(),
    commands = new Set(),
    usage = new Map(),
    sources = new Set();
  const facts = readingFacts();
  let bytes = 0,
    done = 0,
    last = -Infinity;
  function tick(position) {
    const t = performance.now();
    if (t - last < 160) return;
    last = t;
    notify({
      done,
      files: queue.length,
      bytes: bytes + position,
      total,
      messages: data.messages.length,
      commands: data.commands,
      gitStatus: data.gitStatus,
      ...facts.snapshot(),
    });
  }
  const missing = [];
  async function processFile({ file, created, kind, index }, retry = false) {
    const claude = kind === 'projects';
    const prefix = claude ? 'Claude Code' : 'Codex';
    if (!retry) tick(0);
    let entry;
    const parse = (candidate) => {
      const parser = claude
        ? claudeSession(candidate, start, end)
        : codexSession({ created, path: file.name }, start, end, fingerprint);
      return read(candidate, parser, claude, decoder, (pos) => {
        if (!retry) tick(Math.min(pos, file.size));
      });
    };
    try {
      try {
        entry = await parse(file);
      } catch (error) {
        if (
          retry ||
          !reopen ||
          !['NotReadableError', 'NotFoundError', 'InvalidStateError'].includes(error.name)
        )
          throw error;
        const fresh = await reopen(index);
        if (!fresh || fresh.name !== file.name) throw error;
        // Discard the partial result. The cutoff stays fixed even if the log grew.
        entry = await parse(fresh);
      }
    } catch {
      if (!retry) missing.push({ file, created, kind, index });
      return false;
    }
    data.invalid += entry.invalid;
    for (const event of entry.events) {
      const key = prefix + event.key;
      if (seen.has(key)) continue;
      seen.add(key);
      const thread = prefix + (event.thread || entry.id);
      sources.add(prefix);
      const message = {
        t: event.t,
        thread,
        project: event.project || entry.project,
        images: event.images,
      };
      facts.add(message, claude);
      data.messages.push(message);
    }
    for (const cmd of entry.commands) {
      const key = prefix + cmd.key;
      if (commands.has(key)) continue;
      commands.add(key);
      data.commands++;
      if (cmd.exit != null && cmd.exit !== 0) data.nonzero++;
      if (cmd.git) data.gitStatus++;
    }
    if (claude) {
      // A streamed response can be saved once per content block.
      for (const u of entry.usage)
        if ((usage.get(u.key)?.tokens || 0) < u.tokens) usage.set(u.key, u);
    } else {
      data.tokens += entry.tokens;
      data.cached += entry.cached;
      if (entry.agent) {
        data.agentTokens += entry.tokens;
        for (const date of entry.agentDays) data.agentDays.add(date);
      }
    }
    return true;
  }
  for (const item of queue) {
    await processFile(item);
    done++;
    bytes += item.file.size;
  }
  data.skipped = missing.length;
  // Keep already aggregated events in the worker while the user reselects only
  // an affected directory. Only retry exact matches from the original selection.
  if (repair && missing.length) {
    for (const kind of new Set(missing.map((x) => x.kind))) {
      const group = missing.filter((x) => x.kind === kind);
      const replacements = await repair(
        group.map((x) => x.index),
        kind,
        done - data.skipped,
      );
      for (const item of group) {
        const file = replacements.get(item.index);
        if (file?.name === item.file.name && (await processFile({ ...item, file }, true)))
          data.skipped--;
      }
    }
  }
  for (const u of usage.values()) {
    data.tokens += u.tokens;
    data.cached += u.cached;
    if (u.side) {
      data.agentTokens += u.tokens;
      data.agentDays.add(new Date(u.t).toDateString());
    }
  }
  if (!data.messages.length)
    throw Error(queue.length && data.skipped === queue.length ? 'unreadable' : 'empty');
  const recap = report(data, end);
  Object.assign(recap, achievementReport(data, recap));
  recap.sources = [...sources].sort();
  Object.assign(recap.coverage, { duplicates, read: done - data.skipped, bytes });
  return recap;
}
