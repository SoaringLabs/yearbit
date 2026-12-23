import { evidence, wish, traits } from './personality.mjs';
import { unitLabel, t } from './i18n.mjs';
import { settlement } from './settlement.mjs';
import { drawPoster, drawStats, medal, previewPoster } from './posters.mjs';
import { cast, drawPin, loadCast, portrait } from '../companions.js';
import { icon, gems } from '../pixels.js';
import { worlds, tokenAmount } from './worlds.mjs';
import { achievements, progressFor } from './achievements.mjs';

const assets = new Map();
function load(name) {
  if (!assets.has(name)) {
    const img = new Image();
    img.src = '/web/' + name + (name.startsWith('crew') ? '.png' : '.webp');
    assets.set(
      name,
      img
        .decode()
        .then(() => img)
        .catch(() => {
          assets.delete(name);
          return null;
        }),
    );
  }
  return assets.get(name);
}

const atlas = (id) => load(id < 4 ? 'heroes' : id < 8 ? 'crew1' : 'crew2');
export function scenery(index, partner = 0) {
  return Promise.all([load(index < 3 ? 'horizons' : 'cosmos'), atlas(partner)]);
}

// Source rows have slightly different heights. Exclude the seams between scenes.
const strips = [
  [0, 511],
  [514, 509],
  [1026, 510],
  [0, 533],
  [537, 492],
  [1033, 503],
];
function landscape(ctx, image, index, x, width, height) {
  if (!image) return;
  const [top, rows] = strips[index];
  ctx.drawImage(image, 0, top, 1024, rows, x, 0, width, height);
}

function hero(ctx, image, partner, x, floor, size) {
  if (!image) return;
  ctx.fillStyle = '#04071988';
  ctx.fillRect(x - size * 0.34, floor - size * 0.045, size * 0.68, size * 0.06);
  ctx.fillRect(x - size * 0.26, floor - size * 0.065, size * 0.52, size * 0.1);
  if (partner >= 4) {
    const w = image.naturalWidth / 2,
      h = image.naturalHeight / 2;
    ctx.drawImage(
      image,
      (partner % 2) * w,
      (partner % 4 >= 2 ? 1 : 0) * h,
      w,
      h,
      x - size / 2,
      floor - size,
      size,
      size,
    );
    return;
  }
  const top = partner < 2 ? 0 : 617;
  const height = partner < 2 ? 615 : 637;
  ctx.drawImage(
    image,
    (partner % 2) * 627,
    top,
    627,
    height,
    x - size / 2,
    floor - size,
    size,
    size,
  );
}

export async function worldPortrait(index, partner, choice, color) {
  const [bg, sprite] = await scenery(index, partner);
  if (!bg || !sprite) {
    const image = partner < 4 ? await loadCast() : sprite;
    return image && portrait(image, partner, choice, color);
  }
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = canvas.height = 960;
  const ctx = canvas.getContext('2d');
  ctx.scale(1.875, 1.875);
  landscape(ctx, bg, index, [-490, -476, -515, -155, -460, -384][index], 1024, 512);
  const shade = ctx.createLinearGradient(0, 130, 0, 512);
  shade.addColorStop(0, '#10124200');
  shade.addColorStop(1, '#060b2ac9');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 512, 512);
  hero(ctx, sprite, partner, 244, 438, 380);
  drawPin(ctx, 78, 391, gems[choice], color);
  return canvas;
}

