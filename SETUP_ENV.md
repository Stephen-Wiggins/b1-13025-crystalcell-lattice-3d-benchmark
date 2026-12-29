# SETUP_ENV

- Node.js ≥ 20，npm ≥ 10。依赖装在工作目录内（根目录 `node_modules/`，不装全局）。
- 安装：`npm install`（根目录 package.json 含 react/three/vite/typescript/playwright-core）。
- 构建离线单文件：
  ```bash
  cd 03_solution && npx tsc --noEmit && npx vite build && node inline.mjs
  # 产出 ../CrystalCell-04014.html（全部 JS/CSS 内嵌，file:// 零外网）
  ```
- 验收：`node 04_rubric/verify_rubric.mjs --shots`（Playwright Chromium，Linux 从
  ~/.cache/ms-playwright、macOS 从 ~/Library/Caches/ms-playwright 自动定位，
  找不到则走 playwright-core 默认解析；无浏览器时先 `npx playwright-core install chromium`）。
  报告中的 target 为包内相对路径。
- 版本：React 19 · TypeScript 5.8 · Vite 6 · Three.js 0.170。
