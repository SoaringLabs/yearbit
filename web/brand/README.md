# Yearbit

- 深色背景使用 yearbit-logo.svg 或 yearbit-logo.png。浅色背景使用 yearbit-on-light.svg 或 yearbit-on-light.png。
- yearbit.svg 和 yearbit.png 是透明背景的独立机器人图标。yearbit-2026.svg 是首页专用字标。
- favicon.svg 在 16 像素网格上单独绘制。favicon.ico 包含 16、32 和 48 像素三个尺寸。
- apple-touch-icon.png 为 180 像素。站点清单 site.webmanifest 使用 192 和 512 像素图标。

修改 yearbit.svg、favicon.svg 或 generate.mjs 后，使用安装了 librsvg 的环境运行 `node generate.mjs` 重新生成。日常网页构建直接使用导出文件。
