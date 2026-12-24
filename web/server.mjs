import { handlePage } from './render.mjs';
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const template = await readFile(new URL('./index.html', import.meta.url), 'utf8');
const dir = fileURLToPath(new URL('../dist/site/', import.meta.url));
const types = {
  '.xml': 'application/xml; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.tgz': 'application/octet-stream',
  '.txt': 'text/plain; charset=utf-8',
};
const routes = new Map(
  (await readdir(dir, { recursive: true }))
    .filter((name) => types[extname(name)])
    .map((name) => ['/' + name.split(sep).join('/'), name]),
);

const headers = Object.fromEntries(
  (await readFile(join(dir, '_headers'), 'utf8'))
    .trim()
    .split('\n')
    .slice(1)
    .map((line) => line.trim().split(': ')),
);
const server = createServer(async (req, res) => {
  for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
  if (!['127.0.0.1', 'localhost'].includes(req.headers.host?.split(':')[0]))
    return res.writeHead(403).end();
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
  const name = routes.get(req.url.split('?')[0]);
  if (!name) {
    const request = new Request('http://127.0.0.1' + req.url, {
      method: req.method,
      headers: req.headers,
    });
    const response = handlePage(request, template);
    return res
      .writeHead(response.status, Object.fromEntries(response.headers))
      .end(await response.text());
  }
  try {
    const body = await readFile(join(dir, name));
    if (name.endsWith('.mp3')) {
      res.setHeader('Accept-Ranges', 'bytes');
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
      if (range) {
        const start = Number(range[1]);
        const end = Math.min(Number(range[2] || body.length - 1), body.length - 1);
        if (start > end)
          return res.writeHead(416, { 'Content-Range': 'bytes */' + body.length }).end();
        return res.writeHead(206, {
          'Content-Type': 'audio/mpeg',
          'Content-Range': `bytes ${start}-${end}/${body.length}`,
          'Content-Length': end - start + 1,
        }).end(body.subarray(start, end + 1));
      }
    }
    res
      .writeHead(200, { 'Content-Type': types[extname(name)], 'Content-Length': body.length })
      .end(body);
  } catch {
    res.writeHead(404).end();
  }
});
server.listen(Number(process.env.PORT ?? 4263), '127.0.0.1', () =>
  console.log('http://127.0.0.1:' + server.address().port + '/'),
);
