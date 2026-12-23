import { unitLabel, t, dateLabel, locale } from '../web/i18n.mjs';
import { icon } from './pixels.js';

export function openDiary(grid, panel, entries, stats, play, year) {
  const active = [];
  const stars = [];
  const buttons = new Map();
  const dates = new Map();
  let selected = null;
  let preview = null;

  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', t('开发日记，左右键翻看活跃日，上下键跳到星标'));
  grid.querySelectorAll('.day').forEach((cell, index) => {
    const entry = entries[index];
    if (!entry) return;
    const date = new Date(Date.UTC(year, 0, 1 + index));
    const label = dateLabel(date.getUTCMonth() + 1, date.getUTCDate());
    dates.set(index, label);
    active.push(index);
    const button = document.createElement('button');
    button.className = cell.className;
    button.dataset.day = index;
    button.tabIndex = active.length === 1 ? 0 : -1;
    button.setAttribute(
      'aria-label',
      [label, entry.star, entry.project, entry.count + ` ${unitLabel('条消息', entry.count)}`]
        .filter(Boolean)
        .join(locale === 'en' || locale === 'ko' ? ', ' : '，'),
    );
    button.setAttribute('aria-pressed', 'false');
    if (entry.star) {
      stars.push(index);
      button.innerHTML = icon('star');
      button.style.setProperty('--phase', -(stars.length % 7) * 0.47 + 's');
    }
    buttons.set(index, button);
    cell.replaceWith(button);
  });

  panel.classList.add('journal');
  panel.removeAttribute('aria-live');
  panel.innerHTML = `
    <div class="overview">
      <p><b></b></p>
      <p></p>
      <div class="hint legend"><i></i> ${t('活跃日')}　<i></i> ${t('最长连续记录')}　<span>${icon('star')} ${t('星标日')}</span></div>
    </div>
    <div class="leaf" hidden>
      <button class="earlier" aria-label="${t('上一个活跃日')}">${icon('back')}</button>
      <div class="entry" aria-live="polite" aria-atomic="true">
        <div class="dateline"><b></b><span></span><em>${icon('star')} <span></span></em></div>
        <div class="memory"></div>
        <div class="details"></div>
      </div>
      <button class="later" aria-label="${t('下一个活跃日')}">${icon('back')}</button>
    </div>
    <div class="diary-tools">
      <button class="browse">${icon('map')} ${t('点击亮格翻看日记')}</button>
      <span class="turn-hint" hidden>← → ${t('翻页')}</span>
      <button class="jump">${icon('star')} ${t('跳到星标')}</button>
      <button class="close" hidden>${t('收起日记')} <kbd>ESC</kbd></button>
    </div>`;
  const find = (selector) => panel.querySelector(selector);
  const overview = find('.overview');
  const [summary, streak] = overview.querySelectorAll('p');
  summary.firstElementChild.textContent = stats.overview[0];
  summary.append((locale === 'en' || locale === 'ko' ? ', ' : '，') + stats.overview[1]);
  const duration = document.createElement('b');
  duration.textContent = stats.streak + ` ${unitLabel('天', stats.streak)}`;
  streak.append(
    `${t('从')} ` + stats.streakDate + ` ${t('起，你连续活跃了')} `,
    duration,
    locale === 'en' || locale === 'ko' ? '.' : '。',
  );
  if (stats.moment) streak.textContent = stats.moment;
  const leaf = find('.leaf');
  const browse = find('.browse');
  const close = find('.close');
  const jump = find('.jump');
  let shown = null;
  let tabStop = active[0];

  function show(index) {
    if (shown === index) return;
    buttons.get(shown)?.classList.remove('reading');
    shown = index;
    overview.hidden = index !== null;
    leaf.hidden = index === null;
    if (index === null) return;
    buttons.get(index).classList.add('reading');
    const { project, star, count, threads, images, first, last, note } = entries[index];
    find('.dateline b').textContent = dates.get(index);
    find('.dateline > span').textContent = project || '';
    find('.dateline em').hidden = !star;
    find('.dateline em span').textContent = star || '';
    find('.memory').textContent =
      note ||
      (count === 1
        ? t('这天只在 {0} 发来一条消息。', first)
        : t('第一条消息发在 {0}，最后一条在 {1}。', first, last));
    const facts = [
      count + ` ${unitLabel('条消息', count)}`,
      threads + ` ${unitLabel('个会话', threads)}`,
    ];
    if (images) facts.push(images + ` ${unitLabel('张图片', images)}`);
    if (note) facts.push(first === last ? first : first + ' – ' + last);
    find('.details').textContent = facts.join('　·　');
  }

  function select(index) {
    const focusGrid = grid.contains(document.activeElement);
    buttons.get(selected)?.setAttribute('aria-pressed', 'false');
    selected = index;
    preview = null;
    show(index);
    browse.hidden = index !== null;
    close.hidden = index === null;
    find('.turn-hint').hidden = index === null;
    if (index === null) {
      play([[0, 392, 0.07, 0.11]]);
      return;
    }
    buttons.get(tabStop).tabIndex = -1;
    tabStop = index;
    const target = buttons.get(index);
    target.tabIndex = 0;
    target.setAttribute('aria-pressed', 'true');
    if (focusGrid) target.focus({ preventScroll: true });
    const pitch = [523, 587, 659, 784, 880][index % 5];
    play(
      entries[index].star
        ? [
            [0, 784, 0.09, 0.13, 0.8],
            [0.06, 1175, 0.072, 0.18],
          ]
        : [[0, pitch, 0.085, 0.12, 0.74]],
    );
  }

  function move(list, direction) {
    const current = selected ?? preview;
    const next =
      direction > 0
        ? (list.find((i) => i > (current ?? -1)) ?? list[0])
        : (list.findLast((i) => i < (current ?? entries.length)) ?? list.at(-1));
    select(next);
  }
  grid.onpointerover = (e) => {
    if (selected !== null || e.pointerType === 'touch') return;
    const cell = e.target.closest('.day');
    if (!cell) return;
    preview = cell.dataset.day === undefined ? null : +cell.dataset.day;
    show(preview);
  };
  grid.onpointerleave = () => {
    preview = null;
    show(selected);
  };
  grid.onclick = (e) => {
    const button = e.target.closest('button');
    if (button) select(selected === +button.dataset.day ? null : +button.dataset.day);
  };
  browse.onclick = () => select(active[0]);
  close.onclick = () => select(null);
  jump.onclick = () => move(stars, 1);
  find('.earlier').onclick = () => move(active, -1);
  find('.later').onclick = () => move(active, 1);

  return (key) => {
    if (key === 'ArrowLeft' || key === 'ArrowRight') move(active, key === 'ArrowLeft' ? -1 : 1);
    else if (key === 'ArrowUp' || key === 'ArrowDown') move(stars, key === 'ArrowUp' ? -1 : 1);
    else if (key === 'Escape' && shown !== null) select(null);
    else return false;
    return true;
  };
}
