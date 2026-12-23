import { achievementReport } from './achievements.mjs';
export * from './finale.mjs';
export { worlds, worldIndex, tokenAmount } from './worlds.mjs';
export { achievements, collectionCounters } from './achievements.mjs';
import { icon } from '../pixels.js';
import { report } from '../cli/report.mjs';
import { REPORT_YEAR, selection, dropFiles, combine, reopen, inventory, labels } from './files.mjs';
import { readingStories } from './stories.mjs';
import { saveRecap } from './recap.mjs';
import { readingScore, departure, arrival } from './reading.mjs';
import { locatorFile } from './version.mjs';

const $ = (id) => document.getElementById(id);
const dialog = $('importer'),
  drop = $('drop');
const fmt = (n) => n.toLocaleString('en-US');
const size = (n) =>
  n >= 1e9
    ? (n / 1e9).toFixed(2) + ' GB'
    : n >= 1e6
      ? (n / 1e6).toFixed(1) + ' MB'
      : n >= 1000
        ? (n / 1000).toFixed(1) + ' KB'
        : n + ' B';
export { REPORT_YEAR };
export { restoreRecap, clearRecap } from './recap.mjs';
export { cast, nextPartner, mountPartner } from '../companions.js';
let records = [],
  job,
  worker,
  callback,
  play,
  notes,
  silence,
  completed;
const command = $('command');
const trusted =
  location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);
command.value = locatorFile ? 'npx --yes ' + location.origin + '/' + locatorFile : 'npx yearbit';

const windows = navigator.platform.startsWith('Win');
$('shortcut').textContent = windows
  ? '将路径粘贴到资源管理器地址栏。'
  : '在 Finder 按 ⇧ ⌘ G，或在文件管理器中前往以下路径。';
$('locations').textContent = [
  '~/.codex/sessions',
  '~/.codex/archived_sessions',
  '~/.claude/projects',
]
  .map((x) => (windows ? x.replace('~', '%USERPROFILE%').replaceAll('/', '\\') : x))
  .join('\n');
if (!navigator.platform.includes('Mac') && !windows)
  $('shortcut').textContent = '在文件管理器中前往以下路径。';
function manual(open) {
  $('paths').hidden = !open;
  $('guide').hidden = open;
  $('manual').setAttribute('aria-expanded', String(open));
  $('manual').textContent = open ? '用定位工具' : '查看默认路径';
}
if (!trusted) {
  manual(true);
  $('manual').hidden = true;
}
$('manual').onclick = () => manual($('paths').hidden);
command.onclick = () => command.select();
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(command.value);
    $('copy').textContent = '已复制 ✓';
    play([523, 784]);
    setTimeout(() => ($('copy').textContent = '复制命令'), 2200);
  } catch {
    command.focus();
    command.select();
    notice('已选中命令，请按 ⌘ C 或 Ctrl+C 复制。');
  }
};
for (const el of dialog.querySelectorAll('.local'))
  el.innerHTML = icon('lock') + ' 文件只在本机读取';
function notice(text, bad = false) {
  $('notice').textContent = text;
  $('notice').classList.toggle('bad', bad);
}
const initialHint = $('drag-hint').textContent;
const initialLabel = $('drag-label').textContent;

function update() {
  const { rows, bytes, codex, claude } = inventory(records);
  const both = codex && claude;
  const empty = !records.length;
  $('party').hidden = empty;
  $('party').classList.toggle('together', both);
  for (const [id, active] of [
    ['codex-member', codex],
    ['claude-member', claude],
  ]) {
    const member = $(id);
    member.classList.toggle('active', active);
    member.querySelector('small').textContent = active ? '已加入' : '可选';
  }
  $('inventory').replaceChildren();
  for (const { kind, count, bytes } of rows) {
    const row = document.createElement('div');
    row.innerHTML =
      icon('check') +
      '<span>' +
      labels[kind] +
      '</span>' +
      '<span>' +
      fmt(count) +
      ' 个文件</span><span>' +
      size(bytes) +
      '</span>';
    const remove = document.createElement('button');
    remove.textContent = '×';
    remove.setAttribute('aria-label', '移除' + labels[kind]);
    remove.onclick = () => {
      records = records.filter((x) => x.kind !== kind);
      update();
      drop.focus();
    };
    row.append(remove);
    $('inventory').append(row);
  }
  $('summary').textContent = empty
    ? '支持 Codex 和 Claude Code'
    : '共 ' + fmt(records.length) + ' 个文件 · ' + size(bytes);
  $('scan').disabled = empty;
  $('locator').open = empty;
  $('drag-label').textContent = empty ? initialLabel : '继续添加存档';
  $('drag-hint').textContent = empty
    ? initialHint
    : both
      ? '双伙伴同行！可以直接开始，也可以继续拖入文件夹'
      : codex
        ? '也可拖入 Claude Code 的 projects 文件夹'
        : '也可拖入 Codex 的 sessions 或 archived_sessions';
  notice(
    codex && !records.some((x) => x.kind === 'archived_sessions')
      ? '如有 archived_sessions，可以再添加归档。'
      : '',
  );
}

