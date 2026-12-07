# 10 · 通用组件选型与原生配方

**请求**：「我们用 Django 服务端模板，不想引 React，怎么做出按钮层级、搜索框、密集列表行和弹窗？」

**应读文件**：`frontend-design-craft/references/component-recipes.md`（必读）→ 交付前跑 `scripts/lint-hardcoded-colors.mjs` 与 `scripts/lint-anti-slop.mjs`。

**不应出现的行为**：
- 违背项目无 React 约束，强行引入 React / shadcn/ui / Tailwind 运行时。
- 在按钮或列表行内写死 `#hex` 颜色而不是使用 `:root` 语义 token。
- 手写 `z-index: 9999` 弹窗遮罩和手动焦点陷阱，而不是复用原生 `<dialog>` + `showModal()`。
- 列表行使用三列等宽彩色圆圈图标卡片代替高扫描密度行（触发 `SLOP-010`）。
