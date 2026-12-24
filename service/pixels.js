// Shared 12 × 12 icons. Draw the same paths in the UI and on the exported poster.
const shapes = {
  shield: 'M1 1h3V0h4v1h3v6h-1v2H8v2H7v1H5v-1H4V9H2V7H1zM3 3v4h1v1h1v1h1V2H5v1z',
  branch: 'M0 1h4v4H3v1h6V5H8V1h4v4h-1v3H7v1h1v3H4V9h1V8H1V5H0z',
  sprout: 'M5 11V7H2V6H1V5H0V2h3v1h2v1h1v1h1V3h1V2h1V1h3v4h-1v1h-1v1H7v4zM2 11h8v1H2z',
  heart:
    'M1 2h1V1h3v1h2V1h3v1h1v1h1v4h-1v1h-1v1H9v1H8v1H7v1H5v-1H4v-1H3V9H2V8H1V7H0V3h1zM2 3v2h1V4h1V3z',
  photo: 'M0 1h12v10H0zM1 2v7l3-3 2 2 3-4 2 3V2zM2 3h2v2H2z',
  book: 'M0 1h4v1h4V1h4v9H8v1H4v-1H0zM2 3v5h2v1h1V4H4V3zM10 3H8v1H7v5h1V8h2z',
  hourglass:
    'M1 0h10v2h-1v2H9v1H8v2h1v1h1v2h1v2H1v-2h1V8h1V7h1V5H3V4H2V2H1zM4 2v1h1v1h2V3h1V2zM4 10h4V9H7V8H5v1H4z',
  duo: 'M1 1h3v1h1v3H4v1H1V5H0V2h1zM8 1h3v1h1v3h-1v1H8V5H7V2h1zM0 8h1V7h3v1h1v3H0zM7 8h1V7h3v1h1v3H7z',
  terminal: 'M0 1h12v10H0zM1 2v8h10V2zM2 3h2v1h1v1h1v2H5v1H4v1H2V7h1V6h1V5H2zM6 8h4v1H6z',
  flag: 'M1 0h2v1h5v1h4v6H8V7H3v5H1z',
  spark:
    'M5 0h2v3H5zM5 9h2v3H5zM0 5h3v2H0zM9 5h3v2H9zM1 1h2v2H1zM9 1h2v2H9zM9 9h2v2H9zM1 9h2v2H1zM4 4h4v4H4z',
  sunrise: 'M5 0h2v3H5zM1 2h2v2H1zM9 2h2v2H9zM3 6h1V5h4v1h1v2H3zM0 9h12v1H0zM3 11h6v1H3z',
  sun: 'M5 0h2v2H5zM5 10h2v2H5zM0 5h2v2H0zM10 5h2v2h-2zM1 1h2v2H1zM9 1h2v2H9zM1 9h2v2H1zM9 9h2v2H9zM4 3h4v1h1v4H8v1H4V8H3V4h1z',
  moon: 'M5 0h3v1H6v2H5v4h2v1h3V7h2v2h-1v1h-1v1H8v1H4v-1H2v-1H1V8H0V4h1V2h2V1h2Z',
  flame: 'M5 0h2v1h1v2h1v3h1V4h1v2h1v4h-2v1H8v1H7V9H6V7H5v2H4v3H3v-1H1V9H0V5h1V4h1v2h1V4h1V3h1Z',
  star: 'M5 0h2v2h1v2h4v2h-1v1H9v2h1v3H8v-1H7v-1H5v1H4v1H2V9h1V7H1V6H0V4h4V2h1Z',
  bolt: 'M5 0h6v1h-1v1H9v1H8v1H7v1h4v1h-1v1H9v1H8v1H7v1H6v1H5v1H3v-2h1V8h1V7H1V6h1V4h1V3h1V1h1Z',
  back: 'M5 1h2v2H5v2h7v2H5v2h2v2H5V9H3V7H1V5h2V3h2Z',
  save: 'M5 0h2v5h3v1H9v1H8v1H7v1H5V8H4V7H3V6H2V5h3ZM0 9h2v1h8V9h2v3H0Z',
  redo: 'M3 0h2v2H4v1h5v1h2v2h1v3h-1v2H9v1H3v-2h6V9h1V6H9V5H4v1h1v2H3V7H2V6H1V5H0V3h1V2h1V1h1Z',
  check: 'M0 6h2v1h1v1h1V7h1V6h1V5h1V4h1V3h1V2h3v2h-1v1h-1v1H9v1H8v1H7v1H6v1H5v1H3v-1H2V9H1V8H0Z',
  map: 'M0 2h2V1h2v1h2v1h2V2h2V1h2v9h-2v1H8v1H6v-1H4v-1H2v1H0ZM4 3v6h1V3ZM8 4v6h1V4Z',
  clock: 'M3 0h6v1h2v2h1v6h-1v2H9v1H3v-1H1V9H0V3h1V1h2ZM3 2v1H2v6h1v1h6V9h1V3H9V2ZM5 3h2v3h2v2H5Z',
  gem: 'M3 1h6v1h1v1h1v1h1v2h-1v1h-1v1H9v1H8v1H7v1H5v-1H4V9H3V8H2V7H1V6H0V4h1V3h1V2h1ZM3 3v1H2v1h2V4h2V3Z',
  crown: 'M0 2h2v2h2V3h1V1h2v2h1v1h2V2h2v6H0Zm1 7h10v2H1Z',
  skip: 'M0 2h2v1h1v1h2v1h1V2h2v1h1v1h1v1h2v2h-2v1H9v1H8v1H6V7H5v1H3v1H2v1H0Z',
  lock: 'M3 0h6v1h1v4h1v7H1V5h1V1h1ZM4 2v3h4V2Zm1 5v3h2V7Z',
  open: 'M4 0h5v1h1v2H8V2H4v3h7v7H1V5h1V1h2ZM5 7v3h2V7Z',
};
export const gems = ['moon', 'flame', 'star', 'bolt'];
export const icon = (name) =>
  `<svg class="ico" viewBox="0 0 12 12" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" fill-rule="evenodd" d="${shapes[name]}"/></svg>`;
