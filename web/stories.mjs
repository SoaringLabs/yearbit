import { t, localDate } from './i18n.mjs';
// Counts cover only deduplicated user messages seen so far. File order is
// unrelated to conversation order, so all observations work in either direction.
export function readingFacts() {
  const days = new Map();
  const sessions = new Map();
  const projects = new Map();
  const months = new Set();
  const weekdays = new Set();
  const hours = new Set();
  const facts = { images: 0, night: 0, weekends: 0, shared: 0, maxThread: 0, maxImages: 0 };
  return {
    add({ t, thread, project, images }, claude) {
      const date = new Date(t);
      const day = date.getMonth() + 1 + ' 月 ' + date.getDate() + ' 日';
      const hour = date.getHours();
      const clock = hour + ':' + String(date.getMinutes()).padStart(2, '0');
      if (!days.has(day)) {
        days.set(day, { project, claude, shared: false, count: 0 });
        if ([0, 6].includes(date.getDay())) {
          facts.weekends++;
          facts.weekend ??= day + (date.getDay() ? '，周六' : '，周日');
        }
      }
      const entry = days.get(day);
      entry.count++;
      if (entry.count === 100) facts.hundredDay ??= day;
      if (entry.project !== project) facts.switched ??= day;
      if (entry.claude !== claude && !entry.shared) {
        facts.shared++;
        entry.shared = true;
        facts.together ??= day;
      }
      if (hour < 5) {
        facts.night++;
        facts.late ??= day + '凌晨 ' + clock;
      }
      if (hour >= 5 && hour < 8) facts.early ??= day + '早上 ' + clock;
      if (images) facts.photoDay ??= day;
      facts.images += images;
      facts.maxImages = Math.max(facts.maxImages, images);
      const count = (sessions.get(thread) || 0) + 1;
      sessions.set(thread, count);
      facts.maxThread = Math.max(facts.maxThread, count);
      if (!projects.has(project)) projects.set(project, date.getMonth());
      else if (projects.get(project) !== date.getMonth()) facts.returningProject = true;
      months.add(date.getMonth());
      weekdays.add(date.getDay());
      hours.add(hour);
    },
    snapshot() {
      return {
        ...facts,
        days: days.size,
        threads: sessions.size,
        projects: projects.size,
        months: months.size,
        weekdays: weekdays.size,
        hours: hours.size,
      };
    },
  };
}

const fmt = (n) => n.toLocaleString('en-US');
const milestone = (n) =>
  [1000000, 500000, 100000, 50000, 10000, 5000, 1000, 500, 100].find((v) => n >= v);

// Each slot is a distinct discovery. Keep the order stable as new facts arrive.
const discoveries = [
  ['book', (s) => s.messages && t('翻到你发的消息了！正在按日期整理…')],
  ['sleep', (s) => s.late && t('{0}，你发了条消息。那晚在忙什么？', localDate(s.late))],
  ['heart', (s) => s.together && t('{0}，机器人和小狐狸都收到了你的消息。', localDate(s.together))],
  ['photo', (s) => s.maxImages >= 2 && t('一条消息里装了 {0} 张图，像本小相册。', fmt(s.maxImages))],
  ['folder', (s) => s.projects > 1 && t('已经走过 {0} 个项目，下一站会是哪里？', fmt(s.projects))],
  ['book', (s) => s.duo && t('小狐狸叼来一枚书签，机器人把它夹在了这一页。')],
  ['calendar', (s) => s.weekend && t('{0}。这一天的日历上也有个小亮点。', localDate(s.weekend))],
  ['star', (s) =>
    milestone(s.messages) && t('叮！你发的消息已经攒够 {0} 条了。', fmt(milestone(s.messages)))],
  ['sun', (s) => s.early && t('{0}，这么早就有新消息了。', localDate(s.early))],
  ['photo', (s) => s.photoDay && t('{0}，你发过图片。还记得是哪张吗？', localDate(s.photoDay))],
  ['chat', (s) => s.maxThread >= 10 && t('这段对话好长，光是你就发了 {0} 条消息。', fmt(s.maxThread))],
  ['folder', (s) => s.switched && t('{0}，有不止一个项目留下了你的足迹。', localDate(s.switched))],
  ['calendar', (s) => s.days > 1 && t('沿着日历走了一圈，已经点亮 {0} 天。', fmt(s.days))],
  ['book', (s) => s.codex && t('机器人把刚翻过的那一页，仔细折了个小角。')],
  ['star', (s) => s.hundredDay && t('{0}，光这一天你就发了至少 100 条消息。', localDate(s.hundredDay))],
  ['calendar', (s) => s.months >= 2 && s.months < 12 && t('已经收集到 {0} 个月份的邮戳了。', s.months)],
  ['sleep', (s) => s.night > 1 && t('光是凌晨 5 点前发的消息，就有 {0} 条。', fmt(s.night))],
  ['terminal', (s) => s.gitStatus > 0 && t('数了数，搭档已经跑过 {0} 次 git status。', fmt(s.gitStatus))],
  ['calendar', (s) => s.weekdays === 7 && t('按星期几把消息分进抽屉，七个抽屉都没空着。')],
  ['photo', (s) => s.images > 1 && t('翻出 {0} 张图。猜猜有几张是报错截图？', fmt(s.images))],
  ['chat', (s) => s.threads > 1 && t('{0} 段对话。还记得你是怎么开场的吗？', fmt(s.threads))],
  ['book', (s) => s.claude && t('小狐狸用尾巴扫了扫书脊。好，接着翻。')],
  ['heart', (s) => s.shared > 1 && t('已经有 {0} 天，两个搭档都陪你聊过天。', fmt(s.shared))],
  ['calendar', (s) => s.weekends >= 2 && t('光看周六和周日，就有 {0} 天亮着灯。', fmt(s.weekends))],
  ['sun', (s) => s.hours >= 12 && s.hours < 24 && t('把一天切成 24 格，已经有 {0} 格亮了。', s.hours)],
  ['folder', (s) => s.returningProject && t('日历翻到了另一个月，又见到了同一个项目。')],
  ['terminal', (s) => s.commands > 0 && t('终端里，搭档已经敲下了 {0} 条命令。', fmt(s.commands))],
  ['star', (s) => s.months === 12 && t('一月到十二月，每个月都翻到了你发的消息。')],
  ['star', (s) => s.days >= 100 && t('第 100 盏灯也亮了。日历越来越像星空了。')],
  ['star', (s) => s.hours === 24 && t('一天 24 小时，每个时段都找到过你的消息。')],
];
export const stories = discoveries.map(([, story]) => story);

export function readingStories(party, react) {
  const shown = new Set();
  let last = -Infinity;
  return (progress, now) => {
    if (!progress.messages || now - last < 3400) return;
    const facts = { ...progress, ...party, duo: party.codex && party.claude };
    for (const [reaction, story] of discoveries) {
      if (shown.has(story)) continue;
      const line = story(facts);
      if (!line) continue;
      shown.add(story);
      last = now;
      react?.(reaction);
      return line;
    }
  };
}
