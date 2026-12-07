# AI Pet Care 改版交接提示词原稿

来源：Antigravity 会话 `f3715355-1809-4a23-9517-09b79ec5df89`（step 971）

````text
你在优化我的「AI Pet Care」（AI 智能宠物健康管家）App 前端：Vue 3 + TypeScript + Vite + Tailwind v4 + Pinia + ECharts + lucide-vue-next。
本次范围：App 外壳（MainLayout / Sidebar / AppHeader / MobileTabBar）、总览页 /dashboard 及其卡片、通用组件（InfoCard / StatusBadge / EventCard / Timeline / ChartCard / SearchInput / AppDialog）、tokens.css 和 style.css 里 .apc-* 的部分。
不要改动：官网 /official 及所有 --site-* 变量、.site-* 类；所有 store 的数据结构和业务逻辑；路由；现有的无障碍处理（reduced-motion / reduced-transparency / forced-colors、dialog 和 popover 的实现）。

背景：官网已经改为浅色风格，不再使用琥珀色。App 继续用浅色，品牌色要和官网当前的主色一致。
目标：从「通用 SaaS 模板」改为「干净、可靠的宠物健康管家」。总览页要在 3 秒内回答两个问题：宠物现在好不好？我接下来要做什么？

分阶段执行。每个阶段做完就停下，汇报：改了哪些文件、每个文件改了什么、1440px / 768px / 390px 三档截图（能用 Playwright 就自动截）、哪些没验证到。

━━━━━━━━━━━━━━━━
阶段 0：审查（不改代码）
1. 读取官网当前的配色变量（--site-* 或官网实际使用的 token），列出主色、背景色、文字色。注意：如果 tokens.css 里的 --site-* 仍是深色咖啡底和琥珀色的旧值，以官网页面实际渲染出来的颜色为准，并告诉我两者不一致。
2. 用 rg 统计 src/components、src/layouts、src/views 里写死的颜色（#xxxxxx、rgba(...)、Tailwind 任意值 [#...]），按文件列出数量。
3. 列出总览页每张卡片展示的数据字段，以及它们来自哪个 store。
4. 确认其他页面（feeding / monitoring / health / handoff / food / devices / settings）用了哪些 .apc-* 类和 --apc-* 变量，评估改 token 后会受影响的范围。
输出清单，等我确认后再开始。

━━━━━━━━━━━━━━━━
阶段 1：设计 token 重建（tokens.css，只改 --apc-*）
1. 配色：冷灰中性色 + 一个品牌色，全站只有这一个强调色。
   --apc-bg-canvas #F5F7FA · --apc-bg-surface #FFFFFF · --apc-bg-subtle #F9FAFB · --apc-bg-muted #EEF1F5
   --apc-line rgb(22 32 44 / .08) · --apc-line-strong rgb(22 32 44 / .14)
   --apc-ink-primary #16202C · --apc-ink-secondary #4A5565 · --apc-ink-muted #667085（在白底和 canvas 上对比度都 ≥ 4.5）
   --apc-brand #2B7FFF（只用于装饰：圆点、图表主线、选中指示条、头像描边，不用于文字，因为它在白底上的对比度只有 3.8）
   --apc-primary #1A64D6（按钮底色和链接文字；白字在它上面对比度 5.5）· --apc-primary-hover #155BC7 · --apc-primary-soft #EAF2FF
   如果阶段 0 查到的官网主色不是这个蓝，就按官网主色的色相替换 --apc-brand / --apc-primary / --apc-primary-hover / --apc-primary-soft，并保证 --apc-primary 上的白字、--apc-primary 文字在白底和 --apc-primary-soft 上的对比度都 ≥ 4.5，把实际对比度写进汇报。
   状态色（只在表达状态时使用）：
   正常 --apc-ok #2F7D4F / soft #E8F3EC · 关注 --apc-warn #A15C00 / soft #FBF1E0 · 紧急 --apc-danger #B42318 / soft #FCEBEA · 信息 --apc-info 与 --apc-primary 相同
