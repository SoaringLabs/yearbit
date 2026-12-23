import { t, unitLabel, onLanguageChange } from './i18n.mjs';
// Name, condition, pixel emblem, target, unit and a short caption for the world view.
// One-off events have no measurable distance to completion.
export let achievements;
onLanguageChange(() => {
  achievements = {
    owl: [
      t('夜行动物'),
      t('在 00:00–04:59 累计发出至少 101 条消息'),
      'moon',
      101,
      t('条消息'),
      t('凌晨发出'),
    ],
    bird: [
      t('早起的鸟儿'),
      t('有 30 天在 05:00–07:59 发过消息'),
      'sunrise',
      30,
      t('天'),
      t('清晨活跃'),
    ],
    last: [
      t('再改最后一版'),
      t('在同一会话中，23 点和次日凌晨 3 点都发过消息'),
      'clock',
      null,
      t('从深夜聊到次日凌晨'),
    ],
    clock: [
      t('时区自由'),
      t('全年合计，24 个整点时段都发过消息'),
      'clock',
      24,
      t('个时段'),
      t('覆盖全天'),
    ],
    week: [t('七日之约'), t('连续活跃至少 7 天'), 'flame', 7, t('天'), t('最长连续活跃')],
    month: [t('风雨无阻'), t('连续活跃至少 30 天'), 'shield', 30, t('天'), t('最长连续活跃')],
    year: [t('今天也不例外'), t('全年活跃至少 300 天'), 'sun', 300, t('天'), t('全年活跃')],
    back: [
      t('久别重逢'),
      t('中断至少 30 天后又回来发消息'),
      'redo',
      30,
      t('天'),
      t('离开后再度活跃，间隔'),
    ],
    maker: [
      t('开坑专业户'),
      t('这一年动手做过至少 30 个有名称的项目'),
      'map',
      30,
      t('个'),
      t('参与项目'),
    ],
    octopus: [
      t('章鱼开发者'),
      t('同一天在至少 8 个有名称的项目间穿梭'),
      'branch',
      8,
      t('个项目'),
      t('单日最多参与'),
    ],
    revive: [
      t('项目复活术'),
      t('在搁置至少 90 天的同名项目中再次发消息'),
      'sprout',
      90,
      t('天'),
      t('重启前搁置'),
    ],
    focus: [t('一生只爱一个'), t('至少 500 条消息中，九成以上给了同一个有名称的项目'), 'heart'],
    photos: [
      t('能截图就不打字'),
      t('这一年发出了至少 1,000 张图片'),
      'photo',
      1000,
      t('张'),
      t('全年发图'),
    ],
    serial: [
      t('长篇连载'),
      t('在一段会话里发出至少 200 条消息'),
      'book',
      200,
      t('条消息'),
      t('单次会话最多'),
    ],
    saga: [
      t('洗耳恭听'),
      t('同一段会话从头到尾跨越至少 30 个日历日'),
      'hourglass',
      30,
      t('天'),
      t('最长会话跨度'),
    ],
    peak: [
      t('千言万语'),
      t('一天里发出了至少 500 条消息'),
      'bolt',
      500,
      t('条消息'),
      t('单日最多'),
    ],
    duo: [
      t('左右开弓'),
      t('同一天用过 Codex 和 Claude Code'),
      'duo',
      null,
      t('同一天与两位搭档协作'),
    ],
    quick: [
      t('两边都不得罪'),
      t('在 60 秒内分别给 Codex 和 Claude Code 发过消息'),
      'bolt',
      null,
      t('一分钟内切换两位搭档'),
    ],
    team: [
      t('三人行'),
      t('和 Codex、Claude Code 一起做过同名项目'),
      'branch',
      null,
      t('两位搭档参与同一项目'),
    ],
    lead: [t('AI 项目经理'), t('用量达到 100 万 Token，子代理占比至少一成'), 'crown'],
    status: [
      t('先看看状态'),
      t('执行 git status 至少 1,000 次'),
      'terminal',
      1000,
      t('次'),
      t('查看状态'),
    ],
    commander: [
      t('指挥官'),
      t('执行了至少 10,000 条命令'),
      'flag',
      10000,
      t('条'),
      t('累计执行命令'),
    ],
    weekend: [
      t('周末失踪人口'),
      t('有至少 60 个周末日留下了记录'),
      'star',
      60,
      t('天'),
      t('周末活跃'),
    ],
    newyear: [
      t('新年第一行代码'),
      t('1 月 1 日 00:00–04:59 发过消息'),
      'spark',
      null,
      t('元旦凌晨留下第一条消息'),
    ],
  };
});

