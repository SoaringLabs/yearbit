<p align="center">
  <a href="https://yearbit.soaring-labs.com/">
    <img src="web/brand/share/en.png" width="800" alt="Yearbit 2026 · Your year in AI coding · Codex + Claude Code">
  </a>
</p>

<h1 align="center">Yearbit</h1>

<p align="center">
  Your year of coding with Codex and Claude Code, in pixel art.
</p>

<p align="center">
  <a href="https://yearbit.soaring-labs.com/"><strong>Open Yearbit</strong></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#data-and-privacy">Data and privacy</a> ·
  <a href="#local-development">Local development</a> ·
  <a href="README.zh-CN.md">中文版 README</a>
</p>

<p align="center">
  Web app · <a href="https://yearbit.soaring-labs.com/">English</a> ·
  <a href="https://yearbit.soaring-labs.com/zh-CN">简体中文</a> ·
  <a href="https://yearbit.soaring-labs.com/zh-TW">繁體中文</a> ·
  <a href="https://yearbit.soaring-labs.com/ja">日本語</a> ·
  <a href="https://yearbit.soaring-labs.com/ko">한국어</a>
</p>

What was your busiest day? Which project stayed with you the longest? And which one did you pick up again after months away?

Yearbit turns your local session history into an interactive recap of 2026. Import Codex sessions, Claude Code projects, or both together. **No sign-in required. Your chats stay on your computer.**

## Quick start

Curious what it looks like? Open [Yearbit](https://yearbit.soaring-labs.com/) and choose **Try the demo**. It uses synthetic data, so you can explore the full recap without selecting any files.

1. On the computer where your sessions are stored, open Yearbit in a desktop browser and click **Load my recap**.
2. Drag one or more folders from the table below into the window. You can add them all at once or one at a time.
3. Check the selected sources and click **Read archives**. When the scan finishes, click **Light my year**.

| Source | Default folder |
| --- | --- |
| Codex sessions | `~/.codex/sessions` |
| Archived Codex sessions | `~/.codex/archived_sessions` |
| Claude Code projects | `~/.claude/projects` |

**Select only the session folders.** Avoid dragging in the entire `.codex` or `.claude` directory. On macOS, press ⌘⇧G in Finder and paste a path from the table.

Can't find your folders? If you have Node.js 20 or later, run the optional [folder locator](locator/README.md) in a terminal.

```sh
npx yearbit
```

Use the arrow keys to choose a folder and press Enter to locate it in your file manager. Then drag it into Yearbit. The locator checks paths and file metadata without reading your conversations.

## Inside your recap

- **Footprints** · Explore a pixel calendar of your active days, check your longest streak, and see when you're most active.
- **Maker's journey** · Revisit the project you worked on the longest and the one that drew the most messages in a single day.
- **Workshop** · Look back at how you worked across both tools, shared images, used subagents, and stayed with long conversations.
- **Maker type** · See which titles fit your schedule, projects, and working habits. Each comes with a matching pixel companion and an explanation of why it fits.
- **Pixel worlds** · Unlock six worlds from Base Camp to Galaxy as your annual token count grows. Open **Achievements** to see the requirements for 24 hidden achievements and track your progress.

Pick a companion, badge, and achievement, then save your **year in review as a PNG**. Choose from three landscape layouts (Panorama, RPG stats, or Yearbook) at 1920 × 1080, or a portrait poster at 1080 × 1440. You can also save a separate character card from **Details**.

## Data and privacy

- **Processing** · Your browser parses the files, calculates statistics, and renders images locally. Some browsers use the word “upload” in the folder picker. Yearbit never sends your session files to a server.
- **Storage** · **Replay my year** uses the latest recap saved in your browser, including project names and daily activity times. Yearbit saves neither raw logs nor message text. Refresh the page or select **Clear & import** to delete the saved recap. Demo data is never saved.
- **Sharing** · Posters omit project names. Character cards hide them by default. Check the project name toggle before sharing a card.

Yearbit counts activity from 2026 in your local time zone, using only the files you select. Projects with the same folder name may be grouped together. Token estimates can include subagent activity and may differ from your bill. See [how Yearbit counts activity](web/README.md#数据边界) (in Chinese).

## Local development

Use Node.js 24 and npm. Run the following command from the repository root. No additional dependencies are required.

```sh
npm run web
```

Open <http://127.0.0.1:4263/> and choose **Try the demo**. Restart the command after editing source files. The separate `npm start` command runs the original local Codex scanner.

### Tests and build

```sh
npm test
npm run build
npm run verify:site
```

A Cloudflare Worker renders the home page for each language. The build writes static assets to `dist/site/`. Site verification starts a temporary local server and checks all five languages, SEO metadata, static assets, response headers, and restricted paths.

| Directory | Contents |
| --- | --- |
| [web/](web/README.md) | Web app, browser imports, localization, builds, and deployment |
| [service/](service/) | Pixel scenes, animations, sound effects, companions, and card rendering |
| [cli/](cli/README.md) | Session parsing, statistics, and maker type matching |
| [locator/](locator/README.md) | The independently published `npx yearbit` folder locator |
| [test/](test/) | Synthetic fixtures and tests for imports, statistics, maker types, and the locator |

Pushing or merging to `main` triggers an automatic production deployment. The locator is published to npm separately. See the [deployment guide](web/README.md#自动部署) (in Chinese).

Keep real sessions, recap snapshots, images containing personal information, and deployment credentials out of the repository.

## License

Yearbit’s source code, including the session locator, is available under the [MIT License](LICENSE).

Soaring Labs reserves all rights to Yearbit’s original artwork and branding, including the name, logos, characters, scenes, and poster illustrations. These assets are excluded from the MIT license, including artwork embedded in code. Please obtain permission before reusing them.

Third-party resources retain their own licenses. See the [Fusion Pixel font license](service/Fusion-Pixel-LICENSE.txt) and the [Zstandard decoder license](experiment/web/ZSTD-LICENSE).
