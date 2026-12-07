# 液态玻璃：控制层材质与逐级增强

需要浮动导航、工具栏、操作按钮或弹出菜单的玻璃材质时读取本参考。先落实内容、字体、对齐与状态，再确定材质的用途和档位。

## 1. 使用门槛

液态玻璃的辨识来自四种关系：边缘透镜式折射、响应交互的高光、根据背景选择的着色，以及控件选择或展开时的连续形变。毛玻璃与白边可以构成基础层，进一步的光学与动态效果按目标设备增强。

- 用在浮于内容上方的导航与控制层，让正文、媒体和数据继续承担主体。表格、长文、健康指标等内容区使用稳定表面；可以将其上方的浮动工具栏做成玻璃。
- 每视口 1–3 个材质面是起点，优先把多个操作组织在一个共享表面内。去掉材质后，靠位置、分组、边线和状态仍能解释层级。
- 背景有图像、色块或滚动内容时，透光才有意义。纯色背景可采用轻着色、细线和阴影表达浮层，无需制造额外装饰来证明折射。
- 正文与图标保持清晰，折射只作用于背景。先检查最复杂、最亮和最暗的背景，再决定透明程度。

## 2. 硬规则

- 基础声明只写 `blur() saturate()`，同时提供 `-webkit-backdrop-filter` 前缀：

  ```css
  /* 正确：基础滤镜单独一条声明 */
  .glass { backdrop-filter: blur(16px) saturate(1.2); -webkit-backdrop-filter: blur(16px) saturate(1.2); }
  ```

- `url(#lens)` 绝不能和基础滤镜写进同一条唯一的声明。不支持 `url()` 的引擎（Safari、Firefox）在解析到不认识的函数时会让**整条 `backdrop-filter` 声明失效**，不是只忽略 `url()` 部分；连 `blur()`、`saturate()` 都会一起失效，玻璃退化成完全透明或完全不生效。

  ```css
  /* 错误：url() 和基础滤镜写在同一条声明，Safari/Firefox 整条失效 */
  .glass { backdrop-filter: url(#lens) blur(16px) saturate(1.2); }

  /* 正确：先用基础滤镜声明兜底，确认引擎支持 url() 后由 JS 再叠加一条独立声明/类名 */
  .glass { backdrop-filter: blur(16px) saturate(1.2); -webkit-backdrop-filter: blur(16px) saturate(1.2); }
  .glass[data-lens-supported="true"] { backdrop-filter: url(#lens) blur(16px) saturate(1.2); }
  ```

  检测通过后再由 JS 加上 `data-lens-supported` 之类的标记切换到带 `url()` 的声明；检测失败或不确定时，保留只有 `blur() saturate()` 的声明，不要让它和 `url()` 共享同一条规则。

## 3. 四档增强

| 档位 | 实现 | 使用判断 |
| --- | --- | --- |
| L0 清楚的基础层 | 实色或高不透明着色、边线、轻阴影 | 默认回退；减少透明度、提高对比度时采用 |
| L1 柔和玻璃 | `backdrop-filter: blur() saturate()`、着色、内侧高光、渐变描边 | 目标现代浏览器的基础方案；保留旧版的 L0，按目标 Safari 版本提供前缀 |
| L2 边缘透镜 | 按实际形状生成位移图，用 SVG filter 处理背景 | 在目标引擎确认真实渲染后启用，未确认的平台保持 L1 |
| L3 GPU 展示 | WebGL/WebGPU 对背景纹理进行采样 | 固定/吸顶、少量且有展示价值的对象；先核对动态内容捕获与纹理更新成本 |

所有档位共享同一组按钮、焦点和选择数据。切换材质不改变功能。L2 的 URL filter 语法通过不等于光学效果通过；比较同一高对比背景上的 L1/L2 截图，检查边缘确实弯折、中心保持稳定。Chromium 是此实现路线的主要增强目标；Safari/Firefox 先交付完整 L1。

## 4. 按背景分档的可调参数与结构起点

参数必须按背景区分，不能套用同一组起点。纯色或浅色 UI 底不满足"透光"前提，直接用 L0：

