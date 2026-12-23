import { worlds, tokenAmount } from './worlds.mjs';
import { achievements } from './achievements.mjs';

export const layouts = { A: '沉浸式全景', B: 'RPG 结算面板', C: '年度纪念海报' };
export const defaultLayout = 'C';

// Use an explicit allowlist. Neither project names nor the detailed report belong in a poster.
export function settlement({
  year,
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
      label: '年度徽章',
      name: badge[1],
      icon: badgeIcon,
      color: '#90ffda',
    },
  ];
  if (achievement && earned?.includes(achievement)) {
    honors.push({
      label: '隐藏成就',
      name: achievements[achievement][0],
      icon: achievement === 'owl' ? 'moon' : 'crown',
      color: '#ffdf8c',
    });
  }
  const metrics = [
    { label: '活跃天数', value: String(stats.days), icon: 'clock' },
    { label: '发送消息', value: stats.messages.toLocaleString('en-US'), icon: 'map' },
    { label: 'Token 用量', value: tokenAmount(stats.rawTokens), icon: 'star' },
    {
      label: '隐藏成就',
      value: earned ? earned.length + '/' + Object.keys(achievements).length : '未统计',
      icon: 'crown',
    },
  ];
  const brand = 'YEARBIT  ' + year + (example ? '  ·  示例' : '');
  const level = 'LV.' + (world + 1);
  const name = worlds[world].name;
  const description = [
    brand,
    level,
    name,
    title,
    companion,
    ...metrics.map((m) => m.label + ' ' + m.value),
    ...honors.map((h) => h.label + ' ' + h.name),
  ].join('，');
  return {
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
