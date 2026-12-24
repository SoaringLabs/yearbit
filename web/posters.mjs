import { comma, t } from './i18n.mjs';
import { centeredBaseline, drawIcon, fitPixelText } from '../pixels.js';
import { defaultFormat, defaultLayout, formats, layouts, posterFilename } from './settlement.mjs';
import { worlds } from './worlds.mjs';

// Draw landscape posters in a 1024-unit coordinate system (live stage 2:1, saved 16:9)
// and portrait posters natively at 1080 × 1440 (3:4).
const mint = '#99ffdd',
  cream = '#fff4d6',
  gold = '#ffda83',
  ice = '#cadff7',
  lilac = '#e2ceff';
const tones = [mint, '#8adfff', gold, lilac];
function pens(ctx, canvasWidth = 1024, canvasHeight = 1200) {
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
  function fit(value, size, max = canvasWidth - 34) {
    ctx.save();
    const result = fitPixelText(ctx, value, size, max);
    ctx.restore();
    return result;
  }
  function measure(value, size, max = canvasWidth - 34) {
    return Math.min(max, fit(value, size, max).width);
  }
  function honorSize(honors, size, max) {
    return Math.min(size, ...honors.map(({ name }) => fit(name, size, max).size));
  }
  function text(value, x, y, size, color = cream, align = 'left', max = 990, outline = 0) {
    ctx.save();
    const { text: str, size: fitted, width } = fitPixelText(ctx, value, size, max);
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    y = centeredBaseline(ctx, str, y);
    if (outline) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(1, outline * (fitted / size));
      ctx.strokeStyle = '#090e2d';
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    ctx.restore();
    return width;
  }
  function shade(x1, y1, x2, y2, stops, x = 0, y = 0, w = canvasWidth, h = canvasHeight) {
    const gradient = ctx.createLinearGradient(x1, y1, x2, y2);
    for (const [at, color] of stops) gradient.addColorStop(at, color);
    rect(x, y, w, h, gradient);
  }
  function icon(key, x, centerY, size, color) {
    drawIcon(ctx, key, x, centerY - size / 2, size / 12, color);
  }
  function stamp(key, color, x, y, size, ribbon) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(medal(key, color, ribbon), x, y, size, size);
    ctx.restore();
  }
  return { rect, box, measure, honorSize, text, shade, icon, stamp };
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
  for (const [dy, color] of [
    [5, '#4e3154'],
    [0, cream],
  ])
    text(data.heading, 512, 76 * scale + dy, 46 * scale, color, 'center', 900, dy ? 7 : 3);
  const world = data.level + '  ' + data.name;
  const font = 20 * scale;
  const maxSide = 225 * scale;
  const left = p.measure(world, font, maxSide),
    right = p.measure(data.title, font, maxSide);
  const width = left + right + 70 * scale;
  const edge = 512 - width / 2;
  const centerY = 128 * scale;
  box(edge, centerY - 17 * scale, width, 34 * scale, '#070e31dd');
  text(world, edge + 20 * scale, centerY, font, gold, 'left', maxSide);
  rect(edge + left + 34 * scale, centerY - 7 * scale, 2 * scale, 14 * scale, '#8c92a8');
  text(data.title, edge + left + 50 * scale, centerY, font, cream, 'left', maxSide);
  const x = mobile ? 512 : 136,
    floor = mobile ? 654 : height - 42;
  hero(x, floor, mobile ? 342 : 184);
  const compIcon = 12 * scale,
    compGap = 6 * scale,
    compMax = mobile ? 220 : 140;
  const compW = p.measure(data.companion, 15 * scale, compMax);
  const pillW = Math.max(
    110 * scale,
    Math.min(mobile ? 320 : 178, Math.ceil(compW + compIcon + compGap) + 22 * scale),
  );
  box(x - pillW / 2, floor + 6, pillW, 24 * scale, '#06112be8');
  const drawnCompW = text(
    data.companion,
    x + (compIcon + compGap) / 2,
    floor + 6 + 12 * scale,
    15 * scale,
    cream,
    'center',
    compMax,
  );
  icon('gem', x - (compIcon + compGap + drawnCompW) / 2, floor + 6 + 12 * scale, compIcon, mint);
}

