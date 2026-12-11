---
type: validation
status: passed
---
# 工作台 UI 细化 — 实际改动与验证

使用 impeccable polish 与 craft-floor 规范，保留当前深色 Scientific Imaging Workspace，针对布局、可发现性和观察操作进行细化；没有修改模型、科研指标或数据来源。

- 项目动作由散落图标合并为带文字的原生 details 菜单，可用键盘展开和 Escape 关闭；项目状态与样本数可见。
- 首次使用引导提供 G1、中期、末期真实样本和文件导入入口，未加载数据时示例入口禁用。
- 画布直接提供拟真/模拟荧光、立体/正面/侧面/顶部视角、放大缩小与适合画布；F 可适合画布。
- 聚焦展示临时收起样本库、证据面板与检查器；按钮或 Escape 恢复，不改变分析结果。
- 当前预览阶段独立显示，手动预览其他阶段时可一键返回原模型预测。
- Atlas 相邻阶段对比会明确切到二维插图，避免选中3D却展示二维；时间轴跟随阶段选中项滚动。
- 桌面1366×768与手机390×844实际截图检查通过；原始预测与人工标签、图像证据与示意保持区分。

构建通过。7个 Playwright 工作流通过，包括原有项目保存/恢复、批次与浏览器历史、人工轮廓历史、几何约束、手机离线图谱、取消/重试/比较，以及新增视角/模式/聚焦控制。

机械扫描报告的工具栏单侧分隔边框改为完整按钮边框；Inter为现有指定字体，保留。此次未按setup提示修复已有设计sidecar漂移，因为该工作与本轮UI功能范围不同。

[桌面首屏](screenshots/ui-polish-home/1366x768.png)、[手机首屏](screenshots/ui-polish-home/390x844.png)、[桌面图谱](screenshots/ui-polish-atlas/1366x768.png)、[手机图谱](screenshots/ui-polish-atlas/390x844.png)。截图为真实运行的程序化模型；BBBC048缩略图遵循Andrew Filby CC BY-NC-SA 3.0。
