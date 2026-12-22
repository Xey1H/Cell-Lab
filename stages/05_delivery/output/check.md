pass

# 2026-12-22 · v0.5 最新截图与双语 README 优化验收

- 基线 HEAD 为 `35ae1d6`。现有生产服务 `http://127.0.0.1:8011/api/health` 实际返回 v0.5.0、`model_ready=true`、`fluorescence_ready=true`、`joint_ready=true`，三套 SHA-256 状态均为 ok。本轮沿用生产 dist。
- Playwright Chromium 实际启动，以 1440 × 900 CSS 视口、deviceScaleFactor=2、暗色主题、新建浏览器上下文运行真实导入、预测及审核流程。等待字体、图片解码、连续动画帧及图表稳定，逐张目视核对。八张 PNG 均为 **2880 × 1800**，当前三段检查器有七 / 四阶段切换、三项人工审核、默认折叠的分组配对备注和实测指标，无旧版重复按钮或复核勾选框。
- 明场 #41039 为 Anaphase 七阶段候选 87.6%，合并 M 88.1%；#34551 为 G1 83.4%；荧光 #44601 为 Metaphase 99.9% 候选，合并 M 100.0%。保留真实回退规则及结构标注。#32898 实际配对、联合推理并呈现 A/B 轮廓、18.8 px 间距和灰度剖面；右侧 M 回退 95.9%，七阶段联合 Telophase 95.1% 在 README 表中说明。
- CHO 明场视野默认检测 24 候选、58 px 直径，23 个非边界裁剪经批量分析后显示真实空间分布和适用性提示。32 张原始 JPEG（16 对）按示例参考阶段逐图确认 / 改判采用，通过工作台进入统计，荧光 16/16 可探索，环相关约 -0.50；轨迹与 PCA 两张图均目视确认完整七阶段胶片。诊断截图选择荧光模型，完整 7×7 行归一化混淆矩阵、4,772 张留出及 80.93% 准确率、0.757 Macro-F1、特征组贡献清楚可见。4,698 对同批融合指标保留于 README。
- [中文 README](../../../README.md) 与 [English README](../../../README.en.md) 各 515 行，按 Blind-Review-Workbench 实际 README 的中心徽章、问题开篇、目录、比较表、折叠启动、双栏截图节奏组织，涵盖输入限制、CLI/API、统计与环向轨迹、模型基准和边界、源码核对过的快捷键、验证、FAQ、BibTeX 及许可。
- 实际执行 `python -I _tools/links.py --skip test-results`，76 文件、334 个链接及输入、0 断链；`git diff --check` 退出码 0。Git 仅提示现有 autocrlf 下的 LF/CRLF 转换。本轮截图及文档验收，前端和后端测试代码与生产源码未改动，54 项后端、37 项 E2E 的既有全量验收记录见下文。
- 逐文件计算 artifacts/ 55 个文件与 docs/artifact-integrity.json，共 **56 个文件，SHA-256 0 变更**。截图仅写入指定目录，未留下单次捕获脚本、未提交、未推送。

# 2026-12-22 · 跨平台交付与双语 README 收官验收

