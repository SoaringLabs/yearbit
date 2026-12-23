import { t, locale, onLanguageChange } from './i18n.mjs';
export let worlds;
onLanguageChange(() => {
  worlds = [
    { name: t('初生营地'), min: 0 },
    { name: t('像素小镇'), min: 1e8 },
    { name: t('造物之城'), min: 10e8 },
    { name: t('霓虹都市'), min: 50e8 },
    { name: t('星际基地'), min: 100e8 },
    { name: t('星系文明'), min: 500e8 },
  ];
});

export function worldIndex(tokens) {
  return Math.max(
    0,
    worlds.findLastIndex(({ min }) => tokens >= min),
  );
}

export function tokenAmount(tokens) {
  if (!tokens) return t('未记录');
  const units = {
    en: [
      [1e12, 'T'],
      [1e9, 'B'],
      [1e6, 'M'],
      [1e3, 'K'],
    ],
    ja: [
      [1e8, '億'],
      [1e4, '万'],
    ],
    ko: [
      [1e8, '억'],
      [1e4, '만'],
    ],
    'zh-Hant': [
      [1e8, '億'],
      [1e4, '萬'],
    ],
    'zh-CN': [
      [1e8, '亿'],
      [1e4, '万'],
    ],
  };
  const [unit, suffix] = units[locale].find(([base]) => tokens >= base) || [1, ''];
  if (unit === 1) return tokens.toLocaleString(locale);
  const amount = Number((tokens / unit).toFixed(2));
  // A rounded label must never imply the next world has already opened.
  const ceiling = worlds[worldIndex(tokens) + 1]?.min;
  if (amount * unit >= ceiling) return '<' + tokenAmount(ceiling);
  return amount + suffix;
}
