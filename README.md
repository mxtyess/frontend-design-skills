# frontend-design-skills (V3 · 3.3.0)

双技能协同的前端设计与工艺工程包，面向 Antigravity / Codex / Claude Code 等编码代理，聚焦中文排版、设计系统落地、改版流程、液态玻璃控制层与自动化工程门禁。

## 包含的技能（`skills/`）

- **[frontend-design-craft](skills/frontend-design-craft/SKILL.md)**：前端美学方向、中文排版规则、现有项目分阶段改版（[refactor-playbook.md](skills/frontend-design-craft/references/refactor-playbook.md)）、数据展示、深色/3D 叠加、液态玻璃、通用组件配方（[component-recipes.md](skills/frontend-design-craft/references/component-recipes.md)）、Uiverse Galaxy 精选外采（[component-sourcing.md](skills/frontend-design-craft/references/component-sourcing.md)）、独立冷启动视觉复核与反 AI 套话清单，以及编码代理交接模板。
- **[awesome-design-md](skills/awesome-design-md/SKILL.md)**：72 套品牌设计系统参考（[STYLE_INDEX.md](skills/awesome-design-md/STYLE_INDEX.md) + `design-md/<style>/DESIGN.md`），仅在明确点名品牌或请求大厂风格参考时触发。

## 自动化脚本与门禁

- **运行时前端检查（位于 `skills/frontend-design-craft/scripts/`，零 npm 依赖）**：
  - `lint-anti-slop.mjs`：程序化检测 `SLOP-001`–`SLOP-010`（紫蓝/按钮渐变、chevron 滥用、中文负字距、楷体、缺 `tabular-nums`、空洞套话、三重 hover、液态玻璃禁例、UI emoji、三列圆圈图标卡）。
  - `lint-hardcoded-colors.mjs`：扫描未收口到 CSS token 的写死色值。
  - `check-glass-contrast.mjs`：液态玻璃参数包络预检与最小安全 `alpha` 求解、CSS 降级校验及实页 Playwright 纯 Node PNG 像素采样。
  - `capture-viewports.mjs`：Playwright 多视口/多引擎截图、`24px`/`44px` 点击热区分档与 `--baseline` 增量报错。
  - `log-style-decision.mjs`：机器可读 `.jsonl` 风格决策记录与校准信号聚合器（`PROMOTE` / `DEMOTE` / `CODIFY_DEFAULT`）。
- **仓库维护与评测工具（位于 `tools/`）**：
  - `node tools/check-install.mjs` — 安装布局、frontmatter、核心文件与语义自检
  - `node tools/validate-library.mjs` — 72 份 `DESIGN.md` 结构、枚举、色值与内容扫描
  - `node tools/build-style-index.mjs --check` — `STYLE_INDEX.md` 新鲜度校验
  - `node tools/measure-context-budget.mjs --check` — 7 条任务路由上下文 Token 预算审计
  - `node tools/run-evals.mjs` — 11 条用例、正反夹具与自测一键回归
  - `node tools/eval-routing.mjs --mode heuristic --compare-v2` — 54 条双技能路由分类基准
  - `node tools/check-package.mjs` — 发包完整性、体积预算（`<= 3.20 MB`）、BOM 与链接门禁

详细使用说明与实测评估报告见 [docs/使用说明.md](docs/使用说明.md) 与 [docs/evaluation.md](docs/evaluation.md)。
