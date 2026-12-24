import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { cast } from '../service/companions.js';
import { fitPixelText } from '../service/pixels.js';
import { setLanguage } from '../web/i18n.mjs';
import {
  defaultFormat,
  defaultLayout,
  formats,
  layouts,
  posterFilename,
  settlement,
} from '../web/settlement.mjs';

const pixelsUrl = pathToFileURL(resolve('service/pixels.js')).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '../pixels.js' && context.parentURL?.endsWith('/web/posters.mjs')) {
      return { url: pixelsUrl, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const { drawPoster, drawStats, previewPoster } = await import('../web/posters.mjs');

class FakePath2D {
  constructor(path) {
    this.path = path;
  }
}

function createContext(canvas) {
  const texts = [];
  const rects = [];
  const images = [];
  const scales = [];
  const ctx = {
    canvas,
    texts,
    rects,
    images,
    scales,
    font: '16px monospace',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineJoin: 'miter',
    imageSmoothingEnabled: true,
    save() {},
    restore() {},
    translate() {},
    scale(x, y) {
      scales.push([x, y]);
    },
    beginPath() {},
    lineTo() {},
    closePath() {},
    fill() {},
    stroke() {},
    fillRect(x, y, w, h) {
      rects.push({ x, y, w, h, fill: this.fillStyle });
    },
    fillText(value, x, y, max) {
      texts.push({ value: String(value), x, y, max, font: this.font, align: this.textAlign });
    },
    strokeText() {},
    measureText(value) {
      const size = Number.parseFloat(this.font) || 16;
      return {
        width: String(value).length * size * 0.6,
        actualBoundingBoxAscent: size * (String(value).startsWith('LV.') ? 0.8 : 0.7),
        actualBoundingBoxDescent: size * 0.1,
      };
    },
    createLinearGradient() {
      return { addColorStop() {} };
    },
    drawImage(img, ...args) {
      images.push({ img, args });
    },
  };
  return ctx;
}

class FakeElement {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.attributes = new Map();
    this.dataset = {};
    this.children = [];
    this.parentNode = null;
    this.listeners = new Map();
    this.className = '';
    this.value = '';
    this.hidden = false;
    this.disabled = false;
    this.focused = false;
    this.clicked = false;
    this.open = false;
    this._text = '';
    this._innerHTML = '';
    if (this.tagName === 'CANVAS') {
      this._width = 300;
      this._height = 150;
      this._ctx = createContext(this);
      this.blobResult = new Blob(['png'], { type: 'image/png' });
    }
  }
  get width() {
    return this._width;
  }
  set width(value) {
    this._width = value;
    if (this.tagName === 'CANVAS') this._ctx = createContext(this);
  }
  get height() {
    return this._height;
  }
  set height(value) {
    this._height = value;
    if (this.tagName === 'CANVAS') this._ctx = createContext(this);
  }
  get textContent() {
    if (this.children.length) return this.children.map((c) => c.textContent).join('');
    return this._text;
  }
  set textContent(value) {
    this.children = [];
    this._text = String(value);
  }
  set innerHTML(html) {
    this._innerHTML = html;
    this.children = [];
    if (this.tagName === 'DIALOG') {
      const header = new FakeElement('header');
      const h2 = new FakeElement('h2');
      const closeBtn = new FakeElement('button');
      header.append(h2, closeBtn);
      const formatBar = new FakeElement('div');
      formatBar.className = 'poster-formats';
      formatBar.setAttribute('role', 'group');
      const nav = new FakeElement('nav');
      const canvas = new FakeElement('canvas');
      canvas.setAttribute('role', 'img');
      const footer = new FakeElement('footer');
      const status = new FakeElement('span');
      status.setAttribute('role', 'status');
      const download = new FakeElement('button');
      download.className = 'download';
      footer.append(status, download);
      this.append(header, formatBar, nav, canvas, footer);
    }
  }
  get innerHTML() {
    return this._innerHTML;
  }
  append(...nodes) {
    for (const node of nodes) {
      node.parentNode = this;
      this.children.push(node);
    }
  }
  remove() {
    if (!this.parentNode) return;
    this.parentNode.children = this.parentNode.children.filter((child) => child !== this);
    this.parentNode = null;
  }
  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }
  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  focus() {
    this.focused = true;
  }
  click() {
    this.clicked = true;
    this.onclick?.();
  }
  showModal() {
    this.open = true;
  }
  close() {
    this.open = false;
    for (const fn of this.listeners.get('close') || []) fn();
  }
  getContext(type) {
    assert.equal(type, '2d');
    return this._ctx;
  }
  toBlob(cb) {
    cb(this.blobResult);
  }
  querySelector(selector) {
    const queue = [...this.children];
    while (queue.length) {
      const node = queue.shift();
      if (matches(node, selector)) return node;
      queue.push(...node.children);
    }
    return null;
  }
}

