# 汽车展厅深色影棚升级提示词原稿

来源：Codex 会话 `01a1e996-6139-7633-86c6-01a0783f40bc`（2026-11-17 粘贴原稿）

````text
## 使用方法

1.  先把小样 `showroom_dark/index.html` 复制进项目：`web-configurator/docs/design/showroom-dark-mockup.html`。Codex 要用它对照视觉效果。
    
2.  分次发送，每次发完等 Codex 停下汇报，确认后再发下一段：
    
    -   第 1 次：**通用说明 + 阶段 0**
        
    -   第 2 次：**阶段 1–3**（网页层，可以一次发完，让它逐阶段停下）
        
    -   第 3 次：**阶段 4–5**（Unity 画面、相机、协议扩展）
        
    -   第 4 次：**阶段 6–7**（外观配置打通、构建与验收）
        
3.  Unity 部分要求 Codex 尽量写成编辑器菜单脚本，并用 batchmode 执行。需要你在编辑器里亲眼看效果的地方，它会列成清单给你。
    

* * *

## 通用说明

```text
你在升级我的「在线汽车展览系统」（毕业设计）。
- 网页层：web-configurator/，Vue 3 + TypeScript + Vite。
- 3D：unity/，Unity 2022.3.62f3c1，URP 14.0.12，WebGL 构建（当前 buildId showroom-a-016），通过 createUnityInstance 加载。
- 现有协议：
  · 展厅协议 v2：网页 → SendMessage('WebBridge','HandleCommand', json)，命令 loadVehicle / setCameraDistance / resetView；Unity → ShowroomNative.Send → jslib ShowroomSendToWeb → window.showroomReceive，消息类型 ready / commandCompleted / error。
  · 外观协议 v1：网页 → SendMessage('VehicleConfigManager','ApplyAppearanceConfig', json)，type=APPLY_APPEARANCE。Web 侧已实现（UnityBridge.ts / UnityMessageTypes.ts），Unity 侧尚未实现。

本次目标：把整体视觉升级为「深色影棚」风格，修好液态玻璃，提升 Unity 画面质感，并把外观配置真正接到 Unity。

视觉基准：docs/design/showroom-dark-mockup.html 是确认过的效果小样（里面的车是 SVG 示意）。布局、配色、字号、玻璃参数、交互细节以小样为准；工程实现以本提示词为准。两者冲突时先问我。

硬性约束：
1. 不改变现有消息的结构和含义。新增命令或消息只做增量，并且由 Unity 在 ready 消息里声明能力（见阶段 5），Web 只在能力存在时才使用。
2. 保留现有无障碍处理：prefers-reduced-transparency / prefers-contrast / forced-colors / prefers-reduced-motion，以及 App.vue 里阻止键盘事件被 WebGL 播放器吞掉的处理。
3. 不改动与本次目标无关的模块。注释用中文，变量名用英文。
4. Unity 侧：能用编辑器脚本完成的配置，都写成 CarShowroom 菜单下的 Editor 工具，并提供 static 方法，便于用 batchmode 执行：
   Unity.exe -batchmode -quit -projectPath unity -executeMethod <类名.方法名> -logFile <路径>
   执行后把关键日志贴给我。只能在编辑器里手动完成或必须肉眼确认的步骤，单独列成「需要你手动做」清单，写清楚菜单路径和具体数值。
5. 每个阶段结束就停下，汇报：改了哪些文件、每个文件改了什么、怎么验证、哪些没验证到。网页阶段附 1440px 和 390px 截图（能用 Playwright 就自动截图）；Unity 阶段附 Game 视图截图或 WebGL 构建截图。
```

* * *

## 阶段 0：审查（不改代码）

