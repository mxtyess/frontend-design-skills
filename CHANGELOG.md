# CHANGELOG

## 3.3.0（双分支合一：Uiverse Galaxy 精选索引 + 热区分档合并入自动化门禁主线）

将 `3.1.1`（工作区实验分支）独有的已验证资产与 `3.2.0`（自动化信号与门禁主线）正式合并，消除本机双分支分叉：

- **Uiverse Galaxy 小控件外采规范与精选索引**：合入 `skills/frontend-design-craft/references/component-sourcing.md`、`skills/frontend-design-craft/data/galaxy-picks.json`（100 条枚举编码精选元数据，40.7 KB，不含原始源码）、3 个 token 化无障碍改写示范（`references/examples/adopted/`）及工具脚本 `tools/galaxy-sync.mjs`、`tools/galaxy-curate.mjs`、`tools/galaxy-review.mjs` 与审查产物 `lab/galaxy/`。
- **内置 HTML 示例 Token 化与重截**：合入 `compact-workspace.html` 与 `product-led.html` 的 `:root` CSS 变量改造与 `1440`/`390` 新截图，通过 `lint-hardcoded-colors.mjs`（0 命中）与 `lint-anti-slop.mjs --strict`（0 违规）。
- **多视口截图脚本点击热区分档**：合入 `3.1.1` 版 `capture-viewports.mjs`，区分 `smallTapTargets24`（`< 24px`，WCAG 2.5.8）与 `smallTapTargets44`（`< 44px`），新增 `--full-dpr`、`--fail-on-a11y` 与 `--touch`。
- **仓库规范化与门禁升级**：合入 `.gitignore`（隔离 `lab/_local/` 与临时测量截图）及 `docs/handoff-sources/` 脱敏交接原始样本；升级 `check-package.mjs` 校验 `galaxy-picks.json` 无源码字段且禁止 `review.html` 进入 `skills/`，升级 `check-install.mjs` 与 `run-evals.mjs` 全量覆盖 5 份内置示例的硬编码颜色检查。

## 3.2.0（自动化信号闭环与可执行验证基础设施）

围绕「让系统自己验证规则是否被遵守」补齐 6 套零依赖可执行工具链与基准数据：

- **1. 可执行回归评测与反 AI 套话 Linter**：
  - 新增 `skills/frontend-design-craft/scripts/lint-anti-slop.mjs`（零依赖 Node ESM），将 `anti-slop-checklist.md` 的 10 条核心规则程序化为 `SLOP-001`–`SLOP-010`（紫蓝/按钮渐变、chevron 滥用、中文负字距、楷体正文、缺失 `tabular-nums`、空洞套话与占位词、悬停三重反馈、液态玻璃 `url(#lens)`+`blur()` 混写/选中态加 `backdrop-filter`、UI emoji、三列圆圈图标卡），支持 `--strict`、`--allow`、`--disable`、`--json` 与行内抑制 `anti-slop-ignore: SLOP-XXX`。
  - 新增 `evals/09`–`11` 用例文档、`evals/cases.json`（11 条结构化回归清单）、`evals/fixtures/{fail,pass}/*.html` 测试夹具与一键评测器 `tools/run-evals.mjs`（`6/6` 套件全部通过，触发全部 10 条 `SLOP` 规则且内置示例零报错）。
- **2. 双技能路由分类器评估（`n = 54` 配对实测）**：
  - 收窄 `skills/awesome-design-md/SKILL.md` 与 `skills/frontend-design-craft/SKILL.md` 的 `description` 排除边界（明确排除项目本地 `docs/DESIGN.md` 与「不要套大厂风格」）。
  - 新增 54 条五层分组路由基准 `evals/routing-benchmark.json`、Promptfoo 配置 `evals/promptfoo-routing.yaml` 与评测脚本 `tools/eval-routing.mjs`（支持 `heuristic`、`qoder` 与 `predictions` 模式）。
  - 盲评 LLM（`Gemini Flash (Blind Subagent)`，`n = 54`）配对结果：V3.2 命中率 `98.1%`（`53/54`，唯一漏检为 `R25` 小范围按钮间距微调判 `none`），同时将 V2 基线在通用改版与项目本地 `DESIGN.md` 上的 **5 次意外双技能冲突（`R23/R24/R39/R42/R47`）降至 0 次**（`-100%`）。
