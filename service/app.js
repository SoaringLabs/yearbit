import { ambient, icon, gems, drawIcon, chest, chapter } from './pixels.js';
import { mountIntro, speaker } from './intro.js';
import { openDiary } from './diary.js';
import { openHours, periodOf } from './hours.js';
let closeIntro, timeKey;
const webMode = document.body.hasAttribute('data-import');
const importer = webMode ? await import('./web/import.mjs') : null;

const $ = (s) => document.querySelector(s),
  scene = $('#scene'),
  bar = $('#bar'),
  motion = !matchMedia('(prefers-reduced-motion:reduce)').matches;
function escapeText(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
async function loadYear() {
  let unmount;
  try {
    while (true) {
      const res = await fetch('/api/recap');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '暂时无法读取年度存档。');
      if (res.status !== 202) return data;
      if (!unmount) {
        scene.className = 'intro';
        scene.innerHTML =
          art('rooms', 0) +
          '<div class="center start"><h1 class="logo" aria-label="MY CODEX">' +
          ['MY', 'CODEX', String(data.year)].map(pixel).join('') +
          '</h1><p>正在整理你的年度足迹…</p><button disabled class="go" aria-live="polite"></button></div><div class="tiny">&gt; SCAN</div>';
        bar.innerHTML =
          '<span class="dim">本机读取　/　数据不上传</span><button data-action="start" disabled>请稍候</button>';
        unmount = mountIntro(scene, bar, $('#rooms'), () => {});
      }
      scene.querySelector('.go').textContent =
        '读取存档　' + fmt(data.done) + ' / ' + fmt(data.total);
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  } catch (error) {
    scene.className = '';
    bar.replaceChildren();
    scene.innerHTML = '<div class="center start"><p></p><button class="go">重新连接</button></div>';
    scene.querySelector('p').textContent = error.message;
    scene.querySelector('button').onclick = () => location.reload();
    throw error;
  } finally {
    unmount?.();
  }
}
const fmt = (n) => n.toLocaleString('en-US');
const glyph = {
  B: '11110 10001 10001 11110 10001 10001 11110',
  R: '11110 10001 10001 11110 10100 10010 10001',
  T: '11111 00100 00100 00100 00100 00100 00100',
  A: '01110 10001 10001 11111 10001 10001 10001',
  I: '11111 00100 00100 00100 00100 00100 11111',
  M: '11111 11011 10101 10101 10001 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100',
  C: '01111 10000 10000 10000 10000 10000 01111',
  O: '01110 10001 10001 10001 10001 10001 01110',
  D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111',
  X: '10001 10001 01010 00100 01010 10001 10001',
  1: '00100 01100 00100 00100 00100 00100 01110',
  3: '11110 00001 00001 01110 00001 00001 11110',
  4: '10010 10010 10010 11111 00010 00010 00010',
  5: '11111 10000 10000 11110 00001 00001 11110',
  7: '11111 00001 00010 00100 00100 00100 00100',
  8: '01110 10001 10001 01110 10001 10001 01110',
  9: '01110 10001 10001 01111 00001 00001 01110',
  2: '11110 00001 00001 01110 10000 10000 11111',
  0: '01110 10001 10011 10101 11001 10001 01110',
  6: '01110 10000 10000 11110 10001 10001 01110',
};
function pixel(word) {
  let path = '';
  [...word].forEach((letter, j) =>
    glyph[letter].split(' ').forEach((row, y) =>
      [...row].forEach((v, x) => {
        if (+v) path += 'M' + (j * 6 + x) + ' ' + y + 'h1v1h-1Z';
      }),
    ),
  );
  return (
    '<svg fill="currentColor" viewBox="0 0 ' +
    (word.length * 6 - 1) +
    ' 7"><path d="' +
    path +
    '"/></svg>'
  );
}
let rhythm = false,
  page = 0,
  timers = [],
  progress = 0,
  project = 0,
  power = 0,
  choice = -1,
  opened = new Set(),
  muted = true,
  invite = false,
  audio,
  fast = false,
  revealed = false;
const later = (fn, ms) => timers.push(setTimeout(fn, ms)),
  art = (id, n, cls = '') =>
    '<div class="art ' +
    cls +
    '" style="--strip:' +
    n +
    '"><img alt="" src="' +
    $('#' + id).src +
    '"></div>';
function sound(scale = [392, 523, 659], { volume = 0.065, decay = 0.28 } = {}) {
  if (muted || !window.AudioContext) return;
  audio ??= new AudioContext();
  audio.resume();
  scale.forEach((hz, i) => {
    const a = audio.createOscillator(),
      g = audio.createGain(),
      t = audio.currentTime + i * 0.092;
    a.type = 'triangle';
    a.frequency.value = hz;
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + decay);
    a.connect(g).connect(audio.destination);
    a.start(t);
    a.stop(t + decay + 0.01);
  });
}
function action(id, label, cls = '') {
  return '<button class="' + cls + '" data-action="' + id + '">' + label + '</button>';
}
function audioControl() {
  const prompt = invite && page === 0;
  return action('audio', speaker(muted, prompt), prompt ? 'volume invite' : 'volume');
}
function nav(label = '继续', skip = true) {
  const back = action('back', icon('back') + '返回'),
    vol = audioControl();
  const route = [1, 2, 3, 4]
    .map((i) => '<i class="pip ' + (i < page ? 'done' : i === page ? 'on' : '') + '"></i>')
    .join('');
  const controls =
    page === 0
      ? vol + action('start', '<kbd>ENTER</kbd> 开始')
      : (skip ? action('skip', icon('skip') + (page === 2 ? '点亮全镇' : '充满核心'), 'dim') : '') +
        action('step', '<i aria-hidden="true"></i>' + label, 'go');
  if (webMode && page === 5) {
    bar.innerHTML = revealed
      ? '<div class="keys">' +
        action('reset', icon('redo') + '重玩') +
        action('world', icon('map') + '切换世界') +
        action('partner', icon('star') + '更换搭档') +
        action('achievement', icon('crown') + '成就图鉴') +
        '</div><div class="keys">' +
        action('details', '数据详情', 'dim') +
        action('poster', icon('save') + '保存年度海报', 'go') +
        '</div>'
      : '<div class="keys">' + back + vol + '</div>' + action('step', '直接揭晓', 'dim');
    return;
  }
  if (page === 6) {
    bar.innerHTML =
      '<div class="keys">' +
      (webMode
        ? action('back', icon('back') + '返回全景') + action('clear', '清除并换存档')
        : action('reset', icon('redo') + '重玩') + action('badge', icon('gem') + '切换徽章')) +
      '</div><div class="keys">' +
      action(
        'privacy',
        icon(privateMode ? 'lock' : 'open') + (privateMode ? '显示项目名' : '隐藏项目名'),
        'dim',
      ) +
      action('save', icon('save') + '保存年度角色卡', 'go') +
      '</div>';
    return;
  }
  const left =
    page === 0
      ? webMode
        ? '<div class="keys">' +
          (stats
            ? action('clear', icon('redo') + '清除并重新导入') +
              '<span class="dim">' +
              (example
                ? '示例数据'
                : '截至 ' +
                  dateStamp +
                  (coverage.skipped || coverage.invalid ? ' · 部分未读取' : '')) +
              '</span>'
            : '<span class="dim">' +
              icon('lock') +
              ' 本机解析 · 文件不上传</span>' +
              action('demo', '体验示例')) +
          '</div>'
        : '<span class="dim">本机年度存档　/　截至 ' +
          dateStamp +
          (coverage?.skipped || coverage?.invalid ? '　部分记录未读取' : '') +
          '</span>'
      : '<div class="keys">' +
        back +
        '<span class="track" aria-label="章节进度">' +
        route +
        '</span>' +
        vol +
        '</div>';
  bar.innerHTML = left + '<div class="keys">' + controls + '</div>';
}
let worldView;
function go(n, immediate = false) {
  worldView?.dispose();
  worldView = undefined;
  timeKey = undefined;
  if (page === 1 || page === 5) stopNotes();
  closeIntro?.();
  closeIntro = undefined;
  timers.forEach(clearTimeout);
  timers = [];
  sparks = [];
  page = n;
  fast = false;
  scene.className = ['intro', 'footprints', 'map', 'factory', 'vault', 'reveal', 'end'][n];
  scene.style.animation = 'none';
  void scene.offsetWidth;
  scene.style.animation = '';
  scene.focus({ preventScroll: true });
  [intro, time, map, workshop, vault, reveal, finish][n](immediate);
}
let hours,
  dates,
  diary,
  stats,
  projects,
  badges,
  title,
  cutoff,
  coverage,
  year,
  dateStamp,
  tokenNumber,
  tokenUnit,
  cachedNumber,
  cachedUnit,
  calendarOffset,
  source,
  brand,
  example,
  partner = -1,
  world = 0,
  maxWorld = 0,
  earned,
  achievementProgress,
  achievement = null;
