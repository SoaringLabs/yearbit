import { analyze, titles } from './profile.mjs';
const pad = (n) => String(n).padStart(2, '0');
const dayOf = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
const dateLabel = (d) => d.getMonth() + 1 + ' 月 ' + d.getDate() + ' 日';
const time = (d) => pad(d.getHours()) + ':' + pad(d.getMinutes());
const bump = (map, k) => map.set(k, (map.get(k) || 0) + 1);
const ranking = (map) => [...map].sort((a, b) => b[1] - a[1]);
const percent = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : 0);
export function report(data, cutoff) {
  const last = new Date(cutoff),
    year = last.getFullYear(),
    base = dayOf(new Date(year, 0, 1));
  const days = Array(dayOf(last) - base + 1).fill(null),
    hours = Array(24).fill(0);
  const projects = new Map(),
    previous = new Map(),
    midnight = new Set(),
    firstSeen = new Map();
  let late, lateIndex;
  const messages = data.messages.sort((a, b) => a.t - b.t);
  if (!messages.length) throw new Error('empty');
  for (const { t, images, project, thread } of messages) {
    const d = new Date(t),
      i = dayOf(d) - base;
    const entry = (days[i] ??= {
      count: 0,
      threads: new Set(),
      images: 0,
      projects: new Map(),
      first: time(d),
      date: dateLabel(d),
    });
    entry.count++;
    entry.threads.add(thread);
    entry.images += images;
    entry.last = time(d);
    hours[d.getHours()]++;
    bump(projects, project);
    bump(entry.projects, project);
    if (!firstSeen.has(project)) firstSeen.set(project, i);
    if (d.getHours() < 5 && (!late || time(d) > late)) {
      late = time(d);
      lateIndex = i;
    }
    const prev = previous.get(thread);
    if (prev && prev.day !== i && t - prev.t < 1800000) midnight.add(thread + ':' + i);
    previous.set(thread, { day: i, t });
  }
  const active = days.filter(Boolean);
  const peak = active.reduce((a, b) => (a.count >= b.count ? a : b));
  const visual = active.reduce((a, b) => (a.images >= b.images ? a : b));
  const dates = days.map((d) => (d ? '1' : '0')).join('');
  const streak = Math.max(...dates.split('0').map((s) => s.length)),
    streakStart = dates.indexOf('1'.repeat(streak));
  const ranked = ranking(projects);
  const [topProject, topCount] = ranked[0];
  const [peakProject, peakCount] = ranking(peak.projects)[0];
  const share = percent(topCount, messages.length);
  const stats = {
    days: active.length,
    messages: messages.length,
    threads: previous.size,
    peak: peak.count,
    peakDate: peak.date,
    peakProject,
    peakCount,
    topProject,
    projectQuiz: active.length >= 3 && topCount >= 10 && topCount > (ranked[1]?.[1] ?? 0),
    share,
    peakHour: hours.indexOf(Math.max(...hours)),
    midnights: midnight.size,
    streak,
    streakStart,
    late,
    commands: data.commands,
    nonzero: data.nonzero,
    gitStatus: data.gitStatus,
    rawTokens: data.tokens,
    rawCached: data.cached,
    tokens: Math.round(data.tokens / 1e8),
    cached: Math.round(data.cached / 1e8),
    subagentPercent: percent(data.agentTokens, data.tokens),
    overview: late
      ? [days[lateIndex].date + ' ' + late, '是你凌晨时段最晚的一条消息。']
      : [active[0].date, '你留下了这一年的第一条消息。'],
    streakDate: days[streakStart].date,
  };
  const result = analyze(days, messages, stats, data.agentDays?.size);
  stats.profile = result.profile;
  const selected = result.stops.length
    ? result.stops.map((p) => [p.name, p.count])
    : ranked.slice(0, 1);
  const stops = selected.map(([name, count], i) => {
    const dates = active.filter((d) => d.projects.has(name));
    const highlight = dates.reduce((a, b) =>
      a.projects.get(name) >= b.projects.get(name) ? a : b,
    );
    return [
      '第 ' + (i + 1) + ' 站',
      name,
      '活跃 ' +
        dates.length +
        ' 天，共 ' +
        count +
        ' 条消息。' +
        highlight.date +
        ' 最多，发了 ' +
        highlight.projects.get(name) +
        ' 条。',
    ];
  });
  const diary = days.map((d) => {
    if (!d) return null;
    const [project, count] = ranking(d.projects)[0];
    let note =
      d.count === 1
        ? '这天只有一条消息，留在了 ' + project + '。'
        : d.projects.size > 1
          ? '这天聊到了 ' +
            d.projects.size +
            ' 个项目，其中 ' +
            count +
            ' 条消息给了 ' +
            project +
            '。'
          : d.threads.size > 1
            ? '在 ' + d.threads.size + ' 段会话里，你都在聊同一个项目。'
            : '这天的 ' + d.count + ' 条消息，都留在同一段会话里。';
    return {
      project,
      count: d.count,
      threads: d.threads.size,
      images: d.images,
      first: d.first,
      last: d.last,
      note,
    };
  });
  const star = (i, label, note) => Object.assign(diary[i], { star: label, note });
  for (const [name] of ranked.slice(0, 6))
    star(firstSeen.get(name), '初次相遇', '今年第一次在存档中见到 ' + name + '。');
  star(days.indexOf(active[0]), '初次点亮', '这一年的第一条消息，出现在 ' + active[0].first + '。');
  if (visual.images)
    star(days.indexOf(visual), '看图说话', '这天发出了 ' + visual.images + ' 张图片，全年最多。');
  if (streak > 1)
    star(streakStart, '长跑起点', '从这一天开始，连续 ' + streak + ' 天都留下了足迹。');
  if (late) star(lateIndex, '深夜的灯', '凌晨 ' + late + '，你还在发消息。');
  star(
    days.indexOf(peak),
    '年度高峰',
    '这天发出 ' + peak.count + ' 条消息，其中 ' + peakCount + ' 条给了 ' + peakProject + '。',
  );
  const badges = [
    [
      '月',
      late ? '凌晨的灯' : '初次点亮',
      late
        ? days[lateIndex].date + ' 凌晨 ' + late + '，你还在发消息。'
        : active[0].date + ' ' + active[0].first + '，今年第一条消息。',
      '#93dfff',
    ],
    [
      '火',
      streak >= 7 ? '长跑健将' : '脚踏实地',
      days[streakStart].date + ' 起，最长连续活跃 ' + streak + ' 天。',
      '#ff9759',
    ],
    [
      '星',
      visual.images ? '看图说话' : '专注造物',
      visual.images
        ? visual.date + '，你发了 ' + visual.images + ' 张图片。'
        : '消息最多的项目收到了 ' + topCount + ' 条消息。',
      '#ffdb79',
    ],
    [
      '电',
      '冲刺的一天',
      peak.date + '，你发出了 ' + peak.count + ' 条消息，达到年度峰值。',
      '#9ef8cf',
    ],
  ];
  return {
    cutoff: year + '-' + pad(last.getMonth() + 1) + '-' + pad(last.getDate()),
    hours,
    dates,
    diary,
    stats,
    projects: stops,
    badges,
    title: stats.profile.light ? '新生型造物者' : titles[stats.profile.matches[0]],
    coverage: { skipped: data.skipped, invalid: data.invalid },
  };
}
