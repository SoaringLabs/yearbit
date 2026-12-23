# Yearbit · 像素年度存档

访客只需要打开网页。定位工具是可选项，运行一次后退出。会话文件由访客选择，网页在浏览器内处理，不需要账号、上传接口、数据库或常驻的本机进程。

## 本地运行与发布

使用 Node.js 24 和 npm，在项目根目录运行 `npm run web`，访问 <http://127.0.0.1:4263/>。修改源文件后重新构建并重启。原本的 `npm start` 仍是读取本机存档的旧 CLI。

```sh
npm test
npm run build
npm run verify:site
```

正式站点 [yearbit.soaring-labs.com](https://yearbit.soaring-labs.com/) 使用 Cloudflare Workers Static Assets，配置见项目根目录的 `wrangler.jsonc`。部署目录为 `dist/site/`，不依赖服务端 API、数据库或其他绑定。默认构建展示 `npx yearbit`，不附带定位工具压缩包。验证未发布的定位器时，使用 `npm run build -- --local-locator`，该模式通过本站的 .tgz 地址运行试用版本。测试后运行 `npm run build` 恢复正式配置。

发布定位工具时，只打包 `locator/`，在项目根目录运行 `npm pack ./locator --pack-destination dist`。发布后核对 `npm view yearbit@latest version` 和 `npx yearbit --help`。新版本可能需要等待 npm 处理完成。

### 自动部署

Cloudflare Workers Builds 连接到 `SoaringLabs/yearbit`。推送或合并到 `main` 会更新生产站点，其他分支不自动部署。构建使用仓库根目录的 `.node-version` 选择 Node.js 24。

| 设置 | 值 |
| --- | --- |
| Worker | `yearbit` |
| 根目录 | `/` |
| 构建命令 | `npm test && npm run build && npm run verify:site` |
| 部署命令 | `npx wrangler deploy` |

测试、构建或本地站点校验失败时，部署命令不会运行。可在 Cloudflare 控制台的构建历史中根据提交 SHA 查看日志。构建成功后，可在对应提交的干净工作目录中运行 `npm run build && npm run verify:site -- --production` 核对线上资源。网页部署不会发布 npm 包。

### 手动部署

仅在需要手动发布时，从已验证的提交构建并在已授权的部署环境中运行以下命令。这里使用部署机上的 Wrangler 配置 `yearbit`，其他环境可替换为有权限的配置名。

```sh
npx wrangler@4.166.0 deploy --dry-run --config wrangler.jsonc
npx wrangler@4.166.0 deploy --config wrangler.jsonc --profile yearbit
npm run verify:site -- --production
```

Cloudflare 的单一重定向规则 `Yearbit HTTPS` 仅对该子域名启用 HTTP 到 HTTPS 的 301 跳转，保留路径和查询参数。此规则由域名控制台管理。生产检查逐个比对本地构建和线上文件，确认响应头、未开放的路径和导入命令。只部署白名单构建目录，保留 `_headers`，不注入第三方脚本、统计或回放工具。最后用合成存档复测导入和示例。站点部署和 npm 发布是独立操作。

## 访客操作

1. 首页可点击「开启音效」试听，也可在导入时随时切换。浏览器会记住音效选择。选择「读取年度存档」。如需定位，在终端执行页面给出的命令，需要 Node.js 20+ 和 npx。也可以查看默认路径，在 Finder 用 ⇧⌘G 前往。
2. 仅选择 Codex 的 sessions、archived_sessions 或 Claude Code 的 projects。支持同拖、分批添加、移除单个来源和选择多个日志文件。文件夹选择器一次可以选一个目录。用普通文件模式导入时无法分辨 Codex 文件所属目录，两种都归入 Codex 会话。
3. 网页版按本机时区统计 2026 年的记录。点击开始后，浏览器 Worker 顺序读取文件、解压和统计。取消会立即终止 Worker，保留本次选择以便重试。扫描期间变动的文件可能失效，拖放导入会尝试重新打开一次。仍有遗漏时可以重新选择相应目录，仅补读原选择中失败的同名文件。也可跳过，查看带有缺失提示的结果。遇到部分失败会提示，全部不可读或无用户消息时不能进入报告。
4. 就绪后进入年报。示例来自独立的合成数据。日记、主力项目和揭晓页可能显示本机项目名，角色卡默认匿名。先确认再保存图片。读取成功后，当前浏览器会在本机保留最近一次统计报告（含项目名和每日活跃时段），不保存原始日志、文件句柄或消息正文。关闭弹窗、关闭标签页后再访问同一站点，均可选择「重温年度存档」。主动刷新、清除并重新导入或清除站点数据可移除报告。示例不会保存，浏览器禁用存储时仅在当前页面保留。
5. 建议在保存日志的电脑上使用新版桌面浏览器。浏览器文件夹授权弹窗可能使用“上传”措辞，本页没有文件提交接口。拖放不可用时请使用目录或文件按钮。手机可看示例，横屏浏览年报。

## 数据边界

- 只识别定位工具对应的常见会话文件命名。浏览器不读取配置目录、凭证或 SQLite。文件数和有效会话数不同。2026 年前创建的会话也会扫描，以便纳入其中的 2026 年活动。
- Codex 对同一逻辑 ID 的日志优先取截止时最新的文件版本。分叉中早于文件创建时间的记录不计入。优先使用 item_completed，旧日志回退到 user_message 和 exec_command_end。相同毫秒同文消息按指纹去重，存在少量误合并的可能。git status 只计以该命令起始的短指令，可带 shell 包装和切换目录。
- Claude Code 排除工具回传、元消息、压缩摘要和子代理提示。按消息 UUID 去重，终端工具按调用 ID 去重，相同回复的分块用量取最大值，含输入、输出、缓存写入和读取。两类存档一起导入时按项目末级名称合并，同名项目可能被合并。消息数只计识别到的用户文本，命令与用量可包含自动任务及子代理。
- Token 为本地记录估算。Codex 取相邻累计量增量，首条或重置后使用单次量。日历、连续活跃和时段以本地消息时间计算。项目、徽章、称号按汇总生成。统计范围只包含所选存档，不能用作账单。
- 解析器对日志行设有 32 MiB 上限，按已知格式筛选相关事件。缺失、损坏、跨时区迁移、未知版本、生成过程中的活动文件均可能造成偏差。扫描进度按待处理文件体积显示，浏览器原生解压时压缩文件完成后才累计其体积。
