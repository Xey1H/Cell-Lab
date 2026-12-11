---
name: CellCycleLab
description: 紧凑的单细胞科学成像工作台
colors:
  primary: "#45d6c5"
  app: "#0b1017"
  panel: "#141c26"
  viewport: "#06090f"
  hover: "#1b2734"
  border: "#293440"
  divider: "#253140"
  text: "#e4edf5"
  secondary: "#a3b3c5"
  purple: "#a2aef1"
  warning: "#e6b86a"
typography:
  headline:
    fontFamily: 'Inter, "Segoe UI", "Microsoft YaHei", sans-serif'
    fontSize: "26px"
    fontWeight: 550
    lineHeight: 1.4
    letterSpacing: "-0.5px"
  body:
    fontFamily: 'Inter, "Segoe UI", "Microsoft YaHei", sans-serif'
    fontSize: "13px"
  label:
    fontFamily: 'Inter, "Segoe UI", "Microsoft YaHei", sans-serif'
    fontSize: "11px"
  measurement:
    fontFamily: '"JetBrains Mono", Consolas, monospace'
    fontSize: "11px"
    fontWeight: 400
rounded:
  control: "4px"
  panel: "5px"
  tag: "3px"
spacing:
  compact: "8px"
  control: "13px"
  regular: "16px"
  panel: "20px"
  section: "24px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#09231f"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "10px 14px"
  button-secondary:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.text}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "10px 14px"
  input:
    backgroundColor: "{colors.app}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
  chart-panel:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.text}"
    rounded: "{rounded.panel}"
    padding: "20px"
---

# Design System: CellCycleLab

## Overview

**Creative North Star: "Scientific Imaging Workspace"**

以任务书确定的科学成像工作台为视觉依据。界面由深蓝黑工作面、紧凑控制和低对比度分隔组成；细胞结构本身承载画面复杂度。中文负责操作，英文用于阶段与科研术语。

该记录依据当前样式与组件提取；布局策略的具体说明见 [工作台契约](docs/surface.md)。系统不依赖外部图片建立视觉身份。

**Key Characteristics:**
- 深色工作面与独立滚动面板。
- 青绿表达交互选中，紫色和暖黄区分预测与示意来源。
- 紧凑标签配合等宽测量数值。

## Colors

蓝黑中性色构成长期操作的工作面，科学结构与操作状态使用有明确含义的色彩。

### Primary
- **青绿操作色**：主按钮、激活标签、焦点和成功状态。

### Secondary
- **淡紫预测色**：预测来源和分析图表的第二数据序列。

### Tertiary
- **暖黄提示色**：警告、示意来源与提示信息。

### Neutral
- **应用底色、面板底色、视口底色**：区分工作区层次。
- **悬停底色、边框、分隔线**：表达交互及分组关系。
- **主文字、辅助文字**：区分操作、说明与次要信息。

**The Source Rule.** Measured、Predicted、Illustrative 必须保留文字名称，不能仅凭颜色区分数据来源。

## Typography

正文使用 Inter、Segoe UI 与 Microsoft YaHei 的本地无衬线回退；字体并未从网络加载。测量数值使用 JetBrains Mono、Consolas 与等宽回退，启用表格数字。

预测标题使用 headline；正文和控制使用 body 与 label。分析页标题为普通字重的较大正文，不能将其扩展成宣传性大标题。辅助信息不应承担唯一的操作说明。

**The Measurement Rule.** 等宽字体用于概率、测量值和数据；连续中文说明使用无衬线正文。

## Layout

应用壳占满视口（100dvh），禁止应用外层滚动；列表和检查器各自滚动。桌面基础三栏为样本库（224px）、弹性成像区和检查器（336px）；顶栏（56px）与底部周期栏（64px）固定。宽屏（1700px 及以上）两侧调整为 240px 和 320px。

在 1250px 与 1000px 断点压缩侧栏、工具与导航，优先保留成像区。760px 及以下使用96px双排顶栏与单列视口；样本库与参数检查器为可关闭的覆盖抽屉，周期栏为64px，横向滚动且不缩小阶段文字。Analysis Lab 两列图表在同一断点改为单列。

间距以紧凑控件、普通分组和较大章节区分；组件内密集，组间留出稳定间隔。周期节点等宽排列，视觉宽度不代表真实时长。

## Elevation & Depth

面板在静止状态使用色阶和细边框表达深度，不附加卡片阴影。抽屉展开时使用方向性柔阴影（8px 0 24px #0008；右侧为 -8px 0 24px #0008）。悬浮成像工具使用半透明面板与背景模糊（6px），仅用于覆盖视口时保持可读性。

**The Workplane Rule.** 固定工作面保持平整；遮挡内容的临时抽屉才使用阴影表达层级。

## Shapes

控制使用轻微圆角，图表面板与工具浮层稍宽，标签稍紧。边框为细线（1px），分组避免多层嵌套容器。图层色块与可视状态紧邻结构名称。

## Components

### Buttons
主按钮为青绿底深色文字；次按钮使用面板色阶与边框。静态控制共享小圆角与短暂颜色过渡（150ms）；禁用态降低透明度。键盘焦点为青绿轮廓（2px），外偏移（3px）。

### Inputs / Fields
输入与选择框使用应用深色底、细边框及控制圆角。搜索框将图标放在输入左侧；滑块与复选框使用青绿强调色。输入提示保持辅助文字色。

### Navigation
顶部主导航、检查器标签页与周期节点分担不同层级。激活项使用完整背景色与下边标记；图标按钮通过标题或可访问名称说明用途。窄屏导航缩减辅助文字，避免覆盖视口控制。

### Chips
成像状态标签使用透明底、细边框和紧凑圆角，表示当前成像类型。来源标签包含明确文字，不作为可点击控件使用。

### Cards / Containers
图表和批量样本使用完整细边框，默认无阴影。图表容器使用 panel 间距；样本条目将缩略图、名称及参考标签排列为一行。侧栏分组靠分隔线组织，避免把每组包为独立卡片。

### Scientific Controls
图层行包含结构颜色、双语名称与显隐按钮；点击名称形成完整行高亮。透明度值与滑块成组。参数、图层和导出各自使用标签页，固定预测摘要始终可见。

运动只解释交互：阶段切换淡入，旋转和微动效可关闭；系统减少动态效果偏好禁用 CSS 动画与过渡。

## Do's and Don'ts

### Do:
- **Do** 保持成像工作面与控制面板的层次清晰。
- **Do** 同时显示来源文字和来源颜色。
- **Do** 为数据数值保留表格数字和正确单位。
- **Do** 在窄屏通过可关闭抽屉保留中央视口。

### Don't:
- **Don't** 将全局模型重要性描述为当前样本贡献。
- **Don't** 将周期节点的等宽布局解释为真实持续时间。
- **Don't** 用装饰性大卡片、强霓虹或多余渐变替代科研内容。

**v0.2 证据与复核规则。**

Studio 左侧证据面板与右侧实测摘要组成复核工作面。参考标签冲突使用完整暖黄背景与文字说明；人工标签与模型预测分别记录。自动保存状态和项目文件入口位于顶栏，禁止将模型已加载等同于可靠判定。右栏默认336px，支持300–460px拖动；Atlas不显示样本实测与模型重要性。小屏操作字12px起，保留可滚动周期标签。
