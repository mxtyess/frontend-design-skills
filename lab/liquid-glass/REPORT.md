# 液态玻璃合并版：验证报告

2026-11-16。已合入 V2 的 frontend-design-craft；72 个风格方向与项目参考保留。技能目录仅新增液态玻璃参考，并在 SKILL.md 增加触发词和读取入口。

## 演示与复现

打开 [demo/index.html](demo/index.html) 比较 L0 实色、L1 毛玻璃、L2 SVG 边缘透镜，操作底部导航与浮动工具栏。默认 L1；L2 是显式实验入口，不作为自动兼容性检测。

脚本使用已有 Node.js 和 Playwright：`node verify.cjs <安装了Playwright的项目目录>`。Chromium 使用本机 Chrome，Firefox/WebKit 使用 Playwright 对应浏览器；脚本重建截图与采样数据。`python contrast.py` 依赖 Pillow，重新计算对比度。

## 实际结果

| 项目 | 结果 |
| --- | --- |
| Chromium | Chrome 157.0.8103.78，1440×900 与 390×844；三档可操作，无记录到的页面脚本错误或横向溢出 |
| Firefox / WebKit | 缺少可执行文件，下载未完成，未验证 |
| 真机 iOS Safari | 未验证；不能用桌面引擎或偏好模拟替代 |
| 操作 | 选择、重置、快速连续选择、明暗切换、实色显示、工具栏键盘激活已运行 |
| 背景 | 白、黑、条纹、滚动正文、彩色构图；未包含杂乱照片 |
| 偏好 | Chromium 减少动态效果、提高对比度、强制颜色模拟命中；CDP 减少透明度命中。减少动态效果时没有运行中的选择动画；后三种实色模式滤镜为 none |
| L2 外观 | 打开条纹截图观察到边缘弯折；纯色背景不用于证明折射 |

## 对比度

对每个按钮内缩 10px 的区域采样：同一状态将文字设为透明，保留材质与选中面，读取背景像素；使用原计算样式中的实色前景，按 WCAG 相对亮度比计算区域最小值。边界与采样文件见 verification.json，逐项结果见 [contrast.json](contrast.json)。

36 组静态样本覆盖两种视口、三档、五类背景的浅色组合，以及三档深色着色的正文背景。全局最小值 **7.660:1**；分档最低 L0 **8.332:1**、L1 **7.660:1**、L2 **7.660:1**，本次样本均高于 4.5:1。

未覆盖任意照片/视频、其他字体和参数及动画全过程；强制颜色采用系统色另行视觉检查，不混入固定 RGB 采样数值。

## 观察与修正

已逐张打开 screenshots 中 12 张代表图：两视口的 L0 黑背景、L1 彩色背景、L2 条纹背景，以及手机动画 0/140/280ms、减少动态效果、提高对比度、强制颜色模式。

- 强制颜色模式最初仅隐藏滤镜层，补充清理两个 backdrop 属性，复查为 none。
- 选中项系统色被按钮默认映射后文字不清，局部保留成对的系统 Highlight/HighlightText；重新打开截图确认文字可读，其余元素继续由系统接管。
- 正文最初不足以滚动，增加压力文本并验证 scrollTop 实际变化。
- 动画三帧显示选中面从旧位置到新位置，文字保持稳定，选择数据即时更新。

入口：[手机 L1](screenshots/chromium-390-L1-color.png)、[桌面 L2](screenshots/chromium-1440-L2-stripes.png)、[强制颜色](screenshots/chromium-forced.png)。

## 来源与未验证项

控制布局与状态逻辑为本次编写。edge-map.js 的形状距离/位移编码思路改编自 [shuding/liquid-glass](https://github.com/shuding/liquid-glass)，保留 [MIT 许可证](demo/LICENSE-shuding)。改为胶囊边缘场和单控件滤镜，移除原拖动层与全局鼠标处理。第三方代码仅在独立实验目录，未写入技能目录。

未采用 liquidGL 的演示资产；未打包 Apple 截图、字体、node_modules 或浏览器。尚未验证 Firefox、WebKit、真机 Safari、照片/视频、GPU L3、真实设备性能、系统偏好的真实联动和完整动态对比度。实际项目按目标环境继续验收。
