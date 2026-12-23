// Run with Node + librsvg after changing the artwork. Website builds use the committed files.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));

const glyphs = {
  Y: '1100011 1100011 1100011 0110110 0011100 0011100 0011100 0011100 0011100',
  E: '1111111 1111111 1100000 1111110 1111110 1100000 1100000 1111111 1111111',
  A: '0011100 0111110 1100011 1100011 1111111 1111111 1100011 1100011 1100011',
  R: '1111110 1111111 1100011 1100011 1111110 1111100 1101110 1100111 1100011',
  B: '1111110 1111111 1100011 1100111 1111110 1100111 1100011 1111111 1111110',
  I: '11111 11111 01110 01110 01110 01110 01110 11111 11111',
  T: '1111111 1111111 0011100 0011100 0011100 0011100 0011100 0011100 0011100',
  2: '0111110 1111111 1100011 0000111 0001110 0011100 0111000 1111111 1111111',
  0: '0111110 1111111 1100011 1100111 1101011 1110011 1100011 1111111 0111110',
  6: '0011110 0111110 1100000 1111110 1111111 1100011 1100011 1111111 0111110',
};
function word(letters, color, x = 0) {
  let path = '';
  for (const c of letters) {
    const rows = glyphs[c].split(' ');
    for (const [y, row] of rows.entries()) {
      for (const run of row.matchAll(/1+/g)) {
        path += `M${x + run.index} ${y}h${run[0].length}v1H${x + run.index}Z`;
      }
    }
    x += rows[0].length + 1;
  }
  return `<path fill="${color}" d="${path}"/>`;
}
function svg(title, w, h, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 8}" height="${h * 8}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges"><title>${title}</title>\n${body}\n</svg>\n`;
}
const robot = readFileSync('yearbit.svg', 'utf8').split('</title>')[1].split('</svg>')[0];
const cream = '#fff7de',
  gold = '#ffda76';
for (const light of [false, true]) {
  const letters =
    word('YEAR', light ? '#111b38' : cream) + word('BIT', light ? '#ad501c' : gold, 32);
  const lockup = `<g transform="translate(0 1)">${robot}</g><g transform="translate(40 7) scale(2)">${letters}</g>`;
  writeFileSync(
    light ? 'yearbit-on-light.svg' : 'yearbit-logo.svg',
    svg('Yearbit', 146, 34, lockup),
  );
}
writeFileSync(
  'yearbit-2026.svg',
  svg('Yearbit 2026', 88, 9, word('YEARBIT', cream) + word('2026', gold, 57)),
);

function png(name, size, source) {
  const bytes = execFileSync('rsvg-convert', ['-w', String(size), '-h', String(size)], {
    input: source,
  });
  if (name) writeFileSync(name, bytes);
  return bytes;
}
for (const name of ['yearbit-logo', 'yearbit-on-light']) {
  writeFileSync(name + '.png', execFileSync('rsvg-convert', ['-w', '2336', name + '.svg']));
}
const mark = readFileSync('yearbit.svg');
png('yearbit.png', 1024, mark);
const tile = svg(
  'Yearbit',
  40,
  40,
  `<path fill="#111a39" d="M0 0h40v40H0z"/><g transform="translate(4 5)">${robot}</g>`,
);
for (const n of [180, 192, 512]) {
  png(n === 180 ? 'apple-touch-icon.png' : `icon-${n}.png`, n, tile);
}
// ICO contains individual PNG frames. Keep the hand-tuned 16px sprite intact.
const frames = [16, 32, 48].map((size) => ({
  size,
  data: png(null, size, size === 16 ? readFileSync('favicon.svg') : mark),
}));
const header = Buffer.alloc(6 + 16 * frames.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(frames.length, 4);
let offset = header.length;
for (const [i, { size, data }] of frames.entries()) {
  const pos = 6 + 16 * i;
  header[pos] = header[pos + 1] = size;
  header.writeUInt16LE(1, pos + 4);
  header.writeUInt16LE(32, pos + 6);
  header.writeUInt32LE(data.length, pos + 8);
  header.writeUInt32LE(offset, pos + 12);
  offset += data.length;
}
writeFileSync('favicon.ico', Buffer.concat([header, ...frames.map((f) => f.data)]));
