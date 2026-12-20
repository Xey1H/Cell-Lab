---
name: CellCycleLab
description: 紧凑的单细胞科学成像工作台
colors:
  primary: "#38bdf8"
  app: "#050608"
  bar: "#07090d"
  chart: "#0e131b"
  chart-grid: "#1a222e"
  panel: "#0b0e13"
  viewport: "#020305"
  hover: "#141922"
  border: "#1e2633"
  divider: "#171d27"
  text: "#f1f5f9"
  secondary: "#8b98ab"
  purple: "#818cf8"
  warning: "#f59e0b"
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
    textColor: "#03131d"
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

**Creative North Star: "Cryo-EM Titanium Black"**

以任务书确定的科学成像工作台为视觉依据。界面由钛黑工作面、紧凑控制和低对比度分隔组成；细胞结构本身承载画面复杂度。中文负责操作，英文用于阶段与科研术语。

该记录依据当前样式与组件提取；布局策略的具体说明见 [工作台契约](docs/surface.md)。系统不依赖外部图片建立视觉身份。

**Key Characteristics:**
- 深色工作面与独立滚动面板。
- 冰川蓝表达交互选中，靛蓝和琥珀金区分预测与示意来源。
- 紧凑标签配合等宽测量数值。

## Colors

冷冻电镜钛黑主题以近黑底色衬托图像，顶栏和周期栏共用 #07090d。

### Primary
- **冰川蓝操作色**：主按钮、激活标签、焦点和成功状态。

### Secondary
- **靛蓝预测色**：预测来源和分析图表的第二数据序列。

### Tertiary
- **琥珀金提示色**：警告、示意来源与提示信息。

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

固定面板用细边框与色阶分组。视口的冷钢背光以 50% 48% 为中心，由 #101b29 经 #05080e 过渡到 #020305。微点阵只沿三维视口和空状态边缘显示。明场和荧光原图保留原有像素与用户控制的显示设置。

视口工具、项目下拉菜单、弹窗和通知使用 82% 不透明度的钛黑底与 12px 背景模糊。顶部 1px 白色高光的不透明度为 8%，下方阴影为 0 12px 32px，黑色不透明度 55%。蓝色细边只强调活动控件与浮层。

## Shapes

控制使用轻微圆角，图表面板与工具浮层稍宽，标签稍紧。边框为细线（1px），分组避免多层嵌套容器。图层色块与可视状态紧邻结构名称。

## Components

同一屏幕为每个任务保留一个主操作。没有样本时突出导入，载入后显示测量、复核与导出。长表和训练参数默认收起。数据来源、参考冲突、样本不足与覆盖手工修改的提示直接显示。

### Buttons
主按钮使用 135° 冰川蓝渐变（#38bdf8 至 #0ea5e9），深色文字为 #03131d，悬停时在 150ms 内提亮。次按钮和选中样本保留 5% 白色内高光。键盘焦点使用 2px 冰川蓝轮廓，外偏移 3px。

### Inputs / Fields
输入与选择框使用应用深色底、细边框及控制圆角。搜索框将图标放在输入左侧；滑块与复选框使用冰川蓝强调色。输入提示保持辅助文字色。

### Navigation
顶部主导航、检查器标签页与周期节点分担不同层级。激活项使用完整背景色与下边标记；图标按钮通过标题或可访问名称说明用途。窄屏导航缩减辅助文字，避免覆盖视口控制。

### Chips
成像状态标签使用透明底、细边框和紧凑圆角，表示当前成像类型。来源标签包含明确文字，不作为可点击控件使用。

### Cards / Containers
图表和批量样本使用完整细边框，默认无阴影。图表容器使用 panel 间距；样本条目将缩略图、名称及参考标签排列为一行。侧栏分组靠分隔线组织，避免把每组包为独立卡片。

### Scientific Controls
图层行包含结构颜色、双语名称与显隐按钮；点击名称形成完整行高亮。透明度值与滑块成组。参数、图层和导出各自使用标签页，固定预测摘要始终可见。

统计图在网页中使用 #0e131b 底、冰川蓝柱和 #d97706 预览柱。混淆矩阵从 #0c1118 经 #075985 过渡到 #38bdf8，亮色格改用深色数值。独立统计 SVG 和离线 HTML 保留白底印刷配色。

启用系统减少动态效果偏好时，禁用 CSS 过渡、动画及图表入场动效。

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

## 0.5 交互分析与拼版

- 顶栏保持四个工作区。高级检测参数、单样本解释和交互统计使用渐进展开，帮助与项目管理留在右侧。
- 空间图的冰川蓝、绿色、靛紫和暖色区分不同阶段，同时保留文字。琥珀虚线表示需要核对。模型超出适用范围时以实测数据为主，复核时需主动指定阶段。
- 原图底座显示源平面方向和标尺。剖面只裁切膜层。放样由二维投影约束，不声称还原三维深度。
- 论文预设采用白底深色字，汇报预设增大字号，展示预设采用钛黑配色。A、B、C 保留图层与矢量标注，显微原图嵌入 SVG。PNG 写入每米 11811 像素的物理密度。