function matches(node, selector) {
  if (selector === 'header button') {
    return node.tagName === 'BUTTON' && node.parentNode?.tagName === 'HEADER';
  }
  if (selector === '[aria-pressed=true]') {
    return node.getAttribute('aria-pressed') === 'true';
  }
  if (selector === '[role=status]') {
    return node.getAttribute('role') === 'status';
  }
  if (selector.startsWith('.')) {
    return node.className.split(/\s+/).includes(selector.slice(1));
  }
  return node.tagName === selector.toUpperCase();
}

const originalGlobals = {
  document: globalThis.document,
  Path2D: globalThis.Path2D,
  URL: globalThis.URL,
  setTimeout: globalThis.setTimeout,
};

function installDom() {
  const downloads = [];
  const timers = [];
  const body = new FakeElement('body');
  const origAppend = body.append.bind(body);
  body.append = (...nodes) => {
    origAppend(...nodes);
    for (const node of nodes) {
      if (node.tagName === 'A') {
        const origClick = node.click.bind(node);
        node.click = () => {
          downloads.push({ download: node.download, href: node.href });
          origClick();
        };
      }
    }
  };
  globalThis.Path2D = FakePath2D;
  globalThis.document = {
    body,
    createElement(tag) {
      return new FakeElement(tag);
    },
  };
  globalThis.setTimeout = (fn, ms) => {
    timers.push({ fn, ms });
    return timers.length;
  };
  const revoked = [];
  const origCreateObjectURL = originalGlobals.URL.createObjectURL;
  const origRevokeObjectURL = originalGlobals.URL.revokeObjectURL;
  globalThis.URL.createObjectURL = () => 'blob:yearbit-test';
  globalThis.URL.revokeObjectURL = (href) => revoked.push(href);
  return {
    body,
    downloads,
    revoked,
    timers,
    restore() {
      globalThis.document = originalGlobals.document;
      globalThis.Path2D = originalGlobals.Path2D;
      globalThis.setTimeout = originalGlobals.setTimeout;
      globalThis.URL.createObjectURL = origCreateObjectURL;
      globalThis.URL.revokeObjectURL = origRevokeObjectURL;
    },
  };
}

const baseState = {
  year: 2026,
  world: 4,
  title: '长跑型造物者',
  companion: '晶石工匠',
  badge: ['火', '长跑健将', 'private badge details', '#ff9759'],
  badgeIcon: 'flame',
  earned: ['owl', 'week'],
  achievement: 'owl',
  stats: {
    days: 224,
    messages: 9060,
    rawTokens: 30176000000,
    topProject: 'secret-top-project',
    peakProject: 'secret-peak-project',
  },
};

function makeArt(overrides = {}) {
  const data = settlement({ ...baseState, ...overrides });
  const bgCalls = [];
  const heroCalls = [];
  return {
    data,
    bgCalls,
    heroCalls,
    background(ctx, x, w, h) {
      bgCalls.push({ x, w, h });
    },
    character(ctx, x, floor, size) {
      heroCalls.push({ x, floor, size });
    },
  };
}

let env;
afterEach(() => {
  env?.restore();
  env = undefined;
  setLanguage('zh-CN');
});

