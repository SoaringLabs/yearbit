import { t, onLanguageChange } from '../web/i18n.mjs';
import { drawIcon, gems } from './pixels.js';

import { titles } from '../cli/profile.mjs';
export let cast;
onLanguageChange(() => {
  const names = [
    '晨光信使',
    '晶石工匠',
    '星图探险家',
    '像素魔法师',
    '月影守夜人',
    '闪电飞驰者',
    '齿轮机械师',
    '星舰指挥官',
    '彩虹画师',
    '云端学者',
    '花园旅人',
    '凤凰骑士',
  ];
  const pins = [
    [172, 394],
    [408, 382],
    [91, 370],
    [330, 334],
  ];
  cast = titles.map((key, id) => ({
    title: t(key),
    name: t(names[id]),
    pin: pins[id] ?? [90, 455],
  }));
});

export function nextPartner(index, step, matches) {
  return matches[(matches.indexOf(index) + step + matches.length) % matches.length];
}

let loading;
export function loadCast() {
  if (!loading) {
    const image = new Image();
    image.src = '/web/companions.webp';
    loading = image
      .decode()
      .then(() => image)
      .catch(() => {
        loading = null;
        return null;
      });
  }
  return loading;
}

export function drawPin(ctx, x, y, gem, color) {
  ctx.save();
  ctx.translate(x, y);
  const octagon = (radius, cut, fill) => {
    ctx.fillStyle = fill;
    ctx.fillRect(-radius, cut - radius, radius * 2, (radius - cut) * 2);
    ctx.fillRect(cut - radius, -radius, (radius - cut) * 2, radius * 2);
    ctx.fillRect(-radius + 5, -radius + 5, radius * 2 - 10, radius * 2 - 10);
  };
  ctx.translate(0, 5);
  octagon(33, 12, '#1b102b');
  ctx.translate(0, -5);
  octagon(32, 12, '#271738');
  octagon(28, 11, '#ffd987');
  octagon(23, 9, '#101731');
  drawIcon(ctx, gem, -17, -17, 2.8, color);
  ctx.restore();
}

export function portrait(image, index, choice, color) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 627;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  const side = image.naturalWidth / 2;
  ctx.drawImage(
    image,
    (index % 2) * side,
    Math.floor((index % 4) / 2) * side,
    side,
    side,
    0,
    0,
    627,
    627,
  );
  drawPin(ctx, ...cast[index].pin, gems[choice], color);
  return canvas;
}

export function mountPartner(container, canvas, index, interactive) {
  const name = cast[index].name;
  const arrow = (id, label) =>
    '<button aria-label="' + label + '" data-action="' + id + '"><i></i></button>';
  if (!container.querySelector('.partner-name')) {
    container.innerHTML =
      '<div class="partner-name">' +
      (interactive ? arrow('previous-partner', t('上一位搭档')) : '') +
      '<span aria-live="polite"></span>' +
      (interactive ? arrow('next-partner', t('下一位搭档')) : '') +
      '</div>';
  }
  container.querySelector('canvas')?.remove();
  container.prepend(canvas);
  container.querySelector('span').textContent = name;
  container.hidden = false;
}
