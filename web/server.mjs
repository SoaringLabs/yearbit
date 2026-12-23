import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('../dist/site/', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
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
routes.set('/', 'index.html');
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
  if (!name) return res.writeHead(404).end();
  try {
    const body = await readFile(join(dir, name));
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