test('settlement exposes landscape and portrait format specs while preserving A/B/C defaults', () => {
  assert.deepEqual(Object.keys(layouts), ['A', 'B', 'C']);
  assert.equal(defaultLayout, 'C');
  assert.equal(defaultFormat, 'landscape');
  assert.deepEqual(
    { w: formats.landscape.width, h: formats.landscape.height },
    { w: 1920, h: 1080 },
  );
  assert.deepEqual({ w: formats.portrait.width, h: formats.portrait.height }, { w: 1080, h: 1440 });
  const data = settlement(baseState);
  assert.equal(posterFilename(data, 'C', 'landscape'), 'Yearbit-2026-星际基地-C.png');
  assert.equal(posterFilename(data, 'A', 'landscape'), 'Yearbit-2026-星际基地-A.png');
  assert.equal(posterFilename(data, 'C', 'portrait'), 'Yearbit-2026-星际基地-portrait.png');
  assert.doesNotMatch(posterFilename(data, 'C', 'portrait'), /secret/);
});

test('original 3 landscape layouts and live stage rendering remain intact', () => {
  env = installDom();
  for (const style of ['A', 'B', 'C']) {
    const canvas = new FakeElement('canvas');
    const art = makeArt();
    drawPoster(canvas, art, style);
    assert.equal(canvas.width, 1920);
    assert.equal(canvas.height, 1080);
    assert.equal(art.bgCalls.length, 1);
    assert.equal(art.heroCalls.length, 1);
    assert.match(canvas.getAttribute('aria-label'), new RegExp(layouts[style]));
    const rendered = canvas
      .getContext('2d')
      .texts.map((t) => t.value)
      .join(' | ');
    assert.ok(rendered.includes('星际基地'), style);
    assert.ok(rendered.includes('长跑型造物者'), style);
    assert.ok(rendered.includes('晶石工匠'), style);
    assert.doesNotMatch(rendered, /secret-top-project|secret-peak-project/);
  }
  const liveCanvas = new FakeElement('canvas');
  drawPoster(liveCanvas, makeArt(), 'A', { live: true, mobile: false });
  assert.equal(liveCanvas.width, 1920);
  assert.equal(liveCanvas.height, 960);

  const mobileCanvas = new FakeElement('canvas');
  const mobileArt = makeArt();
  drawPoster(mobileCanvas, mobileArt, 'A', { live: true, mobile: true });
  assert.equal(mobileArt.heroCalls[0].x, mobileCanvas.width / 2);
  assert.equal(mobileCanvas.width, 1024);
  assert.equal(mobileCanvas.height, 1180);
});

test('panorama centers both glyph bounds on the divider across live and exported sizes', () => {
  env = installDom();
  for (const options of [{ live: true }, { live: true, mobile: true }, { live: false }]) {
    const canvas = new FakeElement('canvas');
    const art = makeArt();
    drawPoster(canvas, art, 'A', options);
    const ctx = canvas.getContext('2d');
    const divider = ctx.rects.find((rect) => rect.fill === '#8c92a8');
    for (const value of [art.data.level + '  ' + art.data.name, art.data.title]) {
      const entry = ctx.texts.find((item) => item.value === value);
      ctx.font = entry.font;
      const { actualBoundingBoxAscent, actualBoundingBoxDescent } = ctx.measureText(value);
      const center = entry.y + (actualBoundingBoxDescent - actualBoundingBoxAscent) / 2;
      assert.equal(center, divider.y + divider.h / 2);
    }
  }
});