- 权重保护：本轮开始及全部测试结束后逐文件计算 artifacts/ 的 55 个文件及 docs/artifact-integrity.json，共 **56 个文件，文件集合一致，SHA-256 0 变更**。清单内 6 项全部匹配，清单自身 SHA-256 为 `8477f92408cbd8d2449c929125b6faec2a55acb0796398fdc83825f1c7c03c74`；`python scripts/weights.py` 三套权重/报告全部 SHA-256 OK。
- 启动器：Git Bash `bash -n scripts/start.sh` 通过；Windows 上直接执行该 Unix 脚本的缺少 .venv/bin/python 分支，退出 1 并打印创建环境、安装依赖的提示。Windows PowerShell AST 语法解析通过；在独立临时目录调用 CMD 原始创建子程序，在无 Python 3.11、仅有 py -3 对应 Python 3.14.7 时实际创建环境成功。未向该临时环境安装科研依赖。Git check-attr 及字节检查确认 sh 为 LF、cmd/ps1 为 CRLF、受保护产物及 PNG/TIF/JPG 不参与文本转换。
- GitHub Actions：ci.yml YAML 解析通过，main push / pull_request，ubuntu-latest、macos-latest、windows-latest，Python 3.11、Node 24，分别安装 OpenMP、校验权重、pytest、npm ci/build、隔离部署及链接检查。独立 Ubuntu Docker 构建与真实 CLI 烟测已配置。当前 Windows 环境无 Docker 可执行文件，macOS、Linux、Docker 的实际全新安装与 CI 运行结果由外层提交后验证。
- 前端：`npm --prefix frontend run build` 退出 0（Node 24.21.0，系统 npm-cli.js 11.19.0），vue-tsc 和 Vite 2257 模块通过，已有 Three.js/ECharts 大包提示。
- 后端：`python -m pytest backend -q` 最终 **54 passed，6 warnings（19.35s）**；`python scripts/check_deployment.py` 退出 0，2 张真实视野（CHO 58 px/24 框；荧光 10 px/311 框）、32 次单通道预测及 #32898 联合预测均通过。与容器命令等价的本机 CLI `python -m backend.cli predict examples/paired_cells --modality brightfield --out data/closeout-cli.csv` **16/16**；实时 #32898 明场 G2 51.2829%、荧光 Telophase 99.6840%、联合 Telophase 95.0852%。
- 解释器：既有 .venv 指向的 Python 3.11.9 路径不可用（退出 103），故使用 D:/Anacondaenv/python.exe 3.13.5，先使用自身匹配的二进制依赖，再追加 .venv/Lib/site-packages 补充包。隔离部署子进程由本地临时 sitecustomize 追加同目录。初次错误地优先加载 CPython 3.11 NumPy 扩展导致 6 个收集错误，调整路径顺序后完整复测通过，无依赖重装或受保护文件修改。
- Playwright：以本轮独立 API 18011、Vite 15173 执行 `node frontend/node_modules/@playwright/test/cli.js test --config frontend/playwright.config.ts --workers=2 --output data/closeout-playwright`，**37 passed，0 failed（2.3m）**。README 中 npm exec 命令另以 --list 验证共发现 8 个文件的 37 项测试。两项临时服务均已关闭，相应端口已释放。
- 文档：中英文 README 各 371 行、章节信息对等、实操及评估数字核对。_tools/links.py 新增 Markdown 标题/显式 ID 锚点检查，故同页导航亦纳入验收；独立坏锚点样本返回退出码 1。最终命令 `python -I _tools/links.py --skip test-results` 通过（76 文件、289 个链接及输入，0 断链），`git diff --check` 退出 0，无空白错误；Git autocrlf 提示仍为现有配置的正常转换提示。
- 详细本地证据位于 data/closeout-artifact-sha256.json、data/closeout-weights.log、data/closeout-build.log、data/closeout-pytest-retry.log、data/closeout-deployment.log、data/closeout-playwright.log、data/closeout-cli.log、data/closeout-cmd-fallback.log。原有工作区未提交改动保留，由外层统一复测及提交推送。本轮未提交、未推送。

# 2026-12-22 · 单细胞工作台检查器精简验收

