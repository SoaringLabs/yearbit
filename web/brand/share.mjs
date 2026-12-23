// Offline artwork only. See web/README.md for the optional generator dependencies.
import { openSync } from 'fontkit';
import { readFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { descriptions, paths, sharePath } from '../site.mjs';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
mkdirSync('share', { recursive: true });
const room = readFileSync('../../rooms.png').toString('base64');
const logo = readFileSync('yearbit-2026.svg', 'utf8')
  .match(/<path[^>]+>/g)
  .join('');
// Use the site's exact glyphs instead of relying on the host font fallback.
const font = openSync('../../service/fusion-pixel.woff2');
function pixelLine(text, centerY, color, shadow = false) {
  const run = font.layout(text);
  const scale = 36 / font.unitsPerEm; // Three output pixels per Fusion Pixel cell.
  const { minX, maxX, minY, maxY } = run.bbox;
  const left = Math.round(600 - ((minX + maxX) * scale) / 2);
  const baseline = Math.round(centerY + ((minY + maxY) * scale) / 2);
  if ((maxX - minX) * scale > 460) throw new Error('Share label too wide: ' + text);
  let pen = 0;
  const paths = run.glyphs.map((glyph, i) => {
    if (!glyph.id) throw new Error('Missing Fusion Pixel glyph in ' + text);
    const { xAdvance, xOffset, yOffset } = run.positions[i];
    const x = pen + xOffset;
    pen += xAdvance;
    const d = glyph.path.toSVG();
    return d ? `<path transform="translate(${x} ${yOffset})" d="${d}"/>` : '';
  }).join('');
  const draw = (y, fill) =>
    `<g transform="translate(${left} ${y}) scale(${scale} ${-scale})" fill="${fill}">${paths}</g>`;
  return (shadow ? draw(baseline + 3, '#101937') : '') + draw(baseline, color);
}
const platforms = pixelLine('Codex + Claude Code', 255, '#27152d');
for (const code of Object.keys(paths)) {
  const caption = descriptions[code][2];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630">
    <image width="1260" height="1890" x="-30" xlink:href="data:image/png;base64,${room}"/>
    <g shape-rendering="crispEdges">
      <g transform="translate(358 107) scale(5.5)" fill="#41264c">${logo.replaceAll(/fill="[^"]+"/g, '')}</g>
      <g transform="translate(358 101) scale(5.5)">${logo}</g>
      <path d="M356 234h488v5h5v43h-5v5H356v-5h-5v-43h5z" fill="#a65134"/>
      <path d="M356 229h488v5h5v43h-5v5H356v-5h-5v-43h5z" fill="#ffdc85"/>
      ${pixelLine(caption, 191, '#fff8df', true)}
      ${platforms}
    </g>
  </svg>`;
  execFileSync('rsvg-convert', ['-o', sharePath(code).slice(1)], { input: svg });
}
