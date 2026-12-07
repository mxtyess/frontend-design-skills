# PetPace 研究证据与适用边界

研究日期：2026-11-15（Asia/Shanghai）。用户指定 [PetPace App 介绍页](https://petpace.com/petpace-app/)，用于学习宠物健康功能主页的 UI、交互与过渡；本次交付为技能更新，未制作或改动用户的 App。

## 实际检查范围

1. 读取官方页面内容与可访问结构，取得页面直接引用的公开 CSS、JavaScript 和 App 图片。
2. 打开并观察七张 App 图片，检查信息分组、指标行、比较控制、AI 状态和趋势图。
3. 静态核对 `.pp-app` 样式与脚本中的环段选择、标签同步、CSS 过渡、自动演示、滚动场景、阶段旅程和减少动态效果分支。
4. 浏览器交互调用出现超时；没有取得成功点击后的运行证据，也没有录制或逐帧测量。未登录产品或运行原生 App。

因此，“源码确认”只说明公开网页代码的配置与逻辑；运行时效果、兼容性和原生 App 手势仍未验证。技能里的短过渡时长、桌面网格、中文字号和目标 App 状态流程属于研究后的设计建议。

## 三层证据

| 层级 | 可以据此说什么 | 不能据此说什么 |
| --- | --- | --- |
| 官方公开 App 图片 | 可见布局、色彩关系、文字层级、控件和展示状态 | 触控手感、真实请求耗时、动画轨迹或当前线上版本完全一致 |
| 官网 HTML/CSS/JS | 网页演示的事件绑定、样式数值、状态联动与定时配置 | 这些数值等同原生 App 实现，或已经完成真实设备测试 |
| 目标产品适配建议 | 如何将机制转成紧凑主页、指标详情与状态反馈 | 自动具备 PetPace 的设备能力、评分模型、诊断准确性或解锁周期 |

## 公开源码定位

- [介绍页](https://petpace.com/petpace-app/)：查看 App 图片、分区结构及资源引用。
- [本次页面 CSS](https://petpace.com/wp-content/cache/breeze-minification/1/css/breeze_petpace-app-1-49583-f442874a8ace.css?ver=1794654237)：搜索 `.pp-app`、`.seg`、`.tab-bar`、`.swap`、`.find .screen .fs` 和 `prefers-reduced-motion`。
- [本次页面 JavaScript](https://petpace.com/wp-content/cache/breeze-minification/1/js/breeze_petpace-app-1-49583-795afa81a5ff.js?ver=1794654237)：搜索 `resetRing`、`function select(i)`、`SWD=6000`、`motionTargets` 和 `dayF`。

压缩资源 URL 带缓存标识，未来可能失效。届时从介绍页重新定位，并记录变化；不要将旧参数声明为最新。完整 HTML/CSS/JS 留在本次研究目录，技能包只包含原创提炼与参考图片，不附整站源码。

## 官网源码里可确认的机制

下面是静态源码核对值，不是屏幕录制测量值。这里只提炼机制，不随技能分发整份网页代码。

| 演示 | 源码行为 | 适合保留的东西 |
| --- | --- | --- |
| 双环选择 | 环段 click、支持 hover 的设备 mouseenter、文本按钮都调用同一个选择函数；其他段 opacity 降到 `.22`，中心和两项比较标签同时更新；按钮同步 `aria-pressed` | 选中对象贯穿图形、标签与详情，提供等价文本入口 |
| 环入场 | 初态旋转 `-14deg`、缩放 `.94`；opacity `.6s`，transform `.9s cubic-bezier(.2,.8,.2,1)`；每段延迟 `i×70+j×120ms`，2.6 秒后清除延迟 | 扇区顺序建立整体感；不把这组慢速延迟用于日常点击 |
| 栏目下划线 | left、width `.45s cubic-bezier(.3,.8,.2,1)`；导航随滚动更新 `aria-current` | 选中标记保持连续；App 用自身页面/标签状态驱动 |
| 对比指示器 | 指针 left `1.6s`；结果标签 opacity `.5s`，延迟 `1.5s` | 在介绍页解释比较位置；实时结果无需等演示结束才显示 |
| AI 前后图 | `.swap` opacity `1s`，延迟 `1.4s` | 同一容器中切换状态；这是图片演示，不能推断分析耗时 |
| 定位 / 安全区演示 | 选项每 `6000ms` 自动切换；图片 opacity `.7s`、transform `.9s`，缩放 `1.04→1`；离屏清计时器 | 图像交叉淡化适合展示；App 的任务标签由用户主动切换 |
| 分区揭示 | IntersectionObserver 到 `.22` 标记进入，离屏复位；通用 rAF 以每帧 `.11` 插值，入场位移 `80→0px`、scale `.93→1`、blur `8→0px`，退场可上移 `60px` | 内容逐步介绍有节奏；高频工作台保持可见，不整页反复模糊淡出 |
| 趋势横向舞台 | 宽屏按页面滚动移动横向图片轨道；窄屏改横向浏览 | 展示多个屏幕适合介绍页，日常趋势页使用显式时间选择 |
| 学习旅程 | 滚动进度映射 1–85 天，已完成/当前/待完成卡片随之变化；第 50 天显示基线层 | 借用阶段反馈；实际 App 用真实数据状态驱动 |

源码在环离屏时重置选择；目标 App 通常应保留用户选择。源码中的 hover 会直接提交当前选择；需要 hover 预览时，将临时预览和已提交选择分开，触屏、键盘及点击得到一致结果。

官网有 reduced-motion 样式禁用过渡与 CSS 动画，JS 也跳过部分揭示与定时演示。但滚动驱动的舞台逻辑仍有独立路径，不能据此认定完整静态降级已经成立。按实际项目检查每个运动源。


## 图片索引

| 内容 | 包内参考 | 官方来源 |
| --- | --- | --- |
| 健康主页 | [dashboard](visuals/petpace/app-dashboard.jpg) | [原图](https://petpace.com/wp-content/uploads/2026/10/app-dashboard.jpg) |
| AI 分析中 | [analyzing](visuals/petpace/app-ai-insights-analyzing.jpg) | [原图](https://petpace.com/wp-content/uploads/2026/10/app-ai-insights-analyzing.jpg) |
| AI 结果 | [summary](visuals/petpace/app-ai-insights-summary.jpg) | [原图](https://petpace.com/wp-content/uploads/2026/10/app-ai-insights-summary.jpg) |
| 指标列表 | [indicators](visuals/petpace/app-trends-all-indicators.jpg) | [原图](https://petpace.com/wp-content/uploads/2026/10/app-trends-all-indicators.jpg) |
| 单指标曲线 | [pulse](visuals/petpace/app-page-pulse-chart-scaled.jpg) | [原图](https://petpace.com/wp-content/uploads/2026/10/app-page-pulse-chart-scaled.jpg) |
| 日周月比较 | [periods](visuals/petpace/app-trends-day-week-month.jpg) | [原图](https://petpace.com/wp-content/uploads/2026/10/app-trends-day-week-month.jpg) |
| 日常规律 | [routine](visuals/petpace/app-trends-routine.jpg) | [原图](https://petpace.com/wp-content/uploads/2026/10/app-trends-routine.jpg) |

图片按原始字节保存，没有裁切或改色；下载地址、尺寸字节与 SHA-256 见 [来源清单](visuals/petpace/SOURCES.json)。图像版权归原权利方；作为此研究的视觉参考，不作为目标 App 可直接发布的素材，也不因同包存在其他项目的 MIT LICENSE 而改变其授权。

## 不能原样继承的内容

- 日常规律图片的图例把紫色标为平均、红色标为今日，下面说明文字却反向描述。目标实现让曲线、图例、tooltip 和说明使用同一数据映射。
- 单指标图片选中的是周范围，而网页替代文本将其概括为今日。读实际控件和日期，不只依靠图片名或替代文本判断状态。
- 官网的六秒自动标签、随滚动变化的旅程天数、离屏重置环选择，服务的是演示。日常 App 不因此切换用户正在操作的任务、改变业务进度或丢失选择。
- 官网同时有 CSS 与 JS 运动源；减少动态效果不能只加一条 `transition: none`。原生 App 的完整降级情况未知。
- 图片中的分析旋纹、异常分数和完成时长没有提供实现证据。保留视觉目的，按目标产品的真实数据和能力设计行为。

## 本次技能路由自检

以下为文档情境审阅，不是使用技能生成新项目的 A/B 实验：

| 请求 | 预期路由与行为 |
| --- | --- |
| “宠物健康 App 首页，紧凑但高级” | 读取功能界面参考，优先状态与每日任务，避免大幅 Hero |
| “保留现有蓝色，只学 PetPace 的交互” | 沿用项目颜色，采用指标选择、基线比较和按需展开 |
| “没有项圈，只有主人手工记录” | 使用实际可用记录与趋势，不补造脉搏、疼痛评分或 11 项环 |
| “做宠物系统的官网介绍” | 按营销页面角色处理，必要时借用展示叙事；不强制套功能主页 |
| “按 PetPace 做指标切换动画” | 采用明确标注的 App 建议时长，测试连续切换与降级；不声称原生实测 |
| “只修现有表单间距” | 维持局部范围，不激活健康概览和复杂动效重构 |

技能结构、引用和包内完整性可静态验证；审美改善的程度仍需用真实需求与素材运行后比较。

2026-11-16：整体迁入当前风格目录，特定项目映射另行移出，通用技能不再路由至此。