- 三段分析面板按预测与概率、人工审核、质量与实测指标排列。候选七阶段 / 四阶段切换按实际概率合并 M，完整七阶段概率、TreeSHAP、双通道配对和适用性集中于预测区。顶部简短复核理由与唯一详情折叠去重；窄屏抽屉关闭时保留审核入口。
- 一键审核通过确认、采用、排除、无法判断、Ctrl + Enter、同通道待审推进及项目导出/恢复断言。确认与采用自动写入 `checked=true`，既有项目格式保持兼容。分组、配对与备注默认折叠且支持摘要回显。模型重分析从适用性折叠触发，模拟 503 后保留原测量与具体错误理由，重试恢复成功。分割修正和处理历史收进全部实测指标。
- `npm --prefix frontend run build`（系统 Node 调用 npm-cli.js）退出码 0，vue-tsc 与 Vite 构建通过，既有 Three.js / ECharts 分包超过 500 kB 提示仍存在。
- 现有 API 8011 及 Vite 5173，执行 `node frontend/node_modules/@playwright/test/cli.js test --config frontend/playwright.config.ts --workers=2`，最终全量 **37 passed，0 failed（1.9 min）**。同步 experiments、field、imports、workflow、titanium 五份 spec，原有 P0 及其他流程全部通过。三种视口 1366×768、1920×1080、390×844 的检查器及关键容器无横向溢出。
- 生产 dist 通过 8011 直接复查实际 #32898 明场及配对荧光图。明场默认桌面检查器可滚动内容区域实测 335×479 px，scrollWidth=335、scrollHeight=479；390 px 移动抽屉区域 339×483 px，scrollWidth=339、scrollHeight=483。配对样本三视口在默认及展开分组折叠时均为 0 个横向溢出容器。目视核对默认三段、配对卡及低频表单。截图位于本地 data/inspector-final-desktop.png、data/inspector-final-mobile.png、data/inspector-final-more.png、data/inspector-final-paired-mobile.png。
- SHA-256 修改前后逐文件比对 artifacts/ 全部 55 个文件及 docs/artifact-integrity.json 共 **56 个文件，0 变更**。既有清单 6 项全部匹配，清单自身 SHA-256 为 `8477f92408cbd8d2449c929125b6faec2a55acb0796398fdc83825f1c7c03c74`。
- 已同步 DESIGN、工作台界面契约、快速上手与双语 README。日志与逐文件哈希证据位于本地 data/inspector-build.log、data/inspector-playwright.log、data/inspector-artifact-sha256.json。

# 2026-12-22 · 三项单细胞与视野实操修复验收

- CHO DIC/明场：默认 diameter=None 由 21 px / 61 框（60 非边界）改善为 **58 px / 24 框（23 非边界）**；显式 68 px 仍为 22 框（21 非边界）。采用初始局部对比度估算与低实心度时的自适应梯度包络闭合、孔洞填充及紧凑连通域等效直径中位数。单独估算三次 486、538、551 ms；目视核对 data/hard-fixes-cho-overlay.png，分散细胞得到完整裁剪范围，少量相邻/接触细胞仍需核对合框或拆分。半径 16 px 合成图仍为单框、直径 28–36 px；荧光真实视野默认维持 10 px / 311 框（279 非边界）。
- 单细胞：荧光单平面边长 16–512 px，非训练尺寸采用背景中位数补方及平滑缩放，16 位 PNG/TIFF 和浮点 TIFF 线性归一化；明场测量与空间描述子共用高位深解码。多页、越界、伪彩输入拒绝测试通过。#32898 荧光自动、手绘、阈值 0.60 的面积分别为 505、650、139 px²，末期概率分别为 99.6840%、97.6416%、96.4184%；人工掩膜的特征、适用性、TreeSHAP 与概率均重算，源 SHA-256 相同，并提示复核。
- 冻结回归：修改前后分别实时请求 32 张原始单通道及 16 对联合预测（含荧光解码像素哈希、概率、特征、测量、解释等完整响应）。按键排序序列化的 48 项 JSON 完全相同，SHA-256 均为 0f748d95ddc524417b187e6f250d22d3e3a082f3255e7afbc6720b227574dfc1。#32898 联合 Telophase 95.08515827939604%。artifacts/ 55 文件与 docs/artifact-integrity.json 共 **56 个逐文件 SHA-256 零变更**。
- 前端：`npm --prefix frontend run build` 成功（2257 模块，既有大分块提示）。隔离 API + Vite 对同一源码执行 `node frontend/node_modules/@playwright/test/cli.js test --config frontend/playwright.config.ts --workers=2 --output=data/hard-fixes-playwright-vite`，**37 passed（1.8m）**，包含默认 CHO 导入、人工阈值重算、超 160 px 引导及既有三视口检查。首次静态 dist 运行 36/37，源码级几何测试直接 import /src 与 /node_modules，在静态部署不可用；在 Vite 全量复测通过。
- 后端：`pytest backend -q` **54 passed（8.48s，6 条既有环境/依赖提示）**；`scripts/check_deployment.py` 隔离部署通过（2 真实视野、32 单通道预测、#32898 联合）。本次沙盒 .venv 基础 Python 3.11.9 路径不可访问（退出 103），实际使用 D:/Anacondaenv/python.exe 3.13.5，将 .venv/Lib/site-packages 追加至 sys.path；隔离部署子进程用本地临时 sitecustomize 追加相同目录。未重装依赖。
- requirements.txt 从 41 项固定版本改为 16 项直接依赖兼容区间；逐项校验 .venv 已安装版本均满足。使用 Python 3.13 的 -S 模式仅载入 .venv/Lib/site-packages 后调用 pip check，输出 No broken requirements found。跨平台依赖区间已整理，macOS/Linux/Docker 全新安装尚未实机验证。
- 文档链接检查 `python -I _tools/links.py --skip test-results` 76 文件 / 261 链接、0 断链。详细日志为本地 data/hard-fixes-*.log，预测对照为 data/hard-fixes-before.json 与 data/hard-fixes-after.json。交接见 [handoff.md](handoff.md)。本次由外层统一复测、提交与推送。临时 API 已关闭，Vite 子进程因 Windows 拒绝访问可能残留端口 59091。