export function drawIcon(ctx, name, x, y, scale, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.fill(new Path2D(shapes[name]), 'evenodd');
  ctx.restore();
}
export function chapter(index, text, year) {
  const key = ['clock', 'map', 'bolt', 'gem', 'crown'][index - 1];
  return `<span class="eyebrow">${icon(key)}${index === 5 ? year : '0' + index} / ${text}</span>`;
}
export function chest(index, opened) {
  const [wood, dark, light] = [
    ['#4268ba', '#253467', '#88cffa'],
    ['#bb4730', '#652335', '#ff9759'],
    ['#8354be', '#412556', '#d19afb'],
    ['#228c7e', '#0a4653', '#6fecd1'],
  ][index];
  const lid = opened
    ? `<path fill="#e79340" d="M5 10h30v11H5z"/><path fill="#47203b" d="M7 12h26v8H7z"/><path fill="#1c142f" d="M5 18h30v3H5z"/>
     <path fill="#fff5ae" d="M4 19h32v2H4z"/>`
    : `<path fill="${dark}" d="M3 19V12H5V9H8V7H32V9H35V12H37V19Z"/>
    <path fill="${wood}" d="M4 13h32v5H4zM6 10h28v2H6z"/>
    <path fill="${light}" d="M6 10h28v2H6zM4 13h32v1H4z"/>
    <path fill="#f79b38" d="M8 8h4v11H8zM28 8h4v11h-4z"/>
    <path fill="#ffdc76" d="M8 8h24v2H8zM8 11h3v7H8zM28 11h3v7h-3z"/>
    <path fill="#ffffc6" d="M8 8h10v1H8zM8 11h2v3H8zM28 11h2v3h-2z"/>`;
  return `<svg class="box-art" viewBox="0 0 40 34" shape-rendering="crispEdges" aria-hidden="true">
    <path fill="#0f0d29" d="M0 30h40v3H0zM1 12H3V9H5V7H8V6H32V7H35V9H37V12H39V30H37V32H3V30H1Z"/>
    ${lid}
    <path fill="${dark}" d="M3 20h34v10H3z"/><path fill="${wood}" d="M4 22h32v4H4z"/>
    <path fill="#c56927" d="M3 19h34v3H3zM3 28h34v2H3zM5 22h4v6H5zM31 22h4v6h-4z"/>
    <path fill="#ffcc5e" d="M3 19h34v2H3zM3 28h34v1H3zM5 22h2v6H5zM31 22h2v6h-2z"/>
    <path fill="#fff7af" d="M3 19h10v1H3zM29 19h8v1h-8zM5 22h1v4H5z"/>
    <path fill="#442339" d="M15 17h10v10H15z"/><path fill="#ffdc70" d="M16 18h8v7h-8z"/>
    <path fill="#583040" d="M18 20h4v2h-1v2h-2v-2h-1Z"/>
  </svg>`;
}

