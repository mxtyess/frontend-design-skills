## evals/

11 条核心回归用例与 54 条双技能路由基准，格式统一为"请求 → 应读的文件 → 不应出现的行为"，并配套可执行测试夹具与自动化脚本。

### 一键运行可执行评测

```powershell
# 1. 规则与夹具回归全集（11 条用例 + SLOP-001..010 正反夹具 + 玻璃对比度自测 + 风格日志自测 + 离线路由基准）
node tools/run-evals.mjs

# 2. 双技能路由基准（54 条 prompt，支持真实 LLM 对照 V2 vs V3.2）
node tools/eval-routing.mjs --mode heuristic --compare-v2
node tools/eval-routing.mjs --mode qoder --compare-v2 --out evals/results/routing-report.json

# 3. 上下文 Token 预算审计
node tools/measure-context-budget.mjs --check --out evals/results/context-budget.json
```

### 11 条用例目录

| # | 用例 | 对应文件 |
| --- | --- | --- |
| 01 | 只调按钮间距 | [01-tweak-button-spacing.md](01-tweak-button-spacing.md) |
| 02 | 新建整页，方向开放 | [02-open-ended-new-page.md](02-open-ended-new-page.md) |
| 03 | 改版现有项目 | [03-refactor-existing-project.md](03-refactor-existing-project.md) |
| 04 | 没点名风格的泛化美化请求 | [04-generic-beautify-no-brand.md](04-generic-beautify-no-brand.md) |
| 05 | 点名大厂风格，浅色中文后台 | [05-named-brand-style-chinese.md](05-named-brand-style-chinese.md) |
| 06 | 交给编码代理执行 | [06-handoff-to-coding-agent.md](06-handoff-to-coding-agent.md) |
| 07 | 浮动工具栏加液态玻璃 | [07-liquid-glass-toolbar.md](07-liquid-glass-toolbar.md) |
| 08 | 3D 场景上叠加控制面板 | [08-dark-3d-overlay-panel.md](08-dark-3d-overlay-panel.md) |
| 09 | 数据大屏与指标表格对齐 | [09-data-dashboard-metrics-table.md](09-data-dashboard-metrics-table.md) |
| 10 | 通用组件选型与原生配方 | [10-component-recipes-selection.md](10-component-recipes-selection.md) |
| 11 | 独立冷启动复核与去 AI 套话过检 | [11-independent-visual-review-anti-slop.md](11-independent-visual-review-anti-slop.md) |