## 历史检查记录

# 2026-12-21 · 外部精选图像与科研工具改造验收

- 外部图像：2 张视野 + 16 对（32 张）BBBC048 JPEG。两张视野 SHA-256 匹配原始来源；32 张逐一与官方 CellCycle.zip 对照 SHA-256 完全一致，16 个 ID 同时属于两模型留出测试集。G1/S/G2 各 3 对，M 7 对（前期 2、中期 1、后期 2、末期 2）。新增 G2 #13686 取代 #19328，两通道实时均为 G2。examples/ 共 35 个未忽略文件，待外层统一 Git 收录。
- 最终生产构建 `npm --prefix frontend run build` 成功，2257 个模块，dist 仅 HTML、JS、CSS，无原始图像或预计算项目。已有大分块提示。
- Vite 5173 代理原有本机 8011 模型服务，`node frontend/node_modules/@playwright/test/cli.js test --config frontend/playwright.config.ts --workers=2` 全量 **37 passed / 0 failed（3.2 分钟）**。三种视口 1366×768、1920×1080、390×844 的关键面板无横向溢出。最终 dist 由原有 8011 服务提供，imports.spec.ts、titanium.spec.ts 定向 **5 passed / 0 failed（54.7 秒）**。实际目视检查六张文档截图并更新文件。
- Notebook 在 Python 3.14 标准库环境中共享命名空间逐格 compile/exec，**4/4** 通过，保存全部真实输出及序号。调用正在运行的 8011 模型服务，核对模型 SHA-256 后，对 32 张图像实时预测及 16 对联合预测；#32898 明场 G2、荧光 Telophase、联合 Telophase 95.09%。两通道特征环向对照配对 n=16，圆相关 -0.61575、-0.50305。
- 已实测现有服务的 /api/health、/、/api/model-catalog、/api/image-size、/api/field、/api/predict、/api/fluorescence/predict、/api/joint。明场 68 px 得 22 候选、21 非边界；荧光 512×512 自动检测 311 候选、279 非边界。
- `python scripts/windows_bundle.py` 成功，data/CellCycleLab-0.5-Windows.zip 共 5,008,165 字节，CRC 正常，35 个 examples/ 文件与源码字节一致，无旧图库资源。Python `compileall -q backend training scripts` 通过；静态 AST 确认移除三个样本路由、荧光资料接口仅 report。git diff --check 通过。
- 模型保护：artifacts/ 全部 55 文件及 docs/artifact-integrity.json（56 个）逐文件 SHA-256 比对 0 变更，清单 6 项全部匹配；清单自身 SHA-256 8477f92408cbd8d2449c929125b6faec2a55acb0796398fdc83825f1c7c03c74。
- **后端全量与隔离部署（外层 `.venv` Python 3.11.9 实测通过）**：`.\.venv\Scripts\python.exe -m pytest backend` **42 passed / 0 failed（12.84s）**；`.\.venv\Scripts\python.exe scripts\check_deployment.py` **通过**（`Isolated deployment OK: 2 fields, 32 single-channel predictions, joint #32898`，验证了删除三个旧样本路由后的独立部署与完整推理）。

