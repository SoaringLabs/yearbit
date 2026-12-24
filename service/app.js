import { localizeReport } from '../web/localize-report.mjs';
import { unitLabel, t, locale, monthLabel } from '../web/i18n.mjs';
import { ambient, icon, gems, drawIcon, fitPixelText, centeredBaseline, chest, chapter } from './pixels.js';
import { mountIntro, speaker } from './intro.js';
import { openDiary } from './diary.js';
import { openHours, periodOf, hourLabel } from './hours.js';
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
      if (!res.ok) throw new Error(data.error || t('暂时无法读取年度存档。'));
      if (res.status !== 202) return data;
      if (!unmount) {
        scene.className = 'intro';
        scene.innerHTML =
          art('rooms', 0) +
          '<div class="center start"><h1 class="logo" aria-label="MY CODEX">' +
          ['MY', 'CODEX', String(data.year)].map(pixel).join('') +
          `</h1><p>${t('正在整理你的年度足迹…')}</p><button disabled class="go" aria-live="polite"></button></div><div class="tiny">&gt; SCAN</div>`;
        bar.innerHTML = `<span class="dim">${t('本机读取　/　数据不上传')}</span><button data-action="start" disabled>${t('请稍候')}</button>`;
        unmount = mountIntro(scene, bar, $('#rooms'), () => {});
      }
      scene.querySelector('.go').textContent =
        `${t('读取存档')}　` + fmt(data.done) + ' / ' + fmt(data.total);
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  } catch (error) {
    scene.className = '';
    bar.replaceChildren();
    scene.innerHTML = `<div class="center start"><p></p><button class="go">${t('重新连接')}</button></div>`;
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
// Keep one player across chapters. Load it only after sound is enabled.
let music;
function syncMusic() {
  if (!webMode) return;
  if (muted || document.hidden) {
    music?.pause();
    return;
  }
  if (!music) {
    music = new Audio('/web/sunny-workshop.mp3');
    music.loop = true;
  }
  music.volume = page === 1 && progress < dates.length ? 0.12 : 0.32;
  if (music.paused) music.play().catch((error) => {
    // A restored sound preference may need a fresh user gesture.
    if (error.name !== 'NotAllowedError' && error.name !== 'AbortError')
      console.warn('Yearbit music playback failed', error);
  });
}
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
function nav(label = t('继续'), skip = true) {
  const back = action('back', icon('back') + t('返回')),
    vol = audioControl();
  const route = [1, 2, 3, 4]
    .map((i) => '<i class="pip ' + (i < page ? 'done' : i === page ? 'on' : '') + '"></i>')
    .join('');
  const controls =
    page === 0
      ? vol + action('start', `<kbd>ENTER</kbd> ${t('开始')}`)
      : asking ? action('step', icon('skip') + label, 'dim')
      : (skip
          ? action('skip', icon('skip') + (page === 2 ? t('点亮全镇') : t('充满能量')), 'dim')
          : '') + action('step', '<i aria-hidden="true"></i>' + label, 'go');
  if (webMode && page === 5) {
    bar.innerHTML = revealed
      ? '<div class="keys">' +
        action('reset', icon('redo') + t('重玩')) +
        action('world', icon('map') + t('切换世界')) +
        action('partner', icon('star') + t('年度人格')) +
        '</div><div class="keys">' +
        action('details', t('数据详情'), 'dim') +
        action('poster', icon('save') + t('保存年度海报'), 'go') +
        '</div>'
      : '<div class="keys">' + back + vol + '</div>' + action('step', t('直接揭晓'), 'dim');
    return;
  }
  if (page === 6) {
    bar.innerHTML =
      '<div class="keys">' +
      (webMode
        ? action('back', icon('back') + t('返回全景')) + action('clear', t('清除并换存档'))
        : action('reset', icon('redo') + t('重玩')) +
          action('badge', icon('gem') + t('切换徽章'))) +
      '</div><div class="keys">' +
      action(
        'privacy',
        icon(privateMode ? 'lock' : 'open') + (privateMode ? t('显示项目名') : t('隐藏项目名')),
        'dim',
      ) +
      action('save', icon('save') + t('保存年度角色卡'), 'go') +
      '</div>';
    return;
  }
  const left =
    page === 0
      ? webMode
        ? '<div class="keys">' +
          (stats
            ? action('clear', icon('redo') + t('清除并重新导入')) +
              '<span class="dim">' +
              (example
                ? t('示例数据')
                : `${t('截至')} ` +
                  dateStamp +
                  (coverage.skipped || coverage.invalid ? ` ${t('· 部分未读取')}` : '')) +
              '</span>'
            : '<span class="dim">' +
              icon('lock') +
              ` ${t('本地解析')}</span>` +
              action('demo', t('体验示例'))) +
          '</div>'
        : `<span class="dim">${t('本机年度存档　/　截至')} ` +
          dateStamp +
          (coverage?.skipped || coverage?.invalid ? `　${t('部分记录未读取')}` : '') +
          '</span>'
      : '<div class="keys">' +
        back +
        `<span class="track" aria-label="${t('章节进度')}">` +
        route +
        '</span>' +
        vol +
        '</div>';
  bar.innerHTML = left + '<div class="keys">' + controls + '</div>';
}
let worldView, townOrder, estimates, asking, townDone, estimateDone;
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
  asking = false;
  page = n;
  fast = false;
  scene.className = ['intro', 'footprints', 'map', 'factory', 'vault', 'reveal', 'end'][n];
  scene.style.animation = 'none';
  void scene.offsetWidth;
  scene.style.animation = '';
  scene.focus({ preventScroll: true });
  [intro, time, map, workshop, vault, reveal, finish][n](immediate);
  syncMusic();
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
let originalReport,
  matches = [];
function useReport(data) {
  originalReport = data;
  data = localizeReport(data);
  if (webMode && data) data = importer.personalize(data);
  ({ hours, dates, diary, stats, projects, badges, title, cutoff, coverage } = data || {});
  townOrder = webMode && stats && importer.projectOrder(stats, projects);
  estimates = webMode && stats && importer.messageChoices(stats);
  townDone = estimateDone = false;
  example = !!data?.example;
  earned = data?.achievements;
  achievementProgress = webMode && earned ? importer.collectionCounters(data) : undefined;
  achievement = earned?.[0] ?? null;
  if (webMode) world = maxWorld = importer.worldIndex(stats?.rawTokens);
  const legacy = webMode ? importer.cast.findIndex((item) => item.title === title) : -1;
  matches = stats?.profile?.matches ?? [Math.max(0, legacy)];
  partner = webMode ? matches[0] : -1;
  if (webMode && stats && !stats.profile?.light) title = importer.cast[partner].title;
  source = !webMode ? 'Codex' : data?.sources?.length === 1 ? data.sources[0] : 'AI';
  brand = webMode ? 'Yearbit' : 'MY CODEX';
  year = webMode ? importer.REPORT_YEAR : Number(cutoff.slice(0, 4));
  if (!webMode) document.title = brand + ' ' + year + ` ${t('· 年度存档')}`;
  document.body.classList.toggle('example', example);
  $('#stage').dataset.example = t('示例数据');
  dateStamp = cutoff?.replaceAll('-', '.');
  calendarOffset = (new Date(Date.UTC(year, 0, 1)).getUTCDay() + 6) % 7;
  choice = -1;
  opened.clear();
  privateMode = webMode;
  if (!stats) return;
  [tokenNumber, tokenUnit] = tokenLabel(stats.rawTokens, stats.tokens);
  [cachedNumber, cachedUnit] = tokenLabel(stats.rawCached, stats.cached);
  if (webMode && locale !== 'zh-CN') {
    cachedNumber = stats.rawCached ? importer.tokenAmount(stats.rawCached) : '0';
    cachedUnit = '';
  }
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
const introTemplate = document.createDocumentFragment();
if (webMode) for (const node of scene.children) introTemplate.append(node.cloneNode(true));
function intro() {
  if (webMode) {
    // Reuse the server-rendered scene on first load and restore it on replay.
    if (!scene.hasAttribute('data-ssr')) scene.replaceChildren(introTemplate.cloneNode(true));
    scene.removeAttribute('data-ssr');
    scene.querySelector('.logo img').alt = document.title;
    scene.querySelector('.start p').textContent = t('这一年，你和 {0} 一起创造了什么？', source);
    const start = scene.querySelector('.start .go');
    start.disabled = false;
    start.replaceChildren(start.firstElementChild, stats ? t('重温年度存档') : t('读取年度存档'));
  } else {
    scene.innerHTML =
      art('rooms', 0) +
      '<div class="center start"><h1 class="logo" aria-label="' +
      brand +
      ' ' +
      year +
      '">' +
      [...brand.split(' '), String(year)].map(pixel).join('') +
      '</h1><p>' +
      t('这一年，你和 {0} 一起创造了什么？', source) +
      '</p>' +
      action('start', '<i aria-hidden="true"></i>' + t('读取年度存档'), 'go') +
      '</div><div class="tiny">&gt; READY</div>';
  }
  nav();
  const unmount = mountIntro(scene, bar, $('#rooms'), sound);
  const removePicker =
    webMode &&
    importer.mountHomeTools(bar, () => {
      useReport(originalReport);
      $('#import-audio').innerHTML = speaker(muted, invite);
      go(0);
      bar.querySelector('.language-trigger').focus({ preventScroll: true });
    });
  closeIntro = () => {
    if (removePicker) removePicker();
    unmount();
  };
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
    chapter(1, t('时间足迹')) +
    `<h2>${t('这一年，你有')} <em id="days">0</em> <span id="day-unit">${t('天在这里')}</span></h2></div><div id="calendar"></div><div class="center storyline" aria-live="polite"></div>`;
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
              monthLabel(m) +
              '</span>'
            : '') + '<i class="day"></i>'
        );
      })
      .join('');
  $('.storyline').innerHTML =
    `<p class="hint">${t('每格代表一天　　按住')} <kbd>SPACE</kbd> ${t('加速')}</p>`;
  nav(t('点亮全年'), false);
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
  if (stats.profile && to < dates.length) {
    const first = Math.max(dates.indexOf('1'), Math.floor(dates.length / 4));
    if (progress <= first && to > first)
      $('.storyline .hint').textContent = stats.overview.join(' · ');
  }
  progress = to;
  $('#days').textContent = dates.slice(0, to).split('1').length - 1;
  $('#day-unit').textContent = unitLabel('天在这里', Number($('#days').textContent));
  if (to === dates.length) {
    syncMusic();
    playNotes([
      [0, 784, 0.092, 0.13],
      [0.076, 988, 0.087, 0.13],
      [0.152, 1175, 0.079, 0.15],
      [0.244, 1568, 0.061, 0.31],
      [0.244, 784, 0.063, 0.37],
    ]);
    timeKey = openDiary($('#calendar'), $('.storyline'), diary, stats, playNotes, year);
    nav(stats.shortRecap ? t('出发去小镇') : t('看看一天的节奏'), false);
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
    chapter(1, t('时间足迹')) +
    '<h2>' +
    unitLabel(
      '跨过 {0} 次午夜，最忙的是{1}',
      stats.midnights,
      '<em>' + fmt(stats.midnights) + '</em>',
      periodOf(stats.peakHour),
    ) +
    '</h2></div>' +
    `<div id="hours"><div class="hour-plot" role="group" aria-label="${t('每小时发送的消息，左右键切换')}"></div>` +
    '<div class="hour-tip" aria-hidden="true"></div><div class="periods" aria-hidden="true"></div></div>' +
    '<div class="center storyline"><p aria-live="polite" aria-atomic="true">' +
    `<b class="hour-range"></b>　${t('发出了')} <b class="hour-count"></b> <span class="hour-unit">${unitLabel('条消息', hours[stats.peakHour])}</span><span class="hour-peak"> ${t('· 全天最高')}</span></p>` +
    `<p class="hint"><span>${t('悬停查看　·　点击固定　·　← → 切换')}</span><span>${t('轻点柱子查看对应时段')}</span></p></div>`;
  if (stats.profile && !stats.midnights)
    $('.timeTitle h2').textContent = t('最活跃的时段 · {0}', periodOf(stats.peakHour));
  timeKey = openHours($('#hours'), $('.storyline'), hours, stats.peakHour, () => sound([440, 587]));
  nav(t('出发去小镇'), false);
}
function map() {
  project = 0;
  scene.innerHTML =
    art('final', 2) +
    art('final', 2, 'colored') +
    '<div class="mapTitle">' +
    chapter(2, t('造物之旅')) +
    '<h2>' +
    (stats.profile ? t('年度创作足迹') : coverage ? t('消息最多的项目') : t('各月消息最多的项目')) +
    '</h2></div><div class="village">' +
    (townOrder || projects.map((_, i) => i))
      .map(i => action('house' + i, '<span>' + escapeText(projects[i][1]) + '</span>', 'house'))
      .join('') +
    '</div><div class="center mapNote" aria-live="polite"></div>';
  for (const house of scene.querySelectorAll('.house')) house.title = house.textContent;
  if (!townOrder || townDone) return visit(0);
  asking = true;
  scene.classList.add('guess-town');
  $('.colored').style.setProperty('--edge', '-10%');
  $('.mapNote').innerHTML = `<h2>${t('今年，你给哪个项目发的消息最多？')}</h2>
    <p>${t('凭直觉，选一栋建筑。')}</p>`;
  nav(t('跳过竞猜'), false);
}
function visit(i, guess = null) {
  townDone = true;
  asking = false;
  scene.classList.remove('guess-town');
  project = i;
  $('.colored').style.setProperty(
    '--edge',
    (i === projects.length - 1 ? 112 : [26, 54, 78][i]) + '%',
  );
  if (townOrder) {
    // Illuminate each stop at its shuffled position.
    $('.colored').style.maskImage = i === projects.length - 1 ? 'none' :
      townOrder.flatMap((id, slot) => id <= i
        ? [`linear-gradient(to right, transparent ${slot * 25}%, black ${slot * 25 + 4}%, black ${slot * 25 + 21}%, transparent ${slot * 25 + 25}%)`]
        : []).join(',');
  }
  scene.querySelectorAll('.house').forEach((el, slot) => {
    const k = townOrder ? townOrder[slot] : slot;
    el.classList.toggle('guessed', k === guess && k !== i);
    el.classList.toggle('selected', k === i);
    el.setAttribute('aria-pressed', String(k === i));
  });
  let [months, name, story] = projects[i];
  if (guess !== null) {
    months = guess === i ? t('猜对了！') : t('答案揭晓');
    story = t('你选了 {0}。{1}% 的消息给了年度主线。', projects[guess][1], stats.share);
  }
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
  spark(80 + (townOrder ? townOrder.indexOf(i) : i) * 160, 157, 20);
  nav(i === projects.length - 1 ? t('进入协作工坊') : t('下一站'), i < projects.length - 1);
}
function workshop() {
  power = 0;
  scene.innerHTML =
    art('rooms', 1) +
    `<button aria-label="${t('为核心充能')}" data-action="step" class="core"></button><div class="center charge" aria-live="polite"></div>`;
  if (!estimates || estimateDone) return charge(0);
  asking = true;
  $('.core').disabled = true;
  $('.factory .art').style.filter = 'brightness(0.62)';
  $('.charge').classList.add('guess-count');
  $('.charge').innerHTML = chapter(3, t('协作工坊')) +
    `<h2>${t('今年发给 AI 的消息，最接近哪个数？')}</h2><div class="cells">` +
    estimates.map((value, i) => action('guess' + i,
      '<span aria-hidden="true">' + '<i></i>'.repeat(i + 1) + '</span>' + fmt(value), 'cell')).join('') +
    '</div>';
  nav(t('跳过竞猜'), false);
}
function lastCharge() {
  return stats.shortRecap && !stats.rawTokens ? 2 : 3;
}
function charge(n, guess = null) {
  asking = false;
  estimateDone = true;
  $('.core').disabled = false;
  $('.charge').classList.remove('guess-count');
  power = n;
  const level = n === lastCharge() ? 3 : n;
  const insight = webMode && n === 2 ? importer.collaboration(stats) : null;
  const [title, sub] =
    insight ||
    [
      [t('你的 AI 搭档'), t('点击核心，启动你和 {0} 的协作工坊。', source)],
      [
        `${t('你发出了')} <em>` +
          fmt(stats.messages) +
          `</em> ${unitLabel('条消息', stats.messages)}`,
        `${t('它们分布在')} ` +
          fmt(stats.threads) +
          ` ${unitLabel('个有你发言的会话中。', stats.threads)}`,
      ],
      [
        source === 'AI'
          ? unitLabel('总共记录了 {0} 条命令', stats.commands, '<em>' + fmt(stats.commands) + '</em>')
          : unitLabel(
              '{0} 记录了 {1} 条命令',
              stats.commands,
              escapeText(source),
              '<em>' + fmt(stats.commands) + '</em>',
            ),
        (source === 'Codex'
          ? t('其中 {0} 次返回非零退出码。', fmt(stats.nonzero))
          : t('按终端工具调用统计。')) +
          t('有 {0} 条命令以 git status 开头。', fmt(stats.gitStatus)),
      ],
      [
        stats.rawTokens === 0
          ? t('这份存档没有用量记录')
          : `${t('共使用约')} <em>` +
            (webMode
              ? escapeText(importer.tokenAmount(stats.rawTokens))
              : fmt(tokenNumber) + ' ' + tokenUnit) +
            '</em> ' +
            unitLabel('Token', stats.rawTokens),
        stats.rawTokens === 0
          ? t('本次只根据可读取的消息生成报告。')
          : t(
              '其中约 {0} 是缓存输入。子代理用量占总量的 {1}%。',
              escapeText(fmt(cachedNumber) + cachedUnit),
              fmt(stats.subagentPercent),
            ),
      ],
    ][n];
  const nextLabel = [t('点亮核心'), t('看看协作方式'), t('充满能量'), t('寻找年度成就')][level];
  $('.core').setAttribute('aria-label', nextLabel);
  $('.factory .art').style.filter = 'brightness(' + [0.62, 0.76, 0.89, 1][level] + ')';
  $('.charge').innerHTML =
    chapter(3, t('协作工坊')) +
    '<h2>' +
    title +
    '</h2><p>' +
    sub +
    '</p><div class="meter">' +
    Array.from(
      { length: 21 },
      (_, i) => '<i class="' + (i < 7 * level ? 'live' : '') + '"></i>',
    ).join('') +
    '</div>';
  if (guess !== null) {
    const total = stats.messages;
    const win = importer.closest(estimates, guess, total);
    const feedback = win ? t('最接近！') : guess < total ? t('比你想的还多！') : t('比你猜的少！');
    const result = $('.charge p');
    const counter = $('.charge h2 em');
    const start = performance.now();
    result.textContent = t('你的猜测 · {0}', fmt(guess));
    const tick = now => {
      if (!counter.isConnected) return;
      const progress = motion ? Math.max(0, (now - start) / 950) : 1;
      if (progress >= 1) {
        counter.textContent = fmt(total);
        result.textContent = feedback + ' ' + t('你猜了 {0} 条，共聊了 {1} 段对话。', fmt(guess), fmt(stats.threads));
        return;
      }
      counter.textContent = fmt(Math.round(total * (1 - (1 - progress) ** 3)));
      requestAnimationFrame(tick);
    };
    tick(start);
  }
  $('.charge h2').animate([{ opacity: 0 }, { opacity: 1 }], motion ? 450 : 0);
  spark(320, 121, n * 17);
  nav(nextLabel, n < 2);
}
function vault() {
  if (webMode) importer.scenery(world, partner);
  scene.innerHTML =
    art('rooms', 2) +
    '<div class="center vaultTitle">' +
    chapter(4, t('特别的瞬间')) +
    `<h2>${t('带走一枚年度徽章')}</h2><p>${t('打开宝箱，选一个故事留在')}` +
    (webMode ? t('海报') : t('角色卡')) +
    `${t('上。')}</p></div><div class="chests"></div><div class="center award" aria-live="polite"></div>`;
  showChest();
}
function showChest() {
  const labels = [t('月光宝箱'), t('匠人宝箱'), t('指令宝箱'), t('闪电宝箱')];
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
      ? `<p class="hint">${t('点击宝箱，或按 1 – 4 选择')}</p>`
      : `<h2>${t('已佩戴')}　<em>` +
        icon(gems[choice]) +
        escapeText(badges[choice][1]) +
        '</em></h2><p>' +
        escapeText(badges[choice][2]) +
        '</p>';
  nav(choice < 0 ? t('打开月光宝箱') : webMode ? t('点亮世界') : t('揭晓角色'), false);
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
  importer.mountPartner(container, canvas, partner, matches.length > 1);
}
function refreshWorld(immediate = true) {
  worldView?.dispose();
  revealed = false;
  worldView = importer.showWorld(scene, {
    year,
    sources: originalReport.sources,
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
    chapter(5, t('年度角色'), year) +
    `<h2>${t('正在读取你的存档…')}</h2><div id="clues"></div></div>`;
  $('.art img').style.filter = 'brightness(.1) saturate(0)';
  nav(t('直接揭晓'), false);
  const clues = [
    [
      'clock',
      t('时间足迹'),
      `${t('连续活跃')} ` + stats.streak + ` ${unitLabel('天', stats.streak)}`,
    ],
    ['map', t('主力项目'), stats.topProject + ' · ' + stats.share + '%'],
    [
      'bolt',
      t('协作伙伴'),
      stats.rawTokens === 0
        ? `${t('共')} ` + fmt(stats.threads) + ` ${unitLabel('段会话', stats.threads)}`
        : `${t('子代理占 Token 总量的')} ` + fmt(stats.subagentPercent) + '%',
    ],
    [gems[choice], t('佩戴徽章'), badges[choice][1]],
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
  nav(t('查看年度角色卡'), false);
  later(() => go(6), motion ? 3500 : 2400);
}
let portraitReady;
let privateMode = false;
const cardFont = document.fonts.load('24px "Fusion Pixel"', t('年度角色卡')).catch(() => []);
function finish() {
  scene.innerHTML =
    (partner >= 0 ? '<div class="partner" hidden></div>' : '') +
    `<canvas id="result" width="1920" height="960" role="img" aria-label="${t('年度角色卡')}"></canvas>`;
  nav();
  portraitReady = showPartner();
  drawCard();
}
async function drawCard(save = false) {
  const preview = $('#result');
  if (!preview) return;
  const image = $('#final');
  const ready = portraitReady;
  await Promise.all([
    cardFont,
    document.fonts.load('42px "Fusion Pixel"', '0123456789.,KMBT万亿萬億만억').catch(() => []),
    image.decode(),
    ready,
  ]);
  if (ready !== portraitReady) return;
  if (!preview.isConnected) return;
  const canvas = save ? document.createElement('canvas') : preview;
  canvas.width = 1920;
  canvas.height = save ? 1080 : 960;
  const c = canvas.getContext('2d');
  c.scale(1.875, 1.875);
  const bg = '#080f29',
    mint = '#99ffdd',
    cream = '#fff4d6',
    dim = '#cadff7',
    gold = '#ffda83',
    shadowTone = '#43284f',
    rule = '#466895';
  const rect = (x, y, w, h, fill) => {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
  };
  const text = (str, x, y, size, col = cream, max = 510, centered = false) => {
    const fitted = fitPixelText(c, str, size, max);
    c.fillStyle = col;
    c.fillText(fitted.text, x, centered ? centeredBaseline(c, fitted.text, y) : y);
    return fitted.width;
  };
  rect(0, 0, 1024, 576, bg);
  c.imageSmoothingEnabled = false;
  const portrait = scene.querySelector('.partner canvas');
  if (portrait) {
    c.imageSmoothingEnabled = true;
    c.drawImage(portrait, 0, 0, 512, 512);
    c.imageSmoothingEnabled = false;
    const shadow = c.createLinearGradient(0, 399, 0, 512);
    shadow.addColorStop(0, '#080f2900');
    shadow.addColorStop(1, '#080f29f2');
    c.fillStyle = shadow;
    c.fillRect(0, 399, 512, 113);
    if (save) {
      c.textAlign = 'center';
      text(`${t('随行搭档  ·')}  ` + importer.cast[partner].name, 235, 482, 24, cream, 440);
      c.textAlign = 'start';
    }
  } else {
    c.drawImage(image, 0, 512, 580, 512, -52, 0, 580, 512);
  }
  const shade = c.createLinearGradient(408, 0, 512, 0);
  shade.addColorStop(0, '#080f2900');
  shade.addColorStop(0.95, bg);
  rect(408, 0, 120, 512, shade);
  const x = 510;
  const header = webMode
    ? importer.reportHeader(year, originalReport.sources, example)
    : { brand, heading: t('{0} AI 使用年报', year) };
  text(header.brand, x, 28, 16, mint, 460);
  text(header.heading, x, 55, 29, cream, 293, true);
  drawIcon(c, 'crown', 820, 46, 1.5, gold);
  text(
    webMode ? 'LV.' + (world + 1) + ' ' + importer.worlds[world].name : t('年度通关结算'),
    848,
    55,
    21,
    gold,
    152,
    true,
  );
  text(title, x, 122, 43, shadowTone, 474);
  text(title, x, 118, 43, gold, 474);
  text(
    `${t('最长连续活跃')} ` +
      stats.streak +
      ` ${unitLabel('天    ·    全年跨过', stats.streak)} ` +
      stats.midnights +
      ` ${unitLabel('次午夜', stats.midnights)}`,
    x,
    160,
    21,
    dim,
    478,
  );
  for (const y of [186, 321]) {
    for (let a = x + 12; a < 981; a += 8) rect(a, y, 4, 2, rule);
    for (const a of [x, 982]) rect(a, y - 2, 6, 6, mint);
  }
  text(String(stats.days), x, 256, 42, cream, 134);
  text(fmt(stats.messages), 655, 256, 42, cream, 164);
  if (webMode) {
    text(importer.tokenAmount(stats.rawTokens), 831, 256, 42, gold, 160);
  } else if (stats.rawTokens === 0) {
    text('—', 844, 256, 42, gold, 148);
  } else {
    const width = text(String(tokenNumber), 844, 256, 42, gold, tokenUnit ? 120 : 148);
    if (tokenUnit) text(tokenUnit, 846 + width, 256, 24, gold, 40);
  }
  text(t('活跃天数'), x, 294, 21, dim, 134);
  text(t('发送消息'), 655, 294, 21, dim, 164);
  text(t('Token 用量（约）'), webMode ? 831 : 844, 294, 20, dim, 155);
  // Give longer translations room without shifting individual rows out of alignment.
  const labels = [t('主力项目'), t('单日高峰'), t('年度徽章'), t('隐藏成就')];
  const labelWidth = Math.max(103, ...labels.map((label) => fitPixelText(c, label, 21, 152).width));
  const detailX = x + 37 + labelWidth;
  const detailWidth = x + 478 - detailX;
  function line(key, label, detail, centerY, color = mint) {
    drawIcon(c, key, x, centerY - 9, 1.5, color);
    text(label, x + 30, centerY, 21, color, labelWidth, true);
    text(detail, detailX, centerY, 21, cream, detailWidth, true);
  }
  line(
    'map',
    t('主力项目'),
    (privateMode ? t('项目 A') : stats.topProject) + ` ${t('占全部消息的')} ` + stats.share + '%',
    350,
  );
  line(
    'bolt',
    t('单日高峰'),
    stats.peakDate + `${t('发出')} ` + stats.peak + ` ${unitLabel('条消息', stats.peak)}`,
    386,
  );
  text(
    `${t('其中')} ` +
      stats.peakCount +
      ` ${t('条给了')} ` +
      (privateMode
        ? stats.topProject === stats.peakProject
          ? t('项目 A')
          : t('项目 B')
        : stats.peakProject),
    detailX,
    421,
    19,
    dim,
    detailWidth,
  );
  line(gems[choice], t('年度徽章'), badges[choice][1], achievement ? 449 : 468, badges[choice][3]);
  if (achievement)
    line(
      importer.achievements[achievement][2],
      t('隐藏成就'),
      importer.achievements[achievement][0],
      483,
      gold,
    );
  canvas.setAttribute(
    'aria-label',
    header.heading +
      ' · ' +
      header.brand +
      ' · ' +
      title +
      '，' +
      fmt(stats.days) +
      ` ${unitLabel('个活跃日，', stats.days)}` +
      fmt(stats.messages) +
      ` ${unitLabel('条消息，', stats.messages)}` +
      (webMode ? importer.tokenAmount(stats.rawTokens) : fmt(tokenNumber) + ' ' + tokenUnit) +
      ` ${t('Token。年度徽章')} ` +
      badges[choice][1] +
      (webMode ? `${t('，世界')} ` + importer.worlds[world].name : '') +
      (achievement ? `${t('，隐藏成就')} ` + importer.achievements[achievement][0] : '') +
      (portrait ? `${t('，随行搭档')} ` + importer.cast[partner].name : ''),
  );
  if (save) {
    rect(0, 512, 1024, 64, '#071222');
    rect(0, 512, 1024, 1, '#38445b');
    text(year + '.01.01 — ' + dateStamp.slice(5), 35, 551, 19, dim, 350);
    drawIcon(c, 'moon', 408, 535, 1.5, gold);
    text(
      stats.late
        ? `${t('深夜最晚记录')}  ` + stats.late
        : `${t('最高峰')} ` + hourLabel(stats.peakHour),
      441,
      551,
      19,
      gold,
      380,
    );
    text(brand + ' ' + year, 842, 551, 19, mint, 150);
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
  if (asking) return page === 2 ? visit(0) : charge(1);
  if (page === 0) stats ? go(1) : importData();
  else if (page === 1)
    progress < dates.length
      ? lightDays(dates.length)
      : rhythm || stats.shortRecap
        ? go(2)
        : clockView();
  else if (page === 2) project < projects.length - 1 ? visit(project + 1) : go(3);
  else if (page === 3) {
    power < lastCharge() ? charge(power + 1) : go(4);
  } else if (page === 4) choice < 0 ? selectBadge(0) : go(5);
  else if (page === 5) {
    if (!revealed) finishReveal();
    else if (webMode) worldView.preview();
    else go(6);
  }
}
function dispatch(id) {
  if (id === 'audio') {
    muted = !muted;
    syncMusic();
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
      return importer.choosePartner(partner, matches, stats, (index) => {
        partner = index;
        if (!stats.profile?.light) title = importer.cast[index].title;
        update([392, [523, 659, 784, 988][partner % 4]]);
      });
  }
  if (id === 'previous-partner' || id === 'next-partner') {
    partner = importer.nextPartner(partner, id === 'previous-partner' ? -1 : 1, matches);
    if (!stats.profile?.light) title = importer.cast[partner].title;
    sound([392, [523, 659, 784, 988][partner % 4]]);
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
    if (page === 3) charge(lastCharge());
  } else if (id.startsWith('house')) {
    const index = +id.slice(-1);
    if (asking) visit(0, index);
    else visit(index);
  } else if (asking && id.startsWith('guess')) charge(1, estimates[+id.slice(-1)]);
  else if (id.startsWith('box')) selectBadge(+id.slice(-1));
  else if (id === 'badge') go(4);
  else if (id === 'save') drawCard(true);
  else if (id === 'privacy') {
    privateMode = !privateMode;
    drawCard();
    nav();
  } else if (id === 'reset') {
    townDone = estimateDone = false;
    choice = -1;
    world = maxWorld;
    achievement = earned?.[0] ?? null;
    if (webMode) {
      partner = matches[0];
      if (!stats.profile?.light) title = importer.cast[partner].title;
    }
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
  if (asking && /^[1-4]$/.test(e.key) && !e.repeat) {
    scene.querySelectorAll('.house, .cell')[Number(e.key) - 1]?.click();
    return;
  }
  if (page === 4 && /^[1-4]$/.test(e.key) && !e.repeat) {
    selectBadge(Number(e.key) - 1);
    return;
  }
  if (['BUTTON', 'A'].includes(e.target.tagName) && ['Enter', ' '].includes(e.key)) return;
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
  document.addEventListener('visibilitychange', syncMusic);
  const resumeMusic = () => {
    if (music?.paused && !muted) syncMusic();
  };
  document.addEventListener('click', resumeMusic);
  document.addEventListener('keydown', resumeMusic);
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