2. 去掉渐变：删除 --apc-bg-sidebar 渐变和 .apc-btn-primary 的 135° 渐变；主按钮改为实色 --apc-primary，hover 用 --apc-primary-hover，按下 scale(.98)，阴影只保留很淡的 0 1px 2px rgb(0 0 0 / .06)。
3. 卡片：--apc-radius-card 改为 16px，内层元素 10px，按钮 10px。卡片阴影改为 0 1px 2px rgb(22 32 44 / .04)，加 1px --apc-line 边框。删除 .apc-card-interactive 的上浮效果，可点击卡片 hover 时只把边框换成 --apc-line-strong。
4. 字体：英文和数字用 Plus Jakarta Sans（本地 woff2 自托管，不引用 Google Fonts），中文用系统字体。字号阶梯只保留 28 / 20 / 16 / 14 / 13 / 12px，最小 12px（删掉所有 10px、11px）。数字一律 tabular-nums，关键数字用 600。
5. 在 Tailwind v4 的 @theme 里把这些 token 注册成工具类（bg-canvas、bg-surface、text-ink、text-ink-2、text-muted、border-line、bg-primary、text-ok、bg-ok-soft……），之后组件只用这些类。
6. 加一条检查脚本 npm run lint:colors：用 rg 扫描 src/components、src/layouts、src/views，发现写死的颜色（#hex、rgb()、[#...] 任意值）就报错，并接入 lint。官网目录和 tokens.css 加入白名单。

━━━━━━━━━━━━━━━━
阶段 2：App 外壳
1. Sidebar：
   - 背景纯白 + 右侧 1px --apc-line；品牌块改为 --apc-brand 实心圆角方块里放白色爪印，名称「AI Pet Care」16px/700，副标题去掉。
   - 删除小狗吉祥物框和「AI 守护中」标签；删除「前端交互原型 V1.0 / 支持本地演示」卡片。
   - 「旧手机 AI 看护端」放进设备页的入口；「访问产品官网」改为侧栏底部一行 --apc-ink-muted 的小文字链接。
   - 导航项：高 40px，图标 18px。选中态为 --apc-primary-soft 底 + --apc-primary 文字 + 左侧 3px --apc-brand 竖条，不用渐变，不加阴影。未选中项 hover 只换成 --apc-bg-muted 底色。
   - 导航分两组，中间用 12px 间距隔开、不加标题：日常（总览 / 喂养 / 监控 / 健康档案 / 交接）和管理（狗粮推荐 / 设备 / 设置）。
2. AppHeader：
   - 背景 --apc-bg-canvas / 0.85 + backdrop-blur(12px)，底部只在页面滚动后才显示 1px 分隔线（用 IntersectionObserver 监听一个哨兵元素）。
   - 宠物切换器保留，样式改为头像 + 名字 + 下拉箭头，去掉「狗狗档案」前缀文字。
   - 搜索框、通知、用户菜单统一为 36px 高、10px 圆角、--apc-line 边框。通知未读数用 --apc-brand 圆点，不用红色数字徽章（≥ 10 条时才显示数字）。
3. 未登录提示：MainLayout 里的大黄条改为顶栏下方一条 36px 高的细条：--apc-bg-muted 底，文案「当前为展示模式，登录后可记录和同步家庭数据」，右侧一个文字按钮「登录」。演示账号和密码移到登录页的「使用演示账号」区域。
4. MobileTabBar：
   - 白底 + 上方 1px 分隔线，删掉向上的阴影。选中项为 --apc-primary 图标和文字 + 图标上方 3px 宽、16px 长的 --apc-brand 短条，去掉浅蓝胶囊底。
   - 底部要算上 safe-area，确保主内容的 pb 不会被 TabBar 遮住。

━━━━━━━━━━━━━━━━
阶段 3：总览页重新排版（DashboardView 和卡片组件，store 不动）
新的阅读顺序是：现在怎么样 → 接下来做什么 → 实时画面 → 一周趋势 → 推荐。

