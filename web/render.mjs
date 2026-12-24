import { languages, translate } from './i18n.mjs';
import { origin, paths, metadata, schemaFor, copy } from './site.mjs';

export const headers = {
  'Content-Security-Policy':
    "default-src 'none'; manifest-src 'self'; media-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob:; worker-src 'self'; font-src 'self'; connect-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-cache',
};
const entries = Object.entries(paths);
const alternates = [...entries, ['x-default', '/']]
  .map(([lang, path]) => `<link rel="alternate" hreflang="${lang}" href="${origin}${path}" />`)
  .join('\n    ');
const escape = (text) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

// Never set the browser's mutable locale in a Worker shared by concurrent requests.
export function renderPage(template, code) {
  const tr = (key, ...values) => translate(code, key, ...values);
  const values = {
    ...metadata(code),
    lang: code,
    question: tr('这一年，你和 {0} 一起创造了什么？', 'AI'),
    start: tr('读取年度存档'),
    privacy: tr('本地解析'),
    demo: tr('体验示例'),
    ...Object.fromEntries(Object.entries(copy).map(([id, key]) => [id, tr(key)])),
  };
  return template.replace(/{{(\w+)}}/g, (_, id) => {
    if (id === 'alternates') return alternates;
    if (id === 'languageLinks')
      return entries
        .map(
          ([lang, path]) =>
            `<a lang="${lang}" hreflang="${lang}" href="${path}">${languages[lang]}</a>`,
        )
        .join(' · ');
    if (id === 'schema') return schemaFor(code);
    return escape(values[id]);
  });
}

export function handlePage(request, template) {
  const { pathname, search } = new URL(request.url);
  if (!['GET', 'HEAD'].includes(request.method))
    return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET, HEAD' } });
  const normalized = pathname === '/' ? '/' : pathname.replace(/\/$/, '').toLowerCase();
  const match = entries.find(([, path]) => path.toLowerCase() === normalized);
  const canonical = normalized === '/en' || pathname === '/index.html' ? paths.en : match?.[1];
  if (!canonical) return new Response(null, { status: 404, headers });
  if (pathname !== canonical)
    return new Response(null, {
      status: 308,
      headers: { ...headers, Location: canonical + search },
    });
  const code = match[0];
  return new Response(request.method === 'HEAD' ? null : renderPage(template, code), {
    headers: {
      ...headers,
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Language': code,
    },
  });
}
