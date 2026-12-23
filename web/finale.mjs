import { settlement } from './settlement.mjs';
import { drawPoster, drawStats, previewPoster } from './posters.mjs';
import { cast, drawPin, loadCast, portrait } from '../companions.js';
import { icon, gems } from '../pixels.js';
import { worlds, tokenAmount } from './worlds.mjs';
import { achievements } from './achievements.mjs';

const assets = new Map();
function load(name) {
  if (!assets.has(name)) {
    const img = new Image();
    img.src = '/web/' + name + '.webp';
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

export function scenery(index) {
  return Promise.all([load(index < 3 ? 'horizons' : 'cosmos'), load('heroes')]);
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
  const [bg, sprite] = await scenery(index);
  if (!bg || !sprite) {
    const image = await loadCast();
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
    '<div class="energy"><p></p><h2></h2><p>这些足迹，点亮了怎样的世界？</p></div>' +
    '<p class="world-error" role="alert" hidden>场景加载失败，请重试。 <button data-action="retry-world">重试</button></p>';
  const canvas = scene.querySelector('.vista'),
    totals = scene.querySelector('.totals');
  const energy = scene.querySelector('.energy');
  energy.querySelector('p').textContent = stats.rawTokens
    ? '这一年，你和 AI 共同消耗了'
    : '这一年，存档里没有 Token 记录';
  energy.querySelector('h2').textContent = stats.rawTokens
    ? tokenAmount(stats.rawTokens) + ' Token'
    : '每一次对话，都算数';
  let art, frame;
  function paint() {
    if (!art) return;
    drawPoster(canvas, art, 'A', { live: true, mobile: compact.matches });
    drawStats(totals, data, compact.matches);
  }
  const ready = Promise.all([
    scenery(world),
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
        const start = performance.now() + 550;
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

export function choosePartner(selected, select) {
  picker(
    '更换搭档',
    '搭档可以自由更换，年度称号保持不变。',
    cast.map(({ name }, id) => ({
      id,
      label: name,
      detail: id === selected ? '同行中' : '选择搭档',
      thumbnail: async (ctx) => {
        const sprite = await load('heroes');
        hero(ctx, sprite, id, 144, 141, 137);
      },
    })),
    selected,
    select,
  );
}

function picker(title, note, options, selected, select) {
  const dialog = document.createElement('dialog');
  dialog.className = 'collection';
  dialog.setAttribute('aria-label', title);
  dialog.innerHTML = `<header><h2>${title}</h2><button aria-label="关闭">×</button></header>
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
    detail: id > max ? tokenAmount(min) + ' Token 解锁' : id === max ? '本年抵达' : '已点亮',
    locked: id > max,
    thumbnail: async (ctx) => {
      const [bg] = await scenery(id);
      landscape(ctx, bg, id, 0, 288, 144);
    },
  }));
  picker(
    '切换世界',
    '已点亮 ' + (max + 1) + ' / ' + worlds.length + '　·　换个地方，带上同一位搭档。',
    options,
    selected,
    select,
  );
}

export function chooseAchievement(earned, selected, select) {
  const options = (earned ?? []).map((id) => {
    const [label, detail] = achievements[id];
    return { id, label, detail };
  });
  const note = !earned
    ? '这份旧存档没有成就记录，重新读取后可以查看。'
    : earned.length
      ? '已解锁 ' +
        earned.length +
        ' / ' +
        Object.keys(achievements).length +
        '　·　选一个故事留在海报上。'
      : '这次还没有发现隐藏成就。新的足迹，或许会带来惊喜。';
  if (options.length)
    options.unshift({ id: null, label: '不展示成就', detail: '保留你的年度徽章' });
  picker('隐藏成就', note, options, selected, select);
}

export function chooseBadge(badges, selected, select) {
  const options = badges.map(([, label, detail], id) => ({ id, label, detail }));
  picker('年度徽章', '选择佩戴的徽章，不影响隐藏成就。', options, selected, select);
}
