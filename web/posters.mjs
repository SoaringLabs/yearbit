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
  function stamp(key, color, x, y, size, ribbon) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(medal(key, color, ribbon), x, y, size, size);
    ctx.restore();
  }
  return { rect, box, text, shade, icon, stamp };
}

// Paint the sprite on an integer grid first, so even a scaled poster has crisp edges.
export function medal(key, color, ribbon = true) {
  const canvas = document.createElement('canvas');
  canvas.className = 'medal';
  canvas.width = canvas.height = 48;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  const ink = '#140e27';
  function rect(x, y, w, h, fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }
  // Each row describes the left edge. Reflect it for a symmetric, stepped outline.
  function rows(top, edges, fill) {
    edges.forEach((edge, i) => rect(edge, top + i * 2, 48 - edge * 2, 2, fill));
  }
  function bands(...stripes) {
    const paint = ctx.createLinearGradient(0, 0, 0, 48);
    let from = 0;
    for (const [to, tone] of stripes) {
      paint.addColorStop(from / 48, tone);
      paint.addColorStop(to / 48, tone);
      from = to;
    }
    return paint;
  }
  const metal = bands(
    [8, '#fffaaf'],
    [16, '#ffc354'],
    [24, '#e48a32'],
    [30, '#ffdb67'],
    [40, '#e78930'],
    [48, '#ffcf50'],
  );
  const enamel = bands(
    [12, '#50315a'],
    [17, '#332047'],
    [26, '#201837'],
    [32, '#302044'],
    [48, '#533155'],
  );
  if (ribbon) {
    // Split velvet tails with a folded edge, tucked behind a minted gold coin.
    for (const flip of [false, true]) {
      ctx.save();
      if (flip) {
        ctx.translate(48, 0);
        ctx.scale(-1, 1);
      }
      rect(9, 30, 14, 7, ink);
      rect(7, 37, 14, 6, ink);
      rect(5, 41, 5, 6, ink);
      rect(16, 41, 5, 5, ink);
      rect(9, 35, 12, 5, '#9e2547');
      rect(8, 38, 11, 3, '#fa4450');
      rect(7, 41, 5, 2, '#fa4450');
      rect(7, 43, 2, 2, '#ff8560');
      rect(15, 41, 4, 2, '#cc2b49');
      rect(18, 43, 2, 1, '#ff5662');
      rect(10, 36, 2, 4, '#ff8560');
      ctx.restore();
    }
    rows(1, [18, 13, 10, 8, 6, 6, 4, 4, 4, 4, 4, 4, 4, 6, 6, 8, 10, 13, 18], ink);
    rows(3, [18, 13, 10, 8, 8, 6, 6, 6, 6, 6, 6, 6, 8, 8, 10, 13, 18], '#9a4527');
    rows(3, [18, 14, 11, 9, 8, 7, 7, 7, 7, 7, 7, 8, 9, 11, 14, 18], metal);
    rows(7, [18, 14, 12, 11, 10, 10, 10, 10, 10, 11, 12, 14, 18], '#ffed89');
    rows(7, [19, 15, 13, 12, 11, 11, 11, 11, 12, 13, 15, 19], ink);
    rows(9, [19, 15, 14, 13, 13, 13, 13, 14, 15, 19], enamel);
    rect(10, 9, 3, 3, '#fffcd6');
    rect(32, 29, 3, 2, '#fff6a9');
  } else {
    // Enamel shield, with a raised rim and a pointed foot.
    rows(2, [21, 16, 10, 4, 2, 2, 2, 2, 2, 2, 3, 3, 4, 5, 6, 8, 10, 12, 15, 18, 21, 23], ink);
    rows(4, [21, 16, 10, 4, 4, 4, 4, 4, 4, 5, 5, 6, 7, 8, 10, 12, 14, 17, 20, 23], '#a74a26');
    rows(4, [21, 16, 10, 4, 4, 4, 4, 4, 5, 5, 6, 7, 8, 10, 12, 14, 16, 19, 22], metal);
    rows(8, [21, 16, 9, 8, 8, 8, 8, 9, 9, 10, 11, 12, 14, 16, 19, 22], ink);
    rows(10, [21, 16, 10, 10, 10, 10, 11, 11, 12, 13, 14, 16, 18, 21], enamel);
    rect(5, 10, 6, 2, '#fffcc6');
    rect(5, 12, 2, 6, '#ffed92');
    rect(21, 38, 6, 2, '#ffec83');
  }
  if (key === 'flame' && !ribbon) {
    rows(13, [23, 22, 21, 19, 18, 16, 15, 15, 16, 19], '#ed4a24');
    rect(15, 20, 3, 5, '#ed4a24');
    rect(30, 18, 2, 7, '#ed4a24');
    rows(17, [23, 22, 20, 18, 17, 18, 20], color);
    rows(22, [23, 22, 20, 20, 22], '#fff58e');
  } else if (key === 'moon') {
    const y = ribbon ? 10 : 12;
    const light = ribbon ? '#fff19b' : color;
    // Hand-cut crescent and four-point star at native sprite resolution.
    const crescent = [
      [5, 11],
      [3, 8],
      [1, 6],
      [0, 6],
      [0, 6],
      [0, 8],
      [1, 10],
      [2, 17],
      [4, 15],
      [7, 12],
    ];
    for (const [i, [left, right]] of crescent.entries()) {
      rect(15 + left, y + i * 2, right - left, 2, i === 9 ? '#ce8332' : light);
    }
    rect(24, y + 12, 4, 2, light);
    rect(31, y + 12, 2, 2, light);
    rect(28, y + 2, 2, 7, '#fffbc3');
    rect(26, y + 4, 6, 2, '#fffbc3');
  } else {
    const y = ribbon ? 11 : 13;
    drawIcon(ctx, key, 15, y + 2, 1.5, '#8f4728');
    drawIcon(ctx, key, 15, y, 1.5, color);
  }
  return canvas;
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
    floor = mobile ? 654 : height - 42;
  hero(x, floor, mobile ? 302 : 164);
  box(x - 55 * scale, floor + 6, 110 * scale, 24 * scale, '#06112be8');
  icon('gem', x - 47 * scale, floor + 6 + 6 * scale, 12 * scale, mint);
  text(data.companion, x + 7 * scale, floor + 6 + 12 * scale, 15 * scale, cream, 'center');
}

