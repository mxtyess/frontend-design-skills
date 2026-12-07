---
name: frontend-design-craft
description: >-
  建立前端设计与改版的美学方向与工程验收闭环：中文排版、构图、数据展示、组件选型、深色/3D 叠加、
  液态玻璃、现有项目改版、视觉与去 AI 套话复核，以及编码代理交接提示词。也处理遵循项目本地 `DESIGN.md`
  或未指定外部大厂品牌的所有 UI 美化任务（已有项目规范优先）。Use for UI design, redesign, beautify,
  Chinese typography, dashboards, dark/3D overlay, liquid glass, visual review, or coding-agent handoff.
---

# 前端审美与交互工艺

先提出有内容依据的设计选择，再把它落实成可用页面。独立使用本技能即可工作；若已选用某份 DESIGN.md，则用它确定风格，本技能补充构图、中文排版与实现。

## 按任务读哪份参考

只读当前任务用得到的部分，不通读全部参考；小范围调整（间距、单个组件换色）直接改，用 [视觉验收](references/visual-review.md) 复核即可，不必走下表。

| 任务 | 必读 | 按需读 |
| --- | --- | --- |
| 新建整页、方向开放 | 第 1、2 节（本文件） | [设计基础](references/design-foundations.md)、[五种机制](references/directions.md) |
| 改版现有项目 | [改版流程](references/refactor-playbook.md) | [视觉验收](references/visual-review.md)、[AI 生成感负面清单](references/anti-slop-checklist.md) |
| 要把任务交给编码代理（Codex 等）执行 | [交给编码代理的提示词模板](references/handoff-prompt.md) | 按任务类型叠加下面几行 |
| 用户点名某个大厂风格，或要求"大厂风格" | 先用 `awesome-design-md` 选风格，再读 [风格转译](references/style-translation.md) | — |
| 深色主题、或 3D/视频/大图上叠加 UI | [深色主题与媒体舞台](references/dark-and-media-stage.md) | — |
| 指标、图表、表格 | [数据展示](references/data-display.md) | — |
| 通用组件选型与原生配方（按钮/输入/列表/弹窗） | [组件级实现参考](references/component-recipes.md) | — |
| 开关、加载器、浮动输入框等小控件外采改写 | [组件外采规范](references/component-sourcing.md)（按需查 `data/galaxy-picks.json`） | — |
| 液态玻璃或玻璃材质 | [液态玻璃](references/liquid-glass.md) | — |
| 菜单、命令面板、滚动场景、光标或 JS 动画 | [交互参考](references/interaction-craft.md)（读相关章节） | — |
| 交付前去"AI 生成感"与视觉复核 | [视觉验收](references/visual-review.md)、[AI 生成感负面清单](references/anti-slop-checklist.md) | — |

## 规则优先级

项目现有规范 > 用户明确指定 > 选定的 DESIGN.md > 本技能默认值。唯一例外是中文排版规则（字距、字号换算）：它始终覆盖 DESIGN.md 里的英文字距和字体设置，因为那些数值是按西文字形定的，直接套用会让中文断行、挤字。

## 1. 确定页面任务与设计立场

查看已有页面、真实内容、用户任务、素材、字体和依赖。延续已认可的品牌；局部修改按局部范围处理。输出一段简短设计立场，包含：

- **任务**：谁在何种场景使用，首先看懂或完成什么。
- **方向**：用具体的视觉描述，例如"冷白底、墨色正文、硬朗分栏，以真实工艺照片建立精密感"。
- **字体**：明确中文标题、正文和数字的家族、字重与角色。
- **记忆点**：从题材中选一个独有主角，例如实物剖面、编辑式目录、可操作检索；让周围内容安静地支撑它。
- **结构**：说清主要对齐线、核心内容占比、首屏主次和手机阅读顺序。

需要新建整页且方向开放时，先构思两个简短构图方案，比较其与内容的关系后选择一个继续；已有明确参考时直接转译。按需读 [正向设计方法](references/design-foundations.md) 中的字体、尺度与差异化方法。

