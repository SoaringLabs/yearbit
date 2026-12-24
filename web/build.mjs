import { origin, paths, sharePath } from './site.mjs';
import { headers } from './render.mjs';
import {
  readFile,
  writeFile,
  mkdir,
  chmod,
  copyFile,
  mkdtemp,
  rm,
  rename,
  readdir,
} from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
await mkdir(dist, { recursive: true });
const out = await mkdtemp(join(dist, '.site-'));
const locator = JSON.parse(await readFile(join(root, 'locator/package.json')));
const useNpm = !process.argv.includes('--local-locator');
if (locator.name !== 'yearbit' || locator.bin?.yearbit !== 'main.mjs')
  throw Error('Expected the yearbit package and executable');
const filename = useNpm ? null : locator.name + '-' + locator.version + '.tgz';
const files = [
  'rooms.png',
  'finale-art.png',
  'web/site.mjs',
  ...Object.keys(paths).map((code) => 'web/brand' + sharePath(code)),
  'web/import.css',
  'web/brand/yearbit.svg',
  'web/brand/yearbit-2026.svg',
  'web/brand/favicon.svg',
  'web/brand/favicon.ico',
  'web/brand/apple-touch-icon.png',
  'web/brand/icon-192.png',
  'web/brand/icon-512.png',
  'web/brand/site.webmanifest',
  'web/i18n.mjs',
  'web/language-menu.mjs',
  'web/en.mjs',
  'web/ja.mjs',
  'web/ko.mjs',
  'web/zh-Hant.mjs',
  'web/localize-report.mjs',
  'web/import.mjs',
  'web/personality.mjs',
  'web/reading.mjs',
  'web/stories.mjs',
  'web/recap.mjs',
  'web/achievements.mjs',
  'web/worlds.mjs',
  'web/finale.mjs',
  'web/settlement.mjs',
  'web/posters.mjs',
  'web/finale.css',
  'web/horizons.webp',
  'web/cosmos.webp',
  'web/heroes.webp',
  'web/crew1.png',
  'web/crew2.png',
  'cli/profile.mjs',
  'web/companions.webp',
  'web/files.mjs',
  'web/scan.mjs',
  'web/lines.mjs',
  'web/worker.mjs',
  'cli/events.mjs',
  'cli/report.mjs',
  'experiment/web/zstd.js',
  'experiment/web/ZSTD-LICENSE.txt',
  ...[
    'style.css',
    'app.js',
    'diary.js',
    'hours.js',
    'intro.js',
    'pixels.js',
    'companions.js',
    'fusion-pixel.woff2',
    'Fusion-Pixel-LICENSE.txt',
  ].map((x) => 'service/' + x),
];
try {
  for (const name of files) {
    const dest = join(out, name.replace(/^(service|web\/brand)\//, ''));
    await mkdir(dirname(dest), { recursive: true });
    await copyFile(join(root, name.replace('ZSTD-LICENSE.txt', 'ZSTD-LICENSE')), dest);
  }
  if (!useNpm)
    execFileSync(
      process.platform === 'win32' ? 'npm.cmd' : 'npm',
      ['pack', './locator', '--offline', '--ignore-scripts', '--pack-destination', out, '--silent'],
      { cwd: root },
    );
  await writeFile(
    join(out, 'web/version.mjs'),
    `export const locatorFile = ${JSON.stringify(filename)};\n` +
      `export const showGitHub = ${process.argv.includes('--preview-github')};\n`,
  );
  await writeFile(
    join(out, '_headers'),
    '/*\n' +
      Object.entries(headers)
        .map(([k, v]) => '  ' + k + ': ' + v + '\n')
        .join(''),
  );
  await writeFile(
    join(out, 'robots.txt'),
    'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n',
  );
  const urls = Object.values(paths).map((path) => '<url><loc>' + origin + path + '</loc></url>');
  await writeFile(
    join(out, 'sitemap.xml'),
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      urls.join('\n') +
      '\n</urlset>\n',
  );
  const site = join(dist, 'site');
  if (
    (await readdir(site).catch(() => [])).length &&
    !(await readFile(join(site, 'web/version.mjs'), 'utf8').catch(() => '')).startsWith(
      'export const locatorFile',
    )
  )
    throw Error('dist/site already contains unrelated files');
  await rm(site, { recursive: true, force: true });
  await chmod(out, 0o755);
  await rename(out, site);
  console.log('Built dist/site · ' + (filename ?? 'npx yearbit'));
} finally {
  await rm(out, { recursive: true, force: true });
}
