# 组件级实现参考（Component Recipes）

填补"构图与 token 已定、但缺少可复用组件实现起点"的空白。先检查项目是否已有组件库；**React + Tailwind 项目优先按选型表复用 shadcn/ui（Radix / Base UI）**，**服务端模板（Django/Jinja/Rails）或零依赖项目直接用下方原生 HTML + CSS 配方**。所有配方只读项目 token，不写死颜色，且避开 [AI 生成感负面清单](anti-slop-checklist.md)。

## 1. React / Tailwind 选型清单（shadcn/ui 优先）

不要从零手写无障碍焦点陷阱、键盘导航或弹层定位；按场景选用成熟原语，再用项目 token 覆盖样式：

| 组件场景 | 推荐原语（shadcn/ui） | 必须核对的落地细节 |
| --- | --- | --- |
| 操作按钮 | `Button`（`default` / `secondary` / `ghost` / `destructive`） | 最小触控高度 `40–44px`；单区最多一个主按钮；不加默认渐变或统一尾箭头 |
| 表单输入与搜索 | `Input` + `Label` | 独立 `<label>` 或 `aria-label`；1px 柔和边线 + 清晰 `:focus-visible` 焦点环 |
| 对话框 / 确认框 | `Dialog` / `AlertDialog` | 支持 `Esc` 关闭、焦点回归触发器、窄屏 `max-h-[calc(100dvh-2rem)]` 可滚动 |
| 下拉菜单 / 操作菜单 | `DropdownMenu` / `Popover` | 键盘方向键与 `Esc` 可用；破坏性操作放底部并用分隔线隔开 |
| 数据表格 / 文件列表 | `Table` 或语义化列表行 | 数字/大小/时间用 `tabular-nums`；提供空态、加载态、出错态三套画面 |
| 状态标签 / 徽章 | `Badge`（`secondary` / `outline`） | 同一行最多一个状态徽章；不用高饱和彩虹背景 |
| 轻提示 | `Sonner` / `Toast` | 挂载 `aria-live="polite"`；不遮挡底部主操作区 |
| 标签页 / 视图切换 | `Tabs` | 指示器不用 `backdrop-filter`；窄屏支持横向滚动不折断 |

## 2. 原生 HTML + CSS 零依赖配方（Django / MPA / 轻量页）

适用于不引入 React/Tailwind 的服务端渲染项目或纯静态页。先在 `:root` 定义语义 token（`--bg`、`--panel`、`--side`、`--text`、`--muted`、`--line`、`--accent`、`--accent-soft`、`--danger`、`--radius-control`）。

### 2.1 按钮层级（主 / 次 / 文字 / 危险）

```css
.btn-primary, .btn-subtle, .btn-text {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 40px; padding: 0 14px; border-radius: var(--radius-control);
  font-size: 14px; font-weight: 500; cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
}
.btn-primary { background: var(--accent); color: var(--on-accent); border: 1px solid transparent; }
.btn-subtle  { background: var(--panel);  color: var(--text);      border: 1px solid var(--line); }
.btn-text    { background: transparent;   color: var(--muted);     border: 1px solid transparent; }
.btn-danger  { color: var(--danger); }
```

要点：只做背景或边线单维反馈，不做悬停上浮+放大+阴影加深三重叠加。

### 2.2 工具栏搜索框

```css
.search-field { position: relative; display: flex; align-items: center; flex: 1; max-width: 380px; }
.search-field input {
  width: 100%; min-height: 40px; padding: 8px 12px 8px 34px;
  background: var(--panel); color: var(--text);
  border: 1px solid var(--line); border-radius: var(--radius-control); font-size: 14px;
}
.search-field input:focus-visible { border-color: var(--accent); outline: 2px solid var(--focus-color); outline-offset: 1px; }
```

### 2.3 密集工作台列表行（文件 / 任务 / 记录）

相比等宽卡片墙，列表行更适合需要快速扫描名称、大小、时间与操作的场景：

```css
.data-row {
  display: flex; align-items: center; gap: 14px; padding: 14px 16px;
  border-bottom: 1px solid var(--line);
  transition: background-color 140ms ease;
}
.data-row:hover { background: var(--row-hover); }
.data-row-meta { font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
```

要点：文件大小、日期、数量一律开启 `font-variant-numeric: tabular-nums` 保持列对齐；窄屏（≤680px）将右侧操作区折行至底部右对齐，保证触控目标 ≥44px。

### 2.4 原生 `<dialog>` 弹窗（零 JS 依赖焦点陷阱）

```css
dialog.app-dialog {
  width: min(420px, calc(100% - 32px)); max-height: calc(100dvh - 40px);
  padding: 28px; border: 1px solid var(--line); border-radius: var(--radius-dialog);
  background: var(--panel); color: var(--text);
}
dialog.app-dialog::backdrop { background: var(--gate-backdrop); }
```

要点：用 `dialog.showModal()` 打开自动获得 `Esc` 关闭和顶层堆叠，无需手写 `z-index: 9999` 遮罩。

### 2.5 空状态（无装饰插画也能成立）

```html
<div class="empty-state">
  <!-- 项目统一线性图标，不塞 emoji -->
  <h2>还没有共享文件</h2>
  <p>上传文件，或从传输助手转发到这里。</p>
</div>
```

要点：一句话说明现状 + 一句话说明下一步动作；不堆砌大面积彩色渐变背景或无意义空插画。

## 3. 复用与克制边界

- 新增第三方组件库前核对许可证（MIT/Apache-2.0）、打包体积与暗色模式兼容。
- 业务专属复杂交互（如大文件分片上传、3D 视口控制条）保持领域实现独立，只复用本页的 token、按钮与弹窗基础层。
