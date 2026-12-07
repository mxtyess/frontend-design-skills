# 研究依据与蒸馏边界

## 来源

蒸馏日期：2026-11-14。用户提供目录：`E:\AR_outputs_20261114\frontend_study`。

读取五个目录的 NOTES.md，查看五组首屏及 Apple 移动截图，抽查 HTML/CSS/JS 中的动画、键盘、缓存和降级实现。未重新运行五组网页，未重新抓取品牌官网；原笔记声称的 2026-11-12 官网抓取和“控制台 0 错误”属于原作者记录。

| 原始材料 | 留下的设计知识 | 不直接继承 |
| --- | --- | --- |
| apple/NOTES.md、main.js、style.css、截图 | 单一主角、场景进度、产品与信息段节奏 | 自绘产品素材质量、帧缓存内存保证、固定超长滚动 |
| cuberto/NOTES.md、main.js、style.css、截图 | 作品尺度、统一触感、声明式交互 | 假路由、依赖无保护的光标、所有动效已降级的说法 |
| linear/NOTES.md、index.html、截图 | 明度层级、对齐、可操作产品证据 | 暗色/光晕/网格是所有页面默认、截图等于完整键盘验收 |
| raycast/NOTES.md、index.html、截图 | 核心功能短闭环、选中连续性、变换分工 | 手写搜索可替代所有生产搜索、整页键盘劫持 |
| stripe/NOTES.md、index.html、截图 | 商业信息结构、分栏产品场景、共享菜单背景 | 旧版渐变代表当前全站、CSS 关过渡就关掉 JS 动画 |

2026-11-16 重新观察 Apple 与 Linear 练习图，确认巨型名称、光晕堆叠和“优先”被拆行的问题。原六张练习图已退出通用技能与分发包，保存在本次备份中。新的 HTML/CSS 正向结构示例用于学习产品构图和列表层级。

## 从源码发现的修正

- Stripe `index.html` 的 reduced-motion 样式只禁用 transition；`MeshGradient.frame()` 仍继续调度 rAF，构造器未检测 reduced motion。故本技能要求 CSS 与 JS 分别处理，且区分暂停绘制与停止调度。
- Apple `main.js` 把 96 帧转为 Blob URL 并 `img.decode()`，保留 Image 对象；代码未见 `revokeObjectURL`。压缩文件小不能作为常驻解码内存低的证明。
- Cuberto `style.css` 对 fine pointer 无条件 `cursor:none`，脚本开头即依赖 gsap；初始化失败有丢失系统指针的风险。光标与磁性初始化按 fine 判断，未同时按 reduce 判断。故技能改为增强成功后启用，并提供静态降级。
- Raycast 将入场 `translate` 与 hover `transform` 分离的经验保留，但优先允许独立层以适配现有变换体系。
- 笔记里的“CSS 变量保证走合成层”“overflow hidden 一定使 sticky 失效”“可逆 timeline 永不错位”均过度概括；本技能要求按实际布局、状态与浏览器结果判断。

技术核对采用的 MDN 与 WAI 官方资料已链接在 [交互参考](../skills/frontend-design-craft/references/interaction-craft.md) 对应条目。它们用于纠正机制，不用于为原样例背书。

## 典型请求的路由自检

这些是编写时的静态情境审阅，不是已经运行的独立代理测试或生成页面质量实验。

| 用户请求 | 应有行为 | 不应有行为 |
| --- | --- | --- |
| 做一个浅色中文库存后台 | 延续浅色、表格密度、对齐与状态，使用真实任务信息 | 强行 dark Hero、磁性按钮、长滚动动画 |
| 按 Apple 风格介绍耳机但只有一张产品图 | 基于真实图片和产品特点构图，静态也成立 | 为复刻而生成 96 帧假产品，承诺材质保真 |
| 只调整现有支付页按钮间距 | 小范围沿用设计系统，检查相关状态 | 重构支付流程或替换整站主题 |
| 做 Cuberto 感作品集，主要手机访问 | 用作品与尺度建立表现力，显式点击入口 | 所有作品说明只放自定义光标 |
| 改善搜索面板 | 先保证键盘、无结果、IME 和选中反馈，再微调质感 | 只加模糊/玻璃、把 Enter 当任何时候的执行键 |
| 要有 Stripe 的商业质感，不要渐变 | 借用信息层级、产品场景和间距 | 认定四彩 WebGL 是必需品 |

## 2026-11-16 修订依据

- [Anthropic frontend-design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md)：核对当前正文与目录内 LICENSE.txt，参考题材驱动、主动选择字体、明确设计立场与集中记忆点的方法。本技能自行撰写中文方法，没有复制其正文。大胆程度服从项目与受众。
- 字体官方入口：[思源黑体](https://github.com/adobe-fonts/source-han-sans)、[思源宋体](https://github.com/adobe-fonts/source-han-serif)、[MiSans](https://hyperos.mi.com/font/)、[HarmonyOS 资源](https://developer.huawei.com/consumer/cn/design/resource/)。适用气质属于设计建议；具体字体文件、版本与网页嵌入条款在实际项目核对。本包不附字体。
- 截图脚本使用 [Playwright 官方 API](https://playwright.dev/docs/screenshots)，复用项目依赖。
- PetPace 的文档与七张图整体迁入 awesome-design-md 的 petpace-app 风格目录。项目特定映射移入包外层 project-notes/ai-pet-care/AGENTS.example.md，仅供实际项目选择性采用。
- agents/openai.yaml 仅为 Codex 元数据；通用入口为带 name/description 的 SKILL.md 及相对路径资源。本次未运行 Antigravity 兼容性测试。

## 验证与后续迭代

新结构示例由人工按修订方法编写，不是独立的技能效果实验。格式、引用、脚本运行与截图观察分别记录；对照方案见 [评估方案](evaluation.md)。尚无量化审美提升结论。
