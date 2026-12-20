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

## 2026-12-12 · 工作台 0.4 验收

- 前端构建通过；依赖分块提示仍在。python -m pytest backend -q 原有 17 项及 backend/test_field.py 新增 4 项通过。
- Playwright 原有 18 项通过；新流程 field.spec.ts 在增加卷积实验说明后选择器匹配两处，改为定位训练区后通过。覆盖框选、复核、灰度图与 SVG、标注 ZIP、训练数量不足、SQLite 快照。桌面检查 1366×768 与 1440×900 的视野、图表、导览和英文测验。另测 120 张批量裁剪和第二页 60 张显示。
- python scripts/check_deployment.py 在独立无数据集目录校验首页、模型目录和两种输入推理。单独解压 Windows 包验证文件完整性、权重、首页、每通道 20 张示例和真实预测。依赖沿用本机 Python 环境，未在全新电脑安装。环境未安装 Docker，未验证容器构建、Linux 或 macOS。

## 2026-12-12 · 顶栏 GitHub 仓库入口检查

- `npm --prefix frontend run build`：通过（`vue-tsc --noEmit` 与 Vite 构建通过）。
- 浏览器视觉与几何检查：Chromium 实测 1366 × 768 下 `.repo-link` 位于 `.save-state` 左侧且指向 `https://github.com/Xey1H/Cell-Lab`（`target="_blank"`），390 × 844 窄屏无横向溢出（`scrollWidth === innerWidth`），目视核对桌面与手机顶栏截图。
- `python -I _tools/links.py --skip test-results`：全部文档链接与阶段输入通过，0 断链。

## 2026-12-13 · 0.4 顶栏整合

前端构建通过。Chromium 点击唯一仓库入口后，新标签页指向 https://github.com/Xey1H/Cell-Lab，工作台仍在原标签。1366 px 桌面图标距保存状态 12 px；已调整并验证 981、1024 和 1281 px 顶栏宽度。

## 2026-12-13 · 视野、审核与微调流程检查

- `npm --prefix frontend run build` 通过，Vite 仍提示 Three.js 和图表包较大。
- `python -m pytest backend -q` 22 项通过，包含 TIFF 尺寸探测、四阶段合并、重复样本和七阶段回归。
- 使用 CELLCYCLE_TEST_URL=http://127.0.0.1:5174 运行 `frontend/node_modules/.bin/playwright.cmd test --config frontend/playwright.config.ts --workers=2`，Chromium 24 项通过。覆盖真实示例、保留预览、拖动补框、跨页导流、策略采用和撤销、训练排除、四阶段拟合与恢复、图表配色、窄屏及测验。查看了 1366 × 768 与 390 × 844 的页面截图。
- `python scripts/check_deployment.py` 独立部署检查通过，两张教学视野均能从编译产物读取并检测。`python scripts/windows_bundle.py` 已重新打包，压缩包完整性、示例原始字节与排除本地项目均已检查。未在新电脑安装或执行 Docker 构建。
- 此轮验证功能和流程。没有重新训练基线或完成外部准确率验证。

## 2026-12-13 · 完整教学项目验证

- node scripts/build_starter.mjs 8012 生成 20 对真实图像和两个版本基线的预测。40 张图与 CellCycle.zip 原始 JPEG 字节一致，参考标签逐类匹配。
- npm --prefix frontend run build 通过。python scripts/check_deployment.py 在无 data 目录的独立环境中通过。检查七阶段覆盖、配对关系、图像指纹、40 次重新推理的阶段与每类概率。
- Chromium 在 5174 端口运行全部 26 项 Playwright 用例通过。新增无样本目录与 API 离线场景，检查练习审核、CSV、统计、重置、训练排除和原项目隔离。已查看首页及双通道桌面截图。
- python scripts/windows_bundle.py 构建启动包，核对压缩包完整性及示例内容。未在新电脑或 Docker 内运行。

## 2026-12-13 · 中英文项目首页

- Chromium 在本机 5174 端口加载完整示例和荧光视野，逐一查看 5 张 1536 × 880 实际截图。核对后期标注、分割与信号剖面、视野选框、G1 和中期预览。检查两种语言的命令、链接目标和 5 个 PNG 文件一致且可读取。
- PowerShell 解析 scripts/start.ps1，Git Bash 执行 bash -n scripts/start.sh 并检查 README 的 shell 代码块。python -m pip check 通过。python scripts/check_deployment.py 在隔离目录成功加载两套权重并核对 40 次预测。
- python -I _tools/links.py --skip test-results 检查相对链接通过。GitHub 返回更新后的双语仓库简介。macOS、Linux 和 Docker 未实机验证。

## 2026-12-13 · 扩充双语 README

两版 README 对照 d9200dc，确认四个命令块未改变、三系统步骤齐全，5 张 PNG 可读。逐项从明场和荧光 eval_report.json 核对训练数、测试数、准确率与 Macro-F1。用 python -I _tools/links.py --skip test-results 检查相对链接，git diff --cached --check 检查格式。

## 2026-12-14 · 冷冻电镜钛黑主题

- npm --prefix frontend run build 通过。Vite 提示 Three.js 与 ECharts 分包超过 500 kB。
- python -m pytest backend -q 通过 22 项。Starlette 和 scikit-image 产生 7 条弃用提示。
- 设置 CELLCYCLE_TEST_URL 为 http://127.0.0.1:5174 后运行 npm --prefix frontend exec -- playwright test --config frontend/playwright.config.ts --workers=2，29 项通过。验证分布图点击筛选、待审预览、正式统计、白底 SVG 和离线 HTML 配色、图像证据、3D 与减少动态效果。
- 在 1366×768、1920×1080 和 390×844 查看四个工作区，并核对 docs/screenshots/quickstart 的 5 张新截图。python -I _tools/links.py --skip test-results 和 git diff --check 用于检查相对链接与补丁格式。

## 2026-12-14 · 精简操作与信息层级

npm --prefix frontend run build 通过，Three.js、ECharts 仍有分包大小提示。python -m pytest backend -q 通过 22 项，依赖给出 7 条弃用提示。设置 CELLCYCLE_TEST_URL 为 http://127.0.0.1:5174 后执行 npm --prefix frontend exec -- playwright test --config frontend/playwright.config.ts --workers=2，29 项通过。

核对视野、单细胞、批量和模型页面的截图及浏览器交互。导出检查覆盖白底 SVG、HTML 中的逐图明细与模型原始预测。使用 python -I _tools/links.py --skip test-results 和 git diff --check 检查链接与补丁格式。

## 2026-12-15 · v0.5.0 本地交付

检查压缩包 CRC 与当前 dist、预训练包及使用说明一致。隔离部署无外部数据集，三份模型相关文件通过 SHA-256 自检，20 对内置示例的 40 张预测与打包模型一致。本机 Chromium 目视检查明场与荧光框选、配对原图、后期标注图及 PCA 胶片。前端仍有大分块提示，后端依赖有弃用警告。

本轮在 Windows 本地运行。

- `npm --prefix frontend run build` 通过。
- `python -m pytest backend -q` 通过 30 项。
- `npm --prefix frontend exec -- playwright test --config frontend/playwright.config.ts --workers=2` 通过 34 项，覆盖 1366×768、1920×1080、390×844 和减少动态效果设置。
- `python scripts/check_deployment.py` 通过。
- `python -I _tools/links.py --skip test-results` 断链 0 项。
