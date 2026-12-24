# 星屿 · Star Isles

全篇 20 章、120 关，共 495 颗星。前四章沿用旧版地图。

双击 [星屿.html](星屿.html) 即可离线玩。带白狐收集全部星星，再走进星门。每次只能踏上共边的石板，离开后石板坠落。无需踩遍整张地图。

- 点击目标石板，或沿屏幕对角线滑动。W、D、S、A 依次对应右上、右下、左下、左上，也可按 ↑、→、↓、←。
- 在「关卡」中点击章名可跳到任意章查看进度，锁住的关卡仍需逐关解锁。问号按钮会列出当前地图的机关。
- Z 撤销，R 重来，H 提示，L 选关。走进死路后，提示会给出最少撤销次数。以最短步数通关可拿到金星。
- 进度保存在本浏览器。建议在原路径替换离线文件继续游戏。换浏览器、换路径、隐私窗口或清除本地存储都可能导致读不到之前的记录。

## 项目入口

[项目文档](docs/项目文档.md) · [关卡设计](docs/关卡设计.md) · [关卡清单](docs/关卡清单.md)

开发环境使用 Node.js 22 及以上版本。首次运行 `npm ci` 后，用 `npm run dev` 启动本地预览。`npm run build` 输出网页脚本和独立 HTML，`npm run verify` 执行规则测试、构建及浏览器通关测试。浏览器测试默认使用 /usr/bin/google-chrome，可用 CHROME_PATH 指定本机 Chrome 或 Chromium。

![首关预览](预览.webp)

## 部署到 GitHub Pages

1. 将本项目目录作为仓库根目录，确保 `.github/workflows/pages.yml`、`package.json` 与 `package-lock.json` 一起提交。
2. 在 GitHub 仓库的 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。
3. 推送到默认分支，或在 **Actions → Deploy Star Isles to GitHub Pages → Run workflow** 选择默认分支手动部署。成功后从部署任务打开站点地址。

[部署工作流](.github/workflows/pages.yml) 使用 Node.js 22 安装锁定依赖、测试并构建。只有部署任务获得 Pages 写入权限。发布目录仅包含 index.html、style.css、dist/game.js 和 assets。网页使用相对路径，支持项目子路径。