const tokenLabel = (raw, rounded) =>
  raw >= 1e11
    ? [Math.round(raw / 1e11), '千亿']
    : raw == null || raw >= 1e8
      ? [rounded, '亿']
      : raw >= 1e6
        ? [Math.round(raw / 1e6), '百万']
        : raw >= 1e4
          ? [Math.round(raw / 1e4), '万']
          : raw >= 1000
            ? [Math.round(raw / 1e3), '千']
            : [raw, ''];
function useReport(data) {
  ({ hours, dates, diary, stats, projects, badges, title, cutoff, coverage } = data || {});
  example = !!data?.example;
  earned = data?.achievements;
  achievementProgress = webMode && earned ? importer.collectionCounters(data) : undefined;
  achievement = earned?.[0] ?? null;
  if (webMode) world = maxWorld = importer.worldIndex(stats?.rawTokens);
  partner = webMode
    ? Math.max(
        0,
        importer.cast.findIndex((item) => item.title === title),
      )
    : -1;
  source = !webMode ? 'Codex' : data?.sources?.length === 1 ? data.sources[0] : 'AI';
  brand = webMode ? 'Yearbit' : 'MY CODEX';
  year = webMode ? importer.REPORT_YEAR : Number(cutoff.slice(0, 4));
  document.title = (example ? '示例 · ' : '') + brand + ' ' + year + ' · 年度存档';
  document.body.classList.toggle('example', example);
  dateStamp = cutoff?.replaceAll('-', '.');
  calendarOffset = (new Date(Date.UTC(year, 0, 1)).getUTCDay() + 6) % 7;
  choice = -1;
  opened.clear();
  privateMode = webMode;
  if (!stats) return;
  [tokenNumber, tokenUnit] = tokenLabel(stats.rawTokens, stats.tokens);
  [cachedNumber, cachedUnit] = tokenLabel(stats.rawCached, stats.cached);
}
function importData() {
  importer.showImport({
    sound,
    playNotes,
    stopNotes,
    complete(data, enter) {
      useReport(data);
      go(enter ? 1 : 0);
    },
  });
}
function intro() {
  scene.innerHTML =
    art('rooms', 0) +
    '<div class="center start"><h1 class="logo" aria-label="' +
    brand +
    ' ' +
    year +
    '">' +
    (webMode
      ? '<img src="/yearbit-2026.svg" alt="" width="704" height="72">'
      : [...brand.split(' '), String(year)].map(pixel).join('')) +
    '</h1><p>这一年，你和 ' +
    source +
    ' 一起创造了什么？</p>' +
    action(
      'start',
      '<i aria-hidden="true"></i>' + (webMode && stats ? '重温年度存档' : '读取年度存档'),
      'go',
    ) +
    '</div><div class="tiny">&gt; READY</div>';
  nav();
  closeIntro = mountIntro(scene, bar, $('#rooms'), sound);
}