本轮实际日志位于本地 data/external-examples-*.log。

## 历史检查记录（原版本验收）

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
- 使用 CELLCYCLE_TEST_URL=http://127.0.0.1:5174 运行 playwright test --config frontend/playwright.config.ts。原有 workflow.spec.ts 的 16 项通过。新增 experiments.spec.ts 检出重传图片自匹配、快捷键提交时引用缺失，修复后定向重跑 2 项均通过。覆盖配对缺图、预测分歧、审核后分母、未知及排除状态、刷新恢复和导出转义。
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
- 使用 CELLCYCLE_TEST_URL=http://127.0.0.1:5174 运行 `frontend/node_modules/.bin/playwright.cmd test --config frontend/playwright.config.ts --workers=2`，Chromium 24 项通过。覆盖真实示例、保留预览、拖动补框、跨页导流、策略采用和撤销、训练排除、四阶段拟合与恢复、图表配色、窄屏。查看了 1366 × 768 与 390 × 844 的页面截图。
- `python scripts/check_deployment.py` 独立部署检查通过，两张来源视野均通过检测。`python scripts/windows_bundle.py` 已重新打包，压缩包完整性、示例原始字节与排除本地项目均已检查。未在新电脑安装或执行 Docker 构建。
- 此轮验证功能和流程。没有重新训练基线或完成外部准确率验证。

## 2026-12-13 · 配对图像与模型验证

- 当时核对 40 张 JPEG 与 CellCycle.zip 原始字节一致，参考标签逐类匹配。
- npm --prefix frontend run build 通过。python scripts/check_deployment.py 在无 data 目录的独立环境中通过。检查七阶段覆盖、配对关系、图像指纹、40 次重新推理的阶段与每类概率。
- Chromium 在 5174 端口运行全部 26 项 Playwright 用例通过。新增无样本目录与 API 离线场景，检查练习审核、CSV、统计、重置、训练排除和原项目隔离。已查看首页及双通道桌面截图。
- python scripts/windows_bundle.py 构建启动包，核对压缩包完整性及示例内容。未在新电脑或 Docker 内运行。

## 2026-12-13 · 中英文项目首页

- Chromium 在本机 5174 端口加载配对图像和荧光视野，逐一查看 5 张 1536 × 880 实际截图。核对后期标注、分割与信号剖面、视野选框、G1 和中期预览。检查两种语言的命令、链接目标和 5 个 PNG 文件一致且可读取。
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

检查压缩包 CRC 与当前 dist、预训练包及使用说明一致。隔离部署无外部数据集，三份模型相关文件通过 SHA-256 自检，历史 20 对图像的 40 张预测与打包模型一致。本机 Chromium 目视检查明场与荧光框选、配对原图、后期标注图及 PCA 胶片。前端仍有大分块提示，后端依赖有弃用警告。

本轮在 Windows 本地运行。

- `npm --prefix frontend run build` 通过。
- `python -m pytest backend -q` 通过 30 项。
- `npm --prefix frontend exec -- playwright test --config frontend/playwright.config.ts --workers=2` 通过 34 项，覆盖 1366×768、1920×1080、390×844 和减少动态效果设置。
- `python scripts/check_deployment.py` 通过。
- `python -I _tools/links.py --skip test-results` 断链 0 项。