```text
阶段 0：只审查，不改代码。输出一份「现状 → 问题 → 改法」清单，我确认后再开始阶段 1。

网页层：
1. 确认 src/showroom/bridge.ts 和 src/showroom/protocol.ts 的消息分发方式：收到未知 type 时怎么处理，CAMERA_DISTANCE_MIN / MAX 在哪里定义。
2. 用 CSS.supports 确认当前 glass.ts 写的 `backdrop-filter: url(#…) saturate(1.25)` 在 Safari / Firefox 上是否整条失效。

Unity 层（写一个只读的 Editor 探针脚本，用 batchmode 跑，输出日志）：
1. 项目 Color Space（应为 Linear）；当前 URP Asset 的 HDR / MSAA / Render Scale / Shadow Distance / Cascade 数 / 主光阴影分辨率；Quality 等级列表及各自使用的 URP Asset。
2. 主场景里有没有 Global Volume 及其中的后处理项；主相机的 Background Type 和颜色、FOV、是否开启 Post Processing、抗锯齿模式。
3. Lighting 窗口：Environment Lighting 和 Reflection 的来源、Skybox 材质（ShowroomSkybox）；场景里有没有 Reflection Probe；Fog 设置。
4. 列出两台车所有 Renderer 的材质槽：材质名、Shader 名、_BaseColor、_Metallic、_Smoothness、Surface Type。按用途分类：车漆 / 玻璃 / 轮毂 / 卡钳 / 其他。已知线索：
   - Golf（car_002）：车漆 CarPaint；玻璃 windows、D_glass；轮部网格名 R:Rim_* / R:Tire_* / R:Ext_Brake_*。
   - Tesla（car_001）：源文件车漆 primary / primary.001 / .002 / .004，轮毂 wheels.0–6，轮毂中心 hub_*，玻璃 glass.0 / glass.1；导入后合并成 44 个材质，实际名称以 Unity 为准。卡钳材质未核实。
   - 注意 ShowroomWheels 已把轮部网格拆成 WheelCorner_N 子物体，原 Renderer 被禁用，要以拆分后的 Renderer 为准。
5. 有没有第二套轮毂网格可以对应 wheelStyleId = sport。如果没有，明确说明，不要伪造（阶段 6 有处理方案）。
6. DoorHotspots 和 EnginePartTooltip 的 uGUI：当前配色（深海军蓝 + 青色）、字体、CanvasScaler.scaleFactor（目前写死为 2）的取值依据。
7. OrbitCameraController 当前的 FOV、默认距离、俯仰角范围、拖拽灵敏度（orbitDegreesPerPixel = 0.25，按屏幕像素计算）。
8. 最近一次 WebGL 构建的产物总大小、压缩格式（Brotli / Gzip）、纹理压缩格式。
```

* * *

## 阶段 1：页面结构改为沉浸式展台（网页层）

```text
阶段 1：按小样重做页面结构，只改网页层。

1. 全局 token（base.css，替换现有浅色 token；名字可以沿用现有变量名，值按下面替换）：
   --bg #0B0D10 · --surface #15181D · --ink #F2F4F7 · --ink-soft #C9CED6 · --muted #9BA3AD
   --line rgb(255 255 255 / .08) · 唯一强调色 --accent #9CC9F0 · color-scheme: dark
   删除 body::before 的彩色斑和斜纹。
2. 字体：英文和数字用 Barlow（300/400/500/600），中文用 MiSans，都必须自托管（woff2 放进项目），不引用 Google Fonts。
   中文字体体积大，用 fonttools 按页面实际用到的字做子集，或按 unicode-range 分片，目标 < 400KB。做不到就退回系统字体（PingFang SC / Microsoft YaHei）。
   数字一律 font-variant-numeric: tabular-nums。
3. 展台布局（对照小样 .stage）：
   - .stage 全宽，高度 clamp(560px, 82vh, 920px)。UnityViewer 铺满 .stage，去掉 16:9、边框和圆角。
   - 以下浮层绝对定位在 Unity canvas 之上：
     · 左上：「在线汽车展览」站名小字（带 6px 强调色圆点）、品牌、车名（clamp(32px, 4.2vw, 60px)，字重 500）、一行「年份 · 车身类型」。
     · 顶部居中：VehicleMenu 玻璃胶囊。
     · 底部居中：Dock 玻璃条，放「观察距离」标签、滑条、当前米数、重置视角按钮；视角预设按钮在阶段 5 能力就绪后再显示。
     · 右侧：配置抽屉，宽 360px，距右、上、下各 24px。点右上角箭头收起，收起后变成右侧居中的竖排玻璃把手「外观配置」。
   - 用 CSS 变量 --side（抽屉展开时为 408px，收起时为 0，用 @property 注册以支持过渡，420ms）计算「左侧可视区」的中心，菜单和 Dock 都居中在这个区域。抽屉开合时，同时通过阶段 5 的 setViewportInsets 通知 Unity，让车也平移到这个区域的中心。
   - 宽度 ≤ 860px：
     · 配置器改为底部抽屉，左、右、下各留 10px；收起时露出 196px（标题加色板），展开时高度 min(74%, 600px)。
     · 展开时隐藏 Dock；Dock 平时位于底部抽屉上方 22px 处。
     · 标题移到菜单下方，车型胶囊里的年份小字在 ≤ 420px 时隐藏。
     · 页面在 390px 宽度下不能出现横向滚动。
4. 删除 VehiclePanel 的封面图和卡片外框。展台下方改为参数区（对照小样 .specs）：
   - 左栏：「车名 · 年份 款」标题、一段描述、3 个大号关键数字（clamp(32px, 3.6vw, 52px)，单位用小一号的 --muted）。
     Tesla：车长 4694 mm / 轴距 2875 mm / 电机峰值功率 202 kW；
     Golf R：额定功率 245 kW / 峰值扭矩 420 Nm / 4MOTION 四驱。
     数据来自车型资料接口；数据结构里没有「关键数字」字段时，在车型资料里新增 highlights 字段，不要写死在组件里。
   - 右栏：细线表格，左列为 --muted 标签，右列数值右对齐。
   - 底部一行模型授权（Tesla 的 Sketchfab / CC-BY-4.0 链接保留）。
5. 加载态（替换 App.vue 的白色 .overlay 和白卡片）：深色底，中央是 64px、字重 300 的百分比数字，下方一条 240px 宽、1px 高的进度线，再下方一行「正在准备展台」。完成后淡出 500ms。出错时同样位置显示友好文案和「重试」按钮。
6. 状态文案收口：
   - 正常模式只保留用户能理解的文案，例如抽屉副标题「选择后实时应用到车辆」，Unity 未就绪时为「3D 画面准备好后自动应用」。不能在两个地方重复出现。
   - 「未发布」标签、构建清单报错、错误码、「模型三角形 684,315（原模未减面）」等开发信息，只在 URL 带 ?debug=1 时显示。
   - 删除顶部 masthead 的标题栏和状态 chip，删除「EXTERIOR CONFIGURATOR」等全大写英文小标签。
7. 背景衔接：.stage 的背景色必须和 Unity 画面边缘的实际输出色一致。阶段 4 完成后用截图取色，把结果写进 CSS 变量 --stage-edge，看不出画布边界才算通过。
```

* * *

## 阶段 2：液态玻璃 v2（网页层）

```text
阶段 2：重写液态玻璃（glass.css / glass.ts / lens.ts），实现方式参考小样里的 setupGlass / createLens。

1. 参数集中在 glass.css 顶部的 CSS 变量里，并写注释说明每个变量的作用：
   --glass-blur 10px · --glass-sat 1.6 · --glass-tint rgb(18 21 26 / .35)
   --glass-lens-scale 40 · --glass-rim-hi rgb(255 255 255 / .5) · --glass-rim-lo rgb(255 255 255 / .06)
   --glass-shadow 0 24px 60px rgb(0 0 0 / .35)
2. 滤镜链：
   - 默认：backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-sat))，同时写 -webkit- 前缀。
   - 仅在 Chromium 内核且 CSS.supports('backdrop-filter', 'url(#x) blur(1px)') 为真时，在前面加 url(#lens-N)。这样 Safari / Firefox 至少有完整的磨砂效果，不会整条失效。
3. 位移图（lens.ts）：
   - 用圆角矩形 SDF 计算到边缘的距离 depth，边缘带宽 band = clamp(16, min(w, h) × 0.18, 36)。
   - 幅值 a = 0.5 × (1 − depth / band)^2.2。
   - 位移方向朝内采样：R = 0.5 − nx·a，G = 0.5 − ny·a，让玻璃边缘显示内侧的背景，形成透镜感。
   - 面积大于 120000 px² 的面板用半分辨率生成位移图（feImage 会自动拉伸）。
   - 位移图只在尺寸变化时重建，重建防抖 90ms。
4. 色散只用于小控件（车型胶囊、Dock、抽屉把手）：R / G / B 三个通道分别用 scale × 1.12 / 1.0 / 0.88 做位移，经 feColorMatrix 拆通道后用 screen 混合合成。大面板（配置抽屉）不做色散。
5. 亮边：::before 用 mask-composite 做 1px 渐变描边，135° 方向从 --glass-rim-hi 渐变到 --glass-rim-lo。再加两道内阴影：inset 0 1px 0 rgb(255 255 255 / .12) 和 inset 0 -1px 0 rgb(0 0 0 / .25)。
6. 高光：::after 放一个静态镜面高光（左上虚拟光源）。悬停高光只在 (hover: hover) and (pointer: fine) 且允许动效时出现，强度 0.09，尺寸随面板缩放（宽 max(140px, 55% 面板宽)）。用 --hover 变量过渡 220ms 渐显。
7. 删除：整块面板的按压鼓起（bulge）、拖拽拉伸（stretchX / Y）、draggable 拖动、useGlassBridge 融合颈，以及 glass-settle 等只为这些效果服务的事件。按压反馈只作用在按钮上：scale 0.97，120ms。
8. 选中指示器「玻璃水滴」：用于 VehicleMenu 和阶段 3 的分段控件。
   - 不加 backdrop-filter，避免玻璃套玻璃。
   - 外观：180° 渐变 rgb(255 255 255 / .2) → rgb(255 255 255 / .07)，内阴影 inset 0 1px 0 rgb(255 255 255 / .38)、inset 0 0 0 1px rgb(255 255 255 / .09)、inset 0 -2px 6px rgb(0 0 0 / .15)，外阴影 0 6px 16px rgb(0 0 0 / .28)。
   - 切换时用 transform 和 width 过渡，460ms，cubic-bezier(.34, 1.36, .5, 1)。字体加载完成后（document.fonts.ready）和 resize 时重新测量位置。
9. 同屏最多 4 块玻璃（菜单、Dock、抽屉、把手；抽屉和把手不会同时可见）。
10. 性能：Unity 每帧重绘，backdrop-filter 也会每帧重算。在 Chrome Performance 面板里拖动视角测试：桌面端 60fps，中端手机不低于 30fps。达不到时，在移动端关闭 url() 透镜，只保留 blur。把测试数据写进汇报。
11. prefers-reduced-transparency：玻璃改为实色 --surface，不用 backdrop-filter，不显示高光。
```

* * *

## 阶段 3：配置器控件精修（网页层）

```text
阶段 3：按小样重做配置器的子组件，不改 store / bridge 的接口。

1. 每个区块的标题行：左边是 --muted 小标题（车身颜色 / 车漆 / 车窗玻璃 / 轮毂），右边是 15px 的当前选择名称。区块之间用 1px --line 分隔，不用卡片。
2. BodyColorSelector：40px 圆形色块，用由 hex 计算出的径向渐变模拟金属球面：
   radial-gradient(circle at 32% 28%, 提亮60%, 提亮12% 22%, 原色 48%, 压暗55% 100%)
   选中态为 1.5px --ink 外圈，outline-offset 3px。去掉对勾图标和色块下方的名称（名称显示在标题行右侧）。
3. PaintFinishSelector、GlassTintSelector：改为分段控件，复用玻璃水滴指示器。
   - 车漆：分段下方一行 --muted 小字，只显示当前选中项的描述。
   - 车窗玻璃：每一档前面加一个 26×10 的透光率小色块，深度取 tintOpacity。
   - 每台车只显示自己拥有的档位（Tesla 两档，Golf 三档，按现有数据）。
4. WheelStyleSelector：两列卡片，内容是轮毂图、名称、一行描述，选中态为 1.5px --ink 内描边。
   - 图片优先用 thumbnailUrl：在 Unity 写一个 Editor 工具「CarShowroom → 导出轮毂缩略图」，用正侧视角、透明背景渲染 512px PNG，输出到 web-configurator/public/thumbnails/wheels/，并在外观数据里填好 thumbnailUrl。
   - 没有缩略图时用 SVG 兜底，参照小样里 rimMarkup 的画法（原厂：五孔导流盖；运动：十辐）。
5. AppearanceSummary：一行文字概括当前组合（「珍珠白 · 金属漆 · 原厂轮毂」），右侧「恢复默认」为强调色文字按钮。
6. 所有过渡 200–300ms ease-out；不要给每个元素都加 hover 效果。
```

* * *

## 阶段 4：Unity 画面质感（影棚布光、车漆、后处理）

```text
阶段 4：提升 Unity 画面质感。完成后需要重新构建 WebGL（见阶段 7）。

先建一个 Editor 工具「CarShowroom → 搭建深色影棚」（static 方法，可以 batchmode 执行，重复执行结果相同、不会重复创建对象），完成下面 1–5 项，并把可调参数集中到一个 ScriptableObject：Assets/Showroom/Settings/StudioLook.asset。

1. 工程与 URP 设置：
   - Color Space 确认为 Linear。
   - 复制出两份 URP Asset：Showroom_High（桌面）和 Showroom_Low（移动），绑定到 Quality 的 High / Low 两档，默认使用 High。
     High：HDR 开，MSAA 4x，Render Scale 1，Shadow Distance 18，Cascade 1，主光阴影 2048，Soft Shadows 开。
     Low：HDR 开，MSAA 2x，Render Scale 1，Shadow Distance 14，主光阴影 1024。
   - 不能用脚本设置的项（部分 URP 字段是 internal），列进「需要你手动做」清单。
   - 主相机：在 UniversalAdditionalCameraData 里开启 renderPostProcessing；High 档 MSAA，Low 档 SMAA；Background Type = Solid Color，颜色 #0B0D10（之后按截图校准）。

2. 影棚布光：
   - 新建 Layer「StudioReflect」。
   - 车顶上方约 4.5m 处，放 3 条长条形柔光箱（Quad，长 6–7m、宽 0.25–0.4m，沿车身方向排列，间距约 1.2m）。材质用 URP/Unlit 或 Lit Emission，HDR 强度 6–10，关闭投影。
   - 车辆右后侧放 2 条竖向柔光箱（高约 2.5m），与小样右侧的竖条一致。
   - 柔光箱放在 StudioReflect 层：主相机 Culling Mask 不包含它（画面里看不到灯条），反射探针包含它（车漆上能映出灯条）。如果效果需要，可以在顶部保留一条直接可见的灯条，单独放在 Default 层，做成参数开关。
   - 主光：Directional Light，从左前上方照射（约 pitch 50°、yaw −30°），强度 1.2–1.6，颜色略冷（#F2F6FF），Soft Shadows。
   - 补光：Environment Lighting 用 Color 或 Gradient，深灰偏冷，强度低，保证车身暗部不发黑也不发灰。

3. 反射：
   - 在车辆中心、离地约 1m 处放一个 Reflection Probe：Type Baked，Resolution 256（Low 档 128），HDR 开，Box Projection 关，Culling Mask 包含 StudioReflect 和地面。用 Lightmapping.BakeReflectionProbe 烘焙，输出到 Assets/Showroom/Lighting/。
   - HDRI 可选：只有柔光箱的反射不够丰富时，才加一张 CC0 影棚 HDRI（Poly Haven studio 系列，≤ 1k，压缩），只作为环境反射来源，不作为相机背景。说明加入后构建体积增加了多少。

4. 车漆（核心）：
   - 新建 Shader Graph：Assets/Showroom/Shaders/CarPaint.shadergraph，URP Lit Target，开启 Clear Coat。暴露参数：BaseColor、Metallic、Smoothness、ClearCoatMask、ClearCoatSmoothness、FlakeStrength（金属颗粒，用平铺噪声法线，平铺很密，强度很小）、PearlShift（珠光，用菲涅尔让掠射角颜色向浅青或浅粉偏移）。
   - 先用 WebGL2 构建验证 Clear Coat 是否正常；不正常时退回 Universal Render Pipeline/Complex Lit（开启 _CLEARCOAT 关键字，设置 _ClearCoatMask、_ClearCoatSmoothness），再不行退回 Lit 并把 Smoothness 设为 0.9。汇报最终用了哪一种。
   - 新建 ScriptableObject PaintFinishTable（Assets/Showroom/Settings/PaintFinishTable.asset），三种漆面的初始值：
     metallic：Metallic 0.65，Smoothness 0.78，ClearCoat 1，ClearCoatSmoothness 0.92，Flake 0.35，Pearl 0
     pearlescent：Metallic 0.45，Smoothness 0.82，ClearCoat 1，ClearCoatSmoothness 0.94，Flake 0.15，Pearl 0.08
     gloss：Metallic 0.05，Smoothness 0.90，ClearCoat 1，ClearCoatSmoothness 0.96，Flake 0，Pearl 0
   - 车漆材质槽改用 CarPaint 材质，保留原 _BaseColor；原材质有贴图的要一并带过去。
   - EngineExplodedView 里 Shader.Find("Universal Render Pipeline/Lit") 的幽灵材质保持不变，并确认它在新光照下仍然清楚可见。

5. 地面与背景：
   - Floor / TurntableBase 用深色材质（接近 #101318），Smoothness 0.55–0.65，接收阴影。保留 TurntableShadow 接触阴影，边缘柔化，不透明度提高到能把车「压」在地面上。
   - 开启 Fog（Exponential，颜色与相机背景一致，密度调到大约 12–15m 外的地面融进背景），画面里不能出现硬地平线和地面边缘。
   - 不做平面实时反射。小样里地面上的车身倒影是 2D 技巧，Unity 里只保留柔光箱在地面上的模糊反光。
   - 去掉或调暗 ShowroomSkybox，使它不再影响画面背景。

6. 后处理（新建 Global Volume 和 Profile：Assets/Showroom/Settings/StudioVolume.asset）：
   - Tonemapping：ACES。同时用 Neutral 各截一张图给我选。
   - Bloom：Threshold 1.0，Intensity 0.2，Scatter 0.6，只让柔光箱和车灯微微发光；Low 档关闭（由阶段 5 的质量切换控制 bloom.active）。
   - Vignette：0.2，Smoothness 0.4。
   - Color Adjustments：Post Exposure 按截图微调，Contrast +5，Saturation 不动。

7. uGUI 热点和提示框改为新配色（DoorHotspots、EnginePartTooltip）：
   - 把现在的深海军蓝 (0.065, 0.14, 0.23) 和青色 (0.45, 0.83, 1) 系颜色统一替换：
     卡片底色 rgba(18,21,26,0.88)；顶部 1px 高光 rgba(255,255,255,0.18)；
     强调色 #9CC9F0（在 C# 里写作 new Color(0.612f, 0.788f, 0.941f)，这是 sRGB 值）；
     标题 #F2F4F7，标签 #9BA3AD，分隔线 rgba(255,255,255,0.08)。
   - 热点按钮：直径 36px 的圆，底色 rgba(18,21,26,0.6)，1px 描边 rgba(255,255,255,0.35)；激活态底色 #9CC9F0，图标改为深色。
   - 圆角用代码生成的 9-slice 圆角 Sprite（卡片 14px，按钮全圆）。
   - 字体：如果要换 MiSans，必须按 EnginePartTooltip / DoorHotspots 里实际用到的字做子集化（目标 < 1MB），否则保留现有字体。
   - 所有颜色集中到 StudioLook.asset 里的一个 UI 配色区，不要散落在各个脚本里。
```

* * *

## 阶段 5：相机、视口与协议扩展（Unity + 网页）

```text
阶段 5：改进相机手感，并新增几条协议命令。所有新增内容都是增量，旧命令和旧消息不变。

1. 能力声明：WebBridge 发送 ready 时，在 payload 里新增
   capabilities: ["viewPreset", "preferences", "viewportInsets", "appearance"]
   Web 侧（bridge.ts）只有看到对应能力才启用相关功能。旧构建没有这个字段时，Web 一切照旧，视角预设按钮隐藏。

2. 新增 v2 命令（WebBridge.HandleCommand 的 switch 里加分支，参数校验风格与现有命令一致，完成后照常回 commandCompleted）：
   - setViewPreset { preset: "front45" | "side" | "rear45" }
     相对车辆 turntableAngle 计算目标角度：front45 为 yaw 默认值（VehicleDefinition.cameraYaw），side 为 +55°，rear45 为 +145°；pitch 依次为 12° / 8° / 14°，具体值放进 StudioLook.asset。
     平滑过渡 0.8s，ease-in-out。
   - setPreferences { reducedMotion: bool, quality: "high" | "low", pixelRatio: number }
     reducedMotion = true 时：关闭自动环绕、入场推近和惯性，所有过渡改为直接跳到终点。
     quality：调用 QualitySettings.SetQualityLevel 切换 High / Low，同时控制 Bloom 开关和反射探针分辨率。
     pixelRatio：见第 4 条。
   - setViewportInsets { right: number, bottom: number, durationMs: number }（单位为 CSS px）
     网页抽屉开合时发送。Unity 用离轴投影（Camera.usePhysicalProperties + lensShift，或直接修改 projectionMatrix 的平移项，二选一，选更稳定的那种）把画面中心平移到可视区中央，过渡时长与网页一致（420ms）。
     不移动相机轨道。验证 DoorHotspots 的 WorldToScreenPoint 和点击射线在平移后仍然对得上。

3. OrbitCameraController 手感：
   - 拖拽、缩放、预设都只改目标值（targetYaw / targetPitch / targetDistance），实际值用 SmoothDamp 跟随（约 0.12s）。松手后保留角速度，按 4/s 指数衰减（惯性）。
   - 闲置 6s 后开始自动环绕，速度 4°/s，1.5s 内渐入。以下情况立刻停止并重新计时：按下鼠标或触摸、滚轮缩放、收到任何命令、车门或前盖处于打开状态、爆炸视图激活、reducedMotion。
   - 首次加载车辆时做入场推近：从 1.15 倍默认距离、yaw +8° 开始，1.2s ease-out 回到默认位置。切换车型继续用 VehicleManager 现有的平台滑动（0.92s），不要叠加推近。

4. 像素比例联动（runtime.ts + Unity）：
   - runtime.ts 的 renderPixelRatio 不再固定为 2，改为 min(devicePixelRatio, 2, sqrt(3.7e6 / (canvas 宽 × 高)))，Low 档再额外限制为 1.5。canvas 尺寸变化时，如果 Unity 2022.3 的 Module.devicePixelRatio 可以运行时修改就同步更新，否则以创建时的值为准，并在汇报里说明。
   - 计算出的 pixelRatio 通过 setPreferences 发给 Unity：
     · DoorHotspots 的 CanvasScaler.scaleFactor 改为这个值（目前写死为 2，像素比变化后热点会变大或变小）。
     · OrbitCameraController 的拖拽灵敏度除以这个值，保证不同屏幕上拖动同样距离转过同样角度。

5. 相机焦段：
   - FOV 从当前值改为约 32°（长焦感，车身变形小），默认机位为低角度前 45°，相机高约 1.1m。
   - 距离按 tan(旧FOV/2) / tan(新FOV/2) 等比放大：OrbitCameraController.MinDistance / MaxDistance、每台车 VehicleDefinition.cameraDistance、Web 的 CAMERA_DISTANCE_MIN / MAX 和默认距离必须一起改，保证 WebBridge 的距离范围校验、Web 滑条范围、初始值三者一致。
   - Dock 滑条继续显示真实米数。

6. 移动端：在 Web 侧给 canvas 加双指捏合缩放（pointer events，两个触点距离变化 → adjustCameraDistance），与现有滚轮逻辑共用节流。

7. Web 侧：
   - 抽屉开合时发 setViewportInsets；窄屏时发 bottom（底部抽屉露出高度加 Dock 高度），right 为 0。
   - 启动时根据 (pointer: coarse)、宽度 ≤ 860px 或 navigator.deviceMemory ≤ 4 选择 quality，并在 ready 后发一次 setPreferences；prefers-reduced-motion 变化时重新发送。
   - Dock 上新增 3 个视角预设按钮「前 45° / 侧面 / 尾部」，分段控件样式，只有收到 viewPreset 能力时才显示。
```

* * *

## 阶段 6：外观配置接入 Unity（补全预留接口）

```text
阶段 6：实现 Unity 侧的 VehicleConfigManager，打通「网页选择 → Unity 实时换装 → 回传确认」。

1. 材质槽映射：
   - 新建 ScriptableObject VehicleAppearanceProfile，每台车一份（Assets/Showroom/Settings/Appearance_car_001.asset / _car_002.asset），记录这台车的车漆、玻璃、轮毂、卡钳材质槽。每个槽用「Renderer 相对路径 + 材质槽下标」表示。
   - 写一个 Editor 工具「CarShowroom → 生成外观映射」，按阶段 0 探针得到的材质名规则自动填写，再由我在 Inspector 里核对。
   - VehicleCatalog / VehicleDefinition 增加对 profile 的引用。

2. 运行时材质实例：
   - VehicleManager.PreparePlatforms 为每台车实例化模型后，为每个用途各创建一份材质实例（new Material(原材质)），赋给该用途的所有槽。之后改颜色只改这一份，所有车漆槽同时变化。
   - 不要用 MaterialPropertyBlock，它会让这些 Renderer 失去 SRP Batcher 合批。
   - 销毁时释放这些材质实例。

3. VehicleConfigManager.cs：挂在场景里名为 VehicleConfigManager 的 GameObject 上（名字必须和 Web 侧 UNITY_CONFIG_OBJECT 一致），提供 public void ApplyAppearanceConfig(string json)。
   - 用 Newtonsoft.Json 解析（与 WebBridge 一致）。校验 version == 1、type == "APPLY_APPEARANCE"、vehicleId 存在、bodyColorHex 是合法的 #RRGGBB。不合法时回报错误，不改动当前外观。
   - 直接作用于 vehicleId 对应的平台实例（所有车的平台在 PreparePlatforms 时就已经创建），所以不在当前展示中的车也能提前应用。
   - bodyColorHex → 车漆 BaseColor。用 ColorUtility.TryParseHtmlString 解析，Linear 色彩空间下 Material.SetColor 会自动转换，不要自己再做 Gamma 换算。
   - paintFinishId → 从 PaintFinishTable 取 Metallic / Smoothness / ClearCoat / Flake / Pearl。
   - glassTintId → Unity 侧按 id 查表：factory 0.12、light-tint 0.35、dark-tint 0.7，不改消息结构。玻璃 BaseColor 的 alpha = 0.25 + t × 0.65，颜色向黑色插值 t × 0.85；系数放进 StudioLook.asset。
   - wheelStyleId：
     · 有第二套轮毂网格时：用预先实例化的两套 WheelCorner 子物体切换显示 / 隐藏，不要运行时重新实例化。
     · 没有时（阶段 0 的结论）：oem = 亮银（BaseColor #C9CED6，Metallic 0.9，Smoothness 0.75），sport = 枪灰（#4A5058，Metallic 0.85，Smoothness 0.6），只换轮毂材质。同时告诉我 Web 文案要改成「亮银轮毂 / 枪灰轮毂」，缩略图工具也按材质导出。
   - 颜色和数值参数在 0.3s 内插值过渡（Color 在线性空间 Lerp）；新配置在过渡中途到来时，从当前值继续过渡。reducedMotion 时直接设置。

4. 回传：通过 ShowroomNative.Send 发送 v2 信封消息（requestId 为空字符串）：
   - type "appearanceApplied"，payload { vehicleId, config }（config 为实际应用的值）。
   - type "appearanceError"，payload { vehicleId, code, message }，code 取 INVALID_MESSAGE / UNSUPPORTED_VERSION / VEHICLE_NOT_FOUND / APPLY_FAILED。

5. Web 侧：
   - bridge.ts 收到这两种消息后转交给 services/unity/UnityBridge.ts，UnityBridge 的状态里新增 appliedJson 和 lastError。
   - store/appearance.ts 的文案改为：
     未就绪「3D 画面准备好后自动应用」；已发送未确认时不显示文字，只在抽屉标题旁显示一个小的旋转指示；已确认不显示任何提示；失败时显示「应用失败 · 重试」，点击重新发送。
     替换现在的「配置已发送 · 待引擎确认」「3D 引擎已连接」两个标签。
   - 持久化：现在的 pendingConfig 只存在内存里。改为按 vehicleId 存进 localStorage（键名 showroom.appearance.v1.<vehicleId>，值里带 version 字段）。刷新页面后恢复，Unity 就绪后对每台车各发送一次。版本不符或数据非法时丢弃，回到默认值。
   - 「恢复默认」只重置当前车。
```

* * *

## 阶段 7：构建、体积与验收

```text
阶段 7：重新构建并整体验收。

1. 构建：
   - 把场景里 WebBridge 的 buildId 改为 showroom-a-017。
   - 依次执行 ShowroomWheels.PrepareAndBuild（如果轮毂拆分有变化）或 CarShowroom → 构建 WebGL（发布），产物写入 www/unity/，确认 build-manifest.json 已同步更新。
   - 确认 Brotli 压缩、服务器返回正确的 Content-Encoding，以及 data 分片流程仍然正常（托管平台单文件上限 10MiB）。
2. 体积：报告构建总大小相比 showroom-a-016 的变化，以及各新增资源（HDRI、字体、Shader 变体）的占用。如果 Tesla 车模（约 68 万三角面，未减面）是主要来源，给出减面或 LOD 方案和预计收益，等我确认后再执行。
3. 验收（逐条自测并附截图）：
   1. 1440px：车是画面绝对主角；菜单、Dock、抽屉浮在画面上不挡车身；抽屉开合时车平移到可视区中央；玻璃能看到车身和灯条被模糊和折射。
   2. 390px：没有横向滚动；配置器为底部抽屉，两档高度正常；展开时 Dock 隐藏。
   3. 车漆上能看到干净的长条影棚高光；三种漆面有可分辨的差异；地面没有硬边，画布边缘与页面背景看不出接缝（取色误差 ≤ 2/255）。
   4. 切换颜色、漆面、车窗、轮毂，3D 车实时变化并有 0.3s 过渡；Web 收到 appearanceApplied；刷新页面后配置恢复；两台车的配置互不干扰。
   5. 相机：拖拽有阻尼和惯性；闲置 6s 自动环绕，任何交互立即停止；视角预设平滑过渡；开门、爆炸视图时不自动环绕。
   6. 开启 prefers-reduced-motion 后，没有自动环绕、推近和弹簧动画；开启 prefers-reduced-transparency 后，玻璃变为实色。
   7. 正常模式下看不到任何开发、调试文案；?debug=1 时可以看到。
   8. 帧率：拖动视角时桌面端 60fps，中端手机不低于 30fps（附 Performance 截图）。
   9. 旧版构建（showroom-a-016）配合新网页仍能正常展示，只是没有新能力。
4. 最后给我一份「需要你手动做」的汇总清单，以及一份最终参数表（StudioLook / PaintFinishTable / glass.css 变量的取值），方便我后续微调。
```
````
