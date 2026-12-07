# 使用效果的对照评估

目的：区分「工程规则门禁可用」与「整体审美/偏好提升」，如实记录可验证的数据与证据边界。

## 1. 自动化工程门禁实测（v3.2.0）

### 1.1 双技能路由分类器对照（`n = 54` 盲评，V2 vs V3.2）

通过 [eval-routing.mjs](../tools/eval-routing.mjs) 与 [routing-benchmark.json](../evals/routing-benchmark.json)（54 条五层分组 prompt：点名品牌 `14`、点名风格库/大厂 `8`、泛化前端工艺 `16`、边界对抗 `10`、域外后端/运维 `6`），在盲评子智能体（`Gemini Flash`，仅注入 `name` + `description`，屏蔽标注与仓库文件）下跑出配对对照：

| 指标 | V2 基线描述 | V3.2 收窄描述 | 变化 |
| --- | --- | --- | --- |
| 总体 Primary 准确率 | `98.1%` (`53/54`) | `98.1%` (`53/54`) | `0.0pp` |
| 意外双技能冲突（`unintendedDualTriggers`） | `5` (`9.3%`：`R23/R24/R39/R42/R47`) | `0` (`0.0%`) | **`-5`（归零）** |
| 点名品牌 / 风格库 / 边界对抗 / 域外 | `100%`（含 3 次本地 `DESIGN.md` 冲突） | **`100%`（0 冲突）** | 冲突消除 |
| 唯一错分样本 | `R25`（小范围按钮间距微调判 `none`） | `R25`（同左） | 待后续决定是否纳管微调 |

离线规则模拟器（`node tools/eval-routing.mjs --mode heuristic --compare-v2`）：V2 `70.4%` (`38/54`, 9 次双触发) → V3.2 `100.0%` (`54/54`, 0 次双触发)。

### 1.2 上下文 Token 预算实测（[measure-context-budget.mjs](../tools/measure-context-budget.mjs)）

72 份 `DESIGN.md` 分布（保守估算 `cl100k` 口径）：最小 `kraken` `1,357` tokens、中位 `webflow` `7,518` tokens、P90 `starbucks` `10,137` tokens、最大 `mintlify` `11,687` tokens；`STYLE_INDEX.md` 单表约 `5.5k` tokens（已在 `awesome-design-md/SKILL.md` 中规定点名风格时跳过）。

| 路由场景 | 加载文件数 | 现代分词估算（Gemini） | 保守上界估算 | 预算上限 |
| --- | --- | --- | --- | --- |
| `discovery-idle`（仅 frontmatter 常驻） | `2` | `267` | `343` | `450` |
| `01-small-tweak`（局部微调） | `2` | `3,877` | `6,201` | `7,500` |
| `02-new-page-open`（新建开放页） | `5` | `7,779` | `12,513` | `14,000` |
| `03-refactor-existing`（现有项目改版） | `6` | `9,011` | `14,141` | `18,000` |
| `04-named-brand-direct`（点名风格直读） | `6` | `15,670` | `20,275` | `26,000` |
| `05-unpicked-brand-refactor-worst-case` | `10` | `27,379` | `37,095` | `38,000` |
| `06-liquid-glass-3d-stage` | `5` | `9,974` | `15,787` | `16,500` |

### 1.3 可执行回归套件与液态玻璃对比度门禁

- `node tools/run-evals.mjs`：`6/6` 全部通过（11 条回归清单完整；`evals/fixtures/fail/` 触发全部 `SLOP-001`..`SLOP-010`；`evals/fixtures/pass/` 与 2 份内置 HTML 示例在 `--strict` 下 `0` 错误 `0` 警告）。
- `node skills/frontend-design-craft/scripts/check-glass-contrast.mjs` 在 `lab/liquid-glass/demo/index.html` 上实跑 Chrome（`1440x900` 与 `390x844`）：5 个 `.glass button` 元素像素采样最小 WCAG 对比度均为 `8.772:1 >= 4.5:1`，无 Python/Pillow 依赖。
- `node tools/validate-library.mjs`：`72/72` 通过（含 `kraken` 的 `status: stub` 修正、CSS 颜色/哨兵校验、反 AI 套话与玻璃规范扫描）。

## 2. 真实项目对照与盲评方法论（仍待累积样本）

### 同条件配对协议

选择至少三类真实需求：中文密集后台、已有品牌的产品官网、移动优先内容页。每类保留相同需求、素材、起始代码、模型版本、工具权限、时间预算和视口；分别从干净副本开始，一组使用新版技能，另一组不使用该技能。每种条件重复 2–3 次并保留全部结果。隐藏生成条件，随机编号后由独立评审从 5 维度（信息主次、中文排版、内容特异性、视觉一致性、响应式与交互）按 1–5 分评估，并记录严重溢出、交互失败、实现时间与用户偏好。每次交付后通过 `log-style-decision.mjs append` 记入 `style-decisions.jsonl`。

### 当前真实项目证据状态

- **2026-11-16**：补充两份手写结构示例和多视口脚本运行检查；尚无真实项目实测数据。
- **2026-12-07（真实项目实测 #1 · 中文局域网盘改版 `D:\LAN-Messenger`）**：
  - `capture-viewports.mjs`（Playwright Chromium `--channel chrome`）实跑 `--ready`、`--color-scheme light|dark`、`--viewports`、`--no-full`、`--wait`、`--baseline` 全部参数，基线隔离退出码 `0`。
  - `lint-hardcoded-colors.mjs` 在压缩 CSS 与 JS DOM 选择器上暴露 48 条误报并当场修复归零。
  - 改版前后客观指标（1440 / 768 / 390）：`smallTapTargets` `4/4/5 -> 0/0/0`，`smallText` `5/5/5 -> 0/0/0`，横向溢出 `0`，桌面首屏可见文件行数 `3.5 -> 7.5`，独立复核阶段发现并修复暗色主按钮对比度偏低问题；该次决策已作为种子写入 [style-decisions.jsonl](../evals/style-decisions.jsonl)。
- **诚实边界**：v3.2.0 已证明「路由无冲突」「产物规则违规可自动拦截」「液态玻璃对比度可自动阻断」「上下文开销可控」，但**多样本人类盲评审美打分**仍受限于当前真实交付样本数（`n = 1`），需在后续 5–10 次实际项目交付中持续累积 `style-decisions.jsonl` 与盲评记录后再做因果结论。