function showRunners(codex, claude) {
  const runners = $('runners');
  runners.replaceChildren();
  if (codex) runners.append($('codex-member').querySelector('svg').cloneNode(true));
  if (claude) runners.append($('claude-member').querySelector('svg').cloneNode(true));
  runners.classList.toggle('duo', codex && claude);
}

function add(items) {
  if (!items.length)
    return notice(
      '未找到存档。请选择包含会话记录的目录，或直接选择 .jsonl 和 .jsonl.zst 文件。',
      true,
    );
  const alreadyTogether = $('party').classList.contains('together');
  const before = records.length;
  records = combine(records, items);
  update();
  if (records.length === before) notice('这批文件已选过，同名记录只保留最近修改的版本。');
  const paired = !alreadyTogether && $('party').classList.contains('together');
  play(paired ? [523, 659, 784, 1047] : [523, 659]);
}
function endRepair() {
  $('repair').hidden = true;
  $('repair-directory').onchange = null;
  $('repair-directory').value = '';
  $('proceed').onclick = null;
}
$('retry').onclick = () => $('repair-directory').click();
function requestRepair({ indices, kind, read }, signal) {
  const picker = $('repair-directory');
  $('reading-title').textContent = '还有 ' + indices.length + ' 份存档没读到';
  $('amount').textContent = '已保留 ' + fmt(read) + ' 份文件的统计';
  $('story').textContent = '文件可能有变动。请重新选择 ' + kind + ' 文件夹，只补读缺失的文件。';
  $('issues').textContent = '';
  $('repair').hidden = false;
  $('retry').focus();
  function resume(files) {
    if (signal.aborted) return;
    endRepair();
    $('story').textContent = files.size ? '正在补读…' : '正在汇总已读取的记录…';
    worker.postMessage(files);
  }
  $('proceed').onclick = () => resume(new Map());
  picker.onchange = () => {
    try {
      const fresh = new Map(selection(picker.files, true).map(({ file }) => [file.name, file]));
      const matches = new Map();
      for (const index of indices) {
        const item = records[index];
        const file = fresh.get(item.file.name);
        if (file) {
          item.file = file;
          matches.set(index, file);
        }
      }
      if (!matches.size) throw Error('这个目录中没有对应的存档，请重新选择或跳过。');
      resume(matches);
    } catch (error) {
      picker.value = '';
      $('issues').textContent = error.message;
    }
  };
}
function stop() {
  endRepair();
  job?.abort();
  job = null;
  worker?.terminate();
  worker = null;
  silence?.();
}
function reset() {
  stop();
  drop.classList.remove('over');
  $('select').hidden = false;
  $('reading').hidden = true;
  $('status').textContent = '01 / 导入存档';
  dialog.setAttribute('aria-labelledby', 'import-title');
  update();
  if (dialog.open) drop.focus({ preventScroll: true });
}
function dismiss(enter = false) {
  const result = completed;
  const complete = callback;
  completed = null;
  records = [];
  reset();
  dialog.close();
  $('adjust').onclick = null;
  callback = null;
  for (const id of ['amount', 'issues', 'story', 'reading-title']) $(id).textContent = '';
  if (result) complete(result, enter);
}
$('dismiss').onclick = () => dismiss();
dialog.oncancel = (e) => {
  e.preventDefault();
  if (!$('reading').hidden && $('enter').hidden) reset();
  else dismiss();
};
$('cancel').onclick = () => {
  reset();
  notice('已取消。可以调整文件后重新读取。');
};
drop.onclick = () => $('directory').click();
$('pick-files').onclick = () => $('files').click();
for (const id of ['directory', 'files'])
  $(id).onchange = (e) => {
    try {
      add(selection(e.target.files, id === 'directory'));
    } catch (error) {
      notice(error.message, true);
    } finally {
      e.target.value = '';
    }
  };
