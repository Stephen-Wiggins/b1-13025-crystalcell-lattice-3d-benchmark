# 《CrystalCell Lattice 3D》任务书（ClawHunt #13025 / #04014）

B1 Visual Coding · 3D 场景 · 分子/晶体结构 · 困难 · US$96 · 截止 2027-01-01 11:56 (Asia/Shanghai)

构建离线单文件 HTML 的 3D 晶胞探索应用：React 19 + TypeScript 5.8 + Three.js + Vite 6，零外网，console/pageerror = 0，1440×900 与 1280×720 无重叠溢出（另验 390 手机）。

## 验收标准
- **AC1 立方/六方晶胞**：立方 NaCl（岩盐）与六方纤锌矿 ZnS 两种晶系可切换，形态/配色/指标有可见区别；拖拽旋转、滚轮/双指缩放、点击原子探针。
- **AC2 超晶格扩胞**：1×1×1 → 2×2×2 → 3×3×3，实例（InstancedMesh）数严格按 n³ 同步倍增（instanceCount = 基元原子数 × n³），晶胞框线随扩胞扩大且可开关。
- **AC3 密勒晶面剖切**：(100)/(110)/(111) 晶面半透明剖切面精确穿过晶胞（立方 (111) 精确过三轴截距点），截面原子高亮并计数；平面原子密度与解析解误差 < 0.001 Å⁻²（公式见 02_inputs/crystals_synth_13025.json 与 CellGenerator.ts 注释）。
- **AC4 配位多面体与指标**：阳离子配位多面体半透明罩可开关（Na⁺ 八面体 6 配位 / Zn²⁺ 四面体 4 配位）；配位数、堆积密度（APF）、截面原子数实时显示且与解析值一致（误差 < 0.001）。
- **AC5 状态保持与双语**：自动旋转播放/暂停（暂停角度真冻结）、球棍/空间填充、中英切换均不丢失晶系/扩胞/晶面/选中原子；离线 file:// 零外网请求。

## 交付结构
- `CrystalCell-04014.html` 根目录离线单文件（内嵌全部 JS/CSS）
- `01_prompt/` 任务书与 V1→V3 演进
- `02_inputs/` wireframe_13025.svg、crystals_synth_13025.json（全虚构脱敏合成数据）
- `03_solution/` React+TS+Vite 源码（CellGenerator.ts / CrystalScene3D.ts / LatticePanel.tsx）
- `04_rubric/` verify_rubric.mjs + provenance_dedup_check.mjs，产出 report json 与截图
- `SETUP_ENV.md`、`PROVENANCE_AND_LICENSE.md`、`LICENSE`（MIT/CC0）