const fmt = (n) => n.toLocaleString('en-US');
const percent = (ratio) => Math.floor(ratio * 1000) / 10 + '%';

// Use the same unrounded counters for eligibility and the collection UI.
export function progressFor(id, values, stats) {
  const [, , , goal, unit, prefix] = achievements[id];
  if (goal === null) return { caption: unit };
  const current = values?.[id];
  if (current == null) return {};
  if (id === 'focus' || id === 'lead') {
    const focus = id === 'focus';
    const total = focus ? stats.messages : stats.rawTokens;
    const share = total ? current / total : 0;
    const ratio = Math.min(total / (focus ? 500 : 1e6), share / (focus ? 0.9 : 0.1));
    const caption = (focus ? `${t('主力项目占比')} ` : `${t('子代理占比')} `) + percent(share);
    return {
      ratio,
      caption,
      detail: fmt(total) + (focus ? ` ${unitLabel('条消息', total)}` : ' Token') + ' · ' + caption,
    };
  }
  return {
    ratio: current / goal,
    caption: prefix + ' ' + fmt(current) + ' ' + unitLabel(unit, current),
    detail: fmt(current) + ' / ' + fmt(goal) + ' ' + unit,
  };
}

// Older local reports already have these counts. Only store the remaining counters.
export function collectionCounters({ stats, hours, diary, achievementProgress }) {
  const values = {
    owl: hours.slice(0, 5).reduce((a, b) => a + b, 0),
    clock: hours.filter(Boolean).length,
    week: stats.streak,
    month: stats.streak,
    year: stats.days,
    peak: stats.peak,
    status: stats.gitStatus,
    commander: stats.commands,
    ...achievementProgress,
  };
  if (diary.every((day) => !day || Number.isFinite(day.images)))
    values.photos = diary.reduce((n, day) => n + (day?.images ?? 0), 0);
  return values;
}

// report() already sorted and deduplicated the input. Retain counts, never event identifiers.
export function achievementReport(data, recap) {
  const threads = new Map(),
    projects = new Map(),
    dayProjects = new Set();
  const events = new Set();
  const values = {
    bird: 0,
    back: 0,
    maker: 0,
    octopus: 0,
    revive: 0,
    focus: 0,
    serial: 0,
    saga: 0,
    lead: data.agentTokens ?? 0,
    weekend: 0,
  };
  let lastDay, lastSource, lastTime, earlyDay;
  for (const { t, thread, project } of data.messages) {
    const date = new Date(t),
      h = date.getHours();
    // Count whole inactive local dates, including across DST changes.
    const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
    const claude = thread.startsWith('Claude Code');
    if (day !== lastDay) {
      if (lastDay !== undefined) values.back = Math.max(values.back, day - lastDay - 1);
      if ([0, 6].includes(date.getDay())) values.weekend++;
      dayProjects.clear();
    } else if (lastSource !== claude) events.add('duo');
    if (lastSource !== claude && t - lastTime <= 60000) events.add('quick');
    lastSource = claude;
    lastTime = t;
    lastDay = day;
    if (h < 5 && date.getMonth() === 0 && date.getDate() === 1) events.add('newyear');
    if (h >= 5 && h < 8 && day !== earlyDay) {
      earlyDay = day;
      values.bird++;
    }
    const session = threads.get(thread) ?? { first: day, count: 0 };
    values.serial = Math.max(values.serial, ++session.count);
    values.saga = Math.max(values.saga, day - session.first + 1);
    if (h === 23) session.late = day;
    if (h === 3 && session.late === day - 1) events.add('last');
    threads.set(thread, session);
    if (project === '本地项目') continue;
    dayProjects.add(project);
    values.octopus = Math.max(values.octopus, dayProjects.size);
    const item = projects.get(project) ?? { claude, count: 0, day };
    values.revive = Math.max(values.revive, day - item.day - 1);
    if (item.claude !== claude) events.add('team');
    values.focus = Math.max(values.focus, ++item.count);
    item.day = day;
    projects.set(project, item);
  }
  values.maker = projects.size;
  const counters = collectionCounters({ ...recap, achievementProgress: values });
  const unlocked = Object.keys(achievements).filter(
    (key) => events.has(key) || progressFor(key, counters, recap.stats).ratio >= 1,
  );
  return { achievements: unlocked, achievementProgress: values };
}
