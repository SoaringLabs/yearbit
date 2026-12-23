# Yearbit

[Yearbit](https://yearbit.soaring-labs.com/) 把 Codex 和 Claude Code 的本地会话记录做成一份像素风年度回顾。2026 版支持合并导入两个平台的存档，查看每日足迹、项目和协作统计，点亮年度世界，选择徽章、搭档和隐藏成就，保存年度海报或角色卡。

## 本地开发

需要 Node.js 24 和 npm。测试和站点构建无需安装额外依赖。

```sh
npm run web
```

打开 <http://127.0.0.1:4263/>，选择「体验示例」即可用合成数据走完整个流程。修改源码后重新运行上面的命令。

## 验证

```sh
npm test
npm run build
npm run verify:site
```

首页由 Cloudflare Worker 按语言渲染，静态资源输出在 `dist/site/`。站点校验会启动临时本机服务，核对五语页面、SEO、静态资源、响应头和受限路径。推送代码、部署网页和发布 npm 包相互独立。

## 项目结构

- [web](web/README.md) 包含网页入口、浏览器内导入和统计、构建与部署说明。
- [locator](locator/README.md) 是可选的 `npx yearbit` 定位工具，帮助用户在文件管理器中找到存档目录。
- `service/` 包含像素场景、动画、音效、搭档和分享卡绘制代码。
- [cli](cli/README.md) 包含共享的事件解析和统计逻辑。根目录的 `npm start` 会启动早期的本机 Codex 扫描工具。
- `test/` 使用合成记录验证导入、统计、定位工具和角色匹配。

## 数据与资源

网页在浏览器内读取用户选择的存档，原始日志不上传。请勿将真实会话、报告快照、含个人信息的导出图片或部署凭证提交到仓库。

本项目目前为私有开发版本。第三方资源分别保留 [Fusion Pixel 字体许可](service/Fusion-Pixel-LICENSE.txt) 和 [Zstandard 解码器许可](experiment/web/ZSTD-LICENSE)。