function honors(state, data) {
  const row = document.createElement('div');
  row.className = 'showcase';
  const [badge, selected] = data.honors;
  function button(action, honor, caption) {
    const item = document.createElement('button');
    item.dataset.action = action;
    item.style.setProperty('--tone', honor.color);
    item.innerHTML =
      '<span class="honor-name"><strong></strong><small></small></span><span class="evidence-line"></span>';
    item.querySelector('small').textContent =
      action === 'achievement' ? t('成就图鉴') : honor.label;
    item.querySelector('strong').textContent = honor.name;
    item.querySelector('.evidence-line').textContent = caption;
    item.prepend(medal(honor.icon, honor.color, action === 'achievement'));
    row.append(item);
  }
  const story = [
    state.stats.late
      ? `${t('最晚一条消息 · 凌晨')} ` + state.stats.late
      : `${t('今年第一条消息 ·')} ` + state.stats.overview[0],
    `${t('最长连续活跃')} ` + state.stats.streak + ` ${unitLabel('天', state.stats.streak)}`,
    state.peakImages
      ? `${t('单日最多发出')} ` +
        state.peakImages.toLocaleString('en-US') +
        ` ${unitLabel('张图片', state.peakImages)}`
      : `${t('主力项目占消息总数的')} ` + state.stats.share + '%',
    state.stats.peak
      ? `${t('单日发出')} ` +
        state.stats.peak.toLocaleString('en-US') +
        ` ${unitLabel('条消息', state.stats.peak)}`
      : state.badge[2],
  ];
  if (
    state.stats.profile &&
    ((state.choice === 1 && state.stats.streak === 1) ||
      (state.choice === 2 && !state.stats.profile.stops.length && !state.peakImages))
  )
    story[state.choice] = state.badge[2];
  button('badge', badge, story[state.choice]);
  if (selected) {
    const { caption } = progressFor(state.achievement, state.achievementProgress, state.stats);
    button('achievement', selected, caption ?? t('已解锁 · 查看成就图鉴'));
  } else {
    const caption = !state.earned
      ? t('查看全部解锁条件')
      : state.earned.length
        ? t('选择一枚成就展示')
        : t('看看怎样解锁第一枚');
    button(
      'achievement',
      { icon: 'crown', color: '#ffde8a', label: t('成就图鉴'), name: data.metrics[3].value },
      caption,
    );
  }
  return row;
}

// Each view owns its canvases. A late asset decode cannot replace a newer selection.
export function showWorld(scene, state) {
  const { world, partner, stats } = state;
  const data = settlement({
    ...state,
    companion: cast[partner].name,
    badgeIcon: gems[state.choice],
  });
  const compact = matchMedia('(orientation: portrait) and (max-width: 760px)');
  scene.className = 'world';
  scene.innerHTML =
    '<canvas class="vista" role="img" aria-hidden="true"></canvas>' +
    '<canvas class="totals" aria-hidden="true"></canvas>' +
    `<div class="energy"><p></p><h2></h2><p>${t('这些足迹，点亮了怎样的世界？')}</p></div>` +
    `<p class="world-error" role="alert" hidden>${t('场景加载失败，请重试。')} <button data-action="retry-world">${t('重试')}</button></p>`;
  scene.append(honors(state, data));
  const canvas = scene.querySelector('.vista'),
    totals = scene.querySelector('.totals');
  const energy = scene.querySelector('.energy');
  energy.querySelector('p').textContent = stats.rawTokens
    ? t('这一年，你和 AI 共同消耗了')
    : t('这一年，存档里没有 Token 记录');
  energy.querySelector('h2').textContent = stats.rawTokens
    ? tokenAmount(stats.rawTokens) + ' ' + unitLabel('Token', stats.rawTokens)
    : t('每一次对话，都算数');
  let art, frame;
  function paint() {
    if (!art) return;
    drawPoster(canvas, art, 'A', { live: true, mobile: compact.matches });
    drawStats(totals, data, compact.matches);
  }
  const ready = Promise.all([
    scenery(world, partner),
    document.fonts.load('24px "Fusion Pixel"', data.description).catch(() => []),
  ]).then(([[bg, sprite]]) => {
    if (!canvas.isConnected) return;
    if (!bg || !sprite) {
      energy.hidden = true;
      scene.querySelector('.world-error').hidden = false;
      return;
    }
    art = {
      data,
      background: (ctx, x, w, h) => landscape(ctx, bg, world, x, w, h),
      character: (ctx, x, floor, size) => hero(ctx, sprite, partner, x, floor, size),
    };
    paint();
    compact.addEventListener('change', paint);
  });
  return {
    ready,
    reveal(animate) {
      if (!art) return false;
      energy.hidden = true;
      canvas.removeAttribute('aria-hidden');
      scene.classList.add('illuminated');
      // Animate only the live counters. The poster always reads the final values.
      if (animate) {
        const start = performance.now() + 1250;
        let last = -1;
        function count(now) {
          const step = Math.min(12, Math.floor((now - start) / 50));
          if (step >= 0 && step !== last) {
            last = step;
            const progress = 1 - (1 - step / 12) ** 2;
            const current = {
              ...data,
              metrics: data.metrics.map((metric, i) => {
                if (step === 12 || i === 3 || (i === 2 && !stats.rawTokens)) return metric;
                const n = Math.round([stats.days, stats.messages, stats.rawTokens][i] * progress);
                return {
                  ...metric,
                  value: i === 2 && n ? tokenAmount(n) : n.toLocaleString('en-US'),
                };
              }),
            };
            drawStats(totals, current, compact.matches);
          }
          if (step < 12) frame = requestAnimationFrame(count);
        }
        frame = requestAnimationFrame(count);
      }
      return true;
    },
    preview() {
      if (art) previewPoster(art);
    },
    dispose() {
      cancelAnimationFrame(frame);
      compact.removeEventListener('change', paint);
    },
  };
}

