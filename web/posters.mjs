import { drawIcon } from '../pixels.js';
import { defaultLayout, layouts } from './settlement.mjs';
import { worlds } from './worlds.mjs';

// Draw in a 1024-unit coordinate system. The live stage is 2:1, saved posters are 16:9.
const mint = '#99ffdd',
  cream = '#fff4d6',
  gold = '#ffda83',
  ice = '#cadff7',
  lilac = '#e2ceff';
const tones = [mint, '#8adfff', gold, lilac];
const ink = '#06102c';
function pens(ctx) {
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function box(x, y, w, h, fill, edge, cut = 5) {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (const [dx, dy] of [
      [cut, 0],
      [w - cut, 0],
      [w - cut, cut],
      [w, cut],
      [w, h - cut],
      [w - cut, h - cut],
      [w - cut, h],
      [cut, h],
      [cut, h - cut],
      [0, h - cut],
      [0, cut],
      [cut, cut],
    ])
      ctx.lineTo(x + dx, y + dy);
    ctx.closePath();
    ctx.fill();
    if (edge) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = edge;
      ctx.stroke();
    }
    ctx.restore();
  }
  function text(value, x, y, size, color = cream, align = 'left', max = 990, outline = 0) {
    ctx.save();
    ctx.font = size + 'px "Fusion Pixel", monospace';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    if (outline) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = outline;
      ctx.strokeStyle = '#090e2d';
      ctx.strokeText(value, x, y, max);
    }
    ctx.fillStyle = color;
    ctx.fillText(value, x, y, max);
    const width = Math.min(max, ctx.measureText(value).width);
    ctx.restore();
    return width;
  }
  function shade(x1, y1, x2, y2, stops) {
    const gradient = ctx.createLinearGradient(x1, y1, x2, y2);
    for (const [at, color] of stops) gradient.addColorStop(at, color);
    rect(0, 0, 1024, 1200, gradient);
  }
  function icon(key, x, y, size, color) {
    drawIcon(ctx, key, x, y, size / 12, color);
  }
  return { rect, box, text, shade, icon };
}

function panorama(p, data, hero, height, mobile) {
  const { text, rect, box, icon, shade } = p;
  const scale = mobile ? 1.75 : 1;
  shade(0, 0, 0, height, [
    [0, '#03082988'],
    [0.4, '#03082900'],
    [1, '#03082933'],
  ]);
  text(data.brand, 512, 29 * scale, 18 * scale, mint, 'center', 750, 3);
  const size = 54 * scale;
  const split = 512 - 22 * scale;
  for (const [dy, color] of [
    [6, '#4e3154'],
    [0, cream],
  ]) {
    text(
      data.level,
      split - 19 * scale,
      78 * scale + dy,
      size,
      dy ? color : gold,
      'right',
      174 * scale,
      dy ? 7 : 2,
    );
    text(data.name, split, 78 * scale + dy, size, color, 'left', 220 * scale, dy ? 7 : 2);
  }
  const w = 250 * scale;
  box(512 - w / 2, 115 * scale, w, 32 * scale, '#070e31dd');
  text(data.title, 512, 131 * scale, 20 * scale, gold, 'center', 175 * scale);
  for (const dir of [-1, 1])
    rect(512 + (dir === 1 ? 90 : -114) * scale, 131 * scale, 24 * scale, 2, cream);
  const x = mobile ? 286 : 147,
    floor = mobile ? 740 : height - 42;
  hero(x, floor, mobile ? 302 : 164);
  box(x - 55 * scale, floor + 6, 110 * scale, 24 * scale, '#06112be8');
  icon('gem', x - 47 * scale, floor + 6 + 6 * scale, 12 * scale, mint);
  text(data.companion, x + 7 * scale, floor + 6 + 12 * scale, 15 * scale, cream, 'center');
}