## 2026-12-20 · 小白入口与极简文案

- `npm --prefix frontend run build` 最终构建退出码 0，TypeScript 和 Vite 通过。Three.js 与 ECharts 仍有超过 500 kB 的分块提示。
- 首次以 `CELLCYCLE_TEST_URL=http://127.0.0.1:8011` 执行全套 Playwright，33 项通过、1 项失败。几何测试直接导入 Vite 源码路径，静态服务不提供该路径。改用 Vite 开发服务（5173，代理到 8011）执行 `npm --prefix frontend exec -- playwright test --config frontend/playwright.config.ts --workers=2`，34 项全部通过（1.8 分钟）。
- 最终增加 320 px 项目菜单紧凑布局并重新构建。以 8011 的实际 dist 运行 `npm --prefix frontend exec -- playwright test --config frontend/playwright.config.ts --workers=2 的三份定向 spec`，10 项全部通过（37.7 秒）。
- Chromium 实际查看首页、工作台空态、批量、模型及窄屏项目菜单；1366、390、320 px 首页无横向溢出。320 px 项目按钮不折行，菜单完整显示。
- 隔离部署脚本 `.venv/Scripts/python.exe scripts/check_deployment.py` 因沙盒无法访问 Python 3.11 启动失败，提权请求未成功；通过正在运行的 8011 服务重新校验构建内 20 对 / 40 张样本的 SHA-256、阶段、概率与双通道视野资产，全部通过，模型完整性返回 ok。独立解包环境未复验。
- `python -I _tools/links.py --skip test-results` 检查 64 个文件、240 项链接与输入，0 断链。`git diff --check` 通过。


## 2026-12-21 · P0 核心生物信息学升级

- `.\.venv\Scripts\python.exe -m pytest backend` 尝试执行，退出码 103，基础解释器 `C:\Users\32472\AppData\Local\Programs\Python\Python311\python.exe` 在当前执行环境无法访问。通过可访问的本机 Anaconda Python 3.13.5 与现有虚拟环境兼容依赖执行同一完整测试集合：
  `D:\Anacondaenv\python.exe -c 'import sys; sys.path.append(r"D:\codex_workspace\cell\.venv\Lib\site-packages"); import pytest; raise SystemExit(pytest.main(["backend"]))'` → **36 passed, 0 failed**，6 条依赖提示。没有重建或修改原虚拟环境。
- `npm --prefix frontend run build`（通过系统 Node 调用 npm-cli.js）→ **通过**，vue-tsc 与 Vite 均成功，仍有 Three.js/ECharts 大分块提示。
- `node frontend/node_modules/@playwright/test/cli.js test --config frontend/playwright.config.ts --workers=2` → **37 passed, 0 failed**（实际最终全量运行，1.7 min），包含 3 项新增 P0 流程。已有稀疏表断言更新为 Fisher；视野测试保留超范围合成目标的人工审核、显式检验 QC 剔除，另用真实荧光样本验证统计与导出。
- 真实明场/荧光模型、联合报告由 /api/health 验证加载成功。7×7 格计数与评估原 JSON 一致，贡献组覆盖 222/50 项特征。4,698 对同批联合七阶段 Macro-F1 实际数据为 0.511 / 0.714 / 0.806，选择集权重扫描来源于 joint/report.json；真实 BBBC048 #32898 的联合预测实时返回 Telophase。
- 1366px 桌面、390px 移动端目视核查，诊断及统计页面 390px 实测 scrollWidth=390。真实截图保存在本地 data/p0-cycle-desktop.png、data/p0-cycle-mobile.png、data/p0-diagnostics-desktop.png、data/p0-diagnostics-mobile.png、data/p0-joint-mobile.png、data/p0-qc-mobile.png、data/p0-methods-mobile.png。
- SHA-256 前后比对：artifacts/ 内全部 55 个文件及 docs/artifact-integrity.json 共 56 个文件，变动 0；既有清单的 6 项产物逐项匹配。校验记录文件 SHA-256 为 8477f92408cbd8d2449c929125b6faec2a55acb0796398fdc83825f1c7c03c74。
- 验收日志在本地 data/p0-pytest-verified.log、data/p0-build-final.log、data/p0-playwright-final.log。