test('nameplates, mixed sizes and metric rows share their intended vertical centers', () => {
  env = installDom();
  const art = makeArt();
  function check(canvas, value, expected) {
    const ctx = canvas.getContext('2d');
    const entry = ctx.texts.find((item) => item.value === value);
    assert.ok(entry, value);
    ctx.font = entry.font;
    const { actualBoundingBoxAscent, actualBoundingBoxDescent } = ctx.measureText(value);
    const center = entry.y + (actualBoundingBoxDescent - actualBoundingBoxAscent) / 2;
    assert.ok(Math.abs(center - expected) < 0.001, value);
  }
  for (const [style, options, center] of [
    ['A', { live: true }, 488],
    ['A', { live: true, mobile: true }, 681],
    ['A', {}, 552],
    ['B', {}, 531],
    ['C', {}, 362.5],
    ['C', { format: 'portrait' }, 766],
  ]) {
    const canvas = new FakeElement('canvas');
    drawPoster(canvas, art, style, options);
    check(canvas, art.data.companion, center);
    if (style === 'B') check(canvas, '随行搭档', center);
    if (style === 'C' && !options.format) {
      check(canvas, art.data.metrics[2].value, 353);
      check(canvas, 'TOKEN', 353);
    }
  }
  for (const mobile of [true, false]) {
    const canvas = new FakeElement('canvas');
    drawStats(canvas, art.data, mobile);
    art.data.metrics.forEach(({ label }, i) => {
      check(canvas, label, mobile ? 990 + Math.floor(i / 2) * 130 : 482);
    });
  }
});

test('portrait poster renders native 1080x1440 composition highlighting world, character, persona, and stats without project names', () => {
  env = installDom();
  const canvas = new FakeElement('canvas');
  const art = makeArt();
  drawPoster(canvas, art, 'C', { format: 'portrait' });

  assert.equal(canvas.width, 1080);
  assert.equal(canvas.height, 1440);
  assert.equal(
    canvas.getAttribute('aria-label'),
    formats.portrait.title + '，' + art.data.description,
  );
  assert.doesNotMatch(canvas.getAttribute('aria-label'), /secret/);

  // World background preserves native 2:1 proportion and centers horizontally (not cropping a landscape poster).
  assert.equal(art.bgCalls.length, 1);
  assert.equal(art.bgCalls[0].w, art.bgCalls[0].h * 2);
  assert.equal(art.bgCalls[0].x, (1080 - art.bgCalls[0].w) / 2);

  // Character callback is invoked cleanly centered on the portrait stage.
  assert.equal(art.heroCalls.length, 1);
  assert.equal(art.heroCalls[0].x, 540);
  assert.ok(art.heroCalls[0].size >= 300);

  const ctx = canvas.getContext('2d');
  const rendered = ctx.texts.map((entry) => entry.value);
  const joined = rendered.join(' | ');
  for (const expected of [
    'YEARBIT',
    '2026 AI 使用年报',
    'LV.5  星际基地',
    '晶石工匠',
    '年度人格',
    '长跑型造物者',
    '活跃天数',
    '224',
    '发送消息',
    '9,060',
    'Token 用量',
    '301.76亿',
    '隐藏成就',
    '2/24',
    '年度荣誉',
    '年度徽章',
    '长跑健将',
    '夜行动物',
  ]) {
    assert.ok(rendered.includes(expected), `missing portrait text: ${expected}`);
  }
  assert.doesNotMatch(joined, /secret-top-project|secret-peak-project|private badge details/);
  // Two honors produce two medal stamps.
  assert.equal(ctx.images.length, 2);

  // Single honor (no equipped achievement) also renders cleanly without crashing.
  const singleCanvas = new FakeElement('canvas');
  const singleArt = makeArt({ achievement: null });
  drawPoster(singleCanvas, singleArt, 'C', { format: 'portrait' });
  assert.equal(singleCanvas.width, 1080);
  assert.equal(singleCanvas.height, 1440);
  assert.equal(singleCanvas.getContext('2d').images.length, 1);
  assert.doesNotMatch(
    singleCanvas
      .getContext('2d')
      .texts.map((t) => t.value)
      .join(' '),
    /夜行动物/,
  );
});

test('portrait and landscape posters support 12+ personas via the passed character callback without assuming 4', () => {
  env = installDom();
  assert.equal(cast.length, 12);
  for (const [index, persona] of cast.entries()) {
    for (let world = 0; world < 6; world++) {
      const art = makeArt({ world, title: persona.title, companion: persona.name });
      for (const style of ['A', 'B', 'C', 'portrait']) {
        const canvas = new FakeElement('canvas');
        drawPoster(canvas, art, style);
        const texts = canvas.getContext('2d').texts.map((entry) => entry.value);
        assert.ok(texts.includes(persona.title), [index, world, style].join('/'));
        assert.ok(texts.includes(persona.name));
        assert.doesNotMatch(texts.join(' '), /secret-|private badge/);
      }
      assert.equal(art.heroCalls.length, 4);
    }
  }
});