export function choosePartner(selected, matches, stats, select) {
  picker(
    t('年度人格'),
    [
      matches.length > 1 ? t('★ 为推荐人格，切换后海报也会更新。') : wish(selected),
      ...traits(stats),
    ].join('  ·  '),
    matches.map((id, i) => ({
      id,
      label: (i === 0 ? '★ ' : '') + (stats.profile?.light ? t('新生型造物者') : cast[id].title),
      detail: evidence(id, stats) || cast[id].name,
      thumbnail: async (ctx) => {
        const sprite = await atlas(id);
        hero(ctx, sprite, id, 144, 141, 137);
      },
    })),
    selected,
    select,
    'personas',
  );
}

function picker(title, note, options, selected, select, type = '') {
  const dialog = document.createElement('dialog');
  dialog.className = ('collection ' + type).trim();
  dialog.setAttribute('aria-label', title);
  dialog.innerHTML = `<header><h2>${title}</h2><button aria-label="${t('关闭')}">×</button></header>
    <p></p><section></section>`;
  dialog.querySelector('p').textContent = note;
  dialog.querySelector('button').onclick = () => dialog.close();
  for (const { id, label, detail, locked, thumbnail } of options) {
    const button = document.createElement('button');
    button.disabled = !!locked;
    button.setAttribute('aria-pressed', String(id === selected));
    button.innerHTML =
      (thumbnail ? '<canvas width="288" height="144"></canvas>' : '') +
      '<span>' +
      icon(locked ? 'lock' : id === selected ? 'check' : 'star') +
      '</span><small></small>';
    button.querySelector('span').append(label);
    button.querySelector('small').textContent = detail;
    if (thumbnail) thumbnail(button.querySelector('canvas').getContext('2d'));
    button.onclick = () => {
      dialog.close();
      select(id);
    };
    dialog.querySelector('section').append(button);
  }
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector('[aria-pressed=true]')?.focus();
}

export function chooseWorld(max, selected, select) {
  const options = worlds.map(({ name, min }, id) => ({
    id,
    label: 'LV.' + (id + 1) + ' ' + name,
    detail:
      id > max
        ? tokenAmount(min) + ` ${t('Token 解锁')}`
        : id === max
          ? t('本年抵达')
          : t('已点亮'),
    locked: id > max,
    thumbnail: async (ctx) => {
      const [bg] = await scenery(id);
      landscape(ctx, bg, id, 0, 288, 144);
    },
  }));
  picker(
    t('切换世界'),
    `${t('已点亮')} ` +
      (max + 1) +
      ' / ' +
      worlds.length +
      `　${t('·　换个地方，带上同一位搭档。')}`,
    options,
    selected,
    select,
  );
}