## 2026-12-21 · CHO 视野与全站紧凑配色交付

- 明场教学图更换为 BBBC030v1 `images/cho40.png` 原图（CHO 分散细胞，1376×1032，CC BY 3.0），SHA-256 与提供值一致。预设直径 68 px；接口实测 22 框，1 边界框默认未选。对全部 22 框调用 /api/predict，2 可分析、15 建议复核、3 超范围、2 图像不合格；17/22（77.3%）通过适用性门控。浏览器默认 21 张批量实际质控漏斗为 21 → 16 → 0 → 0（未人工审核）；该数据用于框选裁剪练习。
- 中性色阶、50px 桌面顶栏 / 86px 移动双排、实色主按钮、视野工具条、工作台人工审核顺序、1320px 统计、1280px 模型统一。Chromium 在 1366×768、1920×1080、390×844 检查首页、已载入的两种视野、工作台、统计和周期轨迹、模型诊断，外层与关键布局无横向溢出。实际截图保存在本地 data/cho-visual.png、data/studio-visual.png、data/summary-visual.png、data/training-visual.png。
- `npm --prefix frontend run build` 通过（vue-tsc / Vite）；既有 Three.js / ECharts 大分块提示仍在。
- 最终 `node frontend/node_modules/@playwright/test/cli.js test --config frontend/playwright.config.ts --workers=2`（Vite 5173 代理 8011）37 项全部通过（1.5 分钟），含三尺寸新增断言、纯色按钮、图表导出和源代码几何检查。
- 完整后端 pytest 36 项通过，6 条环境 / 依赖提示。原 .venv 的 Python 3.11 路径不可访问，沿用上轮记录的 Anaconda Python 3.13 与现有 site-packages（sys.path.append 后 pytest.main(["backend","-q"])）完成复验。
- 同一兼容解释器以 PYTHONPATH 补充现有依赖执行 `scripts/check_deployment.py`，隔离部署通过，20 对 / 40 张内置样本预测及新 CHO 资产、荧光视野检测通过。
- `python -I _tools/links.py --skip test-results` 66 个文件、246 项链接与输入，0 断链。
- 保护文件：修改前后直接比对 15 个模型文件、既有清单所列产物及 docs/artifact-integrity.json（变化 0 项）；清单全部 6 条匹配。预训练 ZIP 与 Git HEAD blob 一致，候选卷积权重未写入。清单本身 SHA-256 为 8477f92408cbd8d2449c929125b6faec2a55acb0796398fdc83825f1c7c03c74。

## 2026-12-21 · 期末作业与开源科研工具收口验收

