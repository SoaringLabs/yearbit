import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { handlePage } from '../web/render.mjs';
import { paths, origin, metadata, copy } from '../web/site.mjs';
import en from '../web/en.mjs';
import { locale, translate } from '../web/i18n.mjs';
const template = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const get = (route, headers = {}, method = 'GET') =>
  handlePage(new Request('https://untrusted.example' + route, { headers, method }), template);

test('root negotiates by preference and language quality, and is never shared', () => {
  for (const [lang, cookie, expected] of [
    ['ja;q=0.3, en;q=0.7, zh-HK;q=0.9', '', 'zh-Hant'],
    ['ja;q=0, ko-KR;q=0.4', '', 'ko'],
    ['es, fr', '', 'en'],
    ['ja', 'other=x; yearbit_language=zh-CN', 'zh-CN'],
    ['en', 'yearbit_language=invalid', 'en'],
  ]) {
    const response = get('/', { 'Accept-Language': lang, Cookie: cookie });
    assert.equal(response.headers.get('Content-Language'), expected);
    assert.match(response.headers.get('Cache-Control'), /no-store/);
    assert.match(response.headers.get('Vary'), /Accept-Language, Cookie/);
  }
});
test('each language has a real first screen, metadata, alternate links and localized controls before JS', async () => {
  for (const key of Object.values(copy)) assert.ok(Object.hasOwn(en, key), key);
  await Promise.all(
    Object.entries(paths).map(async ([code, path]) => {
      const res = get(path + '?campaign=private', {
        Cookie: 'yearbit_language=ja',
        'Accept-Language': 'ko',
      });
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('Content-Language'), code);
      assert.match(res.headers.get('Content-Security-Policy'), /connect-src 'none'/);
      const html = await res.text();
      assert.doesNotMatch(html, /untrusted|campaign|{{|undefined|yearbit\.recap/);
      assert.ok(html.includes(translate(code, '读取年度存档')));
      assert.ok(html.includes(translate(code, copy.importTitle)));
      assert.match(html, /<h1 class="logo"><img src="\/yearbit-2026.svg" alt="Yearbit 2026/);
      assert.ok(html.includes('href="' + origin + path + '"'));
      for (const [lang, route] of Object.entries({ ...paths, 'x-default': '/' }))
        assert.ok(html.includes(`hreflang="${lang}" href="${origin}${route}"`));
      const schema = JSON.parse(
        html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1],
      );
      assert.equal(schema.inLanguage, code);
      assert.equal(schema.url, origin + path);
      assert.equal(schema.image, metadata(code).image);
      if (code === 'en' || code === 'ko')
        assert.doesNotMatch(html.replace(/<nav>.*?<\/nav>/g, ''), /\p{Script=Han}/u);
    }),
  );
  assert.equal(locale, 'zh-CN');
});
test('only known public URLs are rendered, HEAD and redirects preserve semantics', async () => {
  for (const path of ['/bad', '/web/edge.mjs', '/en/missing', '/foo.png', '/api/recap', '/zh-Hant'])
    assert.equal(get(path).status, 404);
  assert.equal(get('/ZH-tw/?x=1').headers.get('Location'), '/zh-TW?x=1');
  assert.equal(get('/index.html').headers.get('Location'), '/');
  assert.equal(get('/ja', {}, 'POST').status, 405);
  const head = get('/ko', {}, 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});