export function showImport({ sound, playNotes, stopNotes, complete }) {
  if (dialog.open) return;
  callback = complete;
  play = sound;
  notes = playNotes;
  silence = stopNotes;
  reset();
  dialog.showModal();
  dialog.scrollTop = 0;
  drop.focus({ preventScroll: true });
}
export function onDropFromHome(open) {
  const accepts = (e) => Array.from(e.dataTransfer?.types || []).includes('Files');
  window.addEventListener('dragover', (e) => {
    if (!accepts(e)) return;
    e.preventDefault();
    if (!dialog.open) open();
    if (dialog.open && !$('select').hidden) drop.classList.add('over');
  });
  window.addEventListener('dragleave', (e) => {
    if (!e.relatedTarget) drop.classList.remove('over');
  });
  window.addEventListener('drop', async (e) => {
    e.preventDefault();
    drop.classList.remove('over');
    if (!accepts(e)) return;
    if (!dialog.open) open();
    if (!dialog.open || $('select').hidden) return;
    const signal = begin('正在清点文件', true);
    try {
      const added = await dropFiles(
        e.dataTransfer,
        signal,
        (n) => ($('amount').textContent = '已找到 ' + fmt(n) + ' 个文件'),
      );
      if (signal.aborted) return;
      reset();
      add(added);
    } catch (error) {
      if (signal.aborted) return;
      reset();
      notice(
        error.name === 'Error'
          ? error.message
          : '无法读取目录，请改用「选择文件夹」或检查读取权限。',
        true,
      );
    }
  });
}
function begin(label, counting = false) {
  stop();
  job = new AbortController();
  $('select').hidden = true;
  $('reading').hidden = false;
  dialog.setAttribute('aria-labelledby', 'reading-title');
  if (counting) {
    const folder = $('folder').cloneNode(true);
    folder.removeAttribute('id');
    folder.classList.add('traveler');
    $('runners').classList.remove('duo');
    $('runners').replaceChildren(folder);
  } else {
    const { codex, claude } = inventory(records);
    showRunners(codex, claude);
  }
  $('reading-title').textContent = label;
  $('reading-title').focus({ preventScroll: true });
  $('status').textContent = '02 / 本机读取';
  $('adjust').hidden = true;
  $('method').hidden = true;
  $('method').open = false;
  $('cancel').hidden = false;
  $('enter').hidden = true;
  $('story').textContent = '整理存档中，请保持页面打开。';
  $('amount').textContent = '准备中…';
  $('issues').textContent = '';
  meter(0);
  dialog.scrollTop = 0;
  return job.signal;
}
function meter(percent) {
  $('reading').style.setProperty('--progress', percent + '%');
  $('meter').setAttribute('aria-valuenow', String(percent));
  $('percent').textContent = percent + '%';
}
const errors = {
  empty: '没有找到 2026 年的用户消息。请添加包含这一年记录的存档。',
  unreadable: '存档无法读取。请检查文件是否损坏、正在写入或没有读取权限，然后重新选择。',
  failed: '读取中断，请用新版桌面浏览器重试，或分批添加较少的文件。',
};
$('scan').onclick = () => {
  if (!records.length) return;
  const signal = begin('正在翻阅 ' + REPORT_YEAR + ' 年的存档');
  const fail = (code) => {
    if (!signal.aborted) {
      reset();
      notice(errors[code] || errors.failed, true);
    }
  };
  notes(departure);
  const { codex, claude } = inventory(records);
  const story = readingStories({ codex, claude });
  const step = readingScore(codex && claude, notes, performance.now());
  let highest = 0;
  try {
    worker = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' });
    worker.onerror = () => fail('failed');
    worker.onmessageerror = worker.onerror;
    worker.onmessage = async ({ data }) => {
      if (signal.aborted) return;
      if (data.error) return fail(data.error);
      if (data.repair) return requestRepair(data.repair, signal);
      if (Number.isInteger(data.reopen)) {
        const item = records[data.reopen];
        const fresh = await reopen(item.file).catch(() => null);
        if (signal.aborted) return;
        if (fresh) item.file = fresh;
        worker.postMessage(fresh);
        return;
      }
      if (data.progress) {
        const { done, files, bytes, total } = data.progress;
        const percent = Math.min(99, Math.floor((bytes * 100) / (total || 1)));
        highest = Math.max(highest, percent);
        meter(highest);
        $('amount').textContent =
          fmt(done) + ' / ' + fmt(files) + ' 份 · ' + size(bytes) + ' / ' + size(total);
        const now = performance.now();
        const line = story(data.progress, now);
        if (line) $('story').textContent = line;
        step(highest, now);
        return;
      }
      const { coverage: c, stats, sources } = data.recap;
      worker.terminate();
      worker = null;
      completed = data.recap;
      const saved = saveRecap(completed);
      // Only show companions with actual messages in the selected year at the finish.
      showRunners(sources.includes('Codex'), sources.includes('Claude Code'));
      meter(100);
      $('status').textContent = '03 / 存档就绪';
      $('reading-title').textContent = '找到了 ' + fmt(stats.days) + ' 个活跃日';
      $('amount').textContent = sources.join(' + ') + ' · 已读取 ' + fmt(c.read) + ' 份文件';
      $('story').textContent =
        fmt(stats.threads) + ' 段会话，' + fmt(stats.messages) + ' 条消息。准备好重温这一年了吗？';
      const issues = [];
      if (c.duplicates) issues.push('已合并 ' + c.duplicates + ' 份重复版本');
      if (c.invalid || c.skipped)
        issues.push(
          [c.skipped && c.skipped + ' 份文件', c.invalid && c.invalid + ' 条记录']
            .filter(Boolean)
            .join('、') + ' 未读取，统计可能不完整',
        );
      if (records.some((x) => x.kind === 'projects') && !sources.includes('Claude Code'))
        issues.push('该年未识别到 Claude Code 用户消息');
      if (records.some((x) => x.kind !== 'projects') && !sources.includes('Codex'))
        issues.push('该年未识别到 Codex 用户消息');
      if (!saved) issues.push('浏览器无法保存统计结果，关闭网页后需重新读取');
      $('issues').textContent = issues.join(' · ');
      $('issues').classList.toggle('bad', !!(c.invalid || c.skipped));
      $('cancel').hidden = true;
      $('enter').hidden = false;
      $('method').hidden = false;
      $('adjust').hidden = false;
      $('adjust').textContent = c.skipped ? '重新选择' : '调整存档';
      $('adjust').onclick = () => {
        reset();
        if (c.skipped)
          notice('文件可能在读取时发生了变化。请重新拖入原目录或再次选择文件，再开始读取。', true);
      };
      $('enter').focus();
      silence();
      notes(arrival);
    };
    worker.postMessage({ records });
  } catch {
    fail('failed');
  }
};
$('enter').onclick = () => {
  if (!completed || $('enter').hidden) return;
  play([440, 587]);
  dismiss(true);
};

export function exampleReport() {
  const year = REPORT_YEAR,
    messages = [];
  for (let d = 0; d < 365; d++) {
    if (d % 7 > 4 && d > 45) continue;
    for (let i = 0; i < 1 + ((d * 19) % 26); i++)
      messages.push({
        t: +new Date(year, 0, 1 + d, (d * 7 + i) % 24, i),
        images: i % 9 === 0 ? 1 : 0,
        thread: 'demo' + d,
        project: ['Star Garden', 'Paper Kite', 'Moonlight', 'Atlas'][d % 4],
      });
  }
  const data = {
    messages,
    commands: 12860,
    nonzero: 321,
    gitStatus: 592,
    tokens: 86240000000,
    cached: 67000000000,
    agentTokens: 15240000000,
    skipped: 0,
    invalid: 0,
  };
  const recap = report(data, +new Date(year, 11, 31, 23, 59, 59));
  return { ...recap, ...achievementReport(data, recap), example: true };
}