1. 顶部「今日状态」区（重写 PetProfileCard，不再用卡片外框，直接放在 canvas 上）：
   - 左侧：头像 64px（2px --apc-brand 描边）+ 名字（28px/700）+ 性别符号 + 一行「品种 · 年龄 · 体重 kg」。
   - 名字下方一句结论（16px）：由 dailyStatusLevel / dailyStatusText、下一餐、未读异常数拼出来，例如「豆豆今天状态平稳，下一餐 18:00 · 120 g」。有异常时改为「有 1 条需要关注的观察」，可点击跳到异常卡片。不要写死文案。
   - 右侧：3 个关键数字，水平排列、不加卡片：今日已喂 x/y 餐 · 今日活动 N 分钟 · 设备在线 / 离线。数字 28px，标签 12px --apc-ink-muted。
   - 主操作按钮「记录喂食」（.apc-btn-primary）：打开下一餐的 FeedConfirmDialog；今天所有餐都喂完时改为次级样式「查看喂养记录」。
   - 删除背景里的草地奔跑狗狗图和楷体口号「用 AI，让陪伴更科学、更安心 ♡」。
   - 状态胶囊（日常状态 / 设备 / 家庭成员）删除，信息已经包含在上面的结论句和数字里。
2. 栅格：≥ 1200px 用 12 列。
   - 第 1 行：「今日待办」（7 列）+「实时看护」（5 列）。
   - 第 2 行：「一周健康趋势」（12 列）。
   - 第 3 行：「需要关注」（5 列，只在有异常时显示）+「为豆豆推荐」（7 列）；没有异常时推荐占满 12 列。
   - 768–1199px 用 2 列，<768px 用单列，顺序和上面一致。
3. 「今日待办」：合并 DashboardFeedingCard 和 DashboardFamilyCard 的内容。
   - 按时间排序的一条时间线：喂养计划的每一餐 + 家庭协同的每一项任务，一行一项。左侧是时间（tabular-nums），中间是事项（喂食类附克重），右侧是执行人头像或「待完成」。
   - 已完成：时间和文字变为 --apc-ink-muted，左侧实心 --apc-ok 圆点；待完成：空心圆圈，点一下就完成（喂食项打开 FeedConfirmDialog，任务项调用 toggleTaskStatus）。
   - 标题行「今日待办」右侧显示「已完成 3/5」，再加一个文字按钮「全部记录」。
   - 原来的绿色「请勿重复投喂」横幅改成：最近一次喂食那一行下方一行 12px 小字「14:05 由妈妈喂食 · 120 g」。只在上次喂食距今不到 2 小时时显示。
   - 「科学算粮」改为标题行右侧的图标按钮（计算器图标 + tooltip），删除那句「支持按犬种、年龄、BCS…」说明文字。
   - 两个 store 都为空时，显示一个空状态：一句话 + 「添加喂养计划」按钮。
4. 「实时看护」（DashboardMonitorCard）：
   - 画面占卡片上方，16:9，圆角 12px，不加外框。左上角是「实时 / 演示」标签（演示模式为 --apc-bg-muted 底；真实连接时用红点表示「直播」，红点不闪烁）。
   - 画面下方的时间戳改为 camera.lastFrameAt 或当前时间，不要写死 2025-01-26。音频、截图、全屏三个按钮保留，改为 32px 半透明深色圆形按钮。
   - 「AI 智能观察」改为画面下方最多 3 行的简洁列表：「时间 · 识别到的行为」，只有标记为需要关注的条目用 --apc-warn 圆点，其余为灰点。删除写死的兜底条目「疑似进食 13:56」「无异常 持续监测中」：没有事件时显示一句「暂无新的行为记录」。
5. 「一周健康趋势」（DashboardHealthCard）：见阶段 5。
6. 「需要关注」（DashboardAlertsCard）：
   - 标题改为「需要关注」，副标题保留「AI 观察 · 非诊断」。最多显示 2 条：左侧 3px 状态色竖条 + 标题 + 时间 + 一行描述。
   - 免责声明压缩成卡片底部一行 12px --apc-ink-muted：「AI 观察结果不构成医疗诊断，持续异常请咨询兽医」。
   - 没有异常时不渲染这张卡片（状态已经在顶部结论里说明）。
7. 「为豆豆推荐」（DashboardFoodCard）：横向排列 3 个商品（图 + 名称 + 价格 + 一句推荐理由），小屏可横向滑动（scroll-snap）。弱化成次要模块：不加彩色图标，标题 16px。宠物名从 activePet 读取，不要写死「豆豆」。
8. 交接（DashboardHandoffCard）：内容已经合并进「今日待办」。保留组件文件，但总览页不再引用；在「今日待办」标题行加一个文字入口「生成交接卡」，跳转到 /handoff。