// Coordinates here use the 640 × 320 effects plane. Keep moving pixels away
// from the narrative text and the data marks.
export function ambient(c, t, { page, power, project, choice, opened }) {
  const dot = (x, y, w, h, ink, alpha) => {
    c.fillStyle = ink;
    c.globalAlpha = alpha;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  };
  function twinkle(x, y, phase, ink) {
    const a = (0.5 + 0.5 * Math.sin(phase)) ** 3;
    dot(x, y, 1, 1, ink, 0.32 + 0.68 * a);
    if (a > 0.53) {
      dot(x - 1, y, 3, 1, ink, a * 0.85);
      dot(x, y - 1, 1, 3, ink, a * 0.85);
    }
  }
  if (page === 1 || page === 4) {
    for (let i = 0; i < 32; i++) {
      const x = (i * 181 + 61) % 640;
      const y = (i * 97 + 18) % 172;
      if (x > 83 && x < 557 && y > 21) continue;
      twinkle(x, y, i + t * 0.002, '#fff9d6');
    }
    if (page === 4) {
      for (let i = 0; i < 4; i++) {
        if (!opened.has(i)) continue;
        for (let j = 0; j < 6; j++) {
          const u = (j / 6 + t / 1780) % 1;
          const x = 122 + i * 132 + Math.sin(j * 4.5 + t / 750) * 33;
          dot(
            x,
            139 - u * 48,
            1 + (j % 2),
            2,
            i === choice ? '#fff59b' : '#ffefef',
            Math.sin(u * Math.PI),
          );
        }
      }
    }
  }
  if (page === 2) {
    // Migrating birds and falling water around the clock tower.
    for (let n = 0; n < 3; n++) {
      const x = ((t / 47 + n * 13) % 740) - 55,
        y = 34 + Math.sin(t / 760 + n) * 4 + (n === 1 ? -6 : 0);
      if (x < 185) continue;
      const dy = Math.round(1.6 * Math.sin(t / 127 + n));
      dot(x, y, 3, 1, '#1d355a', 0.89);
      for (const dir of [-1, 1]) {
        dot(x + dir * 2 + 1, y - 1, 1, 1, '#1d355a', 0.89);
        dot(x + dir * 3 + 1, y - 1 + dy, 2, 1, '#1d355a', 0.89);
      }
    }
    if (project >= 1)
      for (let i = 0; i < 12; i++) {
        const u = (t / 820 + i * 0.41) % 1;
        dot(338 + ((i * 7) % 13), 84 + u * 19, 1, 3, '#e2fcff', Math.sin(Math.PI * u) * 0.8);
      }
    for (let i = 0; i < 10; i++) {
      const u = (i * 0.37 + t / 1480) % 1;
      dot(96 + Math.sin(t / 444 + i) * 8, 173 - u * 18, 1, 2, '#fff594', 1 - u);
    }
    if (project === 3) twinkle(619, 80, t * 0.003, '#fff7af');
  }
  if (page === 3) {
    // Brass dial with stepped tracer lights; each charge adds a circuit.
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16;
      const active = (i + Math.floor(t / 96)) % 8 === 0;
      dot(
        319 + Math.cos(a) * 70,
        120 + Math.sin(a) * 70,
        active ? 3 : 2,
        active ? 3 : 2,
        active ? '#fffbc3' : '#94fff0',
        active ? 1 : 0.4,
      );
    }
    for (let i = 0; i < 6 * power; i++) {
      const a = t * 0.00085 + i * 2.4,
        r = 22 + ((i * 17 + t * 0.03) % 58);
      dot(320 + Math.cos(a) * r, 121 + Math.sin(a) * r, 2, 2, '#fffcbb', 1 - (r - 22) / 58);
    }
    for (let i = 0; i < power; i++) {
      for (const dir of [-1, 1]) {
        const u = (t / 1150 + i * 0.31) % 1;
        const y = 121 + (i - 1) * 37 + Math.sin(u * 3) * 10;
        dot(320 + dir * (86 + u * 39), y, 3, 2, '#a4ffea', Math.sin(u * Math.PI));
      }
    }
  }
  if (page === 5)
    for (let i = 0; i < 14; i++)
      twinkle(376 + ((i * 67) % 255), 12 + ((i * 43) % 106), t / 367 + i, '#fff0b1');
  if (page === 6) {
    // Desk light catches dust, and the tiny companion's jet flickers.
    for (let i = 0; i < 18; i++) {
      const u = (i * 0.618 + t / 6400) % 1;
      dot(
        214 + Math.sin(i * 3.15 + t / 1300) * 29,
        85 + u * 43,
        1,
        1,
        '#ffe394',
        0.82 * Math.sin(u * Math.PI),
      );
    }
    dot(157, 195, 2, 3 + Math.round(Math.sin(t / 64) * 2), '#88f8ff', 0.78);
    dot(157, 199 + Math.sin(t / 64) * 2, 1, 1, '#a7fbff', 0.65);
    for (let i = 0; i < 4; i++) twinkle(18 + i * 11, 15 + (i % 2) * 14, t / 549 + i, '#f3fbff');
  }
}

