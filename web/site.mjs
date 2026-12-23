// Public URLs are independent of the incoming Host header and local preview ports.
export const origin = 'https://yearbit.soaring-labs.com';
export const paths = { 'zh-CN': '/zh-CN', 'zh-Hant': '/zh-TW', en: '/', ja: '/ja', ko: '/ko' };
export const sharePath = (code) => '/share/' + (paths[code].slice(1) || 'en') + '.png';
export const socialLocales = {
  'zh-CN': 'zh_CN',
  'zh-Hant': 'zh_TW',
  en: 'en_US',
  ja: 'ja_JP',
  ko: 'ko_KR',
};
export const descriptions = {
  'zh-CN': [
    'Codex 和 Claude Code 像素年度回顾',
    '在浏览器本地读取 Codex 和 Claude Code 存档，回顾 2026 年的活跃日、项目与 Token 用量，解锁像素世界和隐藏成就，保存年度海报。无需上传会话。',
    '你的 AI 编程年报',
  ],
  'zh-Hant': [
    'Codex 與 Claude Code 像素年度回顧',
    '在瀏覽器中讀取本機的 Codex 與 Claude Code 存檔，回顧 2026 年的活躍日、專案與 Token 用量，解鎖像素世界和隱藏成就，儲存年度海報。無需上傳對話。',
    '你的 AI 程式開發年報',
  ],
  en: [
    'Codex & Claude Code Year in Review',
    'Explore your 2026 Codex and Claude Code activity, projects and token usage. Unlock pixel worlds and save a year-end poster. Your chats stay in your browser.',
    'Your year in AI coding',
  ],
  ja: [
    'Codex と Claude Code の一年を振り返る',
    'Codex と Claude Code の2026年の活動日、プロジェクト、トークン使用量を振り返ろう。ピクセルの世界や隠し実績を解放し、記念ポスターを保存。会話はブラウザ内で処理します。',
    'AI とコードを書いた一年',
  ],
  ko: [
    'Codex와 Claude Code로 돌아보는 한 해',
    'Codex와 Claude Code의 2026년 활동일과 프로젝트, 토큰 사용량을 돌아보세요. 픽셀 세계와 숨은 업적을 열고 연말 포스터를 저장하세요. 대화는 브라우저 안에서만 처리돼요.',
    'AI와 함께 코딩한 한 해',
  ],
};

export function metadata(code) {
  const [headline, description, caption] = descriptions[code];
  const title = 'Yearbit 2026 · ' + headline;
  const url = origin + paths[code];
  const image = origin + sharePath(code);
  const alt = 'Yearbit 2026 · ' + caption + ' · Codex + Claude Code';
  return { title, url, description, image, alt, ogLocale: socialLocales[code] };
}

export const copy = {
  rotate: '横屏可放大画面 · 请在存有记录的电脑上导入',
  dismiss: '关闭导入',
  importTitle: '选择 2026 年度存档',
  folderHelp: '找不到文件夹？',
  manual: '查看默认路径',
  instructions: '在终端运行命令，选中目录后按回车。需要 Node.js 20+。',
  command: '定位工具命令',
  copy: '复制命令',
  locatorPrivacy: 'Yearbit 定位工具只检查本机路径和文件信息。',
  paths: '路径可能已自定义。只选存档子目录，请勿导入整个配置目录。',
  drop: '拖入存档文件夹，或点击选择',
  hint: 'Codex 和 Claude Code 可以一起拖入，也可以分次添加',
  files: '选择文件',
  supported: '支持 Codex 和 Claude Code',
  saved: '读完后，统计结果（含项目名）会保存在此浏览器。刷新页面即可清除。',
  scan: '开始读取 ▶',
  reading: '正在翻阅存档',
  progress: '存档读取进度',
  skip: '跳过这些文件',
  retry: '选择目录补读',
  scope: '统计范围与隐私',
  methodology:
    '按本机时区统计所选文件中 2026 年的记录。消息尽量排除工具结果与自动任务。命令和 Token 包含子代理，估算用量仅供回顾。项目按末级目录或仓库名归类。',
  privacyDetails:
    '年度海报不含项目名，详情页角色卡默认隐藏项目名。刷新网页或清除并重新导入可删除本机报告。',
  cancel: '取消读取',
  adjust: '调整存档',
  enter: '点亮足迹 ▶',
  noscript: '需要开启 JavaScript 才能在本机解析存档。',
};

export function schemaFor(code) {
  const { title, description, url, image } = metadata(code);
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Yearbit 2026',
    headline: title,
    description,
    url,
    image,
    inLanguage: code,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Web',
  }).replaceAll('<', '\\u003c');
}

export function syncMetadata(code) {
  const meta = metadata(code);
  document.title = meta.title;
  document.documentElement.lang = code;
  document.querySelector('link[rel=canonical]').href = meta.url;
  document.querySelector('script[type="application/ld+json"]').textContent = schemaFor(code);
  for (const [field, selectors] of Object.entries({
    title: '[property="og:title"],[name="twitter:title"]',
    description: '[name="description"],[property="og:description"],[name="twitter:description"]',
    image: '[property="og:image"],[name="twitter:image"]',
    alt: '[property="og:image:alt"],[name="twitter:image:alt"]',
    url: '[property="og:url"]',
    ogLocale: '[property="og:locale"]',
  }))
    for (const el of document.querySelectorAll(selectors)) el.content = meta[field];
}
