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
export const stories = [
  (s) => s.messages && `翻到你发的消息了！这一摞有 ${fmt(s.messages)} 条。`,
  (s) => s.late && `${s.late}，你发了条消息。那晚在忙什么？`,
  (s) => s.together && `${s.together}，机器人和小狐狸都收到了你的消息。`,
  (s) => s.maxImages >= 2 && `一条消息里装了 ${fmt(s.maxImages)} 张图，像本小相册。`,
  (s) => s.projects > 1 && `已经走过 ${fmt(s.projects)} 个项目，下一站会是哪里？`,
  (s) => s.duo && '小狐狸叼来一枚书签，机器人把它夹在了这一页。',
  (s) => s.weekend && `${s.weekend}。这一天的日历上也有个小亮点。`,
  (s) => milestone(s.messages) && `叮！你发的消息已经攒够 ${fmt(milestone(s.messages))} 条了。`,
  (s) => s.early && `${s.early}，这么早就有新消息了。`,
  (s) => s.photoDay && `${s.photoDay}，你发过图片。还记得是哪张吗？`,
  (s) => s.maxThread >= 10 && `这段对话好长，光是你就发了 ${fmt(s.maxThread)} 条消息。`,
  (s) => s.switched && `${s.switched}，有不止一个项目留下了你的足迹。`,
  (s) => s.days > 1 && `沿着日历走了一圈，已经点亮 ${fmt(s.days)} 天。`,
  (s) => s.codex && '机器人把刚翻过的那一页，仔细折了个小角。',
  (s) => s.hundredDay && `${s.hundredDay}，光这一天你就发了至少 100 条消息。`,
  (s) => s.months >= 2 && s.months < 12 && `已经收集到 ${s.months} 个月份的邮戳了。`,
  (s) => s.night > 1 && `光是凌晨 5 点前发的消息，就有 ${fmt(s.night)} 条。`,
  (s) => s.gitStatus > 0 && `数了数，搭档已经跑过 ${fmt(s.gitStatus)} 次 git status。`,
  (s) => s.weekdays === 7 && '按星期几把消息分进抽屉，七个抽屉都没空着。',
  (s) => s.images > 1 && `翻出 ${fmt(s.images)} 张图。猜猜有几张是报错截图？`,
  (s) => s.threads > 1 && `${fmt(s.threads)} 段对话。还记得你是怎么开场的吗？`,
  (s) => s.claude && '小狐狸用尾巴扫了扫书脊。好，接着翻。',
  (s) => s.shared > 1 && `已经有 ${fmt(s.shared)} 天，两个搭档都陪你聊过天。`,
  (s) => s.weekends >= 2 && `光看周六和周日，就有 ${fmt(s.weekends)} 天亮着灯。`,
  (s) => s.hours >= 12 && s.hours < 24 && `把一天切成 24 格，已经有 ${s.hours} 格亮了。`,
  (s) => s.returningProject && '日历翻到了另一个月，又见到了同一个项目。',
  (s) => s.commands > 0 && `终端里，搭档已经敲下了 ${fmt(s.commands)} 条命令。`,
  (s) => s.months === 12 && '一月到十二月，每个月都翻到了你发的消息。',
  (s) => s.days >= 100 && '第 100 盏灯也亮了。日历越来越像星空了。',
  (s) => s.hours === 24 && '一天 24 小时，每个时段都找到过你的消息。',
];

export function readingStories(party) {
  const shown = new Set();
  let last = -Infinity;
  return (progress, now) => {
    if (!progress.messages || now - last < 3400) return;
    const facts = { ...progress, ...party, duo: party.codex && party.claude };
    for (const story of stories) {
      if (shown.has(story)) continue;
      const line = story(facts);
      if (!line) continue;
      shown.add(story);
      last = now;
      return line;
    }
  };
}
