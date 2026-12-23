#!/usr/bin/env node
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { spawn } from 'node:child_process';
import { discover, collect } from './read.mjs';
import { report } from './report.mjs';

const files = new Map(
  [
    'app.js',
    'pixels.js',
    'intro.js',
    'diary.js',
    'hours.js',
    'style.css',
    'fusion-pixel.woff2',
    'Fusion-Pixel-LICENSE.txt',
  ].map((file) => ['/' + file, 'service/' + file]),
);
for (const name of ['site', 'i18n', 'en', 'ja', 'ko', 'zh-Hant', 'localize-report'])
  files.set('/web/' + name + '.mjs', 'web/' + name + '.mjs');
files.set('/', 'service/index.html');
for (const file of ['rooms.png', 'finale-art.png']) files.set('/' + file, file);
const types = {
  html: 'text/html; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css',
  woff2: 'font/woff2',
  png: 'image/png',
  txt: 'text/plain',
};

function launch(url) {
  const [cmd, args] =
    process.platform === 'darwin'
      ? ['open', [url]]
      : process.platform === 'win32'
        ? ['rundll32.exe', ['url.dll,FileProtocolHandler', url]]
        : ['xdg-open', [url]];
  const child = spawn(cmd, args, { stdio: 'ignore', windowsHide: true });
  const warn = () => console.log('请手动打开 ' + url);
  child.once('error', warn);
  child.once('exit', (code) => {
    if (code) warn();
  });
  child.unref();
}

async function main() {
  const { values: opts } = parseArgs({
    options: {
      help: { type: 'boolean', short: 'h' },
      'no-open': { type: 'boolean' },
      port: { type: 'string' },
      year: { type: 'string' },
    },
  });
  if (opts.help) {
    console.log(
      'codex-pixel-recap [--year YYYY] [--port 4262] [--no-open]\n自动读取 CODEX_HOME 或 ~/.codex，只在本机运行。按 Ctrl+C 停止。',
    );
    return;
  }
  const now = new Date(),
    year = Number(opts.year ?? now.getFullYear()),
    port = Number(opts.port ?? 4262);
  if (!Number.isInteger(year) || year < 2000 || year > now.getFullYear()) throw Error('年份无效');
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('端口无效');
  const home = process.env.CODEX_HOME ? resolve(process.env.CODEX_HOME) : join(homedir(), '.codex');
  const start = +new Date(year, 0, 1),
    end = Math.min(+now, +new Date(year + 1, 0, 1) - 1);
  const input = await discover(home, end);
  const total = input.files.length;
  if (!total)
    throw Error('没有找到本机会话。请检查 CODEX_HOME 下的 sessions 或 archived_sessions 目录。');
  const progress = { year, done: 0, total };
  let body = null;
  const server = http.createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'",
    );
    const host = '127.0.0.1:' + server.address().port;
    if (
      req.headers.host !== host ||
      (req.headers.origin && req.headers.origin !== 'http://' + host)
    )
      return res.writeHead(403).end();
    if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
    if (req.url === '/api/recap') {
      if (req.headers['sec-fetch-site'] === 'cross-site') return res.writeHead(403).end();
      return res
        .writeHead(body ? 200 : progress.error ? 422 : 202, {
          'Content-Type': 'application/json; charset=utf-8',
        })
        .end(body || JSON.stringify(progress));
    }
    const file = files.get(req.url);
    if (!file) return res.writeHead(404).end();
    try {
      const bytes = await readFile(new URL('../' + file, import.meta.url));
      res.writeHead(200, { 'Content-Type': types[file.split('.').pop()] }).end(bytes);
    } catch {
      res.writeHead(500).end();
    }
  });
  await new Promise((ok, fail) => {
    server.on('error', (e) => {
      if (e.code === 'EADDRINUSE' && !opts.port) server.listen(0, '127.0.0.1');
      else fail(e);
    });
    server.once('listening', ok);
    server.listen(port, '127.0.0.1');
  });
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  console.log(
    '✦ MY CODEX ' +
      year +
      ' · 已找到 ' +
      total +
      ' 份本地存档\n' +
      url +
      '\n仅在本机分析，按 Ctrl+C 停止服务。',
  );
  if (!opts['no-open']) launch(url);
  const t = performance.now();
  try {
    const data = await collect(input, start, end, (n) => {
      progress.done = n;
      if (process.stdout.isTTY && n % 20 === 0)
        process.stdout.write('\r正在读取 ' + n + ' / ' + total + ' …');
    });
    if (data.skipped || data.invalid)
      console.warn(
        '\n有 ' + data.skipped + ' 份文件或目录及 ' + data.invalid + ' 条记录未能读取。',
      );
    const recap = report(data, end);
    body = JSON.stringify(recap);
    console.log(
      '\n已就绪 · ' +
        recap.stats.days +
        ' 个活跃日 · ' +
        recap.stats.messages +
        ' 条消息 · ' +
        ((performance.now() - t) / 1000).toFixed(1) +
        ' 秒',
    );
  } catch (e) {
    progress.error =
      e.message === 'empty'
        ? '这个年份没有可识别的用户消息。请检查年份或存档版本。'
        : '未能完成本地存档分析。';
    console.error(progress.error);
  }
}
main().catch((e) => {
  console.error(e.code === 'EADDRINUSE' ? '端口被占用，请用 --port 0 自动选择端口。' : e.message);
  process.exitCode = 1;
});
