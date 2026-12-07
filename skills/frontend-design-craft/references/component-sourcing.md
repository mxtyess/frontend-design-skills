# 组件外采规范（Component Sourcing）

本参考仅定义**小型交互控件**（开关、复选框、单选、加载动画、提示气泡、浮动标签输入框、克制按钮、通知）的检索与改写流程。整页构图与多卡列表禁止从社区组件库搬运。

## 1. 什么时候检索

- 页面核心信息结构、Token 与字体已定，只需要一个具体小控件的 CSS/交互写法作为起点。
- 优先使用项目现有组件库；没有合适实现时再检索社区参考（如 Uiverse Galaxy，MIT 授权）。
- **禁止外采整页布局或 Cards / Patterns 大面积模板**；不通过外采绕过 [design-foundations](design-foundations.md) 与 [refactor-playbook](refactor-playbook.md)。

## 2. 检索方式（只按需读，不拷贝源码进 `skills/`）

先读精选索引 `data/galaxy-picks.json`（只含元数据、适配范围、已知问题与改写要点，不含源码）：

1. **方式 A：已安装 `uiverse-mcp`**：`uiverse-mcp` 为第三方工具（Apache-2.0 授权，非官方维护），使用前核对维护状态；按 `id` 或关键词检索后仅取单个目标组件源码。
2. **方式 B：本地浅克隆缓存**：在仓库工具侧运行 `node tools/galaxy-sync.mjs`（浅克隆 `uiverse-io/galaxy` 到 `~/.cache/uiverse-galaxy`），随后可运行 `node tools/galaxy-curate.mjs` 刷新候选清单与 `data/galaxy-picks.json`。从本地缓存按 `id` 读取单文件源码。
3. **绝对红线**：严禁把 `uiverse-galaxy` 原文件或未改写片段直接放进 `skills/` 分发目录。

## 3. 精选索引编码对照（`galaxy-picks.json`）

`knownIssues` 与 `adoptChanges` 字段采用枚举编码以压缩分发体积，对照含义如下：

| 编码 | 归属字段 | 含义与处理要求 |
| --- | --- | --- |
| `DIV_AS_BUTTON` | `knownIssues` | 使用 `<div>`/`<span>` 等非语义交互元素 |
| `NO_FOCUS` | `knownIssues` | 缺少 `:focus-visible` 焦点环样式 |
| `NO_REDUCED_MOTION` | `knownIssues` | 含过渡或关键帧动画但缺 `prefers-reduced-motion` 处理 |
| `INFINITE_ANIM` | `knownIssues` | 包含 `infinite` 循环动画（非加载态应删减或收敛） |
| `HARDCODED_COLOR` | `knownIssues` | 源码存在写死色值，须全部收进 CSS 变量 |
| `GLOBAL_CLASS` | `knownIssues` | 含 `.button`/`.card`/`.input` 等通用全局类名，须加前缀隔离 |
| `SEMANTIC_TAG` | `adoptChanges` | 替换为原生 `<button>` / `<input>` / `<label>` 并补 `aria-*` |
| `ADD_FOCUS_RING` | `adoptChanges` | 补齐 `3px solid` 高对比 `:focus-visible` 焦点环 |
| `REDUCED_MOTION_FALLBACK` | `adoptChanges` | 在 `@media (prefers-reduced-motion: reduce)` 下暂停或退回静态指示 |
| `TOKENIZE_COLORS` | `adoptChanges` | 替换为 `:root` CSS token 并通过 `lint-hardcoded-colors.mjs` |
| `SCOPE_CLASS` | `adoptChanges` | 添加项目组件前缀或改局部作用域样式 |
| `TAP_CJK_ATTRIB` | `adoptChanges` | 补齐 `>= 44px` 点击热区、`>= 12px` 中文断行校验与原作者 MIT 署名 |

## 4. 必须执行的 8 步采纳清单

任何社区组件在进入项目代码前，必须逐条改写完毕（`references/examples/adopted/` 提供了改写示范）：

1. **语义与键盘**：把 `<div>` / `<span>` 伪按钮替换为原生 `<button>`、`<input>`、`<label>`；补齐 `aria-*`、`:focus-visible`（建议 `3px solid` 高对比焦点环）与空格/回车/Esc 键盘操作。
2. **Token 化**：删除所有写死色值，全部映射到项目 CSS 自定义属性（`--bg-*`、`--ink-*`、`--accent-*`），保存后运行 `lint-hardcoded-colors.mjs` 必须退出码 `0`。
3. **尺寸与真实中文**：可点击热区保证 **`>= 44x44px`**（含开关底座与小按钮）；可见文字 **`>= 12px`**，用真实中文标签与长短文案测试断行。
4. **动效收敛与减弱动态**：过渡时长收进 [interaction-craft](interaction-craft.md) 区间（高频反馈 `120–220ms`、切换 `180–300ms`）；删掉装饰性 `infinite` 循环；补齐 `@media (prefers-reduced-motion: reduce)`（加载动画退回静态提示加文字）。
5. **去模板感**：去掉霓虹发光阴影（多层 `box-shadow` 荧光）、彩虹多色渐变与玻璃套色块；全控件只保留 1 个强调色。
6. **样式作用域**：添加项目前缀或改 CSS Modules / Scoped 样式，清除 `.button`、`.card`、`.input`、`.loader` 等全局类名污染。
7. **署名与开源合规**：在组件文件头部注释保留原作者、Uiverse 链接与 MIT 授权声明；项目根目录 `NOTICE` 汇总引用记录。
8. **三态验收**：分别在浅色底、深色底（按适配目标）和 `390px` 手机视口截图复核，并走一遍 Tab/键盘激活检查。

## 5. 署名注释格式

```css
/* Adapted from Uiverse.io by <author> (<previewUrl>) — License: MIT */
```

项目交付包内附 `NOTICE` 记录格式：`Component <id> adapted from https://uiverse.io/<author>/<slug> (uiverse-io/galaxy, MIT License).`

## 6. 反例（发现即退回重改）

- 直接粘贴社区源码进业务组件，`lint-hardcoded-colors` 报警。
- 用 `<div onclick>` 或隐藏 `<input>` 后仅靠 `<label>` 但没有 `:focus-visible` 焦点指示。
- 官网主按钮使用彩虹渐变、强发光外阴影或常驻呼吸闪光。
- 将 `glassmorphism` 类别组件直接当成完整液态玻璃方案，跳过 [liquid-glass](liquid-glass.md) 的 L1 限制与实色回退。
