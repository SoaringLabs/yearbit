// Stable IDs double as sprite slots. Only aggregate evidence survives the scan.
export const titles = [
  '长跑型造物者',
  '专注型造物者',
  '探索型造物者',
  '像素造物者',
  '夜行型造物者',
  '爆发型造物者',
  '并行型造物者',
  '指挥型造物者',
  '视觉型造物者',
  '对话型造物者',
  '周末型造物者',
  '回归型造物者',
];

export function analyze(days, messages, stats, agentDays = 0) {
  const projects = new Map(),
    threads = new Map(),
    months = new Set(),
    nightDays = new Set(),
    imageDays = new Set();
  let night = 0,
    pictures = 0,
    longest = 0,
    weekends = 0,
    multi = 0,
    gap = 0,
    back = 0,
    previous = -1,
    shared = 0;
  const tools = new Map(),
    weekendDates = new Set();
  for (const { t, images, thread } of messages) {
    const date = new Date(t),
      day = date.toDateString();
    months.add(date.getMonth());
    if ([0, 6].includes(date.getDay())) weekendDates.add(day);
    if (date.getHours() < 5) {
      night++;
      nightDays.add(day);
    }
    if (images > 0) {
      pictures++;
      imageDays.add(day);
    }
    const length = (threads.get(thread) || 0) + 1;
    threads.set(thread, length);
    longest = Math.max(longest, length);
    const source = thread?.startsWith('Claude Code') ? 2 : thread?.startsWith('Codex') ? 1 : 0;
    tools.set(day, (tools.get(day) || 0) | source);
  }
  weekends = weekendDates.size;
  for (const mask of tools.values()) {
    if (mask === 3) shared++;
  }
  days.forEach((day, i) => {
    if (!day) return;
    if (previous >= 0 && i - previous - 1 > gap) {
      gap = i - previous - 1;
      back = i;
    }
    previous = i;
    let named = 0;
    for (const [name, count] of day.projects) {
      if (!name || name === '本地项目') continue;
      named++;
      const p = projects.get(name) ?? {
        name,
        first: i,
        last: i,
        gap: 0,
        peak: 0,
        count: 0,
        days: 0,
      };
      p.gap = Math.max(p.gap, i - p.last - 1);
      p.last = i;
      p.days++;
      p.count += count;
      p.peak = Math.max(p.peak, count);
      projects.set(name, p);
    }
    if (named >= 2) multi++;
  });
  const list = [...projects.values()].sort((a, b) => b.count - a.count);
  const active = stats.days,
    total = messages.length,
    focus = (list[0]?.count || 0) / total;
  const depth = [...threads.values()].filter((x) => x >= 10).length;
  const eligible = list.filter((p) => p.days >= 2).length;
  const scores = [];
  // Gates establish repeated behaviour. Scores only order eligible matches.
  function add(id, condition, strength, support) {
    if (condition)
      scores.push({ id, score: Math.min(1, strength) * 0.7 + Math.min(1, support) * 0.3 });
  }
  const light = active < 3 || total < 10;
  if (!light) {
    add(
      0,
      stats.streak >= 14 || (months.size >= 4 && active >= 50),
      Math.max(stats.streak / 30, active / 180),
      active / 60,
    );
    add(1, focus >= 0.6 && list[0].days >= 5 && total >= 20, focus, active / 35);
    add(2, eligible >= 5 && focus < 0.6, eligible / 10, months.size / 4);
    add(
      4,
      nightDays.size >= 4 && night >= 10 && night / total >= 0.3,
      night / total / 0.6,
      nightDays.size / 15,
    );
    add(
      5,
      active >= 6 && stats.peak >= 25 && stats.peak / total >= 0.35,
      stats.peak / total / 0.6,
      stats.peak / 100,
    );
    add(6, multi >= 4 && multi / active >= 0.3 && eligible >= 2, multi / active / 0.65, multi / 15);
    add(
      7,
      agentDays >= 3 && stats.rawTokens >= 1e6 && stats.subagentPercent >= 10 && active >= 5,
      stats.subagentPercent / 30,
      agentDays / 15,
    );
    add(
      8,
      pictures >= 8 && imageDays.size >= 3 && pictures / total >= 0.1,
      pictures / total / 0.35,
      imageDays.size / 12,
    );
    add(9, depth >= 3 && depth / threads.size >= 0.3, depth / threads.size / 0.7, depth / 10);
    add(10, weekends >= 4 && weekends / active >= 0.6, weekends / active, weekends / 12);
    add(11, gap >= 30 && days.slice(back).filter(Boolean).length >= 3, gap / 90, active / 20);
  }
  scores.sort((a, b) => b.score - a.score || a.id - b.id);
  const matches = scores.length ? scores.slice(0, 4).map((x) => x.id) : [3];
  const stops = [];
  function take(kind, metric, minimum = 1) {
    let best;
    for (const p of list)
      if (!stops.includes(p) && metric(p) >= minimum && (!best || metric(p) > metric(best)))
        best = p;
    if (best) {
      best.kind = kind;
      stops.push(best);
    }
  }
  take('main', (p) => p.count);
  take('span', (p) => (p.days >= 3 ? p.last - p.first + 1 : 0), 14);
  take('return', (p) => p.gap, 30);
  take('peak', (p) => p.peak, 3);
  while (stops.length < Math.min(4, list.length)) take('other', (p) => p.count);
  const first = days.findIndex(Boolean);
  const trend =
    previous - first >= 55
      ? [
          days.slice(first, first + 28).filter(Boolean).length,
          days.slice(previous - 27, previous + 1).filter(Boolean).length,
        ]
      : null;
  const profile = {
    matches,
    light,
    trend,
    agentDays,
    night,
    weekends,
    multi,
    gap,
    back,
    pictures,
    longest,
    shared,
    depth,
    eligible,
    months: months.size,
    focus: Math.round(focus * 100),
    stops: stops.map((p) => [p.kind, p.last - p.first + 1, p.gap, p.peak]),
  };
  return { profile, stops };
}
