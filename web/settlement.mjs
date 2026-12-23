import { comma, t, onLanguageChange } from './i18n.mjs';
import { worlds, tokenAmount } from './worlds.mjs';
import { achievements } from './achievements.mjs';

export let layouts;
export let formats;
onLanguageChange(() => {
  layouts = { A: t('沉浸式全景'), B: t('RPG 结算面板'), C: t('年度纪念海报') };
  formats = {
    landscape: { label: t('横版'), width: 1920, height: 1080 },
    portrait: { label: t('竖版'), title: t('竖版海报'), width: 1080, height: 1440 },
  };
});
export const defaultLayout = 'C';
export const defaultFormat = 'landscape';

export function posterFilename(data, style = defaultLayout, format = defaultFormat) {
  return data.filename + '-' + (format === 'portrait' ? 'portrait' : style) + '.png';
}

export function reportHeader(year, sources, example) {
  const platforms = ['Codex', 'Claude Code'].filter((name) => sources?.includes(name));
  return {
    heading: t('{0} AI 使用年报', year),
    brand:
      ['YEARBIT', platforms.join(' + ')].filter(Boolean).join('  ·  ') +
      (example ? '  ' + t('·  示例') : ''),
  };
}

// Use an explicit allowlist. Neither project names nor the detailed report belong in a poster.
export function settlement({
  year,
  sources,
  example,
  world,
  title,
  companion,
  badge,
  badgeIcon,
  earned,
  achievement,
  stats,
}) {
  const honors = [
    {
      label: t('年度徽章'),
      name: badge[1],
      icon: badgeIcon,
      color: badge[3],
    },
  ];
  if (achievement && earned?.includes(achievement)) {
    honors.push({
      label: t('隐藏成就'),
      name: achievements[achievement][0],
      icon: achievements[achievement][2],
      color: '#ffdf8c',
    });
  }
  const metrics = [
    { label: t('活跃天数'), value: String(stats.days), icon: 'clock' },
    { label: t('发送消息'), value: stats.messages.toLocaleString('en-US'), icon: 'map' },
    { label: t('Token 用量'), value: tokenAmount(stats.rawTokens), icon: 'star' },
    {
      label: t('隐藏成就'),
      value: earned ? earned.length + '/' + Object.keys(achievements).length : t('未统计'),
      icon: 'crown',
    },
  ];
  const { heading, brand } = reportHeader(year, sources, example);
  const level = 'LV.' + (world + 1);
  const name = worlds[world].name;
  const description = [
    heading,
    brand,
    level,
    name,
    title,
    companion,
    ...metrics.map((m) => m.label + ' ' + m.value),
    ...honors.map((h) => h.label + ' ' + h.name),
  ].join(comma());
  return {
    heading,
    brand,
    rank: world + 1,
    level,
    name,
    title,
    companion,
    metrics,
    honors,
    description,
    filename: (example ? 'Demo-' : '') + 'Yearbit-' + year + '-' + name,
  };
}
