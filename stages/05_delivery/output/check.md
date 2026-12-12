pass
# 只读训练页面与来源核查交付 — 本轮检查

通过范围：来源核查及不伪造训练结果的边界、构建、10项后端检查、原有8个与新增2个浏览器流程、桌面与手机实际视觉检查。复核结论ship仅适用于只读资料页，原生选择框与真实百分数的机械误报有单独记录。

本轮未获得新增稀有阶段训练细胞，未启动新训练。当前识别仍使用v0.3.1；这不代表稀有阶段数据扩充或外部有效性已经完成。详见[交接](handoff.md)。


## 2026-12-11 后端启动检查

按用户要求以隐藏后台进程启动 uvicorn，监听 127.0.0.1:8011。GET /api/health 返回 status=ok、model_ready=true、model_version=0.3.1。日志在 data/server.log 与 data/server-error.log。本次只验证服务启动与模型就绪，未重复执行产品测试。


## 2026-12-11 网页访问恢复

确认8011后端正常、5173前端未启动。以隐藏后台进程启动Vite并固定5173端口。网页GET /返回HTTP 200，经前端代理的GET /api/health返回ok、model_ready=true、model_version=0.3.1。本次未改动产品源码或模型。

## 2026-12-11 GitHub 首次发布检查

pass: 现有源码已推送至用户指定的公开仓库 [Xey1H/Cell-Lab](https://github.com/Xey1H/Cell-Lab)，main 首次提交 a54e7f8 的本地与远端SHA一致，GitHub API可读取README。

- `npm --prefix frontend run build`：通过；保留现有大包警告。
- `.venv/Scripts/python.exe -m pytest backend/test_core.py -q`：10项通过，7条现有依赖弃用警告。
- `.venv/Scripts/python.exe -I _tools/links.py`：59文件、145个链接/输入、0断链。
- 发布清单检查：220文件，无常见密钥格式命中，无超过50 MB的文件；原始数据、模型二进制和本地依赖按规则排除。
- 冻结产物校验：暂存区5个生产JSON的SHA-256与 `docs/artifact-integrity.json` 一致，.gitattributes 保留其字节。

本轮仅完成源码发布；不包含模型二进制分发、网站托管或新训练，重建步骤见README。

## 荧光识别发布检查

前端构建、15 项后端测试和荧光浏览器流程通过。发布清单包含训练与识别代码、实际评估和可复现的划分。模型二进制、原始数据、样本缓存和绘图小样留在本地。详见[荧光识别交接](../../04_learning/output/handoff.md)。

## 双通道工作台发布检查

前端构建、17 项后端测试、14 个 Playwright 流程通过。发布范围包括工作台、案例、训练资料、构建操作说明和验证截图。完整归档、模型二进制、独立绘图小样及其调研段落保留在本地。详见[双通道检查](../../04_learning/output/check.md)。

## 桌面工作台与荧光分析发布检查

使用本地虚拟环境运行 `python -m pytest backend -q`，17 项通过，依赖库给出弃用提示。前端构建与 16 项浏览器流程通过。用 Chromium 查看 README 的五张 1440 × 900 桌面截图，核对示例 ID、灰度剖面、阶段预览和人工复核提示。运行 `python -I _tools/links.py --skip test-results` 检查文档链接。截图中的真实样本遵循 BBBC048 数据许可。独立绘图小样未集成到工作台。

## 2026-12-12 · 批量导入、复核、实验统计

- npm --prefix frontend run build 通过。Vite 仍提示 Three.js 和图表分块较大。
- 使用 CELLCYCLE_TEST_URL=http://127.0.0.1:5174 运行 playwright test --config frontend/playwright.config.ts。原有 workflow.spec.ts 的 16 项通过。新增 experiments.spec.ts 检出重传图片自匹配、快捷键提交时引用缺失，修复后定向重跑 2 项均通过。覆盖配对缺图、预测分歧、审核后分母、未知及排除状态、示例开关、刷新恢复和导出转义。
- 目视核对 1366 × 768 的批量列表、荧光双图、真实案例对照和分组统计（本地 data/new-*.png）。python -I _tools/links.py --skip test-results 检查无断链。
- 本关口只验收桌面软件流程，不代表模型精度变化或外部验证。

## 2026-12-12 · 顶栏 GitHub 仓库入口检查

- `npm --prefix frontend run build`：通过（`vue-tsc --noEmit` 与 Vite 构建通过）。
- 浏览器视觉与几何检查：Chromium 实测 1366 × 768 下 `.repo-link` 位于 `.save-state` 左侧且指向 `https://github.com/Xey1H/Cell-Lab`（`target="_blank"`），390 × 844 窄屏无横向溢出（`scrollWidth === innerWidth`），目视核对桌面与手机顶栏截图。
- `python -I _tools/links.py --skip test-results`：全部文档链接与阶段输入通过，0 断链。
