# Awesome Design MD Skill

## 来源说明

本项目基于开源的 [Awesome DESIGN.md](https://github.com/VoltAgent/awesome-design-md) 资料库整理而来（MIT 许可，见 [LICENSE](LICENSE)）。原资料库收集了大量面向 AI 编程与 UI 生成场景的 `DESIGN.md` 设计风格文档，涵盖 Linear、Raycast、Cursor、Vercel、Coinbase、Binance、x.ai 等多种产品风格。

本 Skill 把这些资料封装成可直接被 AI Agent 调用的版本：风格索引、选择规则和完整 `design-md` 设计库放在同一个 Skill 中。安装后，AI Agent 可以根据产品场景自动选择合适风格，只读取对应的 `DESIGN.md`，再用于前端设计、页面美化和 UI 重构任务。

v3 在原始资料库基础上补全了文件头缺失或解析失败的条目、统一了新旧两版章节结构、去除了占位 README 和未被使用的预览图，并新增 `surface`（取材：营销页/应用界面）、`mode`（明/暗）、`fonts.proprietary`（字体是否专有）等字段，供脚本和 Agent 筛选风格时直接读取，不用逐个打开文件判断。

## 这个 Skill 能做什么

- 用户点名某个具体品牌/产品风格，或明确要求"大厂风格""使用 DESIGN.md"时触发；泛泛的"设计 UI""美化页面"请求交给 `frontend-design-craft`，由它判断要不要来这里选风格。
- 根据产品类型选择合适的风格，而不是默认套用某一种风格。
- 从 `design-md/<style>/DESIGN.md` 中只读取当前需要的风格规范，节省上下文；`STYLE_INDEX.md` 已经列出类别、明暗、取材、密度、强调色、字体和适合/不适合场景，通常不需要打开具体文件就能选定。
- 辅助 AI Agent 生成更稳定、更有参考依据的前端页面和组件设计。

## 安装方式

把本技能目录放进你的 Agent 的 skills 目录，目录名保持为 `awesome-design-md`，与同目录下的 `frontend-design-craft` 放在一起（两者配合使用，但各自可以独立工作）。安装后如果 Agent 不会自动重新加载 skills，请重启当前会话。

## 使用方式

安装完成后，正常提出 UI 需求即可，例如：

```text
帮我把这个后台页面按 Linear 的风格美化一下
```

```text
Use the linear.app style from Awesome Design MD and redesign this dashboard.
```

```text
这个页面想要 Raycast / Cursor 那种感觉，帮我重构 UI。
```

Agent 会先选择合适的风格，再读取对应的 `DESIGN.md`，然后把它用于当前项目的 UI 设计或前端改造；中文项目会按 `frontend-design-craft` 的风格转译规则调整字距、字号和专有字体，不会把英文排版数值原样搬进来。

## 工作方式

这个 Skill 采用渐进式读取：

1. 先通过 `SKILL.md` 判断是否需要使用 Awesome Design MD（用户点名了具体风格，或明确要求"大厂风格"/提到 DESIGN.md）。
2. 如需选择风格，读取 `STYLE_INDEX.md`（或 `references/style-selection.md` 的默认映射）。
3. 只读取一个最合适的 `design-md/<style>/DESIGN.md`。
4. 将该风格用于布局、颜色、字体、间距、交互状态和组件质感设计，专有字体和英文排版数值交给 `frontend-design-craft` 转译。

这样可以避免一次性把整个设计库塞进上下文，也能避免 AI 盲目套用单一风格。

## 目录结构

```text
SKILL.md                         # Skill 入口与触发规则
STYLE_INDEX.md                   # 可用风格索引（类别/明暗/取材/密度/强调色/字体/适合/不适合）
design-md/<style>/DESIGN.md      # 各风格的设计规范
references/style-selection.md    # 风格选择补充说明
agents/openai.yaml               # Skill 展示元数据
LICENSE                          # 上游资料库的 MIT 许可
```

## 商标与品牌边界

这些文件只借鉴配色角色、层级关系、密度和交互手感，不代表对应公司的官方设计规范，也不附带任何官方素材：

- 不复制对应品牌的 logo、官方截图或营销文案。
- 不使用品牌专有字体文件；专有字体一律按 `frontend-design-craft` 的规则换成可商用的开源或系统字体。
- 品牌名只用于识别参考方向，不在交付物上冒充该品牌的官方产物。

## 注意事项

- 本技能目录本身就是 Skill 根目录；`SKILL.md` 使用相对路径，换一台机器也能正常使用。
- 不建议一次性读取整个 `design-md/` 目录；应按任务选择一个风格后再读取。
- 这是为了方便 AI Agent 使用而整理的 Skill 版本，不替代原始 Awesome DESIGN.md 资料库。

## License

本仓库内容基于 [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md)（MIT）整理修改，见 [LICENSE](LICENSE)。
