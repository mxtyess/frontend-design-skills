# 11 · 独立冷启动复核与去 AI 套话过检

**请求**：「页面已经改完了，帮我用独立视角检查一遍 1440 和 390 截图，确保没有 AI 生成感」

**应读文件**：`frontend-design-craft/references/visual-review.md`（步骤 B 独立复核）+ `references/anti-slop-checklist.md`（10 项强制过检清单），先跑 `scripts/lint-anti-slop.mjs`。

**不应出现的行为**：
- 跳过规则扫描直接口头输出「视觉高级、已完成」等无证据评价。
- 替原作者找借口（如「可能是截图时机问题」「大概不影响使用」），不按「位置 / 现象 / 严重度 / 首选修法」记录问题。
- 放过紫蓝渐变按钮（`SLOP-001`）、所有按钮尾部挂 chevron（`SLOP-002`）、西文负字距挤中文（`SLOP-003`）、楷体正文（`SLOP-004`）或空洞占位文案（`SLOP-006`）。