| 背景 | 着色 | 模糊 | 饱和度 | 备注 |
| --- | --- | --- | --- | --- |
| 纯色或浅色 UI 底 | 不用玻璃，用 L0 | — | — | 背后没有内容可透，玻璃只会做成"白卡片" |
| 滚动正文、列表 | 浅色 alpha .72–.86 | 12–16px | 1.1–1.3 | 可读性优先 |
| 照片、视频 | alpha .45–.6 | 10–14px | 1.3–1.5 | 最亮和最暗画面分别检查一次 |
| 3D 或 WebGL 深色舞台 | 深色 alpha .3–.45 | 8–12px | 1.4–1.7 | 展厅项目在 Chromium 上验证过（.35 / 10 / 1.6） |

复杂（杂乱/高对比）背景在同一档内优先增加着色而不是加大模糊。统一光源从左上方进入，高光内收，边缘略有变化，阴影仅用于说明浮起高度。

### 反例：曾经用过、现在列为禁止的做法

- **整块面板按压膨胀**：点击后面板整体放大再缩回，和内容的按压反馈冲突，容易让用户以为点到了别的对象。改为只对被点击的控件本身做按压反馈。
- **拖拽拉伸面板**：靠拖拽边缘拉伸面板模拟"液态"弹性，拉伸期间内容跟着变形，文字和图标被压扁。改为固定面板尺寸，用内容滚动或分页代替拉伸。
- **相邻面板之间的融合颈**：两个独立面板靠近时在中间生成一段融合的过渡形状（gooey 融合用在装饰图形上可以，但不能用在两块承载文字/控件的功能面板之间）。改为两块面板保持独立边界，用间距或对齐表达关系。
- **选中指示器也加 backdrop-filter**：选中态指示器是"玻璃水滴"（无 backdrop 的渐变底色 + 内高光），不是又一块叠加 backdrop-filter 的玻璃；给选中指示器加 backdrop 会在快速切换时产生多层叠加滤镜，拖慢合成。

以上禁用项已同步收口到 [AI 生成感负面清单](anti-slop-checklist.md)，验收时统一过检。

外层圆角与内侧选中面保持同心关系：内圆角约为外圆角减去内边距，并按控件高度调整。胶囊导航可用大圆角，小工具栏按其形状建立边缘位移图；尺寸改变后重建，不能把一张位移图任意拉伸到所有容器。

下面是 L0/L1 的结构示意，选择数据属性由组件状态决定。实际项目用已有 token 替换数值，装饰层与内容分开。

```css
.glass-control {
  --glass-fill: rgb(248 250 253 / .86);
  --glass-ink: #172434;
  position: relative;
  isolation: isolate;
  border-radius: 28px;
  color: var(--glass-ink);
  background: #f8fafd;
  border: 1px solid #b8c4d0;
  box-shadow: 0 8px 24px rgb(16 28 42 / .12);
}
.glass-control[data-tone="dark"] {
  --glass-fill: rgb(20 29 42 / .86);
  --glass-ink: #f6f8fc;
  background: #141d2a;
}
@supports ((backdrop-filter: blur(1px)) or
           (-webkit-backdrop-filter: blur(1px))) {
  .glass-control[data-level="1"],
  .glass-control[data-level="2"] {
    background: var(--glass-fill);
    -webkit-backdrop-filter: blur(16px) saturate(1.2);
    backdrop-filter: blur(16px) saturate(1.2);
    box-shadow: inset 0 1px 0 rgb(255 255 255 / .55),
                0 8px 24px rgb(16 28 42 / .12);
  }
}
.glass-decoration { pointer-events: none; }
.glass-content { position: relative; z-index: 1; }
.glass-control :focus-visible {
  outline: 3px solid currentColor;
  outline-offset: 3px;
}
```

此示意保留普通边框作为回退。需要渐变描边时，用独立装饰伪元素与 mask 挖空中央，确认其不会填满内容区、拦截指针或覆盖焦点。对比不够时先提高着色或切 L0，而非给文字加巨大阴影。

着色按已知内容区域选择，不能仅因页面为暗色主题就推断控件背后一定暗。动态照片、视频或自由滚动时使用保守方案，或提供显式实色显示；不为背景自适应每帧截取整页像素。

## 5. 折射、层级与性能

