# 汽车展厅 R1 修复清单与 R2 驾驶舱第一视角提示词原稿

来源：Codex 会话 `01a1e996-6139-7633-86c6-01a0783f40bc`（R1 修复清单 + R2 驾驶舱第一视角）

````text
\# 展厅：修复清单（R1）＋ 驾驶舱第一视角（R2）\
\
先发 R1。R2 用到 R1 里的视角预设清空、视口偏移和热点开关，所以等 R1 验收完再发。\
\
\---\
\
\## R1 · 合并修复清单\
\
\`\`\`text\
展厅修复轮（R1）。只改下面列出的问题，其他不动。按 A→E 的顺序做，每组做完就停下汇报：改了哪些文件、怎么验证、附截图（1440×900 和 390×844 两档；Unity 改动附 WebGL 构建截图）。\
\
A. 布局与抽屉（网页）\
A1 抽屉滚动：配置抽屉的内部滚动区用细滚动条（scrollbar-width: thin; scrollbar-color: rgb(255 255 255 / .15) transparent;；WebKit 下 6px、圆角、没有箭头按钮），底部加 24px 渐隐遮罩，提示还能往下滚。1440×900 下不用滚动就能看到轮毂卡片，必要时把区块上下间距从 16px 压到 12px。\
A2 「半透明」按钮移进 Dock 右端，和视角预设用同一种分段样式。左上角只保留一组：站名、品牌、车名、副标题，站名和品牌间距 22px。窄屏顶部只剩车型胶囊和标题两层，间距 12px。\
A3 点击抽屉里的按钮时页面不能整体滚动。排查 focus 引起的 scrollIntoView（按钮获得焦点、程序化 focus 没加 preventScroll 等）并修复。\
A4 视角预设的选中状态：只在执行预设后、相机还停在该预设时高亮。拖拽、滚轮或捏合缩放、自动环绕开始、切换车型、重置视角时都清空。优先由 Unity 在相机离开预设位置时回传 viewPresetCleared（v2 信封，requestId 为空字符串）；成本太高就由 Web 在上述事件发生时自行清空。\
A5 Golf R 车型介绍：模型来源、FBX 原模、贴图、自建机舱这类开发说明移到 ?debug=1；正常模式只保留车型介绍和一行授权信息。\
\
B. 相机与构图（Unity）\
B1 默认构图：桌面默认机位下，车宽占左侧可视区宽度的 70–75%。做法是减小 VehicleDefinition.cameraDistance，或把 targetHeightOffset 下调约 0.15m，让车在画面里略偏下。Web 的默认距离、「重置视角」的目标值、滑条初始值同步更新，三处保持一致。\
B2 切换车型后：平台滑动结束后，用 0.8s 过渡到新车的默认机位（前 45°，取该车 VehicleDefinition 的 yaw / pitch / distance），然后再开始闲置计时。不要沿用上一辆车的角度，避免停在车尾正对车牌。\
\
C. 材质与资源（Unity）\
C1 Golf R 深色玻璃：核对 Appearance_car_002 里的玻璃槽。windows 和 D_glass 的所有 Renderer 槽（包括被 VehicleDoorRig 绑到车门上的玻璃子物体）都要登记并应用 tint。glass_light 是车灯玻璃，不要改。验收：dark-tint 下从侧面看，前排座椅只能隐约看到。顺便复查 Tesla 的 glass.0 / glass.1。\
C2 轮毂缩略图（两台车）：重新导出，用影棚灯光和中灰背景，亮银和枪灰的明度差要肉眼可辨。做不到就在缩略图下方加一个 12px 的材质色块区分。\
\
D. 移动端（≤ 860px）\
D1 底部抽屉展开时要保住车：\
&#x20;  \- 展开高度改为 min(58%, 520px)，上方至少留 260px。\
&#x20;  \- 展开时淡出左上角标题组（200ms），并隐藏 Unity 热点。新增命令 setHotspotsVisible { visible }，加进 ready 的 capabilities；隐藏期间热点不响应点击。\
&#x20;  \- setViewportInsets 增加 top 字段（车型胶囊的底边），bottom 用抽屉展开后的实际高度。Unity 在 top 到 bottom 之间的区域里居中显示车，并临时调整距离，让车宽占该区域宽度的 85%；收起后恢复原来的机位和距离。\
D2 Unity 热点的窄屏样式：pointer: coarse 或宽度 ≤ 860px 时只显示圆形图标，不显示文字。视觉尺寸 36px，可点区域 44px。CanvasScaler.scaleFactor 按 pixelRatio 和屏幕宽度一起计算，390px 宽时单个热点不超过车宽的 12%。\
D3 点击区域：所有可点元素 ≥ 44×44px（车型切换箭头、视角预设、分段按钮、恢复默认、抽屉开合按钮）。视觉尺寸可以不变，用 padding 或伪元素扩大点击区域。\
D4 字号：移动端最小 12px，删掉所有 11px。\
\
E. 验收\
E1 iPhone Safari 和 Android Chrome 真机各测一次：单指旋转、双指缩放、抽屉开合、换色。确认 Safari 上 backdrop-filter 降级为纯模糊效果，没有空白块。附截图。\
E2 回归：两台车的配置互不干扰，刷新后能恢复；快速连续点击切换车型不会卡死；?debug=1 下能看到开发信息；旧构建 showroom-a-016 配新网页不报错。\
E3 汇报末尾列出本轮新增或修改的协议字段（viewPresetCleared、setHotspotsVisible、setViewportInsets.top），并同步更新协议文档。\
\`\`\`\
\
\---\
\
\## R2 · 驾驶舱第一视角预览\
\
\`\`\`text\
新功能：驾驶舱第一视角预览（R2）。前提是修复轮 R1 已经完成。\
沿用之前的约定：\
\- 协议只做增量，并通过 ready.capabilities 声明能力，本功能的能力名为 "cockpit"。\
\- Unity 侧的配置尽量写成 CarShowroom 菜单下、可以用 batchmode 执行的 Editor 工具。\
\- 需要我手动做的步骤单独列清单。\
\- 每个阶段做完就停下汇报，并附截图。\
\
体验目标：用户点「进入驾驶舱」后，镜头从车外绕到主驾车门，车门打开，镜头移到驾驶员眼睛的位置，车门关上，进入可以环顾四周的第一视角。可以切换主驾 / 副驾 / 后排，能看到方向盘、中控屏、座椅、全景玻璃。在驾驶舱里切换车窗玻璃档位，能直接看到隐私玻璃的效果。随时可以一键回到车外。\
\
━━━━━━━━━━━━━━━━\
阶段 0：审查（不改代码）\
1\. 两台车的内饰完整度：列出内饰相关网格（座椅、方向盘、仪表台、中控屏、门板、顶棚、地毯、后排）的三角面数、材质和贴图分辨率。从主驾眼点向前、后、左、右、上、下各渲染一张截图，标出缺面、单面法线造成的透明洞、穿模、贴图过糊的地方。\
2\. 判断左舵还是右舵：用方向盘网格包围盒的中心，确定主驾在车辆局部坐标的哪一侧。\
3\. 确认 Golf 的 Display_1 / Display_2 和 Tesla 的中控屏材质是否带自发光贴图。\
4\. 列出需要补面或改成 Render Face = Both 的内饰材质，以及每项的性能代价。\
把结论给我，确认后再继续。\
如果某台车的内饰缺失严重、无法展示，说明情况，并且不为这台车显示「进入驾驶舱」按钮（通过 ready 里新增的 cockpitVehicleIds 声明）。不要伪造内饰。\
\
━━━━━━━━━━━━━━━━\
阶段 1：驾驶舱视点数据与标定工具（Unity）\
1\. 每台车一份 ScriptableObject CockpitProfile（由 VehicleDefinition 引用），内容：\
&#x20;  \- seats：driver / passenger / rear 三个座位，每个包含 eyeLocalPosition、defaultYaw、defaultPitch、yawLimit、pitchLimit。初始限位：主驾和副驾 yaw ±110°、pitch −35°～+25°；后排 yaw ±150°。\
&#x20;  \- fov：默认 62°，可调范围 50°～75°；nearClip 0.03m。\
&#x20;  \- entryPath：每个座位一条入舱路径，包括车外起点和 2–3 个途经点（车门外 → 车门开口 → 眼点），用车辆局部坐标表示；再记录这条路径对应的车门 ID（FL / FR / RL / RR，按阶段 0 判断的左右舵填写）。\
2\. Editor 工具「CarShowroom → 标定驾驶舱视点」：\
&#x20;  \- 根据方向盘和座椅的包围盒自动给出初始眼点：方向盘中心后方约 0.45m、上方约 0.25m，高度对齐头枕前缘。结果写入 profile。\
&#x20;  \- 在 Scene 视图里用 Gizmos 画出眼点小球、视锥、限位扇形和入舱路径曲线，并且可以拖拽调整。\
&#x20;  \- 提供「预览」按钮，让 Game 视图直接切到该座位的视角，方便我微调。\
&#x20;  \- 检查眼点 0.12m 半径内是否与网格相交（头枕、顶棚），相交就给出警告。\
\
━━━━━━━━━━━━━━━━\
阶段 2：相机模式与转场（Unity）\
1\. 新建 CockpitCameraController，和 OrbitCameraController 并列，由一个 CameraModeManager 负责切换，同一时间只启用一个。\
&#x20;  \- 拖拽环顾：拖拽只改 yaw / pitch 的目标值，实际值用 SmoothDamp（约 0.1s）跟随，松手后保留惯性。按座位限位做软边界：接近边界时阻尼变大，不要硬停。灵敏度按 pixelRatio 归一化（与 R1 一致）。\
&#x20;  \- 滚轮或捏合用来调 FOV（50°～75°），相机位置不动。\
&#x20;  \- 支持外部输入的 setLookOffset（陀螺仪，见阶段 4），叠加在拖拽结果上。\
&#x20;  \- 进入驾驶舱时把 nearClipPlane 设为 0.03、FOV 切到驾驶舱的值；退出时恢复车外的值。\
2\. 转场 enterCockpit，总时长约 1.8s，中途可以被打断：\
&#x20;  ① 0.5s：车外机位沿当前轨道转到入舱路径的起点。如果当前在车的另一侧，走较短的方向。\
&#x20;  ② 打开对应车门，复用 VehicleDoorRig 的 Toggle 和现有的开门动画。\
&#x20;  ③ 0.8s：沿 entryPath 的 Catmull-Rom 曲线移动到眼点。朝向从「看着车门」平滑转到该座位的 defaultYaw / defaultPitch，FOV 同步过渡。\
&#x20;  ④ 关上车门。\
&#x20;  \- 副驾和后排走对应一侧的车门。后排如果没有后门动画，就让第 ③ 步的曲线直接穿过车窗位置，并配合 0.25s 黑场淡出淡入来遮掩。\
&#x20;  \- 进入前自动关闭所有已打开的门和盖，退出爆炸视图，停止自动环绕。\
&#x20;  \- exitCockpit 按相反顺序播放：开门 → 移出 → 关门 → 回到进入前的车外机位。\
&#x20;  \- setCockpitSeat：座位之间切换用 0.25s 黑场淡出 → 换位 → 淡入，不要直线移动（会穿模）。\
&#x20;  \- reducedMotion 时：所有转场都改为 0.2s 黑场淡出淡入，直接切换。\
&#x20;  \- 黑场由 Web 层实现：在 canvas 上方加一层 #000 遮罩，用 opacity 过渡。Unity 在需要的时刻发送 cockpitFade { to: 0 | 1, durationMs }，由 Web 执行。这样不需要在 Unity 里另做 UI。\
3\. 驾驶舱模式下：\
&#x20;  \- 隐藏车外的 DoorHotspots 热点，关闭自动环绕。\
&#x20;  \- 收到 setViewPreset、setCameraDistance 时返回 error，code 为 INVALID_STATE（Web 在这个模式下本来就不会发）。\
&#x20;  \- setViewportInsets 继续生效，抽屉打开时画面中心照常平移。\
\
━━━━━━━━━━━━━━━━\
阶段 3：车内光照与画面（Unity）\
1\. 车内补光：在每辆车的车辆节点下挂一组 CockpitLights，默认禁用，进入驾驶舱时用 0.5s 渐亮。\
&#x20;  \- 一盏顶部柔光（Point 或 Spot，不投影，约 4500K 暖白，强度按截图调），照亮座椅和中控台。\
&#x20;  \- 保留主方向光的阴影，让窗框的影子落进车内。进入驾驶舱时把 Shadow Distance 临时降到 8m 以提高阴影精度，退出时恢复。\
2\. 车内反射：在车辆节点下放一个 Reflection Probe，设置为 Realtime、Refresh Mode = Via Scripting、Resolution 128，开启 Box Projection，盒子贴合车厢。进入驾驶舱时调用一次 RenderProbe()，退出时禁用这个探针，让车外画面回到影棚探针。\
&#x20;  如果 WebGL 下实时探针有问题：车辆在驾驶舱模式下总是位于展台中心，可以写一个 Editor 工具，把每辆车放到展台中心各烘焙一张 cubemap，运行时按车型切换。\
3\. 曝光：新建第二个 Volume「CockpitVolume」，设置 Post Exposure +0.6～+1.0、Vignette 0.25，Bloom 保持不变。进出驾驶舱时用 weight 在 0.5s 内渐变。\
4\. 屏幕：把中控屏和仪表材质的自发光提高到看得清的亮度（HDR 强度按截图调）。\
&#x20;  可选加分项：用一张 RenderTexture 加一个 World Space Canvas，在中控屏上显示「车名 · 当前车漆颜色 · 玻璃档位」，并随外观配置更新。如果实现成本超过半天就跳过，并在汇报里说明。\
5\. 内饰缺面修补：按阶段 0 的清单，少量单面材质改为 Render Face = Both（URP Lit 的 \_Cull = 0）。大面积缺失的部位用简单的深色内衬网格挡住，不要重建内饰。\
6\. 车窗：从车内往外看时要能看到影棚环境（地面、远处背景）；车窗 tint 档位在车内要有明显效果（dark-tint 下窗外明显变暗）。确认玻璃材质从内侧也会渲染（Render Face Both 或双面网格）。\
\
━━━━━━━━━━━━━━━━\
阶段 4：网页层交互\
1\. 能力检测：只有 ready.capabilities 包含 "cockpit"，并且当前车型在 cockpitVehicleIds 里时，Dock 才显示「进入驾驶舱」按钮（方向盘图标加文字）。\
2\. 驾驶舱模式下 Dock 变为三部分：「退出」（返回图标）、座位分段控件「主驾 / 副驾 / 后排」、「视野」滑条（50°～75°，显示度数）。车外用的距离滑条、视角预设、半透明按钮全部隐藏，切换时用 200ms 交叉淡入淡出。\
3\. 标题组：车名下方的副标题改为「驾驶舱 · 主驾」，跟着座位变化。\
4\. 首次进入时，在画面中央用玻璃胶囊显示一行提示「拖动环顾四周」（12–14px），2.5s 后淡出。同一次会话只显示一次。\
5\. 键盘：App.vue 的 keepKeyboardInPage 会拦住键盘事件，Unity 收不到，所以键盘交互全部在 Web 侧处理，只在焦点位于展台区域时生效：\
&#x20;  \- Esc：发送 exitCockpit。\
&#x20;  \- 方向键：发送 setLookDelta { dYaw, dPitch }，按住时每帧 2°，用 rAF 节流。\
&#x20;  \- 1 / 2 / 3：切换座位。\
6\. 移动端：\
&#x20;  \- 驾驶舱模式下，捏合改为调 FOV。\
&#x20;  \- 陀螺仪：Dock 加一个「体感」开关，只在支持 DeviceOrientationEvent 的设备上显示；iOS 需要在用户点击时调用 DeviceOrientationEvent.requestPermission()。开启后以开启那一刻为零点，把 alpha / beta 的变化换算成 yaw / pitch 偏移，按 30Hz 节流发送 setLookOffset。横竖屏切换时重置零点，退出驾驶舱时自动关闭。\
&#x20;  \- 驾驶舱模式下底部抽屉照常可用，可以边看内饰边换车窗玻璃。\
7\. 车型切换：在驾驶舱模式下点另一辆车时，先发 exitCockpit（animate: false，走黑场），再走现有的 loadVehicle 滑动切换。切换后不自动进入新车的驾驶舱。\
8\. 状态：bridge 的 snapshot 增加 cameraMode（'orbit' | 'cockpit'）、seat、fov 三个字段，所有 UI 只根据 snapshot 渲染。\
\
━━━━━━━━━━━━━━━━\
阶段 5：协议汇总（全部是 v2 增量，Unity 在 ready.capabilities 里声明 "cockpit"）\
Web → Unity：\
\- enterCockpit { seat: "driver" | "passenger" | "rear", animate: bool }\
\- exitCockpit { animate: bool }\
\- setCockpitSeat { seat }\
\- setFieldOfView { fov: number }：范围 50～75，超出返回 INVALID_ARGUMENT\
\- setLookDelta { dYaw: number, dPitch: number }：单位为度\
\- setLookOffset { yaw: number, pitch: number }：单位为度，陀螺仪给的绝对偏移；(0, 0) 表示清除\
Unity → Web：\
\- ready.payload 新增 cockpitVehicleIds: string[]\
\- commandCompleted.payload 新增 cameraMode、seat、fov\
\- cockpitFade { to: 0 | 1, durationMs }\
转场中途被打断时（用户在转场过程中点退出或切换车型）要能正确收尾：车门最终关闭，相机落在确定的状态，并回 commandCompleted，或回 error（code 为 TRANSITION_CANCELLED）。\
\
━━━━━━━━━━━━━━━━\
验收\
1\. 阶段 0 判定可展示的车都能进出驾驶舱，转场流畅、没有穿模，车门开关和转场同步。\
2\. 主驾视角能完整看到方向盘、仪表或中控屏，以及前挡风玻璃外的影棚；环顾到限位时有柔和的阻尼。\
3\. 在驾驶舱里切换车窗玻璃三档，窗外明暗变化明显；切换车漆颜色时，能从后视镜或引擎盖看到变化。\
4\. Esc、方向键、1 / 2 / 3 都生效；移动端捏合能调视野，体感开关可用，iOS 授权流程正常。\
5\. 车内画面不发黑也不过曝；退出后车外画面和进入前完全一致（曝光、阴影距离、FOV、近裁剪面都已恢复）。\
6\. reducedMotion 下所有转场都是黑场切换；旧构建没有 "cockpit" 能力时不显示按钮。\
7\. 帧率：驾驶舱模式下桌面端 60fps，中端手机不低于 30fps，附 Performance 截图。\
8\. 汇报附上：每台车主驾 / 副驾 / 后排各一张截图、入舱转场的 6 帧连拍截图、「需要你手动做」清单、CockpitProfile 的最终参数表。\
\`\`\`\
完成R1R2两项任务,全部做完我再测试验收,先把活干了
````
