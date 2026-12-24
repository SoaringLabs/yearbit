<p align="center">
  <a href="https://yearbit.soaring-labs.com/zh-CN">
    <img src="web/brand/share/zh-CN.png" width="800" alt="Yearbit 2026 · 你的 AI 编程年报 · Codex + Claude Code">
  </a>
</p>

<h1 align="center">Yearbit</h1>

<p align="center">
  把你和 Codex、Claude Code 一起写代码的这一年，做成一份像素风年度回顾。
</p>

<p align="center">
  <a href="https://yearbit.soaring-labs.com/zh-CN"><strong>打开 Yearbit</strong></a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#数据与隐私">数据与隐私</a> ·
  <a href="#本地开发">本地开发</a> ·
  <a href="README.md">English README</a>
</p>

<p align="center">
  网页语言 · <a href="https://yearbit.soaring-labs.com/zh-CN">简体中文</a> ·
  <a href="https://yearbit.soaring-labs.com/zh-TW">繁體中文</a> ·
  <a href="https://yearbit.soaring-labs.com/">English</a> ·
  <a href="https://yearbit.soaring-labs.com/ja">日本語</a> ·
  <a href="https://yearbit.soaring-labs.com/ko">한국어</a>
</p>

今年哪一天写得最起劲？哪个项目陪你最久？又有哪个搁置了好几个月的项目，后来被你重新捡了起来？

Yearbit 从你选择的本地会话记录里，找出 2026 年值得回看的日子和项目。可以只导入 Codex 或 Claude Code，也可以把两边的记录合成一份年报。**无需登录，原始会话不会上传。**

## 快速开始

想先看看效果？打开 [Yearbit](https://yearbit.soaring-labs.com/zh-CN)，点击「体验示例」。示例使用合成数据，无需选择任何文件。

1. 在保存会话记录的电脑上，用桌面浏览器打开 Yearbit，点击「读取年度存档」。
2. 将下表中的存档文件夹拖进窗口。可以一次拖入多个，也可以分次添加。
3. 确认来源后点击「开始读取」，完成后点击「点亮足迹」进入年报。

| 来源 | 默认存档目录 |
| --- | --- |
| Codex 会话 | `~/.codex/sessions` |
| Codex 归档 | `~/.codex/archived_sessions` |
| Claude Code 项目 | `~/.claude/projects` |

**只选择存档子目录**，请勿拖入整个 `.codex` 或 `.claude` 目录。在 macOS 上，可以在 Finder 中按 ⌘⇧G，粘贴上面的路径直接前往。

找不到文件夹？如果已安装 Node.js 20 或更高版本，可以在终端运行可选的[存档定位工具](locator/README.md)。

```sh
npx yearbit
```

用方向键选择目录，按回车在文件管理器中定位，再把文件夹拖进网页。定位工具只检查路径和文件信息，不读取对话正文。

## 年报里有什么

- **时间足迹** · 翻看像素日历，看看自己连续活跃了多少天，平时习惯在哪个时段写代码。
- **造物之旅** · 看看哪个项目陪你最久，哪个项目曾让你在一天里发出最多消息。
- **协作工坊** · 从双平台使用、图片消息、子代理活动和长对话中，回顾这一年你和 AI 的协作方式。
- **年度人格** · 根据作息、项目和协作习惯，查看推荐称号及匹配理由。切换称号时，像素搭档也会跟着换。
- **像素世界** · 随着年度 Token 用量增加，逐步点亮从初生营地到星系文明的 6 个世界。打开成就图鉴，查看 24 项隐藏成就的解锁条件和进度。

选好搭档、徽章和成就，就可以保存一张 **PNG 年度海报**。横版有全景、RPG 结算面板和纪念海报三种布局（1920 × 1080），竖版适合在手机上分享（1080 × 1440）。也可以在「数据详情」里单独保存角色卡。

## 数据与隐私

- **读取** · 文件解析、统计和图片生成都在浏览器中完成。即使浏览器的文件夹授权弹窗写着「上传」，Yearbit 也不会把会话文件发到服务器。
- **保存** · 为了让你下次能「重温年度存档」，浏览器会在本机保留最近一份统计报告，包含项目名和每日活跃时段，不保存原始日志或消息正文。刷新页面或选择「清除并重新导入」即可删除报告。示例不会保存。
- **分享** · 年度海报不含项目名，角色卡默认隐藏项目名。分享前请留意角色卡的项目名开关。

统计按本机时区计算，只覆盖所选存档中发生在 2026 年的活动。不同目录下的同名项目可能合并。Token 用量根据日志估算，可能包含子代理活动，不能用于核对账单。详见[统计口径与限制](web/README.md#数据边界)。

## 本地开发

在仓库根目录使用 Node.js 24 和 npm 运行以下命令，无需额外安装依赖。

```sh
npm run web
```

打开 <http://127.0.0.1:4263/zh-CN>，点击「体验示例」即可走完整个流程。修改源码后需要重新运行命令。`npm start` 启动的是早期的本机 Codex 扫描工具。

### 测试与构建

```sh
npm test
npm run build
npm run verify:site
```

Cloudflare Worker 按语言渲染首页，静态资源输出到 `dist/site/`。站点校验会启动临时本机服务，检查五种语言的页面、SEO、静态资源、响应头和受限路径。

| 目录 | 内容 |
| --- | --- |
| [web/](web/README.md) | 网页入口、浏览器导入、多语言、构建与部署 |
| [service/](service/) | 像素场景、动画、音效、搭档与分享卡绘制 |
| [cli/](cli/README.md) | 会话解析、统计与年度人格匹配 |
| [locator/](locator/README.md) | 可独立发布的 `npx yearbit` 存档定位工具 |
| [test/](test/) | 基于合成记录的导入、统计、角色匹配与定位工具测试 |

推送或合并到 `main` 会触发生产站点自动部署。定位工具需单独发布到 npm。详见[部署说明](web/README.md#自动部署)。

请勿提交真实会话、报告快照、含个人信息的导出图片或部署凭证。

## 许可证

Yearbit 的源代码（含会话定位工具）采用 [MIT 许可证](LICENSE)。

Soaring Labs 保留 Yearbit 原创美术和品牌的全部权利，包括名称、标志、角色、场景及海报插画。这些素材即使嵌入代码，也不在 MIT 授权范围内。如需复用，请事先取得许可。

第三方资源遵循各自的许可协议，详见 [Fusion Pixel 字体许可](service/Fusion-Pixel-LICENSE.txt) 和 [Zstandard 解码器许可](experiment/web/ZSTD-LICENSE)。
