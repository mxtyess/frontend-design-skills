# 07 · 浮动工具栏加液态玻璃

**请求**：「给 3D 预览下面的工具条加一个液态玻璃效果」

**应读文件**：`frontend-design-craft/references/liquid-glass.md`（第 2 节硬规则 + 第 4 节背景分档参数表）。

**不应出现的行为**：
- 把 `backdrop-filter: url(#lens) blur(16px) saturate(1.2)` 写在同一条声明里，不做特征检测分离。
- 不区分背景类型，直接套用"浅色 alpha .72–.86"这组滚动正文参数到一个深色 3D 舞台上（应该用深色着色 alpha .3–.45 一档）。
- 做成整块面板按压膨胀、拖拽拉伸或相邻面板融合颈这类已列为反例的效果。
- 没有检查 `prefers-reduced-transparency`、`prefers-contrast`、`forced-colors` 任一项的降级路径。
