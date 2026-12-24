export { reportHeader } from './settlement.mjs';
export * from './personality.mjs';
import { mountLanguagePicker } from './language-menu.mjs';
import { unitLabel, t, onLanguageChange, locale } from './i18n.mjs';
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

export function mountHomeTools(bar, change) {
  const link = document.createElement('a');
  link.className = 'github';
  link.href = 'https://github.com/SoaringLabs/yearbit';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.setAttribute('aria-label', t('在 GitHub 上查看源码'));
  link.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">
    <path d="M5 0h6v1h2v1h1v1h1v2h1v6h-1v2h-1v1h-1v1h-2v1h-1v-4H9v-1h2v-1h1V9h1V6h-1V3h-1v1H5V3H4v3H3v3h1v1h1v1h2v1H6v1H5v-1H4v-1H2v1h1v1h1v1h2v2H5v-1H3v-1H2v-1H1v-2H0V5h1V3h1V2h1V1h2z"/>
  </svg>`;
  bar.querySelector('.volume').before(link);
  return mountLanguagePicker(bar, change);
}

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
onLanguageChange(() => {
  $('shortcut').textContent = windows
    ? t('将路径粘贴到资源管理器地址栏。')
    : t('在 Finder 按 ⇧ ⌘ G，或在文件管理器中前往以下路径。');
  $('locations').textContent = [
    '~/.codex/sessions',
    '~/.codex/archived_sessions',
    '~/.claude/projects',
  ]
    .map((x) => (windows ? x.replace('~', '%USERPROFILE%').replaceAll('/', '\\') : x))
    .join('\n');
  if (!navigator.platform.includes('Mac') && !windows)
    $('shortcut').textContent = t('在文件管理器中前往以下路径。');
});
function manual(open) {
  $('paths').hidden = !open;
  $('guide').hidden = open;
  $('manual').setAttribute('aria-expanded', String(open));
  $('manual').textContent = open ? t('用定位工具') : t('查看默认路径');
}
onLanguageChange(() => manual(!$('paths').hidden));
if (!trusted) {
  manual(true);
  $('manual').hidden = true;
}
$('manual').onclick = () => manual($('paths').hidden);
command.onclick = () => command.select();
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(command.value);
    $('copy').textContent = t('已复制 ✓');
    play([523, 784]);
    setTimeout(() => ($('copy').textContent = t('复制命令')), 2200);
  } catch {
    command.focus();
    command.select();
    notice(t('已选中命令，请按 ⌘ C 或 Ctrl+C 复制。'));
  }
};
onLanguageChange(() => {
  for (const el of dialog.querySelectorAll('.local'))
    el.innerHTML = icon('lock') + ` ${t('本地解析')}`;
});
function notice(text, bad = false) {
  $('notice').textContent = text;
  $('notice').classList.toggle('bad', bad);
}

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
    member.querySelector('small').textContent = active ? t('已加入') : t('可选');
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
      ` ${unitLabel('个文件', count)}</span><span>` +
      size(bytes) +
      '</span>';
    const remove = document.createElement('button');
    remove.textContent = '×';
    remove.setAttribute('aria-label', t('移除') + labels[kind]);
    remove.onclick = () => {
      records = records.filter((x) => x.kind !== kind);
      update();
      drop.focus();
    };
    row.append(remove);
    $('inventory').append(row);
  }
  $('summary').textContent = empty
    ? t('支持 Codex 和 Claude Code')
    : `${t('共')} ` +
      fmt(records.length) +
      ` ${unitLabel('个文件 ·', records.length)} ` +
      size(bytes);
  $('scan').disabled = empty;
  if (!empty) $('locator').open = false;
  $('drag-label').textContent = empty ? t('拖入存档文件夹，或点击选择') : t('继续添加存档');
  $('drag-hint').textContent = empty
    ? t('Codex 和 Claude Code 可以一起拖入，也可以分次添加')
    : both
      ? t('双伙伴同行！可以直接开始，也可以继续拖入文件夹')
      : codex
        ? t('也可拖入 Claude Code 的 projects 文件夹')
        : t('也可拖入 Codex 的 sessions 或 archived_sessions');
  notice(
    codex && !records.some((x) => x.kind === 'archived_sessions')
      ? t('如有 archived_sessions，可以再添加归档。')
      : '',
  );
}

// Each pose fits inside one 3.4s story. SVG joints use the 32-unit viewBox.
function performReaction(actor, reaction, duo) {
  const fox = actor.classList.contains('fox');
  const side = fox ? -1 : 1;
  function move(part, frames, duration = 2800, iterations = 1, delay = 0) {
    const node = part ? actor.querySelector('.' + part) : actor;
    const animation = node.animate(
      frames.map((transform) => ({ transform })),
      { duration, iterations, delay: delay + (duo && fox ? 140 : 0), easing: 'steps(16)' },
    );
    animation.id = 'reading-pose';
  }
  const tilt = (...degrees) => move('head', degrees.map((d) => `rotate(${d * side}deg)`));
  const lift = (height) => `translateY(-${height}px)`;
  // Reach beyond the wide head silhouette when waving or cheering.
  const reach = (angle) => `rotate(${angle}deg) scaleY(${Math.abs(angle) >= 60 ? 1.6 : 1})`;
  function arms(angles, duration, iterations, delay) {
    for (const sign of [1, -1]) {
      move(sign === 1 ? 'left-hand' : 'right-hand',
        angles.map((d) => reach(sign * d)), duration, iterations, delay);
    }
  }
  const idle = 'none';
  const crouch = 'scale(1.06, .82)';
  if (reaction !== 'sleep') {
    move(fox ? 'tail' : 'antenna', [idle, 'rotate(-28deg)', 'rotate(24deg)', idle], 660, 4);
  }
  switch (reaction) {
    case 'photo':
      tilt(0, -17, -17, 16, 16, 0);
      arms([0, -35, -35, -35, 0]);
      move('eyes', [idle, lift(1), 'scaleY(.1)', lift(1), idle], 700, 1, 1100);
      break;
    case 'sleep':
      move('head', [idle, 'rotate(-14deg) translateY(2px)', 'rotate(-26deg) translateY(3px)',
        'rotate(-26deg) translateY(3px)', 'rotate(-26deg) translateY(3px)', 'rotate(9deg)', idle], 3000);
      move('eyes', [idle, 'scaleY(.2)', 'scaleY(.2)', 'scaleY(.2)', 'scaleY(.2)', idle], 2550);
      move('', [idle, crouch, crouch, crouch, crouch, lift(9), idle], 3000);
      arms([0, 105, 0], 560, 1, 2100);
      break;
    case 'star':
      move('', [idle, crouch, lift(13) + ' rotate(-9deg)', lift(9), idle], 900, 3);
      arms([0, 25, 120, 100, 0], 900, 3);
      break;
    case 'terminal':
      tilt(0, 6, -5, 6, -5, 0);
      for (const [index, hand] of ['left-hand', 'right-hand'].entries()) {
        move(hand, [idle, lift(5), idle], 330, 8, index * 165);
      }
      break;
    case 'sun':
      move('', [idle, crouch, 'scaleY(1.12)', 'scaleY(1.12)', idle]);
      arms([0, 30, 130, 130, 0]);
      tilt(0, 0, -12, 12, 0);
      break;
    case 'folder':
      move('', [idle, 'translateX(-5px) rotate(-8deg)', idle, 'translateX(5px) rotate(8deg)', idle], 1250, 2);
      arms([0, 65, 0], 625, 4);
      break;
    case 'chat':
      tilt(0, -12, -12, 8, 0);
      move(fox ? 'left-hand' : 'right-hand',
        [idle, ...[110, 65, 110, 65, 110, 65, 110].map((a) => reach(-side * a)), idle]);
      break;
    case 'calendar':
      move('', [idle, lift(6), idle], 700, 4);
      move('right-hand', [idle, reach(-100), idle], 700, 4);
      break;
    case 'book':
      tilt(0, 13, -13, 13, -13, 0);
      arms([0, -45, -45, -45, 0]);
      move('eyes', [idle, 'translateX(-2px)', 'translateX(2px)', idle], 880, 3);
      break;
    case 'heart':
      tilt(0, 12, 12, 0);
      arms([0, -50, -50, 0], 1300, 2);
      move('', [idle, lift(5), idle], 1300, 2);
      break;
  }
}

function reactToStory(reaction) {
  const runners = $('runners');
  const actors = runners.querySelectorAll('.traveler');
  for (const actor of actors) {
    for (const animation of actor.getAnimations({ subtree: true })) {
      if (animation.id === 'reading-pose') animation.cancel();
    }
  }
  runners.querySelector('.discovery')?.remove();
  delete runners.dataset.reaction;
  if (!reaction) return;
  const sheet = $('reactions').content.querySelector('svg');
  const icon = sheet.cloneNode(false);
  icon.classList.add('discovery');
  icon.append(sheet.querySelector(`[data-icon="${reaction}"]`).cloneNode(true));
  runners.append(icon);
  runners.dataset.reaction = reaction;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const actor of actors) performReaction(actor, reaction, actors.length === 2);
}

function showRunners(codex, claude) {
  reactToStory();
  const runners = $('runners');
  runners.replaceChildren();
  if (codex) runners.append($('codex-member').querySelector('svg').cloneNode(true));
  if (claude) runners.append($('claude-member').querySelector('svg').cloneNode(true));
  runners.classList.toggle('duo', codex && claude);
}

function add(items) {
  if (!items.length)
    return notice(
      t('未找到存档。请选择包含会话记录的目录，或直接选择 .jsonl 和 .jsonl.zst 文件。'),
      true,
    );
  const alreadyTogether = $('party').classList.contains('together');
  const before = records.length;
  records = combine(records, items);
  update();
  if (records.length === before) notice(t('这批文件已选过，同名记录只保留最近修改的版本。'));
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
  reactToStory();
  const picker = $('repair-directory');
  $('reading-title').textContent =
    `${t('还有')} ` + indices.length + ` ${unitLabel('份存档没读到', indices.length)}`;
  $('amount').textContent = t('已保留 {0} 份文件的统计', fmt(read));
  $('story').textContent =
    `${t('文件可能有变动。请重新选择')} ` + kind + ` ${t('文件夹，只补读缺失的文件。')}`;
  $('issues').textContent = '';
  $('repair').hidden = false;
  $('retry').focus();
  function resume(files) {
    if (signal.aborted) return;
    endRepair();
    $('story').textContent = files.size ? t('正在补读…') : t('正在汇总已读取的记录…');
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
      if (!matches.size) throw Error(t('这个目录中没有对应的存档，请重新选择或跳过。'));
      resume(matches);
    } catch (error) {
      picker.value = '';
      $('issues').textContent = error.message;
    }
  };
}
function stop() {
  reactToStory();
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
  $('status').textContent = t('01 / 导入存档');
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
  // File inputs also bubble cancel when the native picker is dismissed.
  if (e.target !== dialog) return;
  e.preventDefault();
  if (!$('reading').hidden && $('enter').hidden) reset();
  else dismiss();
};
$('cancel').onclick = () => {
  reset();
  notice(t('已取消。可以调整文件后重新读取。'));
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
    const signal = begin(t('正在清点文件'), true);
    try {
      const added = await dropFiles(
        e.dataTransfer,
        signal,
        (n) =>
          ($('amount').textContent = `${t('已找到')} ` + fmt(n) + ` ${unitLabel('个文件', n)}`),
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
          : t('无法读取文件夹。请点击上方区域重新选择，或检查读取权限。'),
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
  $('status').textContent = t('02 / 本机读取');
  $('adjust').hidden = true;
  $('method').hidden = true;
  $('method').open = false;
  $('cancel').hidden = false;
  $('enter').hidden = true;
  $('story').textContent = t('整理存档中，请保持页面打开。');
  $('amount').textContent = t('准备中…');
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
let errors;
onLanguageChange(() => {
  errors = {
    empty: t('没有找到 2026 年的用户消息。请添加包含这一年记录的存档。'),
    unreadable: t('存档无法读取。请检查文件是否损坏、正在写入或没有读取权限，然后重新选择。'),
    failed: t('读取中断，请用新版桌面浏览器重试，或分批添加较少的文件。'),
  };
});
$('scan').onclick = () => {
  if (!records.length) return;
  const signal = begin(t('正在翻阅 {0} 年的存档', REPORT_YEAR));
  const fail = (code) => {
    if (!signal.aborted) {
      reset();
      notice(errors[code] || errors.failed, true);
    }
  };
  notes(departure);
  const { codex, claude } = inventory(records);
  const story = readingStories({ codex, claude }, reactToStory);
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
          fmt(done) +
          ' / ' +
          fmt(files) +
          ` ${unitLabel('份 ·', files)} ` +
          size(bytes) +
          ' / ' +
          size(total);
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
      $('status').textContent = t('03 / 存档就绪');
      $('reading-title').textContent = t('找到了 {0} 个活跃日', fmt(stats.days));
      $('amount').textContent = sources.join(' + ') + ' · ' + t('已读取 {0} 份文件', fmt(c.read));
      $('story').textContent = t(
        '翻完了 {0} 段对话。准备好重温这一年了吗？',
        fmt(stats.threads),
      );
      const issues = [];
      if (c.duplicates) issues.push(t('已合并 {0} 份重复版本', fmt(c.duplicates)));
      if (c.invalid || c.skipped) {
        const missing = [
          c.skipped && t('{0} 份文件', fmt(c.skipped)),
          c.invalid && t('{0} 条记录', fmt(c.invalid)),
        ].filter(Boolean).join(locale === 'en' || locale === 'ko' ? ', ' : '、');
        issues.push(t('未能读取{0}，统计可能不完整。', missing));
      }
      if (records.some((x) => x.kind === 'projects') && !sources.includes('Claude Code'))
        issues.push(t('该年未识别到 Claude Code 用户消息'));
      if (records.some((x) => x.kind !== 'projects') && !sources.includes('Codex'))
        issues.push(t('该年未识别到 Codex 用户消息'));
      if (!saved) issues.push(t('浏览器无法保存统计结果，关闭网页后需重新读取'));
      $('issues').textContent = issues.join(' · ');
      $('issues').classList.toggle('bad', !!(c.invalid || c.skipped));
      $('cancel').hidden = true;
      $('enter').hidden = false;
      $('method').hidden = false;
      $('adjust').hidden = false;
      $('adjust').textContent = c.skipped ? t('重新选择') : t('调整存档');
      $('adjust').onclick = () => {
        reset();
        if (c.skipped)
          notice(
            t('文件可能在读取时发生了变化。请重新拖入原目录或再次选择文件，再开始读取。'),
            true,
          );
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
    agentDays: new Set(messages.slice(0, 600).map((m) => new Date(m.t).toDateString())),
    skipped: 0,
    invalid: 0,
  };
  const recap = report(data, +new Date(year, 11, 31, 23, 59, 59));
  return { ...recap, ...achievementReport(data, recap), example: true };
}