## 2. 用内容组织构图

| 页面角色 | 优先编排 | 视觉重点可来自 |
| --- | --- | --- |
| 产品/官网 | 核心价值、产品证据、行动入口、章节推进 | 大幅真实产品、局部细节、可体验功能 |
| 工作台/后台 | 当前任务、关键状态、列表与详情、操作反馈 | 密度有秩序的行列、清楚的异常与选中态 |
| 作品集 | 作品与说明、浏览顺序、联系路径 | 作品尺度、独特裁切、文字与媒体关系 |
| 内容/文档 | 标题、目录、正文、注释与阅读路径 | 稳定版心、字体气质、清晰的阅读节奏 |

按内容组合分栏、通栏、列表、比较或步骤；同一业务组紧密，不同主题之间留更大空间。先完成关键视口及一个代表性下方区块，确定字号、间距、背景与强调色 token，再扩展整页。可调起点见 [设计基础](references/design-foundations.md)。

指定品牌时，按需读 [五种机制](references/directions.md)。需要视觉练习时，打开 [产品主导示例](references/examples/product-led.html) 或 [紧凑工作台示例](references/examples/compact-workspace.html)，只借当前任务需要的结构；相关截图和"学什么"说明见方向文档。其他行业风格由用户指定的参考或 `awesome-design-md` 技能提供——点名某个品牌、要求"大厂风格"、或提到 DESIGN.md 时触发那个技能选风格，选完按 [风格转译](references/style-translation.md) 落地，不要把选定文件的文字和数值原样搬进项目。

新应用或复杂组件先检查已有依赖与成熟开源实现，需要新增依赖时核对官方仓库、许可、维护和适配成本。普通样式与静态构图直接使用项目能力。

## 3. 以字体、比例和细节落实方向

采用实际中文和真实数据调断行；优先调整版心、字号与文案，必要时对极少数关键短语做不换行分组。设定标题、正文、注释和数值层级，检查字体加载后的实字重及回退。将间距、圆角、表面、边线和动效收敛为少数有角色的 token。

让用户第一眼看见主要内容，下一步能找到操作；长文用可读行宽，数据用稳定对齐。依内容安排有辨识度的照片、图形或交互；素材不足时，以诚实的文本与结构形成完整构图。演示数据与事实区分清楚。

## 4. 让交互解释状态变化

表现为可操作的入口应兑现结果与状态反馈。先完成一个关键闭环，再增加次要动效；普通反馈约 120–220ms、展开/切换约 180–300ms 可作为起点，展示叙事另行设计。连续操作允许中断，视图与数据保持一致。

实现菜单、命令面板、滚动场景、光标或 JS 动画前，读 [交互参考](references/interaction-craft.md) 的相关部分。触控和键盘提供等价路径；减少动态效果时保留最终内容和选择反馈。

需要液态玻璃或玻璃材质时，按需读 [液态玻璃](references/liquid-glass.md)，先选择控制层用途与降级档位，再实现材质及状态反馈，并用 [玻璃对比度门禁](scripts/check-glass-contrast.mjs) 验证对比度与回退；深色主题或 3D/视频/大图上叠加 UI 时另读 [深色主题与媒体舞台](references/dark-and-media-stage.md)。

## 5. 在实际画面中复核

依 [视觉验收](references/visual-review.md) 分成「生成采证」与「独立复核」两步检查：先运行实际页面、打开截图取证并跑 [反 AI 套话扫描](scripts/lint-anti-slop.mjs)，再切换冷启动复核视角，逐条对照 [AI 生成感负面清单](references/anti-slop-checklist.md) 强制过检。整页默认检查 1440、768、390 三种宽度，可用 [多视口截图脚本](scripts/capture-viewports.mjs) 统一产物；项目环境限制时采用可用工具并记录范围。

先修重心、密度、中文断行与手机重排，再修边线、圆角和动效。完成与本次改动有关的关键交互检查，交付入口及简短验证说明。改版现有项目时按 [改版流程](references/refactor-playbook.md) 分阶段推进，不要一次性重写整个项目。