export function chooseAchievement({ earned, achievement, achievementProgress, stats }, select) {
  const dialog = document.createElement('dialog');
  dialog.className = 'collection album';
  dialog.setAttribute('aria-label', t('成就图鉴'));
  dialog.innerHTML = `<header><h2>${t('成就图鉴')}</h2><button aria-label="${t('关闭')}">×</button></header>
    <div class="album-status"><strong></strong><span></span></div>
    <div class="album-options"><nav aria-label="${t('筛选成就')}"></nav><button class="unequip">${t('取消展示')}</button></div>
    <section aria-label="${t('成就列表')}" tabindex="0"></section>`;
  const list = dialog.querySelector('section');
  const catalog = Object.keys(achievements).map((id) => {
    const unlocked = earned?.includes(id);
    return { id, unlocked, ...progressFor(id, achievementProgress, stats) };
  });
  const total = catalog.length;
  dialog.querySelector('header button').onclick = () => dialog.close();
  dialog.querySelector('strong').textContent = earned
    ? `${t('已解锁')} ` + earned.length + ' / ' + total
    : `${t('共')} ` + total + ` ${t('项')}`;
  dialog.querySelector('.album-status span').textContent = !earned
    ? t('旧存档未统计成就，重新读取后可查看。')
    : catalog.some((item) => !item.caption)
      ? t('旧存档可显示部分进度，重新读取可补齐。')
      : earned.length
        ? t('选一枚已解锁的成就，展示在全景和海报上。')
        : t('还没解锁成就，看看每枚奖章背后的故事。');
  const hide = dialog.querySelector('.unequip');
  hide.hidden = !achievement;
  function equip(id) {
    dialog.close();
    select(id);
  }
  hide.onclick = () => equip(null);
  function entry({ id, unlocked, ratio, detail, caption }) {
    const [name, condition, symbol] = achievements[id];
    const active = id === achievement && unlocked;
    const item = document.createElement(unlocked ? 'button' : 'article');
    if (unlocked) {
      item.setAttribute('aria-pressed', String(active));
      item.onclick = () => equip(id);
    }
    const label = !earned
      ? t('未统计')
      : !unlocked
        ? t('未解锁')
        : active
          ? t('展示中')
          : t('已解锁');
    item.innerHTML =
      '<div class="entry-title"><strong></strong><small></small></div><div class="condition"></div>';
    item.querySelector('strong').textContent = name;
    item.querySelector('small').innerHTML =
      icon(!unlocked ? 'lock' : active ? 'crown' : 'check') + label;
    item.querySelector('.condition').textContent = condition;
    item.querySelector('.entry-title').prepend(medal(symbol, '#ffdb82'));
    if (unlocked && caption && detail) {
      const record = document.createElement('div');
      record.className = 'count-line';
      record.textContent = caption;
      item.append(record);
    } else if (detail && earned && !unlocked) {
      const line = document.createElement('div');
      line.className = 'count-line';
      const meter = document.createElement('progress');
      meter.value = Math.min(1, ratio);
      meter.setAttribute('aria-label', name);
      meter.setAttribute('aria-valuetext', detail);
      line.append(meter, detail);
      item.append(line);
    }
    return item;
  }
  const tabs = dialog.querySelector('nav');
  function filter(label, records) {
    const tab = document.createElement('button');
    tab.textContent = label + ' ' + records.length;
    tab.disabled = !records.length;
    tab.onclick = () => {
      for (const other of tabs.children) other.setAttribute('aria-pressed', String(other === tab));
      list.replaceChildren(...records.map(entry));
      list.scrollTop = 0;
    };
    tabs.append(tab);
  }
  filter(t('全部'), catalog);
  if (earned) {
    filter(
      t('已解锁'),
      catalog.filter((item) => item.unlocked),
    );
    filter(
      t('未解锁'),
      catalog.filter((item) => !item.unlocked).sort((a, b) => (b.ratio ?? -1) - (a.ratio ?? -1)),
    );
  }
  tabs.firstChild.click();
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
}

export function chooseBadge(badges, selected, select) {
  const options = badges.map(([, label, detail], id) => ({ id, label, detail }));
  picker(t('年度徽章'), t('选择佩戴的徽章，不影响隐藏成就。'), options, selected, select);
}