const weekColumn = (day) => Math.floor((day + calendarOffset) / 7);
// Four beats per phrase. A full week earns an extra coin, then the streak climbs.
const weekNotes = [392, 494, 587, 494, 440, 587, 659, 587];
const streakNotes = [659, 784, 880, 988];
let noteBus;

function stopNotes() {
  if (!noteBus) return;
  noteBus.gain.setTargetAtTime(0, audio.currentTime, 0.005);
  const bus = noteBus;
  setTimeout(() => bus.disconnect(), 40);
  noteBus = undefined;
}

function playNotes(notes) {
  if (muted || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') audio.resume();
  if (!noteBus) {
    noteBus = audio.createGain();
    noteBus.connect(audio.destination);
  }
  const now = audio.currentTime;
  for (const [delay, hz, volume, length, bend = 1] of notes) {
    const t = now + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(hz * bend, t);
    osc.frequency.exponentialRampToValueAtTime(hz, t + 0.017);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.003);
    gain.gain.linearRampToValueAtTime(volume * 0.77, t + 0.016);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(gain).connect(noteBus);
    osc.start(t);
    osc.stop(t + length);
  }
}

function weekTick(column, day) {
  const end = column * 7 - calendarOffset;
  const active = dates.slice(Math.max(0, end - 7), end).split('1').length - 1;
  if (day >= stats.streakStart && day < stats.streakStart + stats.streak) {
    const pitch = streakNotes[Math.floor((day - stats.streakStart) / 7) % streakNotes.length];
    playNotes([
      [0, pitch, 0.094, 0.105, 0.72],
      [0.042, pitch * 1.5, 0.046, 0.081],
    ]);
    return;
  }
  if (!active) {
    playNotes([[0, column % 2 ? 247 : 294, 0.067, 0.075, 1.45]]);
    return;
  }
  const pitch = weekNotes[(column - 1) % weekNotes.length];
  const notes = [[0, pitch, 0.072 + active * 0.003, 0.095, 0.68]];
  if (active === 7) notes.push([0.044, pitch * 2, 0.05, 0.075]);
  else if (column % 4 === 1) notes.push([0, pitch / 2, 0.06, 0.116]);
  playNotes(notes);
}
function time() {
  progress = 0;
  scene.innerHTML =
    art('rooms', 2) +
    '<div class="center timeTitle">' +
    chapter(1, '时间足迹') +
    '<h2>这一年，你有 <em id="days">0</em> 天在这里</h2></div><div id="calendar"></div><div class="center storyline" aria-live="polite"></div>';
  const grid = $('#calendar');
  rhythm = false;
  grid.innerHTML =
    '<i></i>'.repeat(calendarOffset) +
    [...dates]
      .map((d, i) => {
        const date = new Date(Date.UTC(year, 0, 1 + i));
        let m = date.getUTCMonth() + 1,
          day = date.getUTCDate();

        return (
          (day === 1
            ? '<span class="month" style="left:' +
              (1 + weekColumn(i) * 1.61) +
              'cqw">' +
              m +
              '月</span>'
            : '') + '<i class="day"></i>'
        );
      })
      .join('');
  $('.storyline').innerHTML = '<p class="hint">每格代表一天　　按住 <kbd>SPACE</kbd> 加速</p>';
  nav('点亮全年', false);
  if (!motion) {
    lightDays(dates.length);
    return;
  }
  let last = performance.now(),
    lastTick = last,
    pos = 0;
  function frame(t) {
    if (page !== 1 || progress >= dates.length || !grid.isConnected) return;
    pos += Math.max(0, Math.min(100, t - last)) * (fast ? 0.34 : 0.055);
    last = t;
    const previousColumn = weekColumn(progress - 1);
    lightDays(Math.min(dates.length, Math.floor(pos)));
    const column = weekColumn(progress - 1);
    // Only tick on animated column changes. Never replay skipped weeks during fast-forward.
    if (column > previousColumn && progress < dates.length && t - lastTick >= 75) {
      weekTick(column, progress - 1);
      lastTick = t;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
function lightDays(to) {
  if (to <= progress) return;
  const squares = scene.querySelectorAll('.day');
  scene.querySelector('.cursor')?.classList.remove('cursor');
  if (to < dates.length) squares[to - 1].classList.add('cursor');
  for (let i = progress; i < to; i++)
    squares[i].classList.add(
      i >= stats.streakStart && i < stats.streakStart + stats.streak
        ? 'streak'
        : dates[i] === '1'
          ? 'active'
          : 'seen',
    );
  progress = to;
  $('#days').textContent = dates.slice(0, to).split('1').length - 1;
  if (to === dates.length) {
    playNotes([
      [0, 784, 0.092, 0.13],
      [0.076, 988, 0.087, 0.13],
      [0.152, 1175, 0.079, 0.15],
      [0.244, 1568, 0.061, 0.31],
      [0.244, 784, 0.063, 0.37],
    ]);
    timeKey = openDiary($('#calendar'), $('.storyline'), diary, stats, playNotes, year);
    nav('看看一天的节奏', false);
  }
}
function clockView() {
  timeKey = undefined;
  stopNotes();
  rhythm = true;
  scene.classList.add('rhythm');
  scene.innerHTML =
    art('rooms', 2) +
    '<div class="center timeTitle">' +
    chapter(1, '时间足迹') +
    '<h2>跨过 <em>' +
    fmt(stats.midnights) +
    ' 次</em> 午夜，最忙的是' +
    periodOf(stats.peakHour) +
    '</h2></div>' +
    '<div id="hours"><div class="hour-plot" role="group" aria-label="每小时发送的消息，左右键切换"></div>' +
    '<div class="hour-tip" aria-hidden="true"></div><div class="periods" aria-hidden="true"></div></div>' +
    '<div class="center storyline"><p aria-live="polite" aria-atomic="true">' +
    '<b class="hour-range"></b>　发出了 <b class="hour-count"></b> 条消息<span class="hour-peak"> · 全天最高</span></p>' +
    '<p class="hint"><span>悬停查看　·　点击固定　·　← → 切换</span><span>轻点柱子查看对应时段</span></p></div>';
  timeKey = openHours($('#hours'), $('.storyline'), hours, stats.peakHour, () => sound([440, 587]));
  nav('出发去小镇', false);
}
function map() {
  project = 0;
  scene.innerHTML =
    art('final', 2) +
    art('final', 2, 'colored') +
    '<div class="mapTitle">' +
    chapter(2, '造物之旅') +
    '<h2>' +
    (coverage ? '消息最多的项目' : '各月消息最多的项目') +
    '</h2></div><div class="village">' +
    projects
      .map((p, i) => action('house' + i, '<span>' + escapeText(p[1]) + '</span>', 'house'))
      .join('') +
    '</div><div class="center mapNote" aria-live="polite"></div>';
  visit(0);
}
function visit(i) {
  project = i;
  $('.colored').style.setProperty(
    '--edge',
    (i === projects.length - 1 ? 112 : [26, 54, 78][i]) + '%',
  );
  scene.querySelectorAll('.house').forEach((el, k) => {
    el.classList.toggle('selected', k === i);
    el.setAttribute('aria-pressed', String(k === i));
  });
  let [months, name, story] = projects[i];
  $('.mapNote').innerHTML =
    '<h2><em>' +
    escapeText(months) +
    '</em>　' +
    escapeText(name) +
    '</h2><p>' +
    escapeText(story) +
    '</p>';
  $('.mapNote').animate(
    [{ opacity: 0.1, transform: 'translateY(6px)' }, { opacity: 1 }],
    motion ? 450 : 0,
  );
  spark(80 + i * 160, 157, 20);
  nav(i === projects.length - 1 ? '进入协作车间' : '下一站', i < projects.length - 1);
}
function workshop() {
  power = 0;
  scene.innerHTML =
    art('rooms', 1) +
    '<button aria-label="为核心充能" data-action="step" class="core"></button><div class="center charge" aria-live="polite"></div>';
  charge(0);
}
function charge(n) {
  power = n;
  const [title, sub] = [
    ['你的 AI 搭档', '点击核心，启动你和 ' + source + ' 的协作车间。'],
    [
      '你发出了 <em>' + fmt(stats.messages) + '</em> 条消息',
      '它们分布在 ' + fmt(stats.threads) + ' 个有你发言的会话中。',
    ],
    [
      (source === 'AI' ? '总共记录了 ' : source + ' 记录了 ') +
        '<em>' +
        fmt(stats.commands) +
        '</em> 条命令',
      (source === 'Codex'
        ? '其中 ' + fmt(stats.nonzero) + ' 次返回非零退出码。'
        : '按终端工具调用统计。') +
        '以 git status 开头的有 ' +
        fmt(stats.gitStatus) +
        ' 次。',
    ],
    [
      stats.rawTokens === 0
        ? '这份存档没有用量记录'
        : '共使用约 <em>' +
          (webMode
            ? escapeText(importer.tokenAmount(stats.rawTokens))
            : fmt(tokenNumber) + ' ' + tokenUnit) +
          '</em> Token',
      stats.rawTokens === 0
        ? '本次只根据可读取的消息生成报告。'
        : '其中约 ' +
          fmt(cachedNumber) +
          ' ' +
          cachedUnit +
          '是缓存输入。子代理用量占总量的 ' +
          fmt(stats.subagentPercent) +
          '%。',
    ],
  ][n];
  $('.core').setAttribute(
    'aria-label',
    ['点亮核心', '启动命令台', '唤醒子代理', '寻找年度成就'][n],
  );
  $('.factory .art').style.filter = 'brightness(' + [0.62, 0.76, 0.89, 1][n] + ')';
  $('.charge').innerHTML =
    chapter(3, '协作车间') +
    '<h2>' +
    title +
    '</h2><p>' +
    sub +
    '</p><div class="meter">' +
    Array.from({ length: 21 }, (_, i) => '<i class="' + (i < 7 * n ? 'live' : '') + '"></i>').join(
      '',
    ) +
    '</div>';
  $('.charge h2').animate([{ opacity: 0 }, { opacity: 1 }], motion ? 450 : 0);
  spark(320, 121, n * 17);
  nav(['点亮核心', '启动命令台', '唤醒子代理', '寻找年度成就'][n], n < 3);
}
function vault() {
  if (webMode) importer.scenery(world);
  scene.innerHTML =
    art('rooms', 2) +
    '<div class="center vaultTitle">' +
    chapter(4, '特别的瞬间') +
    '<h2>带走一枚年度徽章</h2><p>打开宝箱，选一个故事留在' +
    (webMode ? '海报' : '角色卡') +
    '上。</p></div><div class="chests"></div><div class="center award" aria-live="polite"></div>';
  showChest();
}
function showChest() {
  const labels = ['月光宝箱', '匠人宝箱', '指令宝箱', '闪电宝箱'];
  const containers = $('.chests');
  $('.vaultTitle p').hidden = choice >= 0;
  if (!containers.children.length) {
    containers.innerHTML = badges.map((b, i) => action('box' + i, '', 'chest')).join('');
  }
  [...containers.children].forEach((el, i) => {
    const open = opened.has(i);
    el.style.setProperty('--jewel', badges[i][3]);
    el.classList.toggle('selected', choice === i);
    el.setAttribute('aria-pressed', String(choice === i));
    if (el.dataset.open === String(open)) return;
    el.dataset.open = open;
    el.innerHTML =
      '<span class="treasure">' +
      chest(i, open) +
      (open ? icon(gems[i]) : '') +
      '</span><span class="nameplate">' +
      escapeText(open ? badges[i][1] : labels[i]) +
      '</span>';
  });
  $('.award').innerHTML =
    choice < 0
      ? '<p class="hint">点击宝箱，或按 1 – 4 选择</p>'
      : '<h2>已佩戴　<em>' +
        icon(gems[choice]) +
        escapeText(badges[choice][1]) +
        '</em></h2><p>' +
        escapeText(badges[choice][2]) +
        '</p>';
  nav(choice < 0 ? '打开月光宝箱' : webMode ? '点亮世界' : '揭晓角色', false);
}
function selectBadge(n) {
  choice = n;
  opened.add(n);
  showChest();
  sound([523, 659, 784]);
  spark(122 + 132 * n, 171, 38, badges[n][3]);
}
async function showPartner() {
  const container = scene.querySelector('.partner');
  if (!container) return;
  const role = partner,
    location = world,
    badge = choice;
  const canvas = await importer.worldPortrait(location, role, choice, badges[choice][3]);
  if (
    !canvas ||
    !container.isConnected ||
    role !== partner ||
    location !== world ||
    badge !== choice
  )
    return;
  importer.mountPartner(container, canvas, partner, true);
}
function refreshWorld(immediate = true) {
  worldView?.dispose();
  revealed = false;
  worldView = importer.showWorld(scene, {
    year,
    example,
    world,
    partner,
    title,
    badge: badges[choice],
    peakImages: Math.max(...diary.map((day) => day?.images ?? 0)),
    choice,
    earned,
    achievementProgress,
    achievement,
    stats,
  });
  nav();
  if (immediate || !motion) finishReveal(immediate);
  else {
    playNotes([
      [0, 196, 0.04, 0.7],
      [0.38, 294, 0.04, 0.7],
      [0.76, 392, 0.04, 0.9],
    ]);
    later(() => finishReveal(), 2600);
  }
}
function reveal(immediate) {
  if (choice < 0) choice = 0;
  revealed = false;
  if (webMode) return refreshWorld(immediate);
  scene.innerHTML =
    art('final', 0) +
    '<div class="revealText">' +
    chapter(5, '年度角色', year) +
    '<h2>正在读取你的存档…</h2><div id="clues"></div></div>';
  $('.art img').style.filter = 'brightness(.1) saturate(0)';
  nav('直接揭晓', false);
  const clues = [
    ['clock', '时间足迹', '连续活跃 ' + stats.streak + ' 天'],
    ['map', '主力项目', stats.topProject + ' · ' + stats.share + '%'],
    [
      'bolt',
      '协作伙伴',
      stats.rawTokens === 0
        ? '共 ' + fmt(stats.threads) + ' 段会话'
        : '子代理占 Token 总量的 ' + fmt(stats.subagentPercent) + '%',
    ],
    [gems[choice], '佩戴徽章', badges[choice][1]],
  ];
  $('#clues').innerHTML = clues
    .map(
      ([symbol, label, detail]) =>
        '<p class="evidence">' +
        icon(symbol) +
        '<span>' +
        label +
        '</span><b>' +
        escapeText(detail) +
        '</b></p>',
    )
    .join('');
  if (!motion) {
    finishReveal();
    return;
  }
  scene.querySelectorAll('.evidence').forEach((row, i) =>
    later(
      () => {
        if (revealed) return;
        row.classList.add('ready');
        sound([330 + i * 98]);
      },
      300 + i * 770,
    ),
  );
  later(finishReveal, 3650);
}
async function finishReveal(immediate = false) {
  if (revealed) return;
  if (webMode) {
    const view = worldView;
    await view.ready;
    if (view !== worldView || revealed || !view.reveal(motion && !immediate)) return;
    revealed = true;
    stopNotes();
    nav();
    if (immediate) {
      scene.classList.add('instant');
      return;
    }
    spark(175, 64, 32);
    spark(465, 64, 32);
    playNotes([
      [0, 262, 0.05, 1],
      [0.12, 392, 0.05, 0.8],
      [0.24, 523, 0.05, 0.8],
      [0.36, 659, 0.04, 0.9],
      [0.52, 784, 0.05, 1.1],
      [0.76, 1046, 0.035, 0.9],
    ]);
    return;
  }
  revealed = true;
  scene.classList.add('revealed');
  $('.art img').style.filter = 'none';
  $('.revealText h2').innerHTML = '<em>' + escapeText(title) + '</em>';
  spark(510, 60, 75);
  sound([392, 523, 659, 784, 1046]);
  nav('查看年度角色卡', false);
  later(() => go(6), motion ? 3500 : 2400);
}
let portraitReady;
let privateMode = false;
const cardFont = document.fonts.load('24px "Fusion Pixel"', '年度角色卡').catch(() => []);
function finish() {
  scene.innerHTML =
    (partner >= 0 ? '<div class="partner" hidden></div>' : '') +
    '<canvas id="result" width="1920" height="960" role="img" aria-label="年度角色卡"></canvas>';
  nav();
  portraitReady = showPartner();
  drawCard();
}
async function drawCard(save = false) {
  const preview = $('#result');
  if (!preview) return;
  const image = $('#final');
  const ready = portraitReady;
  await Promise.all([cardFont, image.decode(), ready]);
  if (ready !== portraitReady) return;
  if (!preview.isConnected) return;
  const canvas = save ? document.createElement('canvas') : preview;
  canvas.width = 1920;
  canvas.height = save ? 1080 : 960;
  const c = canvas.getContext('2d');
  c.scale(1.875, 1.875);
  const mint = '#8df7d5',
    cream = '#fff9e2',
    dim = '#c4d8dc',
    gold = '#ffda7a';
  const rect = (x, y, w, h, fill) => {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
  };
  const text = (str, x, y, size, col = cream, max = 510) => {
    c.font = size + 'px "Fusion Pixel", monospace';
    c.fillStyle = col;
    c.fillText(str, x, y, max);
  };
  function number(str, x, y, maxWidth = 160) {
    const font = [
      '6999996',
      '4c4444e',
      'e11e88f',
      'e11611e',
      '999f111',
      'f88e11e',
      '688e996',
      'f112244',
      '6996996',
      '6997116',
    ];
    c.save();
    c.translate(x, 0);
    x = 0;
    const width = str.length * 30 - (str.match(/[.,]/g)?.length || 0) * 12;
    c.scale(Math.min(1, maxWidth / width), 1);
    for (const digit of str) {
      const lines = font[digit] || (digit === '.' ? '0000033' : '0000032'),
        w = digit === ',' || digit === '.' ? 2 : 4;
      [...lines].forEach((l, row) => {
        for (let p = 0; p < w; p++)
          if (parseInt(l, 16) & (1 << (w - 1 - p))) rect(x + 6 * p, y + 6 * row, 6, 6, gold);
      });
      x += 6 * (w + 1);
    }
    c.restore();
    return Math.min(width, maxWidth);
  }
  rect(0, 0, 1024, 576, '#02212b');
  c.imageSmoothingEnabled = false;
  const portrait = scene.querySelector('.partner canvas');
  if (portrait) {
    c.imageSmoothingEnabled = true;
    c.drawImage(portrait, 0, 0, 512, 512);
    c.imageSmoothingEnabled = false;
    const shadow = c.createLinearGradient(0, 399, 0, 512);
    shadow.addColorStop(0, '#04112a00');
    shadow.addColorStop(1, '#04112af5');
    c.fillStyle = shadow;
    c.fillRect(0, 399, 512, 113);
    if (save) {
      c.textAlign = 'center';
      text('随行搭档  ·  ' + importer.cast[partner].name, 235, 482, 24, cream);
      c.textAlign = 'start';
    }
  } else {
    c.drawImage(image, 0, 512, 580, 512, -52, 0, 580, 512);
  }
  const shade = c.createLinearGradient(408, 0, 512, 0);
  shade.addColorStop(0, '#02212b00');
  shade.addColorStop(0.95, '#02212b');
  rect(408, 0, 120, 512, shade);
  const x = 510;
  text(
    (example ? '示例  /  ' : '') +
      (webMode ? brand.toUpperCase() + (example ? '' : '  /  ' + source.toUpperCase()) : brand) +
      '  /  ' +
      year,
    x,
    50,
    21,
    mint,
    285,
  );
  drawIcon(c, 'crown', 820, 32, 1.5, gold);
  text(
    webMode ? 'LV.' + (world + 1) + ' ' + importer.worlds[world].name : '年度通关结算',
    848,
    50,
    21,
    gold,
    158,
  );
  text(title, x, 121, 54, '#1d5153');
  text(title, x, 117, 54, cream);
  text(
    '最长连续活跃 ' + stats.streak + ' 天    ·    全年跨过 ' + stats.midnights + ' 次午夜',
    x,
    160,
    21,
    dim,
  );
  for (const y of [186, 321]) {
    for (let a = x + 12; a < 981; a += 8) rect(a, y, 4, 2, '#48747c');
    for (const a of [x, 982]) rect(a, y - 2, 6, 6, mint);
  }
  number(String(stats.days), x, 215);
  number(fmt(stats.messages), 655, 215);
  if (webMode) {
    const amount = importer.tokenAmount(stats.rawTokens);
    const digits = amount.match(/^([0-9.,]+)([万亿]?)$/);
    if (digits) {
      const width = number(digits[1], 831, 215, digits[2] ? 132 : 158);
      text(digits[2], 832 + width, 256, 24, gold);
    } else text(amount, 831, 255, 40, gold, 158);
  } else if (stats.rawTokens === 0) text('—', 844, 251, 42, gold);
  else number(String(tokenNumber), 844, 215);
  if (!webMode) text(tokenUnit, 844 + String(tokenNumber).length * 30, 256, 24, gold);
  text('活跃天数', x, 294, 21, dim);
  text('发送消息', 655, 294, 21, dim);
  text('Token 用量（约）', webMode ? 831 : 844, 294, 20, dim, 155);
  function line(key, label, detail, y, color = mint) {
    drawIcon(c, key, x, y - 16, 1.5, color);
    text(label, x + 30, y, 21, color);
    text(detail, x + 140, y, 21, cream, 336);
  }
  line(
    'map',
    '主力项目',
    (privateMode ? '项目 A' : stats.topProject) + ' 占全部消息的 ' + stats.share + '%',
    357,
  );
  line('bolt', '单日高峰', stats.peakDate + '发出 ' + stats.peak + ' 条消息', 393);
  text(
    '其中 ' +
      stats.peakCount +
      ' 条给了 ' +
      (privateMode
        ? stats.topProject === stats.peakProject
          ? '项目 A'
          : '项目 B'
        : stats.peakProject),
    x + 140,
    421,
    19,
    dim,
  );
  line(gems[choice], '年度徽章', badges[choice][1], achievement ? 456 : 475, badges[choice][3]);
  if (achievement)
    line(
      importer.achievements[achievement][2],
      '隐藏成就',
      importer.achievements[achievement][0],
      490,
      gold,
    );
  canvas.setAttribute(
    'aria-label',
    title +
      '，' +
      fmt(stats.days) +
      ' 个活跃日，' +
      fmt(stats.messages) +
      ' 条消息，' +
      (webMode ? importer.tokenAmount(stats.rawTokens) : fmt(tokenNumber) + ' ' + tokenUnit) +
      ' Token。年度徽章 ' +
      badges[choice][1] +
      (webMode ? '，世界 ' + importer.worlds[world].name : '') +
      (achievement ? '，隐藏成就 ' + importer.achievements[achievement][0] : '') +
      (portrait ? '，随行搭档 ' + importer.cast[partner].name : ''),
  );
  if (save) {
    rect(0, 512, 1024, 64, '#071222');
    rect(0, 512, 1024, 1, '#38445b');
    text(year + '.01.01 — ' + dateStamp.slice(5), 35, 551, 19, dim);
    drawIcon(c, 'moon', 408, 535, 1.5, gold);
    text(
      stats.late ? '深夜最晚记录  ' + stats.late : '最高峰  ' + stats.peakHour + ' 点',
      441,
      551,
      19,
      gold,
    );
    text(brand + ' ' + year, 842, 551, 19, mint);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download =
        (example ? 'Demo-' : '') + (webMode ? 'Yearbit-' : 'My-Codex-') + year + '.png';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    }, 'image/png');
  }
}
function next() {
  if (page === 0) stats ? go(1) : importData();
  else if (page === 1)
    progress < dates.length ? lightDays(dates.length) : rhythm ? go(2) : clockView();
  else if (page === 2) project < projects.length - 1 ? visit(project + 1) : go(3);
  else if (page === 3) power < 3 ? charge(power + 1) : go(4);
  else if (page === 4) choice < 0 ? selectBadge(0) : go(5);
  else if (page === 5) {
    if (!revealed) finishReveal();
    else if (webMode) worldView.preview();
    else go(6);
  }
}
function dispatch(id) {
  if (id === 'audio') {
    muted = !muted;
    invite = false;
    if (muted) stopNotes();
    if (webMode) {
      try {
        localStorage.setItem('yearbit.sound', muted ? 'off' : 'on');
      } catch {
        // Continue with the in-memory choice.
      }
    }
    for (const button of document.querySelectorAll('[data-action=audio]')) {
      button.classList.remove('invite');
      button.innerHTML = speaker(muted);
    }
    if (!muted)
      playNotes([
        [0, 392, 0.05, 0.32],
        [0.11, 494, 0.05, 0.32],
        [0.22, 784, 0.06, 0.48],
      ]);
    return;
  }
  if (webMode && page === 5) {
    const update = (notes) => {
      sound(notes);
      refreshWorld();
    };
    if (id === 'poster') return worldView.preview();
    if (id === 'retry-world') return refreshWorld();
    if (id === 'details') return go(6);
    if (id === 'badge')
      return importer.chooseBadge(badges, choice, (index) => {
        choice = index;
        opened.add(index);
        update([523, 659, 784]);
      });
    if (id === 'world')
      return importer.chooseWorld(maxWorld, world, (index) => {
        if (index === world) return;
        world = index;
        update([392, 523, 784]);
      });
    if (id === 'achievement')
      return importer.chooseAchievement(
        { earned, achievementProgress, stats, achievement },
        (key) => {
          achievement = key;
          update([523, 659, 784]);
        },
      );
    if (id === 'partner')
      return importer.choosePartner(partner, (index) => {
        partner = index;
        update([392, [523, 659, 784, 988][partner]]);
      });
  }
  if (id === 'previous-partner' || id === 'next-partner') {
    partner = importer.nextPartner(partner, id === 'previous-partner' ? -1 : 1);
    sound([392, [523, 659, 784, 988][partner]]);
    portraitReady = showPartner();
    drawCard();
    spark(144, 255, 16, badges[choice][3]);
    return;
  }
  if (!id.startsWith('box')) sound([440, 587]);
  if (id === 'step' || id === 'start') next();
  else if (id === 'demo') {
    useReport(importer.exampleReport());
    go(1);
  } else if (id === 'clear') {
    importer.clearRecap();
    useReport(null);
    go(0);
    importData();
  } else if (id === 'back') {
    if (webMode && page === 6) return go(5, true);
    if (page === 1 && rhythm) {
      go(1);
      lightDays(dates.length);
    } else go(Math.max(0, page - 1));
  } else if (id === 'skip') {
    if (page === 1) lightDays(dates.length);
    if (page === 2) visit(projects.length - 1);
    if (page === 3) charge(3);
  } else if (id.startsWith('house')) visit(+id.slice(-1));
  else if (id.startsWith('box')) selectBadge(+id.slice(-1));
  else if (id === 'badge') go(4);
  else if (id === 'save') drawCard(true);
  else if (id === 'privacy') {
    privateMode = !privateMode;
    drawCard();
    nav();
  } else if (id === 'reset') {
    choice = -1;
    world = maxWorld;
    achievement = earned?.[0] ?? null;
    if (webMode)
      partner = Math.max(
        0,
        importer.cast.findIndex((item) => item.title === title),
      );
    privateMode = webMode;
    opened.clear();
    go(0);
  }
}
$('#game').addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (btn) {
    if (btn.dataset.action) dispatch(btn.dataset.action);
    if (document.activeElement === btn) btn.blur();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
  if (page === 4 && /^[1-4]$/.test(e.key) && !e.repeat) {
    selectBadge(Number(e.key) - 1);
    return;
  }
  if (e.target.tagName === 'BUTTON' && ['Enter', ' '].includes(e.key)) return;
  if (timeKey && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Escape'].includes(e.key)) {
    if (e.repeat || timeKey(e.key)) {
      e.preventDefault();
      return;
    }
  }
  if (['Enter', ' ', 'ArrowRight', 'ArrowLeft', 'Escape'].includes(e.key)) e.preventDefault();
  else return;
  if (e.repeat) return;
  if (e.key === ' ' && page === 1 && progress < dates.length) {
    fast = true;
    return;
  }
  if (
    page === 6 &&
    scene.querySelector('.partner canvas') &&
    ['ArrowLeft', 'ArrowRight'].includes(e.key)
  ) {
    dispatch(e.key === 'ArrowLeft' ? 'previous-partner' : 'next-partner');
    return;
  }
  if (e.key === 'ArrowLeft' || e.key === 'Escape') {
    if (page === 6) webMode ? go(5, true) : go(4);
    else if (page === 2 && project > 0) visit(project - 1);
    else if (page > 0) dispatch('back');
    return;
  }
  if (page !== 6) dispatch('step');
});
document.addEventListener('keyup', (e) => {
  if (e.key === ' ') fast = false;
});
window.addEventListener('blur', () => (fast = false));
const fx = $('#fx').getContext('2d');
let sparks = [];
function spark(x, y, n, color) {
  if (!motion) return;
  for (let i = 0; i < n; i++) {
    let angle = Math.random() * 6.28,
      speed = 0.5 + Math.random() * 2.6;
    sparks.push({
      x,
      y,
      color,
      vx: Math.sin(angle) * speed,
      vy: Math.cos(angle) * speed - 1.4,
      age: 0,
    });
  }
}
let lastPaint = 0;
function paint(t) {
  const dt = Math.min(2.5, (t - lastPaint) * 0.06);
  lastPaint = t;
  fx.clearRect(0, 0, 640, 320);
  if (page !== 0 && !(page === 6 && partner >= 0))
    ambient(fx, t, { page, project, power, choice, opened });
  if (page === 5 && revealed && Math.random() < 0.023 * dt)
    spark(435 + Math.random() * 180, 20 + Math.random() * 72, 28);
  for (const s of sparks) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 0.069 * dt;
    s.age += dt;
    fx.globalAlpha = Math.max(0, 1 - s.age / 54);
    fx.fillStyle = s.vx > 0 ? '#fff09f' : s.color || '#8bfed7';
    fx.fillRect(s.x | 0, s.y | 0, 2, 2);
  }
  sparks = sparks.filter((s) => s.age < 54);
  fx.globalAlpha = 1;
  requestAnimationFrame(paint);
}
if (window.self !== window.top) document.body.classList.add('embed');
if (webMode) {
  let preference;
  try {
    preference = localStorage.getItem('yearbit.sound');
  } catch {
    // Storage is optional.
  }
  muted = preference !== 'on';
  invite = !preference;
  const toggle = $('#import-audio');
  toggle.innerHTML = speaker(muted, invite);
  toggle.classList.toggle('invite', invite);
  toggle.onclick = () => dispatch('audio');
  useReport(importer.restoreRecap(performance.getEntriesByType('navigation')[0]?.type));
} else useReport(await loadYear());
go(0);
if (webMode)
  importer.onDropFromHome(() => {
    if (page === 0 && !stats) importData();
  });
if (motion) requestAnimationFrame(paint);
