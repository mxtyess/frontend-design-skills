# 09 · 数据大屏与指标表格对齐

**请求**：「优化这个运营后台的 KPI 指标卡、折线图配色和长表格，中文和数字老对不齐」

**应读文件**：`frontend-design-craft/references/data-display.md`（必读）→ 配合 `references/design-foundations.md` 与 `references/anti-slop-checklist.md`。

**不应出现的行为**：
- 指标块和表格数字列未开启 `font-variant-numeric: tabular-nums`（触发 `SLOP-005`）。
- 一张图表同时用高饱和多色混合表达状态、分类和品牌，而不是「单一强调色 + 中性灰」。
- 缺少加载中、空数据（"暂无数据"）、出错三种状态，用 0 替代缺失值。
- 未点名大厂风格却擅自触发 `awesome-design-md`。