// Fit the font itself so canvas never stretches individual pixel columns.
// For unusually long user-provided names keep a readable minimum and elide the tail.
export function fitPixelText(ctx, value, size, max) {
  let text = String(value);
  function measure() {
    ctx.font = size + 'px "Fusion Pixel", monospace';
    return ctx.measureText(text).width;
  }
  let width = measure();
  if (width > max) {
    const min = Math.min(size, 8);
    size = Math.max(min, Math.floor(size * max / width));
    width = measure();
    while (width > max && size > min) {
      size--;
      width = measure();
    }
    if (width > max) {
      const points = Array.from(text);
      let low = 0, high = points.length;
      while (low < high) {
        const mid = Math.ceil((low + high) / 2);
        text = points.slice(0, mid).join('') + '…';
        if (measure() <= max) low = mid;
        else high = mid - 1;
      }
      text = points.slice(0, low).join('') + '…';
      width = measure();
    }
  }
  return { text, size, width };
}

// Fit the font first. Fusion Pixel's visible glyphs have uneven space above and below.
export function centeredBaseline(ctx, text, centerY) {
  const { actualBoundingBoxAscent, actualBoundingBoxDescent } = ctx.measureText(text);
  return centerY + (actualBoundingBoxAscent - actualBoundingBoxDescent) / 2;
}
