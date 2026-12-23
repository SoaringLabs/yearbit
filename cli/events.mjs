export function userEvent(text, images, t, fingerprint) {
  const msg = text.trim();
  if (
    !msg ||
    /^(automation:|<|# AGENTS|\[autom|you are |# Automation|\[system|[系统]*定时任务)/i.test(msg) ||
    msg.includes('Automation ID:') ||
    /^(Update on pull request|Current time \(UTC\)|model:|Delegated task|Subagent |\[T3 Code|You've been woken|Task completed|Your task|The user has|A new subagent)/.test(
      msg,
    )
  )
    return;
  const body = msg.startsWith('# Files')
    ? msg
        .split(/## My request[^:\n]*:/)
        .at(-1)
        .trim()
    : msg;
  if (!body) return;
  return { t, images, key: t + '-' + fingerprint(msg) };
}
export function project(meta) {
  const tail =
    String(meta.git?.repository_url || meta.cwd || '')
      .split(/[?#]/)[0]
      .split(/[\\/]/)
      .filter(Boolean)
      .at(-1) || '本地项目';
  return (
    tail
      .replace(/\.git$/, '')
      .replace(/[<>@?#&\u0000-\u001f]/g, '')
      .slice(0, 32) || '本地项目'
  );
}
export function codexSession(file, start, end, fingerprint) {
  let meta, prev, created;
  const agentDays = new Set();
  const events = [],
    legacy = [],
    commands = [],
    legacyCommands = [];
  let tokens = 0,
    cached = 0;
  function accept(row) {
    const p = row.payload;
    if (row.type === 'session_meta' && !meta) {
      meta = {
        id: p.id || p.session_id || file.path,
        project: project(p),
        agent: typeof p.source === 'object' || p.thread_source === 'subagent',
        human:
          ['cli', 'vscode', 'appServer', 'app_server', undefined].includes(p.source) &&
          [undefined, null, 'user', 'realtime_voice'].includes(p.thread_source),
      };
      created = file.created || Date.parse(p.timestamp) || 0;
      return;
    }
    if (!meta || row.type !== 'event_msg') return;
    const t = Date.parse(row.timestamp);
    const valid = t >= start && t <= end && t >= created - 1000;
    if (p.type === 'token_count') {
      const u = p.info?.total_token_usage;
      if (!u) return;
      const base = prev && prev.total_tokens <= u.total_tokens ? prev : null;
      prev = u;
      if (!valid) return;
      const delta = (k) => (base ? u[k] - base[k] : p.info.last_token_usage?.[k] || 0);
      const n = delta('total_tokens');
      if (Number.isSafeInteger(n) && n > 0) {
        tokens += n;
        if (meta.agent) agentDays.add(new Date(t).toDateString());
        const hits = delta('cached_input_tokens');
        if (Number.isSafeInteger(hits) && hits > 0) cached += hits;
      }
      return;
    }
    if (!valid) return;
    const item = p.type === 'item_completed' ? p.item : null;
    if (meta.human && item?.type === 'UserMessage') {
      const event = userEvent(
        item.content.map((x) => x.text || '').join(' '),
        item.content.filter((x) => /image/i.test(x.type)).length,
        t,
        fingerprint,
      );
      if (event) events.push(event);
    } else if (meta.human && p.type === 'user_message') {
      const event = userEvent(
        p.message || '',
        Array.isArray(p.images) ? p.images.length : 0,
        t,
        fingerprint,
      );
      if (event) legacy.push(event);
    } else if (item?.type === 'CommandExecution' || p.type === 'exec_command_end') {
      const cmd = item || p;
      (item ? commands : legacyCommands).push({
        key: t + ':' + (cmd.id || cmd.call_id || fingerprint(String(cmd.command))),
        exit: cmd.exit_code,
        git: isGitStatus(cmd.command),
      });
    }
  }
  function finish(invalid = 0) {
    if (!meta) throw Error('missing metadata');
    return {
      ...meta,
      agentDays,
      tokens,
      cached,
      invalid,
      events: events.length ? events : legacy,
      commands: commands.length ? commands : legacyCommands,
    };
  }
  return { accept, finish };
}

// Count commands beginning with git status, including an optional shell and cd.
export function isGitStatus(command) {
  const value = Array.isArray(command) ? command.join(' ') : String(command || '');
  return (
    value.length <= 500 &&
    /^(?:(?:\/\S+\/)?(?:ba|z)?sh -l?c ['"]?)?(?:cd [^;&]+(?:&&|;)\s*)?git status\b/.test(
      value.trim(),
    )
  );
}
