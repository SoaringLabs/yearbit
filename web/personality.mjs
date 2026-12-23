import { t, dateLabel } from './i18n.mjs';

// Select from observed facts only. The same evidence drives both the picker and the reveal.
export function evidence(id, stats) {
  const p = stats.profile;
  if (!p) return '';
  return [
    t('活跃了 {0} 天', stats.days),
    t('{0}% 的消息留给了同一个项目', p.focus),
    t('反复回访了 {0} 个项目', p.eligible),
    t('这份存档里有 {0} 条消息', stats.messages),
    t('凌晨发出 {0} 条消息', p.night),
    t('一天内发出 {0} 条消息', stats.peak),
    t('有 {0} 天在多个项目间穿梭', p.multi),
    t('子代理占用量的 {0}%', stats.subagentPercent),
    t('{0} 条消息带有图片', p.pictures),
    t('{0} 段会话里各有至少 10 条消息', p.depth),
    t('有 {0} 个周末日留下了足迹', p.weekends),
    t('相隔 {0} 个空白日，再次点亮日历', p.gap),
  ][id];
}
export function wish(id) {
  return [
    t('一步一步，你走出了自己的路。'),
    t('一个想法，值得你一次次回来。'),
    t('愿下一扇门后，也有惊喜。'),
    t('每一颗像素，都是故事的一部分。'),
    t('夜深了，还有一盏灯为想法亮着。'),
    t('灵感来时，你接住了它。'),
    t('好几条故事线，都有你的足迹。'),
    t('一支小队，跟着你的节拍前进。'),
    t('有些想法，一张图就说清了。'),
    t('好问题，常常藏在下一句。'),
    t('周末的花园里，长出了你的想法。'),
    t('隔了这么久，欢迎回来。'),
  ][id];
}

export function personalize(view) {
  const { stats, diary, projects, badges } = view;
  const p = stats.profile;
  if (!p) return view;
  const labels = {
    main: t('年度主线'),
    span: t('长久陪伴'),
    return: t('久别重逢'),
    peak: t('灵感迸发'),
  };
  const stops = projects.map(([label, name, note], i) => {
    const [kind, span, gap, peak] = p.stops[i] ?? [];
    if (kind === 'return') note = t('相隔 {0} 个空白日，再次点亮日历', gap);
    if (kind === 'span') note = t('从第一次到最近一次，跨越了 {0} 天。', span);
    if (kind === 'peak') note = t('一天内发出 {0} 条消息', peak);
    return [labels[kind] ?? label, name, note];
  });
  const memories = diary.slice();
  let moment = '';
  if (p.gap >= 14 && diary[p.back]) {
    moment = evidence(11, stats);
    memories[p.back] = { ...diary[p.back], star: t('久别重逢'), note: moment };
  } else if (p.trend && Math.abs(p.trend[0] - p.trend[1]) >= 5) {
    moment = t('最初四周活跃 {0} 天，最后四周活跃 {1} 天。', ...p.trend);
  } else if (p.months >= 3) {
    moment = t('在 {0} 个月里，你都留下了足迹。', p.months);
  } else if (stats.streak === 1) {
    moment = evidence(3, stats);
  }
  const first = diary.findIndex(Boolean),
    start = new Date(Date.UTC(Number(view.cutoff.slice(0, 4)), 0, 1 + first));
  const overview = [
    dateLabel(start.getUTCMonth() + 1, start.getUTCDate()) + ' ' + diary[first].first,
    t('你留下了这一年的第一条消息。'),
  ];
  const entry = memories[first];
  memories[first] = {
    ...entry,
    star: t('初次点亮'),
    note:
      stats.streakStart === first && stats.streak > 1
        ? t('从这一天开始，连续 {0} 天都留下了足迹。', stats.streak)
        : t('这一年的第一条消息，出现在 {0}。', entry.first),
  };
  const rewards = badges.map((row) => row.slice());
  if (stats.streak === 1) {
    rewards[1][1] = t('你的 AI 搭档');
    rewards[1][2] = t('最长的一段会话里，你发了 {0} 条消息。', p.longest);
  }
  if (!p.stops.length && !p.pictures) {
    rewards[2][1] = t('像素魔法师');
    rewards[2][2] = evidence(3, stats);
  }
  return {
    ...view,
    projects: stops,
    diary: memories,
    badges: rewards,
    stats: { ...stats, moment, overview, shortRecap: stats.days === 1 },
  };
}

export function collaboration(stats) {
  const p = stats.profile;
  if (!p) return null;
  if (p.shared) return [t('左右开弓'), t('有 {0} 天同时用过两位 AI 搭档。', p.shared)];
  const id = p.matches.find((i) => [7, 8, 9, 6].includes(i));
  if (id === 7) return [t('小队协作'), t('有 {0} 天记录了子代理用量。', p.agentDays)];
  if (id === 9) return [t('深入对话'), t('最长的一段会话里，你发了 {0} 条消息。', p.longest)];
  if (id === 6) return [t('多线推进'), evidence(6, stats)];
  if (p.pictures) return [t('看图说话'), evidence(8, stats)];
  if (!stats.commands || p.light)
    return [t('你的 AI 搭档'), t('最长的一段会话里，你发了 {0} 条消息。', p.longest)];
  return null;
}

// Compact supporting details belong in the picker, away from the world artwork.
export function traits(stats) {
  const p = stats.profile;
  if (!p) return [];
  return [
    p.shared > 0 && t('双平台协作'),
    p.agentDays >= 3 && stats.subagentPercent >= 10 && t('小队协作'),
    p.multi >= 3 && t('多线推进'),
    p.pictures >= 5 && t('图片交流'),
    p.depth >= 2 && t('深入对话'),
    p.matches.includes(4) && t('深夜活跃'),
    p.weekends >= 4 && p.weekends / stats.days >= 0.5 && t('周末创作'),
    p.matches.includes(1) && t('专注投入'),
    stats.streak >= 14 && t('长期创作'),
    p.months > 1 && t('跨越 {0} 个月', p.months),
  ]
    .filter(Boolean)
    .slice(0, 3);
}