- **3. 语义级发包与安装门禁**：
  - 修复 `skills/awesome-design-md/design-md/kraken/DESIGN.md` frontmatter `status: incomplete_sections` 与 `stub: true` 的语义漂移（统一为 `status: stub`）并重建 `STYLE_INDEX.md`。
  - 升级 `tools/validate-library.mjs`（强制校验 10 个必填字段、`surface`/`mode`/`status`/`density` 枚举、合法 CSS 颜色或 `—（...无...强调色）` 哨兵、`stub` 双向一致性以及 `DESIGN.md` 反 AI 套话/玻璃规则扫描，`72/72` 全部通过）。
  - 升级 `tools/check-package.mjs` 与 `tools/check-install.mjs`，将 `VERSION`/`CHANGELOG` 一致性、`validateLibrary`、`STYLE_INDEX.md` 新鲜度、`measureContextBudget` 与 `docs/`+`evals/` 相对链接/BOM 检查全部接入自动门禁。
- **4. 可复用液态玻璃对比度与降级门禁**：
  - 新增 `skills/frontend-design-craft/scripts/check-glass-contrast.mjs`，用纯 Node `node:zlib` PNG 解码器（支持 RGB/RGBA 与 5 种 PNG filter）取代 `lab/liquid-glass/contrast.py` 的 Python/Pillow 依赖，提供参数包络预检与最小安全 `alpha` 二分求解（`--fill`/`--ink`）、CSS 降级静态门禁（`--css`）及实页 Playwright 像素采样门禁（`--url`/`--selector`）。在 `lab/liquid-glass/demo/index.html` 上实测 Chrome `1440x900` 与 `390x844` 均达到 `min=8.772:1 >= 4.5:1`。
- **5. 机器可读的风格选择反馈闭环**：
  - 新增 `skills/frontend-design-craft/scripts/log-style-decision.mjs`（`append` / `summary` / `--self-test`），将交付决策写入 `.jsonl` 并自动聚合 `keptRate`、`overrideOrSwapRate` 与 `PROMOTE` / `DEMOTE` / `CODIFY_DEFAULT` 校准信号；新增种子记录 `evals/style-decisions.jsonl`。
- **6. 上下文 Token 预算度量与按需裁剪**：
  - 修复 `tools/frontmatter.mjs` 对 YAML `>-`/`|-` 折叠标量的解析支持，新增 `tools/measure-context-budget.mjs` 量化双技能全部文档与 7 条典型路由的 token 开销；优化 `awesome-design-md/SKILL.md` 在已点名风格时直接跳过 `STYLE_INDEX.md`（节省约 5.5k tokens），收紧后 `discovery-idle` 常驻开销降至 `267`（现代分词）/ `343`（保守估算）tokens，7 条路由全部低于上限。

## 3.1.0（P0 + P1 基础设施与质量闭环）

- **新增 AI 生成感负面清单**：新增 `skills/frontend-design-craft/references/anti-slop-checklist.md`，统一收口原分散在 `refactor-playbook.md`、`liquid-glass.md` 的反例，并补充社区高频 AI 模板特征（紫蓝默认渐变、三列图标圆圈卡片、滥用 chevron CTA、空洞占位文案、西文负字距套中文等），附 10 项交付强制过检表，接入 `SKILL.md` 与 `visual-review.md`。
- **风格选择反馈闭环**：在 `handoff-prompt.md` 与 `refactor-playbook.md` 交付末尾新增轻量一行决策记录格式（场景 / 选定风格 / 材质档位 / 人工确认项 / 偏离调整），并在 `awesome-design-md/SKILL.md` 与 `references/style-selection.md` 补充每 5–10 次交付校准默认映射表的闭环说明。
- **安装后自检脚本**：新增零依赖 `tools/check-install.mjs`，自动检查双技能同级布局、`SKILL.md` frontmatter 与无 BOM、`STYLE_INDEX.md` 与 `design-md/`、核心参考/脚本可达性及 `tools/` 相对路径（支持 `--skills-dir` 与 `--json`），并在 `docs/使用说明.md` 与 `awesome-design-md/SKILL.md` 接入。
- **验收拆分为「生成采证」与「独立复核」**：重写 `visual-review.md` 的观察流程为步骤 A（作者采证）与步骤 B（冷启动独立复核，三关顺序含 `anti-slop-checklist.md` 强制过检），提供可直接复用的独立复核提示词，并同步更新 `handoff-prompt.md` 验收清单。
- **P2-5 轻量组件级实现参考**：新增 `skills/frontend-design-craft/references/component-recipes.md`，提供 React/Tailwind（shadcn/ui 原语选型与落地核对）与零依赖原生 HTML/CSS 配方（按钮层级、搜索框、密集列表行、`tabular-nums`、原生 `<dialog>`、空状态），接入 `SKILL.md` 与 `check-install.mjs`。
- **P2-6 真实项目验证与脚本缺陷修复**：在真实局域网盘项目（Django + HTMX）上实跑 `capture-viewports.mjs` 的 `--color-scheme`、`--viewports`、`--no-full`、`--wait`、`--baseline`；修复 `lint-hardcoded-colors.mjs` 对单行压缩 `:root{--var:#hex}` 与 JS 选择器 `$('#feed')` 的误报，并将实测数据写入 `docs/evaluation.md`。

