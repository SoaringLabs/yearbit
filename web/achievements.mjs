// Stable keys are all that survives the scan. Keep the conditions alongside the copy.
export const achievements = {
  owl: ['夜行动物', '凌晨 0 点到 5 点前发出超过 100 条消息'],
  bird: ['早起的鸟儿', '有 30 天在早上 5 点到 8 点前发过消息'],
  last: ['再改最后一版', '晚上 11 点和次日凌晨 3 点还在同一段会话里'],
  clock: ['时区自由', '一天的 24 个小时里都留下过足迹'],
  week: ['七日之约', '连续活跃 7 天'],
  month: ['风雨无阻', '连续活跃 30 天'],
  year: ['今天也不例外', '全年活跃至少 300 天'],
  back: ['久别重逢', '中断至少 30 天后又回来了'],
  maker: ['开坑专业户', '这一年动手做过至少 30 个项目'],
  octopus: ['章鱼开发者', '同一天在至少 8 个项目间穿梭'],
  revive: ['项目复活术', '把搁置了至少 90 天的项目重新打开'],
  focus: ['一生只爱一个', '至少 500 条消息中，九成以上给了同一个项目'],
  photos: ['能截图就不打字', '这一年发出了至少 1,000 张图片'],
  serial: ['长篇连载', '在一段会话里发出至少 200 条消息'],
  saga: ['洗耳恭听', '同一段会话从头到尾跨越至少 30 个日历日'],
  peak: ['千言万语', '一天里发出了至少 500 条消息'],
  duo: ['左右开弓', '同一天用过 Codex 和 Claude Code'],
  quick: ['两边都不得罪', '在 60 秒内分别给两位搭档发过消息'],
  team: ['三人行', '和两位搭档一起做过同名项目'],
  lead: ['AI 项目经理', '用量达到 100 万 Token，子代理占比至少一成'],
  status: ['先看看状态', '执行 git status 至少 1,000 次'],
  commander: ['指挥官', '执行了至少 10,000 条命令'],
  weekend: ['周末失踪人口', '有至少 60 个周末日留下了记录'],
  newyear: ['新年第一行代码', '元旦凌晨 5 点前已经发过消息'],
};

// report() has already sorted and deduplicated input events before this pass.
export function earned(data, { stats, hours }) {
  const { messages, tokens, agentTokens } = data;
  const threads = new Map(),
    projects = new Map(),
    dayProjects = new Set();
  const result = new Set();
  let lastDay,
    lastSource,
    lastTime,
    earlyDay,
    early = 0,
    weekends = 0,
    images = 0;
  for (const { t, thread, project, images: count } of messages) {
    const date = new Date(t),
      h = date.getHours();
    // Local calendar days remain consecutive through DST changes.
    const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
    const claude = thread.startsWith('Claude Code');
    if (day !== lastDay) {
      if (day - lastDay > 30) result.add('back');
      if ([0, 6].includes(date.getDay())) weekends++;
      dayProjects.clear();
    } else if (lastSource !== claude) result.add('duo');
    if (lastSource !== claude && t - lastTime <= 60000) result.add('quick');
    lastSource = claude;
    lastTime = t;
    lastDay = day;
    if (h < 5 && date.getMonth() === 0 && date.getDate() === 1) result.add('newyear');
    if (h >= 5 && h < 8 && day !== earlyDay) {
      earlyDay = day;
      early++;
    }
    images += count;
    const session = threads.get(thread) ?? { first: day, count: 0 };
    if (++session.count >= 200) result.add('serial');
    if (day - session.first >= 29) result.add('saga');
    if (h === 23) session.late = day;
    if (h === 3 && session.late === day - 1) result.add('last');
    threads.set(thread, session);
    if (project === '本地项目') continue;
    dayProjects.add(project);
    if (dayProjects.size >= 8) result.add('octopus');
    const item = projects.get(project) ?? { claude, count: 0 };
    if (day - item.day > 90) result.add('revive');
    if (item.claude !== claude) result.add('team');
    if (++item.count >= messages.length * 0.9 && messages.length >= 500) result.add('focus');
    item.day = day;
    projects.set(project, item);
  }
  if (hours.slice(0, 5).reduce((a, b) => a + b, 0) > 100) result.add('owl');
  if (early >= 30) result.add('bird');
  if (hours.every(Boolean)) result.add('clock');
  if (stats.streak >= 7) result.add('week');
  if (stats.streak >= 30) result.add('month');
  if (stats.days >= 300) result.add('year');
  if (projects.size >= 30) result.add('maker');
  if (images >= 1000) result.add('photos');
  if (stats.peak >= 500) result.add('peak');
  if (tokens >= 1e6 && agentTokens / tokens >= 0.1) result.add('lead');
  if (stats.gitStatus >= 1000) result.add('status');
  if (stats.commands >= 10000) result.add('commander');
  if (weekends >= 60) result.add('weekend');
  return Object.keys(achievements).filter((key) => result.has(key));
}