function statistics(p, data, height, mobile) {
  const { text, rect, box, icon } = p;
  const x = mobile ? 24 : 244,
    w = mobile ? 976 : 756,
    y = mobile ? 890 : height - 80;
  box(x, y, w, mobile ? 265 : 66, '#06112bd9', '#425a7d', 6);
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
    // Center the icon and translated label as one line under the value.
    const iconSize = 13 * s;
    const leading = iconSize + 7 * s;
    const labelWidth = text(
      label,
      cx + leading / 2,
      top + 50 * s,
      16 * s,
      ice,
      'center',
      width - leading - 14 * s,
    );
    icon(key, cx - (leading + labelWidth) / 2, top + 50 * s, iconSize, tones[i]);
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
  hero(218, 493, 318);
  box(36, 508, 370, 46, '#081938ed', '#607fa9');
  icon('gem', 54, 531, 17, mint);
  const compLabelW = text(t('随行搭档'), 80, 531, 19, ice, 'left', 100);
  const compX = Math.max(176, Math.round(80 + compLabelW + 16));
  text(data.companion, compX, 531, 26, cream, 'left', 394 - compX);
  box(444, 20, 560, 536, '#0b1a3afa', '#84a3d5');
  rect(450, 26, 548, 524, '#14284c');
  rect(452, 28, 544, 520, '#0b1936');
  for (const x of [455, 986]) for (const y of [31, 539]) rect(x, y, 6, 6, gold);
  icon('crown', 473, 57, 17, mint);
  text(data.heading, 499, 57, 25, mint, 'left', 474);
  text(data.title, 472, 103, 40, cream, 'left', 505);
  for (let x = 474; x < 971; x += 9) rect(x, 142, 5, 2, '#5376a4');
  data.metrics.forEach(({ label, value, icon: key }, i) => {
    const x = 471 + (i % 2) * 260,
      y = 165 + Math.floor(i / 2) * 122;
    box(x, y, 245, 108, '#06132e', '#334e78', 3);
    icon(key, x + 17, y + 27, 17, tones[i]);
    text(label, x + 43, y + 27, 18, ice, 'left', 188);
    text(value, x + 17, y + 73, 36, i < 2 ? cream : tones[i], 'left', 214);
  });
  const honorHeaderW = text(t('年度荣誉'), 471, 427, 17, ice, 'left', 220);
  const ruleX = Math.round(471 + honorHeaderW + 14);
  rect(ruleX, 426.5, 976 - ruleX, 1, '#466895');
  const honorWidth = data.honors.length === 1 ? 505 : 245;
  const nameSize = p.honorSize(data.honors, 22, honorWidth - 84);
  data.honors.forEach(({ label, name, icon: key, color }, i) => {
    const x = 471 + i * 260;
    const w = honorWidth;
    box(x, 452, w, 78, i ? '#171437' : '#0a263d', i ? '#7863a5' : '#41827f');
    p.stamp(key, color, x + 9, 461, 60, i === 1);
    const maxW = w - 84;
    text(label, x + 74, 475, 16, color, 'left', maxW);
    text(name, x + 74, 504, nameSize, cream, 'left', maxW);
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
  text(data.brand, 36, 51, 18, mint, 'left', 470, 3);
  text(data.heading, 34, 102, 43, '#573b49', 'left', 475, 5);
  text(data.heading, 34, 97, 43, cream, 'left', 475, 3);
  text(data.level + '  ' + data.name, 36, 149, 25, gold, 'left', 380, 3);
  text(data.title, 36, 189, 25, cream, 'left', 380, 3);
  const token = data.metrics[2].value;
  const tokenWidth = text(token, 35, 353, 49, gold, 'left', 249, 4);
  text('TOKEN', 51 + tokenWidth, 353, 20, cream, 'left', 108, 3);
  rect(36, 390, 380, 2, '#eed29aaf');
  [0, 1, 3].forEach((index, col) => {
    const x = 36 + col * 133;
    text(data.metrics[index].value, x, 421, 29, index === 3 ? lilac : cream, 'left', 123, 3);
    text(data.metrics[index].label, x, 455, 17, ice, 'left', 122, 3);
  });
  const honorWidth = data.honors.length === 1 ? 398 : 194;
  const nameSize = p.honorSize(data.honors, 20, honorWidth - 66);
  data.honors.forEach(({ label, name, icon: key, color }, i) => {
    const x = 35 + i * 204;
    const w = honorWidth;
    box(x, 480, w, 62, '#06112bf2', i ? '#ce9a4c' : '#68a8a5', 3);
    p.stamp(key, color, x + 4, 485, 52, i === 1);
    const maxW = w - 66;
    text(label, x + 60, 497, 14, ice, 'left', maxW);
    text(name, x + 60, 523, nameSize, color, 'left', maxW);
  });
  hero(531, 548, 157);
  const compMax = 156;
  const compW = p.measure(data.companion, 17, compMax);
  const pillW = Math.max(118, Math.ceil(compW) + 24);
  box(531 - pillW / 2, 349, pillW, 27, '#07122bea', '#76bfc9');
  text(data.companion, 531, 362.5, 17, cream, 'center', compMax);
  for (let y = 380; y < 391; y += 5) rect(530, y, 2, 3, mint);
}

function portraitPoster(p, data, hero) {
  const { text, measure, rect, box, icon, shade, stamp } = p;
  // Base lower backdrop beneath the 760px world stage.
  shade(
    0,
    760,
    0,
    1440,
    [
      [0, '#050a21'],
      [1, '#081331'],
    ],
    0,
    760,
    1080,
    680,
  );
  // Atmospheric sky scrim for header legibility and seamless horizon blend into the card.
  shade(
    0,
    0,
    0,
    260,
    [
      [0, '#030829b8'],
      [0.55, '#03082940'],
      [1, '#03082900'],
    ],
    0,
    0,
    1080,
    260,
  );
  shade(
    0,
    590,
    0,
    760,
    [
      [0, '#050a2100'],
      [0.68, '#050a21d0'],
      [1, '#050a21'],
    ],
    0,
    590,
    1080,
    170,
  );

  // Outer commemorative pixel frame + gilded corner brackets.
  for (const y of [24, 1415]) rect(24, y, 1032, 1, '#ffdf9766');
  for (const x of [24, 1055]) rect(x, 24, 1, 1392, '#ffdf9766');
  for (const x of [24, 1056])
    for (const y of [24, 1416]) {
      rect(x, y, x === 24 ? 24 : -24, y === 24 ? 4 : -4, gold);
      rect(x, y, x === 24 ? 4 : -4, y === 24 ? 24 : -24, gold);
    }

  // Top brand plaque breaking the top frame line.
  const brandW = Math.max(280, Math.min(900, Math.ceil(measure(data.brand, 21, 844)) + 56));
  box(540 - brandW / 2, 8, brandW, 34, '#050c26f2', '#ffdf9788', 4);
  text(data.brand, 540, 25, 21, gold, 'center', brandW - 28);

  for (const [dy, color] of [
    [6, '#4e3154'],
    [0, cream],
  ]) {
    text(data.heading, 540, 91 + dy, 56, color, 'center', 984, dy ? 8 : 3);
  }
  text(data.level + '  ' + data.name, 540, 151, 31, gold, 'center', 900, 5);
  const pipCount = worlds.length;
  const pipW = 32,
    pipGap = 10;
  const pipStart = 540 - (pipCount * pipW + (pipCount - 1) * pipGap) / 2;
  for (let i = 0; i < pipCount; i++)
    rect(pipStart + i * (pipW + pipGap), 182, pipW, 6, i < data.rank ? gold : '#34497299');

  // Centerpiece character standing on the pixel world foreground.
  const floor = 732;
  hero(540, floor, 336);

  // Companion nameplate right beneath the character's feet.
  const compIcon = 20,
    compGap = 10;
  const compW = measure(data.companion, 24, 340);
  const pillW = Math.max(220, Math.min(440, Math.ceil(compW + compIcon + compGap) + 56));
  box(540 - pillW / 2, floor + 12, pillW, 44, '#071430f2', '#689ec2', 5);
  const drawnCompW = text(
    data.companion,
    540 + (compIcon + compGap) / 2,
    floor + 34,
    24,
    cream,
    'center',
    pillW - compIcon - compGap - 36,
  );
  icon('gem', 540 - (compIcon + compGap + drawnCompW) / 2, floor + 34, compIcon, mint);

  // Persona spotlight crest, sized to accommodate any persona across all locales.
  box(56, 804, 968, 124, '#0b1a3afa', '#84a3d5', 6);
  rect(62, 810, 956, 112, '#14284c');
  rect(64, 812, 952, 108, '#0b1936');
  for (const x of [68, 1006]) for (const y of [816, 910]) rect(x, y, 6, 6, gold);

  const eyebrowIcon = 18,
    eyebrowGap = 8;
  const eyebrowW = text(
    t('年度人格'),
    540 + (eyebrowIcon + eyebrowGap) / 2,
    838,
    20,
    mint,
    'center',
    760,
  );
  icon('crown', 540 - (eyebrowIcon + eyebrowGap + eyebrowW) / 2, 838, eyebrowIcon, mint);

  for (const [dy, color] of [
    [4, '#43284f'],
    [0, gold],
  ]) {
    text(data.title, 540, 886 + dy, 46, color, 'center', 880, dy ? 6 : 2);
  }
  const titleW = measure(data.title, 46, 880);
  if (titleW < 760) {
    const barW = Math.min(44, Math.floor((860 - titleW) / 2) - 18);
    if (barW >= 14) {
      for (const dir of [-1, 1]) {
        const bx = dir === 1 ? 540 + titleW / 2 + 18 : 540 - titleW / 2 - 18 - barW;
        rect(bx, 885, barW, 3, '#ffda8399');
      }
    }
  }

  // 2×2 RPG statistics grid.
  data.metrics.forEach(({ label, value, icon: key }, i) => {
    const col = i % 2,
      row = Math.floor(i / 2);
    const x = 56 + col * 494,
      y = 946 + row * 136;
    box(x, y, 474, 118, '#06132ef2', '#395785', 5);
    rect(x + 8, y + 4, 458, 2, tones[i] + '55');
    icon(key, x + 26, y + 32, 24, tones[i]);
    text(label, x + 62, y + 32, 22, ice, 'left', 386);
    text(value, x + 26, y + 82, 46, i < 2 ? cream : tones[i], 'left', 422);
  });

  // Annual honors shelf (supports 1 or 2 equipped emblems cleanly).
  const honorHeaderW = text(t('年度荣誉'), 56, 1226, 20, ice, 'left', 320);
  const ruleStart = Math.round(56 + honorHeaderW + 16);
  for (let x = ruleStart; x < 1020; x += 10) rect(x, 1225, 6, 2, '#466895');

  data.honors.forEach(({ label, name, icon: key, color }, i) => {
    const single = data.honors.length === 1;
    const x = single ? 56 : 56 + i * 494;
    const w = single ? 968 : 474;
    const y = 1246,
      h = 104;
    box(x, y, w, h, i ? '#171437f2' : '#0a263df2', i ? '#836cb5' : '#4a918d', 5);
    stamp(key, color, x + (single ? 24 : 14), y + 16, 72, i === 1);
    const tx = x + (single ? 114 : 98);
    const maxW = w - (tx - x) - 20;
    text(label, tx, y + 34, 19, color, 'left', maxW);
    text(name, tx, y + 70, single ? 32 : 28, cream, 'left', maxW);
  });

  // Commemorative bottom line inside the frame.
  text(data.brand, 56, 1384, 17, '#89a8cf', 'left', 500);
  text(data.level + ' · ' + data.name, 1024, 1384, 17, '#ffda83cc', 'right', 480);
}

export function drawPoster(
  canvas,
  art,
  style = defaultLayout,
  { live = false, mobile = false, format = defaultFormat } = {},
) {
  const { data, background, character } = art;
  const isPortrait = !live && !mobile && (format === 'portrait' || style === 'portrait');
  if (isPortrait) {
    const { width, height, title } = formats.portrait;
    canvas.width = width;
    canvas.height = height;
    canvas.setAttribute('aria-label', title + comma() + data.description);
    const ctx = canvas.getContext('2d');
    const p = pens(ctx, width, height);
    const sceneHeight = 760;
    const sceneWidth = sceneHeight * 2;
    background(ctx, (width - sceneWidth) / 2, sceneWidth, sceneHeight);
    const hero = (...args) => character(ctx, ...args);
    portraitPoster(p, data, hero);
    return;
  }
  const height = mobile ? 1180 : live ? 512 : 576;
  canvas.width = mobile ? 1024 : 1920;
  canvas.height = mobile ? 1180 : live ? 960 : 1080;
  canvas.setAttribute('aria-label', layouts[style] + comma() + data.description);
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
        p.text(label, x + 76, 440, 15, ice, 'left', 284);
        p.text(name, x + 76, 466, 24, color, 'left', 284);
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
  dialog.setAttribute('aria-label', t('保存年度海报'));
  dialog.innerHTML = `<header><h2>${t('保存年度海报')}</h2><button type="button" aria-label="${t('关闭预览')}">×</button></header>
    <div class="poster-formats" role="group" aria-label="${t('海报比例')}"></div>
    <nav aria-label="${t('海报排版')}"></nav>
    <canvas role="img" width="1920" height="1080"></canvas>
    <footer><span role="status"></span><button type="button" class="download">${t('保存')} PNG</button></footer>`;
  const canvas = dialog.querySelector('canvas'),
    formatBar = dialog.querySelector('.poster-formats'),
    nav = dialog.querySelector('nav'),
    status = dialog.querySelector('[role=status]'),
    save = dialog.querySelector('.download');
  let selectedFormat = defaultFormat;
  let selectedLayout = defaultLayout;
  function render() {
    const spec = formats[selectedFormat];
    const portrait = selectedFormat === 'portrait';
    dialog.dataset.format = selectedFormat;
    nav.hidden = portrait;
    for (const btn of formatBar.children)
      btn.setAttribute('aria-pressed', String(btn.value === selectedFormat));
    for (const btn of nav.children)
      btn.setAttribute('aria-pressed', String(btn.value === selectedLayout));
    drawPoster(canvas, art, selectedLayout, { format: selectedFormat });
    status.textContent = `${spec.width} × ${spec.height}　PNG · ${t('不含项目名')}`;
  }
  for (const [key, spec] of Object.entries(formats)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.value = key;
    const label = document.createElement('span');
    label.textContent = spec.label;
    const size = document.createElement('small');
    size.textContent = `${spec.width}×${spec.height}`;
    button.append(label, size);
    button.onclick = () => {
      selectedFormat = key;
      render();
    };
    formatBar.append(button);
  }
  for (const [key, name] of Object.entries(layouts)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.value = key;
    button.textContent = key + ' ' + name;
    button.onclick = () => {
      selectedLayout = key;
      render();
    };
    nav.append(button);
  }
  dialog.querySelector('header button').onclick = () => dialog.close();
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  save.onclick = () => {
    const filename = posterFilename(art.data, selectedLayout, selectedFormat);
    save.disabled = true;
    canvas.toBlob((blob) => {
      save.disabled = false;
      if (!blob) {
        status.textContent = t('海报生成失败，请重试');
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
  render();
  document.body.append(dialog);
  dialog.showModal();
  nav.querySelector('[aria-pressed=true]')?.focus();
  return dialog;
}