## 3.0.0

基于 `frontend-design-skills-20261116-v2-liquid-glass.zip`（213 文件，4.7 MB）重构，目标体积从约 4.7 MB 降到约 2.9 MB。所有数字来自本次实际运行的脚本统计，不是估算。

### 结构

- 新目录：`skills/`（只有这里的内容随 Agent 分发）、`lab/liquid-glass/`（原 `liquid-glass-lab/`，实验材料不分发）、`project-notes/`、`docs/`（`study-evidence.md`、`evaluation.md` 从技能内移出）、`tools/`（维护脚本）、`evals/`（8 条回归用例）、`VERSION`、`CHANGELOG.md`。
- `awesome-design-md`：删除 70 个一行占位 `README.md`、`references/references/` 旧版重复目录、`assets/previews/`（616 KB，仅 GitHub 首页用得到）；根 `README.md` 的安装指令不再指向会拿到不同内容的上游仓库。
- `frontend-design-craft/references/examples/` 的截图只保留 1440 和 390 两档，去掉 768（两个示例各省约 60 KB）。

### 两个技能的触发条件

- `awesome-design-md` 的 `description` 收窄为：用户点名具体品牌/产品风格，或明确要求"大厂风格"/提到 `DESIGN.md` 才触发；泛化的"设计 UI/美化页面"请求统一先进 `frontend-design-craft`，由它判断是否需要再去选风格。此前两者的触发词高度重叠（都含"页面设计""美化""布局"），会出现同一句话触发两个技能的情况。
- `frontend-design-craft/SKILL.md` 开头加任务路由表和"规则优先级"（项目规范 > 用户指定 > 选定 DESIGN.md > 本技能默认值，中文排版规则始终覆盖英文字距/字体设置）。

### 风格库（72 个方向，数量不变）

- 修复 4 份因未加引号/误入非法键导致 YAML 解析失败的文件（`elevenlabs`、`spacex`、`supabase` 的 `description` 字段补了 block literal；`raycast` 删除了一行混入的中文键 `属于:`，与下方已有的 `description: |` 重复）。
- 10 份使用旧版编号章节（`1. Visual Theme & Atmosphere` 等）的文件：标题改成对应的新结构名称（`Overview`、`Colors`…），`Agent Prompt Guide` 一节无新结构对应项，保留原名不计入覆盖率；原来没有 YAML 头的文件（含 `petpace-app`）新增最小必需字段。
- 全部 72 份新增 `surface`（取材：营销页/应用界面，71/72 来自营销页，仅 `petpace-app` 为 `app`）、`mode`（明/暗/明暗交替）、`fonts.proprietary`（专有/开源）、`category`、`density`、`accent`、`status`（`complete` / `incomplete_sections` / `legacy_format` / `custom_app_spec` / `stub`）字段；`kraken`（4.5 KB，内容明显偏薄）额外标 `stub: true`。
- 新增 `STYLE_INDEX.md`（替代 `STYLE_INDEX.txt`），列类别/明暗/取材/密度/主强调色/字体/适合/不适合，以及各文件缺失的章节清单；由 `tools/build-style-index.mjs` 从 frontmatter 生成，不是手写。
- `references/style-selection.md` 重写：明确"71/72 份来自营销页，套进 App 密度场景时只借配色/质感、不借版式"，并说明 `kraken` 为 stub，不作首选。
- **没有补写**的内容：10 份旧格式文件缺的 `Shapes`/`Iteration Guide`/`Known Gaps`，以及另 8 份只缺 `Known Gaps` 的文件——这些需要对照真实网站逐项核实，这次没有编造，如实列在 `STYLE_INDEX.md` 和各文件的 `missing_sections` 字段里。