function statistics(p, data, height, mobile) {
  const { text, rect, box, icon } = p;
  const x = mobile ? 24 : 244,
    w = mobile ? 976 : 756,
    y = mobile ? 820 : height - 112;
  box(x, y, w, mobile ? 330 : 98, '#06112be8', '#537798', 6);
  const labels = mobile ? 64 : 32;
  rect(x + 3, y + labels, w - 6, 1.5, '#466384');
  data.honors.forEach(({ label, name, icon: key, color }, i) => {
    const size = mobile ? 32 : 16,
      start = x + size + (i * w) / 2,
      cy = y + labels / 2;
    icon(key, start, cy - size / 2, size, color);
    text(label, start + 1.4 * size, cy, size, ice);
    text(name, start + 5.9 * size, cy, size, color, 'left', w / 2 - 7.4 * size);
  });
  const cols = mobile ? 2 : 4,
    width = w / cols;
  data.metrics.forEach(({ label, value, icon: key }, i) => {
    const col = i % cols,
      row = Math.floor(i / cols),
      cx = x + (col + 0.5) * width;
    const top = y + labels + row * 130;
    const s = mobile ? 2 : 1;
    if (col) rect(cx - width / 2, top + 12 * s, 1.5, 42 * s, '#334d71');
    text(value, cx, top + 22 * s, 30 * s, i < 2 ? cream : tones[i], 'center', width - 14);
    icon(key, cx - (i === 2 ? 51 : 44) * s, top + 43 * s, 13 * s, tones[i]);
    text(label, cx + 9 * s, top + 50 * s, 16 * s, ice, 'center');
  });
}

function dossier(p, data, hero) {
  const { text, rect, box, icon, shade } = p;
  shade(0, 0, 0, 576, [
    [0, '#020b3080'],
    [0.5, '#020b3015'],
    [1, '#03082799'],
  ]);
  text(data.brand, 25, 34, 18, mint, 'left', 385, 4);
  text(data.level + ' ' + data.name, 24, 77, 36, cream, 'left', 395, 5);
  for (let i = 0; i < worlds.length; i++)
    rect(27 + i * 28, 107, 24, 5, i < data.rank ? gold : '#344972');
  hero(218, 493, 341);
  box(36, 508, 370, 46, '#081938ed', '#607fa9');
  icon('gem', 73, 523, 17, mint);
  text('随行搭档', 101, 531, 19, ice);
  text(data.companion, 222, 531, 26);
  box(444, 20, 560, 536, '#0b1a3afa', '#84a3d5');
  rect(450, 26, 548, 524, '#14284c');
  rect(452, 28, 544, 520, '#0b1936');
  for (const x of [455, 986]) for (const y of [31, 539]) rect(x, y, 6, 6, gold);
  icon('crown', 473, 48, 17, mint);
  text('年度角色档案', 499, 57, 18, mint);
  text(data.title, 472, 103, 40);
  for (let x = 474; x < 971; x += 9) rect(x, 142, 5, 2, '#5376a4');
  data.metrics.forEach(({ label, value, icon: key }, i) => {
    const x = 471 + (i % 2) * 260,
      y = 165 + Math.floor(i / 2) * 122;
    box(x, y, 245, 108, '#06132e', '#334e78', 3);
    icon(key, x + 17, y + 18, 17, tones[i]);
    text(label, x + 43, y + 27, 18, ice);
    text(value, x + 17, y + 73, 36, i < 2 ? cream : tones[i], 'left', 214);
  });
  text('年度荣誉', 471, 427, 17, ice);
  rect(566, 426, 410, 1, '#466895');
  data.honors.forEach(({ label, name, icon: key, color }, i) => {
    const x = 471 + i * 260;
    box(
      x,
      452,
      data.honors.length === 1 ? 505 : 245,
      78,
      i ? '#171437' : '#0a263d',
      i ? '#7863a5' : '#41827f',
    );
    box(x + 14, 469, 44, 44, ink, color, 7);
    icon(key, x + 22, 477, 28, color);
    text(label, x + 74, 475, 16, color);
    text(name, x + 74, 504, 22, cream, 'left', 161);
  });
}