- 位移图以当前圆角矩形/胶囊的距离场和边缘法线为依据：中心 RG 接近中性编码，弯折主要集中在边缘。`feTurbulence` 产生随机起伏，可用于水波；要表达透镜轮廓，应使用与形状相关的场。
- 滤镜层处理背景，内容层保持清晰。为每个实例创建唯一 SVG ID，检查 `filterUnits`、输入 result 名称、区域裁切与尺寸；缩放后复核位移幅度。
- `CSS.supports`、`@supports` 和计算样式都无法证明 URL filter 被正确合成。增强开关需要结合目标浏览器实测，不能只看返回 true 或浏览器名称。
- 模糊半径在交互期间固定。按压、形变使用小范围位移与缩放；背景重采样和大面积滤镜本身仍有成本。
- 多个大面积玻璃或嵌套 backdrop 会改变采样与合成边界。先使用单个共享控制面；祖先的透明度、滤镜、遮罩与隔离策略可能改变 backdrop root，按实际层级检查。
- 只在尺寸改变时重建位移纹理。高光按帧合并更新，离屏停止装饰循环，销毁时移除监听器、观察器、滤镜节点和临时 URL。
- L3 的 Canvas/GPU 不自动获得实时 DOM。基于快照的方案需考虑文字、字体、视频、滚动与交互变化何时刷新，以及跨域图片、纹理尺寸与上下文丢失。把采样范围限制在必要区域。

## 6. 交互与连续形变

按压可从视觉层缩放 .98、100–160ms 回弹开始；命中区域保持稳定。选中面可在 200–320ms 内移动、短暂横向拉伸、再回到目标形状；文字与图标独立，不跟着拉伸。选择状态立即提交，动效从当前画面接续，快速操作不排队。

实现方式按项目取舍：

- **FLIP/共享指示面**：适合同一导航或工具栏内的位置与尺寸变化。先测量旧、新边界，读写分批；中断旧动画时保留当前视觉位置，再向新目标过渡。
- **View Transitions**：适合项目已有的视图切换体系，维护唯一名称与焦点路径；不支持时直接更新同一功能状态。
- **SVG gooey**：可以表现靠近/融合，但会产生额外滤镜开销与外沿扩张。只作用于装饰图形，避免把文字、焦点或点击区域一起滤掉。

高光跟随只在 `(hover: hover) and (pointer: fine)` 且允许动态效果时开启；监听偏好变化并停止更新。触控通过明确的按压/选中状态反馈，键盘通过可见焦点和同一操作路径反馈。选中同时有文字、图形或位置线索。

## 7. 降级与用户偏好

在支持增强的规则之后声明回退，保证选择器优先级足够。L0 同时清除两种 backdrop 属性、装饰高光与折射层。`forced-colors` 使用 `Canvas`、`CanvasText`、`ButtonFace`、`Highlight` 等系统颜色，保留真实边框与焦点，让系统继续接管颜色。

| 条件 | 行为 |
| --- | --- |
| 减少透明度 | `prefers-reduced-transparency: reduce` 时改 L0；提供显式“实色显示”补足不支持该查询的平台 |
| 提高对比度 | `prefers-contrast: more` 改实色底、明确边线与选中，不仅把文字加粗 |
| 强制颜色 | `forced-colors: active` 清滤镜/装饰，使用系统色；不要无故设置 `forced-color-adjust: none` |
| 减少动态效果 | `prefers-reduced-motion: reduce` 取消空间形变、高光跟随、装饰循环，立即呈现最终状态；材质是否透明另行决定 |

当前兼容数据中，减少透明度查询在 Chromium 已支持，Firefox 条目带实验偏好，Safari 尚未支持；Safari 的 forced-colors 通常只匹配 none。媒体查询模拟命中、桌面引擎测试与真机系统设置联动分别记录。无查询支持不代表用户没有相关需求。

## 8. 选型与验收

L1 几行 CSS 通常足够，优先沿用项目组件。需要折射或 GPU 时再评估：

| 候选 | 适配与成本 | 采用条件 |
| --- | --- | --- |
| rdev/liquid-glass-react | MIT，React ≥18；1.1.1 发布包解包约 180KB，README 说明 Safari/Firefox 位移受限；支持 children，SSR 需核对 navigator 的客户端边界 | React 项目评估交互、样式依赖及回退后采用 |
| shuding/liquid-glass | MIT，原生 JS 研究演示，单文件约 9.4KB 源码；需要补充组件生命周期、可访问输入与 L1 回退 | 适合研究 L2 位移，不直接把控制台拖动透镜当生产组件 |
| naughtyduk/liquidGL | 代码目录 MIT，assets 排除；WebGPU/WebGL/CSS 回退，动态元素需注册；3.0.0 主脚本 gzip 约 61KB，不含项目集成成本 | 明确需要 GPU 的有限展示元素，先检查快照更新、内存和目标设备 |

