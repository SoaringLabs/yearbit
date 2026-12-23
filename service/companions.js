import { drawIcon, gems } from './pixels.js';

// Order matches the 2×2 atlas. Pin positions are relative to a 627px tile.
export const cast = [
  { title: '长跑型造物者', name: '晨光信使', pin: [172, 394] },
  { title: '专注型造物者', name: '晶石工匠', pin: [408, 382] },
  { title: '探索型造物者', name: '星图探险家', pin: [91, 370] },
  { title: '像素造物者', name: '像素魔法师', pin: [330, 334] },
];

export function nextPartner(index, step) {
  return (index + step + cast.length) % cast.length;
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
    Math.floor(index / 2) * side,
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
      (interactive ? arrow('previous-partner', '上一位搭档') : '') +
      '<span aria-live="polite"></span>' +
      (interactive ? arrow('next-partner', '下一位搭档') : '') +
      '</div>';
  }
  container.querySelector('canvas')?.remove();
  container.prepend(canvas);
  container.querySelector('span').textContent = name;
  container.hidden = false;
}
