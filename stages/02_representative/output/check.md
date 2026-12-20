pass
# 模型训练只读资料页 — 本轮检查

通过范围：来源核查及不伪造训练结果的边界、构建、10项后端检查、原有8个与新增2个浏览器流程、桌面与手机实际视觉检查。复核结论ship仅适用于只读资料页，原生选择框与真实百分数的机械误报有单独记录。

本轮未获得新增稀有阶段训练细胞，未启动新训练。当前识别仍使用v0.3.1；这不代表稀有阶段数据扩充或外部有效性已经完成。详见[交接](handoff.md)。

## 工作台交互检查

构建、15 项后端测试和 13 个浏览器流程通过。浏览器覆盖空闲原图、窄屏工具、重复案例、项目重命名、删除确认、批量拖放与图表筛选、阈值预览、拖动与轮廓编辑、两种荧光导出及旧项目恢复。人工检查 [1366 px 工作台](../../../docs/screenshots/workspace-refinement/desktop.png)、[分割编辑](../../../docs/screenshots/workspace-refinement/segmentation.png)和 [390 px 工作台](../../../docs/screenshots/workspace-refinement/mobile.png)。沿用现有字体和模型产物。

## 2026-12-14 · 冷冻电镜钛黑主题

- npm --prefix frontend run build 通过。Chromium 实测 1366×768、1920×1080、390×844。逐页查看视野分析、单细胞工作台、批量与统计、模型与微调。修复窄屏原图宽度为零、表格溢出和桌面工具栏折行后复测通过。
- [三种视口回归](../../../frontend/tests/titanium.spec.ts)检查视野图可见且无滤镜、示意来源标签、减少动态效果、统计图柱体颜色及各工作区横向溢出。
- 按 sRGB 相对亮度核算，面板上的主文字、辅助文字对比度分别为 17.64∶1 和 6.61∶1。主按钮文字对渐变两端分别为 8.79∶1 和 6.80∶1。热力图色阶在 67.8% 处切换黑白数字。此处为重点颜色抽查。

## 2026-12-14 · 精简操作与信息层级

Windows Chromium 目视检查导入页、单细胞空态与结果、批量列表、实验统计、模型页。1366×768 下，示例统计首屏展示完整柱状图和待复核入口。390×844 下检查示例卡片和排版。三档视口测试另含 1920×1080。

npm --prefix frontend run build 通过。Playwright 29 项通过，覆盖空态控件、调整选框、人工复核、示例隔离、未分组统计和折叠表格的离线导出。

## 2026-12-15 · 工作台与视野交互

核对首页、明场与荧光示例、配对切换、手动补框和缩放。明场教学图实测 72 个候选，58 个默认选中。此数量用于确认界面状态，不评价检出率。

本轮在 Windows 本地运行。

- `npm --prefix frontend run build` 通过。
- `python -m pytest backend -q` 通过 30 项。
- `npm --prefix frontend exec -- playwright test --config frontend/playwright.config.ts --workers=2` 通过 34 项，覆盖 1366×768、1920×1080、390×844 和减少动态效果设置。
- `python scripts/check_deployment.py` 通过。
- `python -I _tools/links.py --skip test-results` 断链 0 项。
