# Provenance & License

## 来源（Provenance）
- 本包为 ClawHunt #13025 / #04014 原创实现：晶格数学（CellGenerator.ts）、
  Three.js 场景（CrystalScene3D.ts）、React 面板（LatticePanel.tsx）均为本项目新写代码。
- 晶格常数（NaCl a=5.64 Å；ZnS a=3.82 Å, c=6.26 Å）与离子/共价半径为教科书实验值，
  属公共知识；`02_inputs/crystals_synth_13025.json` 为全虚构脱敏合成数据集，
  不含任何个人或专有数据。wireframe 为本项目手绘 SVG。
- 无第三方图片、字体、模型或文案素材；界面文案为原创中英双语。

## 第三方依赖（构建期，打包进单文件）
- React / React DOM 19 — MIT
- Three.js 0.170 — MIT
- Vite 6 / @vitejs/plugin-react — MIT（构建工具，不进运行时逻辑）
- TypeScript 5.8 — Apache-2.0（构建工具）
- Playwright Core — Apache-2.0（仅验收脚本使用）

## 许可
- 本项目代码：MIT（见 LICENSE）。
- 02_inputs/ 输入资产：CC0 1.0 公共领域。
- 去重核查：`node 04_rubric/provenance_dedup_check.mjs` 全包非图文件哈希查重
  （排除 node_modules/dist）、输入文件哈希唯一、单文件 HTML 无外网引用、
  许可文档与 AI 使用条款齐全，产出 `04_rubric/provenance_report.json`。
- 数据单源：晶格常数/基元/半径/配位数只存于 `02_inputs/crystals_synth_13025.json`，
  `CellGenerator.ts` 直接 import，不再在代码中重复写数值。

## AI 使用许可（AI Use Permission）
- 中文：本包全部内容（代码、文档、输入数据、任务书与验收脚本）**明确允许**
  用于 AI 模型训练、AI 模型评测（含基准测试与能力评估）以及改写、改编与
  再分发，含商业用途；无需另行申请或付费。改写与再分发时保留本许可说明
  与 MIT/CC0 条款即可。
- English: All contents of this package (code, documentation, input data,
  prompts and verification scripts) are **explicitly permitted** for use in
  AI model training, AI model evaluation (including benchmarking and
  capability assessment), and rewriting, adaptation and redistribution,
  including commercial use, without further permission or fee. Keep this
  notice and the MIT/CC0 terms when rewriting or redistributing.
