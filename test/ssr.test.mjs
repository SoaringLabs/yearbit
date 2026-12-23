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

test('English owns / regardless of language headers or previous preferences', async () => {
  const response = get('/?from=share', {
    'Accept-Language': 'zh-CN,ja;q=0.9',
    Cookie: 'yearbit_language=ko',
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Language'), 'en');
  assert.equal(response.headers.get('Vary'), null);
  assert.equal(metadata('en').url, origin + '/');
  assert.equal(metadata('en').image, origin + '/share/en.png');
  assert.ok((await response.text()).includes('<html lang="en">'));
  for (const path of ['/en', '/EN/']) {
    const old = get(path + '?from=share');
    assert.equal(old.status, 308);
    assert.equal(old.headers.get('Location'), '/?from=share');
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

test('import starts with folder selection and keeps optional locator instructions collapsed', async () => {
  for (const path of Object.values(paths)) {
    const html = await get(path).text();
    const locator = html.match(/<details[^>]*id="locator"[^>]*>/);
    assert.ok(locator);
    assert.doesNotMatch(locator[0], /\bopen\b/);
    assert.ok(html.indexOf('id="drop"') >= 0 && html.indexOf('id="drop"') < locator.index);
    assert.match(html.slice(locator.index).split('</details>')[0], /id="command"/);
  }
});