test('single share dialog defaults to landscape C, switches cleanly to portrait 1080x1440, and remembers landscape layout', () => {
  env = installDom();
  const art = makeArt();
  const dialog = previewPoster(art);

  const formatBar = dialog.querySelector('.poster-formats');
  const nav = dialog.querySelector('nav');
  const canvas = dialog.querySelector('canvas');
  const status = dialog.querySelector('[role=status]');
  const save = dialog.querySelector('.download');

  // Default state: recommended landscape C (1920x1080).
  assert.equal(dialog.open, true);
  assert.equal(dialog.dataset.format, 'landscape');
  assert.equal(nav.hidden, false);
  assert.equal(canvas.width, 1920);
  assert.equal(canvas.height, 1080);
  assert.match(status.textContent, /1920 × 1080/);
  assert.match(status.textContent, /不含项目名/);

  const [landscapeBtn, portraitBtn] = formatBar.children;
  const [btnA, btnB, btnC] = nav.children;
  assert.equal(landscapeBtn.getAttribute('aria-pressed'), 'true');
  assert.equal(portraitBtn.getAttribute('aria-pressed'), 'false');
  assert.equal(btnC.getAttribute('aria-pressed'), 'true');
  assert.equal(btnC.focused, true);

  // Choose layout B in landscape.
  btnB.click();
  assert.equal(btnB.getAttribute('aria-pressed'), 'true');
  assert.equal(btnC.getAttribute('aria-pressed'), 'false');
  assert.equal(canvas.width, 1920);
  assert.equal(canvas.height, 1080);

  // Switch to portrait 1080x1440.
  portraitBtn.click();
  assert.equal(dialog.dataset.format, 'portrait');
  assert.equal(nav.hidden, true);
  assert.equal(landscapeBtn.getAttribute('aria-pressed'), 'false');
  assert.equal(portraitBtn.getAttribute('aria-pressed'), 'true');
  assert.equal(canvas.width, 1080);
  assert.equal(canvas.height, 1440);
  assert.match(status.textContent, /1080 × 1440/);
  assert.match(status.textContent, /不含项目名/);

  // Save in portrait mode uses portrait suffix and reuses current pairing.
  save.click();
  assert.equal(env.downloads.length, 1);
  assert.equal(env.downloads[0].download, 'Yearbit-2026-星际基地-portrait.png');

  // Failed export surfaces error message and recovers on format switch.
  canvas.blobResult = null;
  save.click();
  assert.equal(save.disabled, false);
  assert.equal(status.textContent, '海报生成失败，请重试');
  canvas.blobResult = new Blob(['png'], { type: 'image/png' });

  // Switch back to landscape restores layout B and clears error status.
  landscapeBtn.click();
  assert.equal(dialog.dataset.format, 'landscape');
  assert.equal(nav.hidden, false);
  assert.equal(btnB.getAttribute('aria-pressed'), 'true');
  assert.equal(canvas.width, 1920);
  assert.equal(canvas.height, 1080);
  assert.match(status.textContent, /1920 × 1080/);

  save.click();
  assert.equal(env.downloads.length, 2);
  assert.equal(env.downloads[1].download, 'Yearbit-2026-星际基地-B.png');
  assert.equal(env.timers.length, 2);
  for (const timer of env.timers) timer.fn();
  assert.deepEqual(env.revoked, ['blob:yearbit-test', 'blob:yearbit-test']);

  // Close removes dialog.
  dialog.querySelector('header button').click();
  assert.equal(dialog.open, false);
  assert.equal(env.body.children.includes(dialog), false);
});