- 前端 `npm --prefix frontend run build` **通过**（vue-tsc 与 Vite，退出码 0）；既有 Three.js / ECharts 分块超过 500 kB 的提示仍存在。
- 后端完整 pytest 集合 **40 passed，0 failed**（6 条依赖及环境提示）。原 .venv 的 Python 3.11 基础解释器不可访问，使用 D:/Anacondaenv/python.exe（Python 3.13.5），将 .venv/Lib/site-packages 追加至 sys.path 后执行 pytest.main(["backend"])。测试含 CLI 明场递归目录、荧光单图、CSV/JSON、错误图、PCA 环向与概率独立性、恒定及少量样本退化边界。
- 独立 API 8017、Vite 5177：`npm --prefix frontend exec -- playwright test --config frontend/playwright.config.ts --workers=2`（CELLCYCLE_TEST_URL=http://127.0.0.1:5177）最终全量 **37 passed，0 failed**（1.6 min）。三尺寸 1366×768、1920×1080、390×844 均通过关键容器横向溢出断言、主柱冰川蓝及折叠标题中性/悬停色验证。包含三分段、两种环向排序、报告跨分段完整导出、模型双 Tab、视野导出和下一步审核入口、工作台去重控件。实际检查桌面及移动端 QC、轨迹与联合诊断截图。
- Notebook `notebooks/benchmark_and_error_analysis.ipynb` 使用 Anaconda Python 逐格 compile/exec，**4/4 code cells 通过**，根目录和 notebooks/ 目录均验证，真实 stdout 与执行序号已保存。4 个输入 SHA-256、当时 40 张图像指纹核验通过。20 对示例的原始 PCA 特征环向与概率相位圆相关：明场 0.6508、荧光 −0.3311（PCA 朝向任意，仅描述性对照）。
- 附加隔离部署 `scripts/check_deployment.py` 通过，20 对 / 40 张样本真实预测与内置结果吻合，模型状态及两套视野检测正常。CLI 模块帮助退出 0，文档链接检查 66 文件 / 248 链接与输入、0 断链。
- SHA-256 修改前后逐文件直接比对：artifacts/ 全部 55 个文件、当时的一项数据资产及 docs/artifact-integrity.json 合计 57 个，**0 个变化**。清单已有 6 项哈希全部匹配，清单自身 SHA-256 为 `8477f92408cbd8d2449c929125b6faec2a55acb0796398fdc83825f1c7c03c74`。未提交或推送。

## 2026-12-21 · 五项功能入口精简与统一优化

- 前端 `npm --prefix frontend run build` 最终构建退出码 0，vue-tsc 与 Vite 均通过。Three.js / ECharts 仍有既有的大分块提示。
- 使用 Vite 5177 代理本机 8011，设置 CELLCYCLE_TEST_URL=http://127.0.0.1:5177，执行 `node frontend/node_modules/@playwright/test/cli.js test --config frontend/playwright.config.ts --workers=2`，最终全量 **37 passed，0 failed**（1.9 分钟）。实际目录含 8 份 spec，均检查并同步受影响断言。覆盖项目菜单状态与旧版 JSON、.celllab 往返、ZIP、状态圆点与异常文字及刷新、四种视野图层、明场与荧光统一成像视图、两种模型诊断与联合纠偏。
- 三种视口 1366×768、1920×1080、390×844 均通过关键布局无横向溢出断言。实际 dist（8011）浏览器复查项目菜单、视野、工作台和联合视图，三个视口切换明场 / 荧光时成像视图按钮组的 x、y、宽度、高度变化均为 0 px。真实截图保存在本地 frontend/test-results/entry-*.png。
- 后端完整集合 **40 passed，0 failed**（6 条既有依赖与环境提示）。原 .venv 的 Python 3.11 解释器路径不可用（退出 103），使用 D:/Anacondaenv/python.exe，将 .venv/Lib/site-packages 追加至 sys.path，执行 pytest.main(["backend","-q"])。
- `scripts/check_deployment.py` 隔离部署通过。首次 PYTHONPATH 前置依赖导致 Python 3.11 的 pydantic_core 与 3.13 不兼容，重试通过临时 sitecustomize 将依赖追加到 sys.path，使用相同脚本与全部原始断言。20 对 / 40 张预计算样本与打包模型逐概率核对一致，双视野检测及联合模型就绪。
- SHA-256 修改前后比对 artifacts/ 内全部 55 个文件、当时的一项数据资产及 docs/artifact-integrity.json，合计 57 个文件，**0 个变化**。清单 6 条记录全部匹配，清单自身 SHA-256 为 `8477f92408cbd8d2449c929125b6faec2a55acb0796398fdc83825f1c7c03c74`。
- 本轮日志位于本地 data/entry-build.log、data/entry-playwright.log、data/entry-backend.log、data/entry-deployment.log。文档链接及补丁格式检查通过。未提交或推送。
