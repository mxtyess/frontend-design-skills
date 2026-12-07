# 社区组件采纳示范（Uiverse Galaxy）

以下 3 个静态示例按 [component-sourcing.md](../../component-sourcing.md) 的 8 步采纳清单改写，所有颜色收进 `:root` 变量（通过 `lint-hardcoded-colors.mjs` 无 `--allow` 校验），点击区 `>= 44px`，字号 `>= 12px`，并支持 `:focus-visible` 与 `prefers-reduced-motion`。

## 1. 开关：[toggle-switch.html](toggle-switch.html)
- **截图**：[1440 图](toggle-switch/1440-first.png) / [390 图](toggle-switch/390-first.png)
- **来源与署名**：Adapted from Uiverse.io by `Voxybuns` (`https://uiverse.io/Voxybuns/horrible-shrimp-47`), License: MIT。
- **改写前后差异**：
  - 将写死 `#e8e8e8` / `#888` / `#000` 与局部变量统一收进 `:root`。
  - 扩大透明命中区与交互行至 `min-height: 44px`，补充原生 `role="switch"` 与 `aria-checked` 状态同步。
  - 通用 `.switch` / `.slider` 重命名为 `.ui-switch-*`；焦点环加强为 `3px solid`；增加 `prefers-reduced-motion` 静态切换。

## 2. 加载指示：[loader-bar.html](loader-bar.html)
- **截图**：[1440 图](loader-bar/1440-first.png) / [390 图](loader-bar/390-first.png)
- **来源与署名**：Adapted from Uiverse.io by `gharsh11032000` (`https://uiverse.io/gharsh11032000/tall-impala-21`), License: MIT。
- **改写前后差异**：
  - 原码误用空 `<label>` 承载动画，改写为语义容器 `<div role="status" aria-live="polite">` 并配中文状态说明。
  - 删除 `0 0px 20px rgba(9, 117, 241, 0.4)` 发光外阴影；将 `#0974f1` 与 `white` 收进 `:root`。
  - 通用 `.loader` / `.slider` 重命名为 `.ui-loader-*`；在 `prefers-reduced-motion: reduce` 下停止 `infinite` 循环并显示静态进度指示。

## 3. 浮动标签输入框：[floating-input.html](floating-input.html)
- **截图**：[1440 图](floating-input/1440-first.png) / [390 图](floating-input/390-first.png)
- **来源与署名**：Adapted from Uiverse.io by `Allyhere` (`https://uiverse.io/Allyhere/slippery-fly-8`), License: MIT。
- **改写前后差异**：
  - 原码含 8 处 `rgb(...)` 与 `black` 硬编码色，全部移入 `:root` token。
  - 清除英文 `letter-spacing: 0.1ch`，调整中文浮动标签位置使输入前后不重叠；输入框设置 `min-height: 44px`、辅助说明 `12px`。
  - 通用 `.input-*` 重命名为 `.ui-field-*`；增加 `prefers-reduced-motion` 兼容与 `3px` `:focus-visible`。