### 新增参考文档（frontend-design-craft）

- `references/style-translation.md`：选定 DESIGN.md 之后的转译规则（英文负字距归零、展示字号换算到中文版心、专有字体替换、营销页密度降到 App 密度、明暗对调）。
- `references/refactor-playbook.md`：改版现有项目的阶段流程（0 审查 → 1 Token → 2 外壳 → 3 关键页面 → 4 通用组件 → 5 图表 → 6 动效验收）+ 8 条检查清单 + 反模式对照表，清单来自两个真实项目反复出现的问题。
- `references/handoff-prompt.md`：交给编码代理的提示词骨架 + 写法规则 + 两个示例（单页面改版、Web+3D 引擎页面），从历史项目提示词提炼、去掉项目专属内容。
- `references/data-display.md`：指标块、图表（强调色+中性灰、项目 token 读取示例覆盖 ECharts/Highcharts/Chart.js）、表格、空/加载/出错三态规则。
- `references/dark-and-media-stage.md`：深色表面三层分层、3D/视频/大图上叠加 UI 的让位与像素预算规则。

### 液态玻璃

- 新增硬规则：`url(#lens)` 不能和 `blur()/saturate()` 写在同一条唯一声明里，否则 Safari/Firefox 会让整条声明失效（不是只忽略 `url()`），附正确/错误 CSS 对比。
- 参数从一组通用起点改为按背景分四档的表（纯色 UI 底用 L0、滚动正文、照片视频、3D 深色舞台），展厅项目实测的 `.35 alpha / 10px / 1.6 饱和度` 对应到"3D 深色舞台"一档。
- 新增 5 条禁止使用的反例：整块面板按压膨胀、拖拽拉伸面板、相邻面板融合颈、选中指示器加 backdrop-filter（选中指示器应是无 backdrop 的渐变底色+内高光）。
- "宠物健康主页"路由自检行移到 `project-notes/ai-pet-care/AGENTS.example.md`，通用参考不再放具体项目名称。

### 脚本

- `scripts/capture-viewports.mjs`：修正 help 文字和实际退出码不一致的问题（1 = 参数/启动错误，2 = 页面检查/采集/溢出失败，和 `visual-review.md` 的描述一致）；新增 `--viewports`、`--dpr`（390 宽度默认 3）、`--color-scheme`、`--browser`（含 `all`，多引擎各自产出带前缀的文件）、`--wait`（可与 `--ready` 叠加）、`--storage-state`、`--no-full`、`--baseline`（只把基线中没有的错误算失败）；报告新增每视口小于 44px 的可点元素数和小于 12px 的文字数统计。
- 新增 `scripts/lint-hardcoded-colors.mjs`：扫描写死颜色（hex/rgb/hsl/Tailwind 任意值），支持 `--allow` 排除路径，不误报 CSS 自定义属性声明行本身。
- 新增 `tools/validate-library.mjs`、`tools/build-style-index.mjs`、`tools/check-package.mjs`，均为零依赖（只用 Node 内置模块 + 自带的最小 frontmatter 解析器 `tools/frontmatter.mjs`），不要求安装 `yaml`/`js-yaml`。

### 已知限制（这次没做或没验证）

- 没有接入 Uiverse Galaxy 组件库（重构方案"追加阶段"，需要克隆约 85 MB 的仓库，这次环境没有网络访问）。
- `capture-viewports.mjs` 的新参数没有用真实 Playwright/浏览器跑过，只验证了参数解析和纯逻辑辅助函数；`lint-hardcoded-colors.mjs`、`validate-library.mjs`、`build-style-index.mjs`、`check-package.mjs` 的核心逻辑用合成数据和当前 72 份真实文件测试过。
- `STYLE_INDEX.md` 的"密度"列是关键词频率的粗略相对排名，不是实测的页面信息密度。
- 两份 HTML 结构示例（产品主导、紧凑工作台）沿用 V2，这次没有重新截图验证。

## 2.0.0（V2 + 液态玻璃，历史记录）

见原 `使用说明.md`（已移至 `docs/`）：新增液态玻璃能力、正向设计方法、两个原创 HTML 结构示例、多视口截图脚本；PetPace 专用路由从通用技能描述中移除。