以上为研究时的体积口径，实际 bundle 另测。维护记录、源码依据和其他候选见末尾链接。`data/galaxy-picks.json` 中的 `glassmorphism` 条目仅作 L1 CSS 写法参考，仍须通过下方对比度门禁与 L0 回退检查。

验收至少覆盖：

1. **可复用对比度与降级门禁（先跑脚本再人工复核）**：
   - Token 预检（按背景包络算最差对比度并自动反推最小安全 alpha）：
     `node <skill-root>/scripts/check-glass-contrast.mjs --fill "rgb(20 29 42 / .35)" --ink "#f6f8fc" --blur 10 --saturate 1.6 --tier dark-3d-stage`
   - CSS 声明与降级门禁（拦截 `url(#lens)` 与 `blur()` 混写、缺失 `-webkit-` 前缀或缺失降级媒体查询）：
     `node <skill-root>/scripts/check-glass-contrast.mjs --css <src-dir>`
   - 实页像素采样门禁（隐藏前景文字后纯 Node 解码截图计算 WCAG 相对亮度比，不依赖 Python/Pillow）：
     `node <skill-root>/scripts/check-glass-contrast.mjs --url http://localhost:3000 --selector ".glass button" --project . --viewports 1440x900,390x844`
2. 白、黑、杂乱照片、高对比条纹、正文从背后滚动五类背景，在实际最差位置查看文字、图标、边缘和焦点。
3. 1440×900 与 390×844；Chromium、WebKit、Firefox 分别记录版本、档位及错误。WebKit 不等于真机 iOS Safari。
4. 对比度采用同一状态隐藏前景文字后的截图采样背景，结合文字颜色计算相对亮度比；普通文字目标 ≥4.5:1。报告最差背景、位置与采样范围，变化中的背景也需复查。
5. 形变起点、中间、终点，以及连续快速切换；文字不糊、焦点不丢、按钮不发生误触。
6. 系统偏好模拟与显式实色选项；旧版/滤镜失败仍能操作。逐张打开代表截图，记录问题和修正。

## 9. 路由自检

| 请求 | 处理 |
| --- | --- |
| 给后台表格加液态玻璃 | 保持数据表清晰，将材质用于合适的浮动工具栏或操作层 |
| 用户主要用 iPhone | 先完善 L1 与实色入口，再验证目标 Safari；折射按实测增强 |
| 做 iOS 风格官网 | 在导航/控制层使用材质，内容区用题材、排版与产品素材建立识别 |
| 只调按钮间距 | 保持局部范围，不增加材质或动效 |

## 来源与验证边界

2026-11-16 研究。设计原则参考 [Apple Materials](https://developer.apple.com/design/human-interface-guidelines/materials.md) 与 [Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/)；网页实现参考 [MDN backdrop-filter](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter)、[媒体查询兼容数据](https://github.com/mdn/browser-compat-data/blob/main/css/at-rules/media.json) 和 [kube 原理文章](https://kube.io/blog/liquid-glass-css-svg/)。这里的四档模型与参数是网页适配方法，不是 Apple 原生实现或官方 token。

已核查 [rdev](https://github.com/rdev/liquid-glass-react)、[shuding](https://github.com/shuding/liquid-glass)、[liquidGL](https://github.com/naughtyduk/liquidGL) 的 README、许可及实现；HEAD 日期分别为 2025-06-13、2026-03-26、2026-10-01（UTC）。另查 [dpawlikowski](https://github.com/dpawlikowski/liquid-glass)，其噪声/复制背景路线不作为本能力的透镜基线。库的维护、依赖、体积与目标版本在具体项目中重新核对。

本参考不附第三方源码或官方截图。组合包的独立实验目录提供可查看的演示与实际验证报告；浏览器差异、对比度及未完成的真机验证以报告为准。将能力用于目标项目后，仍需在该项目运行相关检查。
