# CrystalCell Lattice 3D — #04014

立方 NaCl 与六方 ZnS 晶胞的 3D 探索：默认 2×2×2 超晶格，1×1×1→3×3×3 扩胞（实例数严格按 n³ 倍增）、
密勒 (100)/(110)/(111) 晶面剖切与平面原子密度、阳离子配位多面体半透明罩、
配位数/堆积密度解析指标（误差 < 0.001）、中英双语、离线单文件。

## 打开方式
直接用浏览器打开根目录 `CrystalCell-04014.html`（file://，零外网）。

## 目录
- `01_prompt/` 任务书与 V1→V3 演进
- `02_inputs/` wireframe_13025.svg、crystals_synth_13025.json（合成脱敏数据）
- `03_solution/` React 19 + TypeScript 5.8 + Three.js + Vite 6 源码
  （`src/CellGenerator.ts` 晶格数学，数据单源 import `02_inputs/` JSON · `src/CrystalScene3D.ts` 渲染 · `src/LatticePanel.tsx` 面板）
- `04_rubric/` Playwright 黑盒验收 + provenance 去重检查，产出 report json 与截图

## 验证
```bash
node 04_rubric/verify_rubric.mjs --shots                                  # strict 全过
node 04_rubric/verify_rubric.mjs --target 04_rubric/baseline.html --expect-fail
node 04_rubric/provenance_dedup_check.mjs   # 全包非图文件查重（排除 node_modules/dist）
```
