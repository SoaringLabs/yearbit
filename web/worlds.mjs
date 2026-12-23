export const worlds = [
  { name: '初生营地', min: 0 },
  { name: '像素小镇', min: 1e8 },
  { name: '造物之城', min: 10e8 },
  { name: '霓虹都市', min: 50e8 },
  { name: '星际基地', min: 100e8 },
  { name: '星系文明', min: 500e8 },
];

export function worldIndex(tokens) {
  return Math.max(
    0,
    worlds.findLastIndex(({ min }) => tokens >= min),
  );
}

export function tokenAmount(tokens) {
  if (!tokens) return '未记录';
  if (tokens < 1e4) return tokens.toLocaleString('en-US');
  const [unit, suffix] = tokens >= 1e8 ? [1e8, '亿'] : [1e4, '万'];
  const amount = Number((tokens / unit).toFixed(2));
  // A rounded label must never imply the next world has already opened.
  const ceiling = worlds[worldIndex(tokens) + 1]?.min;
  if (amount * unit >= ceiling) return '<' + ceiling / 1e8 + '亿';
  return amount + suffix;
}