━━━━━━━━━━━━━━━━
阶段 4：通用组件统一
1. InfoCard：
   - 标题 16px/600 --apc-ink-primary；删除 #icon 插槽的彩色图标块。图标如果保留，只用 16px --apc-ink-muted 线性图标，放在标题左边。
   - 右上角动作统一为文字按钮（13px --apc-primary，hover 时出现下划线），去掉右箭头。
   - 内边距统一为 20px（<768px 时 16px）；标题和内容之间 16px。
2. StatusBadge：改为「6px 圆点 + 文字」的轻量样式，不要彩色边框。底色用对应的 *-soft，文字用对应的状态色，高 24px，字号 12px。整个页面里同一行最多 1 个徽章。
3. EventCard / Timeline：按阶段 3 的时间线样式统一，时间列宽固定 48px。
4. 空状态：新建 EmptyState.vue（一个 24px 线性图标 + 一句话 + 可选按钮），替换所有虚线框空状态。
5. AppDialog：遮罩改为 rgb(22 32 44 / .36)；标题 20px；底部按钮区右对齐，主按钮在右边。
6. 删除所有 emoji 和装饰字符（♡、✓、→），改用 lucide 图标或纯文字。

━━━━━━━━━━━━━━━━
阶段 5：图表（ChartCard + DashboardHealthCard）
1. 新建 src/charts/theme.ts：注册一个 ECharts 主题 'apc'，颜色全部在运行时从 CSS 变量读取（getComputedStyle）。文字 12px --apc-ink-muted；不画坐标轴线和刻度；分隔线只保留 y 轴 1 条基准线，颜色 --apc-line。
2. 健康趋势改为 3 个并排的「指标块」（小屏时纵向排列），每块包含：
   - 指标名（活动时长 / 休息时长 / 进食次数）+ 7 日均值大数字（28px）+ 和上一个 7 天相比的变化（例如「↑ 12%」，变好用 --apc-ok，变差用 --apc-warn，变化 < 5% 显示「持平」，用 --apc-ink-muted）。上一个 7 天的数据不够时不显示比较。
   - 一条 64px 高的迷你折线：本周用 --apc-brand 2px 实线，最后一个点加 4px 实心圆点并标出数值；上周用 --apc-line-strong 1px 虚线作参照。不要面积渐变，不要柱状图（进食次数也用折线或点状图），不要绿、紫、橙三种颜色。
   - 鼠标悬停时 tooltip 显示日期和数值，样式和 AppDialog 统一。
3. 卡片标题直接写结论，由数据生成，例如「本周活动比上周多 12%」；数据不足时写「近 7 天健康趋势」。
4. 健康档案页里的其他图表也改用 'apc' 主题，但不改它们的布局。

━━━━━━━━━━━━━━━━
阶段 6：动效与验收
1. 动效：
   - 只保留：按钮按下 scale(.98)、对话框和底部弹层的进出场（现有实现）、待办勾选时的 200ms 状态过渡、数字更新时 300ms 的淡入。
   - 删除卡片悬停上浮、监控画面悬停放大、animate-pulse。全部遵守 prefers-reduced-motion。
2. 验收（逐条自测并截图）：
   1. 1440px：顶部状态区一眼能看到宠物、结论句、下一步按钮；首屏能完整显示「今日待办」和「实时看护」。
   2. 390px：没有横向滚动；TabBar 不遮挡内容；关键数字在一屏内；推荐模块可以横滑。
   3. npm run lint:colors 通过（组件里没有写死的颜色）。
   4. 所有文字对比度 ≥ 4.5:1（用 axe 或 Lighthouse 跑一遍，附报告分数）。
   5. 喂食、勾选任务、切换宠物、切换家庭、未登录展示模式这些流程都正常，数据和改动前一致。
   6. App 的品牌色与官网当前主色一致；官网 /official 外观没有变化（附改动前后截图）。
3. 最后列出：其他页面里还在用旧样式、需要下一轮统一的地方。
一次性做完之后再验收,有问题再说
````
