import { locale, t, localDate } from './i18n.mjs';

// Version 1 saved complete sentences. Match known report formats only, and
// interpolate project names as opaque text, even when they resemble UI labels.
const project = (name) => (name === '本地项目' ? t(name) : name);
const date = '(\\d+ 月 \\d+ 日)';
const formats = [
  ['第 {0} 站'],
  ['活跃 {0} 天，共 {1} 条消息。{2} 最多，发了 {3} 条。', { 2: date }],
  ['这天只有一条消息，留在了 {0}。', { 0: '(.+)' }],
  ['这天聊到了 {0} 个项目，其中 {1} 条消息给了 {2}。', { 2: '(.+)' }],
  ['在 {0} 段会话里，你都在聊同一个项目。'],
  ['这天的 {0} 条消息，都留在同一段会话里。'],
  ['今年第一次在存档中见到 {0}。', { 0: '(.+)' }],
  ['这一年的第一条消息，出现在 {0}。'],
  ['这天发出了 {0} 张图片，全年最多。'],
  ['从这一天开始，连续 {0} 天都留下了足迹。'],
  ['凌晨 {0}，你还在发消息。'],
  ['这天发出 {0} 条消息，其中 {1} 条给了 {2}。', { 2: '(.+)' }],
  ['{0} 凌晨 {1}，你还在发消息。', { 0: date }],
  ['{0} {1}，今年第一条消息。', { 0: date }],
  ['{0} 起，最长连续活跃 {1} 天。', { 0: date }],
  ['{0}，你发了 {1} 张图片。', { 0: date }],
  ['消息最多的项目收到了 {0} 条消息。'],
  ['{0}，你发出了 {1} 条消息，达到年度峰值。', { 0: date }],
].map(([key, fields = {}]) => ({
  key,
  fields,
  pattern: new RegExp(
    '^' + key.replace(/\{(\d+)\}/g, (_, i) => fields[i] || '([0-9:]+)') + '$',
    's',
  ),
}));
function sentence(text) {
  if (!text) return text;
  for (const { key, fields, pattern } of formats) {
    const match = pattern.exec(text);
    if (match)
      return t(
        key,
        ...match.slice(1).map((v, i) => (fields[i] === date ? localDate(v) : project(v))),
      );
  }
  return text;
}
export function localizeReport(data) {
  if (!data || locale === 'zh-CN') return data;
  const { stats } = data;
  return {
    ...data,
    title: t(data.title),
    stats: {
      ...stats,
      topProject: project(stats.topProject),
      peakProject: project(stats.peakProject),
      peakDate: localDate(stats.peakDate),
      streakDate: localDate(stats.streakDate),
      overview: [localDate(stats.overview[0]), t(stats.overview[1])],
    },
    projects: data.projects.map(([stop, name, detail]) => [
      sentence(stop),
      project(name),
      sentence(detail),
    ]),
    badges: data.badges.map(([icon, name, detail, color]) => [
      icon,
      t(name),
      sentence(detail),
      color,
    ]),
    diary: data.diary.map(
      (day) =>
        day && {
          ...day,
          project: project(day.project),
          star: day.star && t(day.star),
          note: sentence(day.note),
        },
    ),
  };
}
