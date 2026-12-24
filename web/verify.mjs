import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { locatorFile } from '../dist/site/web/version.mjs';

import { origin as publicOrigin, paths, metadata, copy, sharePath } from './site.mjs';
import { translate } from './i18n.mjs';
const site = fileURLToPath(new URL('../dist/site/', import.meta.url));
const worker = process.argv.includes('--worker');
const production = process.argv.includes('--production');
const server =
  production || worker
    ? null
    : spawn(process.execPath, ['web/server.mjs'], {
        env: { ...process.env, PORT: '0' },
        stdio: ['ignore', 'pipe', 'inherit'],
      });
try {
  let origin = worker ? 'http://127.0.0.1:8797' : publicOrigin;
  if (server) {
    const [chunk] = await once(server.stdout, 'data');
    origin = new URL(chunk.toString().trim()).origin;
  } else if (production) {
    assert.equal(locatorFile, null, 'Build the production version before checking the live site.');
    const target = origin + '/web/version.mjs?check=1';
    const redirect = await fetch(target.replace('https:', 'http:'), { redirect: 'manual' });
    assert.equal(redirect.status, 301);
    assert.equal(redirect.headers.get('location'), target);
  }
  const files = await readdir(site, { recursive: true, withFileTypes: true });
  for (const file of files) {
    if (file.isDirectory()) continue;
    assert.ok(file.isFile());
    const local = join(file.parentPath, file.name);
    const route = '/' + local.slice(site.length).replaceAll('\\', '/');
    if (route === '/_headers') continue;
    assert.notEqual(route, '/index.html', 'Static HTML would bypass the Worker');
    const response = await fetch(origin + route, {
      redirect: 'error',
    });
    assert.equal(response.status, 200, route);
    assert.ok(
      Buffer.from(await response.arrayBuffer()).equals(await readFile(local)),
      'Different content at ' + route,
    );
    assert.match(response.headers.get('content-security-policy'), /connect-src 'none'/);
    if (file.name.endsWith('.mjs'))
      assert.match(response.headers.get('content-type'), /javascript/);
    if (/\.(html|m?js|css)$/.test(file.name))
      assert.doesNotMatch(
        await readFile(local, 'utf8'),
        /\/Users\/|snapshot\.json|\.t3\/scratch|\.codex\/auth/,
      );
  }
  for (const path of [
    '/web/edge.mjs',
    '/web/render.mjs',
    '/web/index.html',
    '/unknown-locale',
    '/api/recap',
    '/snapshot.json',
    '/service/snapshot.json',
    '/experiment/result.json',
    '/cli/read.mjs',
    '/locator/main.mjs',
    '/.env',
    '/_headers',
  ])
    assert.equal((await fetch(origin + path)).status, 404, path);
  assert.equal((await fetch(origin, { method: 'POST', body: 'test' })).status, 405);
  const root = await fetch(origin, {
    headers: { 'Accept-Language': 'ko-KR', cookie: 'yearbit_language=ja' },
    redirect: 'error',
  });
  assert.equal(root.headers.get('content-language'), 'en');
  const legacy = await fetch(origin + '/en?from=share', { redirect: 'manual' });
  assert.equal(legacy.status, 308);
  assert.equal(new URL(legacy.headers.get('location'), origin).href, origin + '/?from=share');
  const map = await (await fetch(origin + '/sitemap.xml')).text();
  assert.ok(
    (await (await fetch(origin + '/robots.txt')).text()).includes(
      'Sitemap: ' + publicOrigin + '/sitemap.xml',
    ),
  );
  for (const [code, path] of Object.entries(paths)) {
    const response = await fetch(origin + path, {
      redirect: 'error',
      headers: { cookie: 'yearbit_language=ko' },
    });
    const page = await response.text();
    const meta = metadata(code);
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('content-language'), code);
    assert.match(response.headers.get('content-security-policy'), /connect-src 'none'/);
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
    assert.ok(page.includes('<html lang="' + code + '">'));
    assert.ok(page.includes('<link rel="canonical" href="' + meta.url + '"'));
    assert.ok(map.includes('<loc>' + meta.url + '</loc>'));
    assert.ok(page.includes(translate(code, copy.importTitle)));
    assert.ok(page.includes(translate(code, '读取年度存档')));
    assert.ok(page.includes('<meta property="og:image" content="' + meta.image + '"'));
    assert.ok(page.includes('<meta name="twitter:image" content="' + meta.image + '"'));
    assert.equal((page.match(/<link rel="alternate" hreflang=/g) || []).length, 6);
    assert.doesNotMatch(page, /{{|snapshot\.json|\/Users\//);
    const card = await readFile(join(site, sharePath(code)));
    assert.equal(card.readUInt32BE(16), 1200);
    assert.equal(card.readUInt32BE(20), 630);
  }
  const landing = await fetch(origin + '/zh-CN');
  assert.equal(landing.status, 200);
  const html = await landing.text();
  assert.match(html, /选择 2026 年度存档/);
  assert.doesNotMatch(html, /id="year"|所选年份/);
  assert.match(html, /<title>Yearbit 2026/);
  assert.match(html, /rel="icon"[^>]+href="\/favicon.svg"/);
  assert.match(html, /rel="apple-touch-icon" href="\/apple-touch-icon.png"/);
  assert.match(html, /rel="manifest" href="\/site.webmanifest"/);
  assert.match(landing.headers.get('content-security-policy'), /manifest-src 'self'/);
  const getAsset = async (path, mime) => {
    const asset = await fetch(origin + path);
    assert.equal(asset.status, 200, path);
    const type = asset.headers.get('content-type')?.split(';')[0];
    assert.ok([mime].flat().includes(type), path + ' returned ' + type);
    return Buffer.from(await asset.arrayBuffer());
  };
  assert.match(landing.headers.get('content-security-policy'), /media-src 'self'/);
  await getAsset('/web/sunny-workshop.mp3', 'audio/mpeg');
  for (const name of ['crew1', 'crew2']) {
    const png = await getAsset('/web/' + name + '.png', 'image/png');
    assert.equal(png.readUInt32BE(16), png.readUInt32BE(20));
    assert.equal(png[25], 6); // RGBA
  }
  for (const name of ['companions', 'heroes', 'horizons', 'cosmos']) {
    const atlas = await getAsset('/web/' + name + '.webp', 'image/webp');
    assert.equal(atlas.toString('ascii', 8, 12), 'WEBP');
  }
  for (const name of ['favicon', 'yearbit', 'yearbit-2026'])
    assert.match(
      (await getAsset('/' + name + '.svg', 'image/svg+xml')).toString(),
      /<title>Yearbit/,
    );
  const ico = await getAsset('/favicon.ico', ['image/x-icon', 'image/vnd.microsoft.icon']);
  assert.equal(ico.readUInt16LE(4), 3);
  assert.deepEqual([ico[6], ico[22], ico[38]], [16, 32, 48]);
  const manifest = JSON.parse(await getAsset('/site.webmanifest', 'application/manifest+json'));
  assert.equal(manifest.short_name, 'Yearbit');
  assert.deepEqual(
    manifest.icons.map((i) => i.sizes),
    ['192x192', '512x512'],
  );
  for (const { src, sizes } of [
    ...manifest.icons,
    { src: '/apple-touch-icon.png', sizes: '180x180' },
  ]) {
    const png = await getAsset(src, 'image/png');
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), sizes);
  }
  if (locatorFile) {
    const manifest = JSON.parse(
      execFileSync('tar', ['-xOzf', join(site, locatorFile), 'package/package.json'], {
        encoding: 'utf8',
      }),
    );
    assert.equal(manifest.name, 'yearbit');
    assert.equal(manifest.license, 'MIT');
    assert.equal(manifest.bin.yearbit, 'main.mjs');
    const listing = execFileSync('tar', ['-tzf', join(site, locatorFile)], { encoding: 'utf8' })
      .trim()
      .split('\n')
      .sort();
    assert.deepEqual(listing, [
      'package/LICENSE',
      'package/README.md',
      'package/find.mjs',
      'package/language.mjs',
      'package/main.mjs',
      'package/package.json',
    ]);
  } else if (production) {
    assert.equal(locatorFile, null);
    assert.ok(!files.some((file) => file.name.endsWith('.tgz')));
    assert.match(await readFile(join(site, 'web/import.mjs'), 'utf8'), /'npx yearbit'/);
  }
  console.log(
    origin,
    '· Five SSR pages, SEO, static assets, CSP, private routes and Yearbit distribution verified.',
  );
} finally {
  server?.kill();
}