function souvenir(p, data, hero) {
  const { text, rect, box, icon, shade } = p;
  shade(0, 0, 525, 0, [
    [0, '#040923e8'],
    [0.58, '#050e2ca8'],
    [1, '#060d2600'],
  ]);
  shade(0, 320, 0, 576, [
    [0, '#03081900'],
    [1, '#03081acf'],
  ]);
  for (const y of [15, 560]) rect(15, y, 994, 1, '#ffdf9788');
  for (const x of [15, 1008]) rect(x, 15, 1, 546, '#ffdf9788');
  for (const x of [15, 1009])
    for (const y of [15, 561]) {
      rect(x, y, x === 15 ? 16 : -16, y === 15 ? 3 : -3, gold);
      rect(x, y, x === 15 ? 3 : -3, y === 15 ? 16 : -16, gold);
    }
  box(382, 3, 260, 26, '#030b25ed');
  text(data.brand, 512, 16, 16, gold, 'center', 252);
  text('ANNUAL PIXEL LOG', 36, 58, 16, mint);
  text(data.name, 34, 112, 57, '#573b49', 'left', 228, 5);
  text(data.name, 34, 107, 57, cream, 'left', 228);
  box(277, 79, 66, 54, '#9d3327', gold, 3);
  text('WORLD', 310, 92, 12, cream, 'center');
  text(data.level, 310, 116, 21, cream, 'center');
  text(data.title, 36, 164, 27, gold, 'left', 380, 3);
  const token = data.metrics[2].value;
  const tokenWidth = text(token, 35, 353, 49, gold, 'left', 249, 4);
  text('TOKEN', 51 + tokenWidth, 362, 20, cream, 'left', 108, 3);
  rect(36, 390, 380, 2, '#eed29aaf');
  [0, 1, 3].forEach((index, col) => {
    const x = 36 + col * 133;
    text(data.metrics[index].value, x, 421, 29, index === 3 ? lilac : cream, 'left', 123, 3);
    text(data.metrics[index].label, x, 455, 17, ice, 'left', 122, 3);
  });
  data.honors.forEach(({ label, name, icon: key, color }, i) => {
    const x = 35 + i * 204;
    box(x, 495, 194, 38, '#06112bd9', i ? '#9b92b9' : '#68a8a5', 3);
    icon(key, x + 9, 506, 16, color);
    text(label, x + 32, 514, 15, ice);
    text(name, x + 99, 514, 16, cream, 'left', 86);
  });
  hero(531, 548, 157);
  box(472, 349, 118, 27, '#07122bea', '#76bfc9');
  text(data.companion, 531, 363, 17, cream, 'center');
  for (let y = 380; y < 391; y += 5) rect(530, y, 2, 3, mint);
}

export function drawPoster(canvas, art, style, { live = false, mobile = false } = {}) {
  const { data, background, character } = art;
  const height = mobile ? 1180 : live ? 512 : 576;
  canvas.width = mobile ? 1024 : 1920;
  canvas.height = mobile ? 1180 : live ? 960 : 1080;
  canvas.setAttribute('aria-label', layouts[style] + '，' + data.description);
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / 1024, canvas.height / height);
  const p = pens(ctx);
  // Extend the central crop vertically for posters, keeping the horizon centered.
  const sceneHeight = mobile ? 810 : height;
  const width = sceneHeight * 2;
  background(ctx, (1024 - width) / 2, width, sceneHeight);
  if (mobile)
    p.shade(0, 720, 0, sceneHeight, [
      [0, '#050a2100'],
      [1, '#050a21'],
    ]);
  const hero = (...args) => character(ctx, ...args);
  if (style === 'B') dossier(p, data, hero);
  else if (style === 'C') souvenir(p, data, hero);
  else {
    panorama(p, data, hero, height, mobile);
    if (!live) statistics(p, data, height, mobile);
  }
}

export function drawStats(canvas, data, mobile) {
  canvas.width = mobile ? 1024 : 1920;
  canvas.height = mobile ? 1180 : 960;
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / 1024, canvas.width / 1024);
  statistics(pens(ctx), data, mobile ? 1180 : 512, mobile);
}

export function previewPoster(art) {
  const dialog = document.createElement('dialog');
  dialog.className = 'collection poster';
  dialog.setAttribute('aria-label', '保存年度海报');
  dialog.innerHTML = `<header><h2>保存年度海报</h2><button aria-label="关闭预览">×</button></header>
    <nav aria-label="海报排版"></nav>
    <canvas role="img" width="1920" height="1080"></canvas>
    <footer><span role="status">1920 × 1080　PNG · 不含项目名</span><button class="download">保存 PNG</button></footer>`;
  const canvas = dialog.querySelector('canvas'),
    nav = dialog.querySelector('nav');
  const save = dialog.querySelector('.download');
  let selected;
  function select(style) {
    selected = style;
    for (const btn of nav.children) btn.setAttribute('aria-pressed', String(btn.value === style));
    drawPoster(canvas, art, style);
  }
  for (const [key, name] of Object.entries(layouts)) {
    const button = document.createElement('button');
    button.value = key;
    button.textContent = key + ' ' + name;
    button.onclick = () => select(key);
    nav.append(button);
  }
  dialog.querySelector('header button').onclick = () => dialog.close();
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  save.onclick = () => {
    const filename = art.data.filename + '-' + selected + '.png';
    save.disabled = true;
    canvas.toBlob((blob) => {
      save.disabled = false;
      if (!blob) {
        dialog.querySelector('[role=status]').textContent = '海报生成失败，请重试';
        return;
      }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    }, 'image/png');
  };
  select(defaultLayout);
  document.body.append(dialog);
  dialog.showModal();
  nav.querySelector('[aria-pressed=true]').focus();
}
