# Yearbit · 年度存档定位器

Find local Codex and Claude Code session folders for Yearbit. No chat content is read or uploaded by the CLI.

想回顾这一年和 AI 一起做过的项目，却找不到藏在电脑里的会话记录？运行下面的命令，Yearbit 会列出可用的存档目录，帮你在文件管理器里找到它们。

```sh
npx yearbit
```

需要 **Node.js 20 或更新版本**和 npx。首次运行时，npx 可能会提示下载 `yearbit`。无需全局安装。

## 从找到存档到生成年度报告

1. 在保存会话记录的电脑上打开终端，运行 `npx yearbit`。
2. 用 ↑ ↓ 或输入编号选择目录，按 Enter 打开文件管理器。按 Q 或 Esc 退出。
3. 将选中的文件夹拖到 Yearbit 网页的「读取年度存档」窗口。也可以在网页上手动选择文件夹，分次添加。
4. 在网页上确认来源，点击「开始读取」。年度统计和角色卡在浏览器中生成。

| 数据来源 | 默认存档目录 |
| --- | --- |
| Codex 会话 | `~/.codex/sessions` |
| Codex 归档 | `~/.codex/archived_sessions` |
| Claude Code 项目 | `~/.claude/projects` |

**只拖入上表中的存档子目录。** 请勿拖入整个 `.codex` 或 `.claude` 配置目录。

在 macOS 上，如果同一份 Codex 配置的会话和归档都包含可识别的记录，可以选择「会话 + 归档」让 Finder 同时选中两个文件夹。Windows 会尝试在资源管理器中选中目录，Linux 会用 `xdg-open` 打开上级目录。非交互式终端只列出结果。

## 使用自定义目录

Yearbit 会检查默认目录，以及当前终端设置的 `CODEX_HOME` 和 `CLAUDE_CONFIG_DIR`。如果你用过多个配置，可以先查看目录路径、文件数和最近修改时间，再决定导入哪一份。

```sh
npx yearbit --list
```

如果没有找到记录，传入**包含存档子目录的数据根目录**。例如，会话保存在 `/Volumes/Work/Codex Data/sessions` 时，传入它的上一级。

```sh
npx yearbit --codex-home "/Volumes/Work/Codex Data"
npx yearbit --claude-home "$HOME/.claude-work"
```

这些选项会补充查找位置，不会修改工具配置。若会话保存在远程主机或容器里，请在保存数据的环境中运行 `npx yearbit --list` 查看路径。

## 隐私与查找范围

- 定位器只检查已知目录结构中的文件名、大小和修改时间，不读取对话正文，不上传存档，也不启动本地服务。下载命令行工具时，npx 可能需要连接 npm。
- 在 macOS 和 Linux 上，定位器还会通过 `lsof` 查看当前用户的 Codex 和 Claude 进程打开的文件路径。运行 `npx yearbit --no-process` 可跳过这一步。
- 定位器不会扫描整块磁盘。文件数可能包括压缩记录和子代理日志，不能直接当作会话数。最近修改时间也可能晚于最后一条消息。
- 终端结果包含本机路径。分享截图前，请检查用户名和目录名。

运行 `npx yearbit --help` 查看全部参数。