test('portrait poster and format labels update across locales via i18n', () => {
  env = installDom();
  setLanguage('en');
  assert.equal(formats.landscape.label, 'Landscape');
  assert.equal(formats.portrait.label, 'Portrait');
  assert.equal(formats.portrait.title, 'Portrait poster');

  const art = makeArt({
    title: 'Marathon Maker',
    companion: 'Gemsmith',
    badge: ['Fire', 'Marathoner', 'private', '#ff9759'],
  });
  const canvas = new FakeElement('canvas');
  drawPoster(canvas, art, 'C', { format: 'portrait' });
  const rendered = canvas
    .getContext('2d')
    .texts.map((entry) => entry.value)
    .join(' | ');
  assert.ok(rendered.includes('Maker type'));
  assert.ok(rendered.includes('Marathon Maker'));
  assert.ok(rendered.includes('Gemsmith'));
  assert.ok(rendered.includes('Honors'));
  assert.doesNotMatch(rendered, /\p{Script=Han}/u);
  assert.doesNotMatch(rendered, /secret/);
});

test('each standalone format names the AI recap and only the imported platforms in five languages', () => {
  env = installDom();
  for (const [locale, heading] of Object.entries({
    'zh-CN': '2026 AI 使用年报',
    'zh-Hant': '2026 AI 使用年報',
    en: 'My 2026 AI Year in Review',
    ja: '2026年 AI利用レポート',
    ko: '2026 AI 사용 연말결산',
  })) {
    setLanguage(locale);
    for (const sources of [['Codex'], ['Claude Code'], ['Claude Code', 'Codex'], []]) {
      const art = makeArt({ sources: [...sources, 'private-folder'] });
      for (const [style, options] of [
        ['A', { live: true }],
        ['A', { live: true, mobile: true }],
        ['A', {}],
        ['B', {}],
        ['C', {}],
        ['C', { format: 'portrait' }],
      ]) {
        const canvas = new FakeElement('canvas');
        drawPoster(canvas, art, style, options);
        const visible = canvas.getContext('2d').texts.map(({ value }) => value);
        assert.ok(visible.includes(heading), [locale, style, options.format].join('/'));
        for (const content of [visible.join(' '), canvas.getAttribute('aria-label')]) {
          assert.ok(content.includes(heading));
          for (const name of ['Codex', 'Claude Code'])
            assert.equal(content.includes(name), sources.includes(name));
          assert.doesNotMatch(content, /private-folder|secret-top-project|secret-peak-project/);
        }
      }
    }
  }
});

test('paired honors on compact landscape posters fit at the same size', () => {
  env = installDom();
  setLanguage('en');
  const art = makeArt({
    badge: ['Fire', 'Night light', 'private', '#ff9759'],
    earned: ['weekend'],
    achievement: 'weekend',
  });
  for (const [style, width] of [['B', 161], ['C', 128]]) {
    const canvas = new FakeElement('canvas');
    drawPoster(canvas, art, style);
    const ctx = canvas.getContext('2d');
    const names = art.data.honors.map(({ name }) => ctx.texts.find((item) => item.value === name));
    assert.equal(names.length, 2);
    assert.equal(names[0].font, names[1].font);
    for (const entry of names) {
      ctx.font = entry.font;
      assert.ok(ctx.measureText(entry.value).width <= width);
    }
  }
});

test('long poster titles fit their slot by font size without horizontal distortion', () => {
  env = installDom();
  const title = 'The Midnight Workshop Project Architect';
  for (const [style, limit] of [['A', 225], ['B', 505], ['C', 380]]) {
    const canvas = new FakeElement('canvas');
    drawPoster(canvas, makeArt({ title }), style);
    const ctx = canvas.getContext('2d');
    const rendered = ctx.texts.find((entry) => entry.value === title);
    assert.ok(rendered, style);
    ctx.font = rendered.font;
    const width = ctx.measureText(title).width;
    assert.ok(width <= limit, style + ' must fit without cropping');
    assert.equal(rendered.max, undefined, style + ' must not squeeze letters');
  }
});

test('extreme names elide at the minimum size and preserve complete emoji code points', () => {
  const ctx = createContext({});
  const fitted = fitPixelText(ctx, '🌟'.repeat(100), 22, 95);
  assert.equal(fitted.size, 8);
  assert.match(fitted.text, /^🌟+…$/u);
  assert.ok(fitted.width <= 95);
});