function statistics(p, data, height, mobile) {
  const { text, rect, box, icon } = p;
  const x = mobile ? 24 : 244,
    w = mobile ? 976 : 756,
    y = mobile ? 890 : height - 80;
  box(x, y, w, mobile ? 265 : 66, '#06112bee', '#537798', 6);
  const cols = mobile ? 2 : 4,
    width = w / cols;
  data.metrics.forEach(({ label, value, icon: key }, i) => {
    const col = i % cols,
      row = Math.floor(i / cols),
      cx = x + (col + 0.5) * width;
    const top = y + row * 130;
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
    p.stamp(key, color, x + 9, 461, 60, i === 1);
    text(label, x + 74, 475, 16, color);
    text(name, x + 74, 504, 22, cream, 'left', 161);
  });
}

function souvenir(p, data, hero) {
  const { text, rect, box, shade } = p;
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
    box(x, 480, 194, 62, '#06112bf2', i ? '#ce9a4c' : '#68a8a5', 3);
    p.stamp(key, color, x + 4, 485, 52, i === 1);
    text(label, x + 60, 497, 14, ice);
    text(name, x + 60, 523, 20, color, 'left', 128);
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
    if (!live) {
      data.honors.forEach(({ label, name, icon, color }, i) => {
        const x = 244 + i * 384;
        p.box(x, 422, 372, 64, '#06112bef', i ? '#ce9a4c' : '#68a8a5');
        p.stamp(icon, color, x + 12, 427, 54, i === 1);
        p.text(label, x + 82, 454, 18, ice);
        p.text(name, x + 170, 454, 25, color, 'left', 188);
      });
      statistics(p, data, height, mobile);
    }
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
