# 03_solution — CrystalCell Lattice 3D

React 19 + TypeScript 5.8 + Three.js + Vite 6。
- `src/CellGenerator.ts` — 立方/六方晶胞生成、周期边界键、密勒晶面剖切、解析指标；
  晶格数据单源 import `../../02_inputs/crystals_synth_13025.json`
- `src/CrystalScene3D.ts` — InstancedMesh 渲染、剖切面/多面体、轨道与拾取
- `src/LatticePanel.tsx` — 控制面板；`src/App.tsx` — 状态与指标条；`src/i18n.ts` — 双语
- 构建：`npx tsc --noEmit && npx vite build && node inline.mjs` → 包根目录离线单文件（仅一份）
