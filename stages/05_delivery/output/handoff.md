pass

# 2026-12-22 · v0.5 最新截图及双语 README 交接

- [中文 README](../../../README.md) 与 [English README](../../../README.en.md) 按 [Blind-Review-Workbench](https://github.com/Xey1H/Blind-Review-Workbench) 实际 README 的布局重新组织，增加痛点比较、分平台折叠启动、实验统计与可复现导出、输入与快捷键表、BibTeX，保留真实模型性能、科学适用范围及数据归属。
- 生产 UI 来自 HEAD `35ae1d6`，Chromium 实际捕获 8 张 1440 × 900 @2x 截图：[后期工作台](../../../docs/screenshots/quickstart/anaphase.png)、[CHO 空间图](../../../docs/screenshots/quickstart/field.png)、[双核荧光](../../../docs/screenshots/quickstart/fluorescence.png)、[周期轨迹](../../../docs/screenshots/quickstart/trajectory.png)、[PCA 投影](../../../docs/screenshots/quickstart/projection.png)、[荧光模型诊断](../../../docs/screenshots/quickstart/diagnostics.png)、[G1 结构](../../../docs/screenshots/quickstart/g1.png)、[中期结构](../../../docs/screenshots/quickstart/metaphase.png)。参考编号 #34551 / #44601 选自当前仓库的实际 16 对示例，保留稀有阶段 M 回退语义。
- 同一 16 对配对项目完成 32 张真实图像人工参考阶段采用，统计截图显示荧光各阶段实图胶片；示例仅用于工作流演示。选择荧光混淆矩阵与特征组贡献作为诊断截图，联合留出数据由双语 README 表格呈现。
- [验收记录](check.md) 记录图像分辨率、健康接口、链接及空白校验、56 项受保护产物哈希。无需重建现有码或模型，本轮未修改产品源码，未留下捕获脚本。外层可直接检查改动并自行提交推送。

# 2026-12-22 · 跨平台与双语社区交付交接

- Unix 启动器补齐 .venv 和 npm 检查、单进程生产启动提示；PowerShell 补齐 Python 3.11+、npm、首次日志目录与 Vite 退出码检查；Windows 单进程启动器按 py -3.11、py -3、python 顺序创建并验证 Python 版本。Docker 放行并复制 examples/，构建时验证明场、荧光和联合就绪。.gitattributes 固定运行脚本换行、模型和完整性清单及原图字节。
- 新增 `.github/workflows/ci.yml`，三系统 Python 3.11 / Node 24 矩阵含 OpenMP、三套权重校验、后端、前端、无数据部署和文档检查，独立 Docker job 实际运行容器里的 CLI。使用 Node 24 运行时兼容的官方 Actions v6；外层统一复测、提交、推送后可读取 GitHub Actions 各任务结果。当前机器无 Docker，尚未在远程 macOS/Linux/Docker 执行。
- [中文 README](../../../README.md) 和 [English README](../../../README.en.md) 完成相同八个主章节，含徽章、截图、四大工具页、平台安装、实操、CLI 与 REST、Notebook、模型特征及成对/完整留出评估、方法学局限、代码目录及排障、数据许可和学术来源。同步修正快速上手的 Windows 版本要求、模型文档过期的内置示例说明。链接检查现在也验证章节锚点。
- frontend/package.json 与 backend/main.py 的描述一致。GitHub About 推荐英文：Local microscopy analysis for cell-cycle screening, single-cell measurements, paired-channel inference, and experimental statistics. 双语：本地明场与核荧光显微图像分析、细胞周期筛查、单细胞测量、双通道推理及实验统计。 Local microscopy analysis for cell-cycle screening, single-cell measurements, paired-channel inference, and experimental statistics.
- 建议 Topics：cell-cycle, single-cell, microscopy, bioimage-analysis, image-analysis, fluorescence-microscopy, cell-segmentation, flow-cytometry, xgboost, scientific-computing, fastapi, docker。
- 当前 Windows 验收：前端 build、54/54 后端、37/37 Playwright、真实隔离部署、16/16 明场 CLI、链接及锚点 0 断链、diff 检查全部通过；56 个保护文件逐文件 SHA-256 零变化。环境、命令及日志见 [check.md](check.md)。本轮没有提交或推送。

# 2026-12-22 · 单细胞工作台检查器精简交接

- Workspace / ReviewActions / session 及 base、studio、inspection、experiments 样式整理为三个分析板块。预测详情集中，七阶段 / 四阶段开关切换候选概率粒度，模型回退保留 M 及子期复核语义。适用性折叠统一复核原因、质量证据及重分析入口，删除审核区内重复原图入口、复选框、稍后复核及底部科普。
- 人工阶段默认按预测，判定保留一排确认/采用、排除和无法判断。超范围与 M 回退照旧要求显式阶段才能采用。人工确认自动设置 checked，存储版本、审核记录与策略采用兼容旧项目。分组、重复、配对及备注集中于默认收起的折叠，已审核状态保留重新审核与下一张。修正对比与历史恢复保留在全部实测指标中。
- 已同步 DESIGN、界面契约、快速上手、双语 README 以及 experiments、field、imports、workflow、titanium 测试。生产构建成功、全量 Playwright 37/37 通过，三种目标视口通过无横向溢出检查。已有 56 个保护文件 SHA-256 变化 0 项。验收命令、视觉证据与日志见 [check.md](check.md)。

# 2026-12-22 · 三项实操硬伤修复交接

- 视野自动直径：保留实心小目标与荧光估算逻辑，明场低实心度候选使用按初估直径调节的梯度包络与闭合。CHO 默认 58 px / 24 框，手动 68 px / 22 框，荧光视野 10 px / 311 框。实际目视图及性能、验收命令见 [check.md](check.md)。
- 单细胞：荧光单帧 16–512 px 高位深/不同尺寸裁剪受支持，原位深 8 位 66×66 保留原像素，其他尺寸按边缘中位数居中填充后缩放，返回规范化 image_size、原始尺寸及警告。明场 16 位/浮点单平面由测量和空间特征共享归一化逻辑；多页仍转视野页。
- 荧光阈值或轮廓修正统一调用 50 维特征构建，依据新掩膜重算实际测量、适用性、阶段、七阶段概率及 TreeSHAP。修改结果带模型训练范围复核提示，前端旧分类提示、自动直径导入测试及手调阈值回归断言已更新。
- requirements.txt 16 个直接依赖版本范围、双语 README、快速上手、示例与荧光说明同步更新。56 个保护文件 SHA-256 全部相同；32 张原图及 16 对联合的完整响应逐字节相同。
- 验收：生产 build 通过，Vite 全量 Chromium 37/37，后端 54/54，隔离部署通过，16 项 .venv 版本满足区间且 pip check 元数据无冲突。当前执行环境无法启动原 .venv 的 Python 3.11，使用 Python 3.13.5 与原依赖路径复验；跨平台新装留待外层实测。
- 本轮独立 API 已停止。Windows 拒绝终止其 Vite 子进程（PID 2604，临时端口 59091），可能仍在监听，原有服务未停止。
- 外层继续在可用的 .venv 环境完整复测并统一提交推送。本轮未提交、未推送，无需重新训练或安装依赖。

## 历史交接记录

# 2026-12-21 · 去内置图像与入门 UI 交接

- 仓库 [examples/](../../../examples/README.md) 提供两张视野原图和 16 对单细胞原图；原命名保留 Ch3 / Ch4。剔除指定四对，使用官方双模型共用留出测试集 G2 #13686 替换 #19328，保留 #32898、#44601、#47789。原始文件字节一致，目录未被 Git 忽略，等待外层收录。
- 网站保持四个科研工作区。删除原导览及配套图库组件，真实导入、项目存储、审核、统计、本地训练统一使用项目样本。历史 JSON/.celllab 恢复时丢弃旧图库专用标记，历史参考标签与人工标注仍可读。联合模型页仅使用模型目录的权重曲线和 4,698 对内部测试指标。
- 后端删除原图库路由，荧光资料只返回报告。CLI 目录扫描根据 Ch3/Ch4 文件名选择请求通道；训练脚本清理旧缓存生成。发布包包含外部图像，独立部署脚本从仓库读取实际文件并向隔离 API 上传。
- 双语 README、快速上手、第三方来源、界面设计、前后端契约及相关模型说明已更新，六张截图均来自当前生产构建的真实导入流程。
- Notebook 四个代码单元真实执行完毕，直接读取 JPEG 并调用本机预测器与投影 API，保存模型与图像指纹、实时预测、联合候选、环向对照。明场模型 0.3.1、荧光 fl-1.0.0、联合 joint-0.5.0 的冻结权重和评价产物未变。
- 生产 build、全量 Chromium 37/37、静态生产定向 5/5、Windows ZIP CRC 和 SHA-256 验证均通过。三种指定视口零横向溢出。详细验收结果及精确命令见 [check.md](check.md)。
- 外层已使用 `.venv`（Python 3.11.9）完成全量 `pytest backend`（42/42 通过）与 `scripts/check_deployment.py`（隔离部署通过），并完成文档链接检查（75 文件 / 259 项 0 断链）。当前 Windows 包位于 data/CellCycleLab-0.5-Windows.zip。

## 历史交接记录（原版本）

# 只读训练页面与来源核查交付 — 交接

新增训练页面、真实数据只读接口、模型选择资料与开发状态说明；当前已训练明场模型继续使用。科学数据侧没有合格新增样本，因此没有追加训练或捏造新指标。分别核对[页面验证](../../../docs/model-training-validation.md)和[数据来源复查](../../../docs/external-brightfield-recheck.md)。

验证：构建、10项后端检查通过；8个已有浏览器流程与2个新增训练页流程通过。完成1366、1440、1920和390px截图观察，文档使用可交付截图。当前生产模型与评价的SHA-256保持不变。


## 2026-12-11 后端启动检查

按用户要求以隐藏后台进程启动 uvicorn，监听 127.0.0.1:8011。GET /api/health 返回 status=ok、model_ready=true、model_version=0.3.1。日志在 data/server.log 与 data/server-error.log。本次只验证服务启动与模型就绪，未重复执行产品测试。


## 2026-12-11 网页访问恢复

确认8011后端正常、5173前端未启动。以隐藏后台进程启动Vite并固定5173端口。网页GET /返回HTTP 200，经前端代理的GET /api/health返回ok、model_ready=true、model_version=0.3.1。本次未改动产品源码或模型。

## 2026-12-11 GitHub 首次发布

用户指定的公开仓库 [Xey1H/Cell-Lab](https://github.com/Xey1H/Cell-Lab) 已存在且为空，现已将现有项目首次提交并推送至 main，配置 origin 与上游跟踪。首个源码提交为 a54e7f8；远端分支与该本地提交一致，并通过 GitHub API 确认 README 可访问。

发布内容包含前后端、训练脚本、锁定依赖清单、评估报告、数据划分清单、许可、截图和开发文档，共220个文件。完整原始数据、模型二进制、特征缓存、虚拟环境、node_modules、构建产物与环境密钥文件未提交。新克隆需按 README 准备数据并重建模型；本地已有模型与服务不受影响。

本轮补充克隆说明及 .env.* 忽略规则，使用 .gitattributes 保留冻结产物原始字节，防止换行转换改变校验值。前端构建、10项后端测试、145个文档链接/输入检查通过；已提交的5个冻结JSON与完整性清单SHA-256一致。常见密钥格式扫描无命中，无超过50 MB的单文件。现有依赖弃用和前端大包警告仍存在，本轮未改动产品功能或模型。

## 荧光识别发布

提交 fl-1.0.0 的网页、接口、训练脚本、留出集报告、划分清单和验证证据至 [Xey1H/Cell-Lab](https://github.com/Xey1H/Cell-Lab) 的 main 分支。原始数据、示例缓存和模型二进制由本地训练流程生成。复现命令、输入范围和实际表现见[荧光识别说明](../../../docs/fluorescence-development.md)。本地绘图小样保留为后续工作。

## 双通道工作台发布

本次提交包含 20 个配对案例的生成规则、交互修正、明场与荧光共用工作台以及只读荧光训练资料。[荧光识别说明](../../../docs/fluorescence-development.md)记录使用方式、模型适用范围和三个视图的实测检查。明场与荧光继续使用已发布版本的模型及评价，冻结的数据划分随仓库保留。

## 桌面工作台与荧光分析发布

README 使用当前桌面版的五张截图，包含明场 G1、荧光双区域与配对叠加，以及中期和末期的阶段示意。仓库首页列出两种通道的本地准备方法和评价范围，About 已补充中文简介与主题标签。首次克隆可预览结构，预测需按 README 准备对应模型。原始归档、模型权重与独立绘图小样继续保留在本地。

运行 `python -m pytest backend -q` 和 `python -I _tools/links.py --skip test-results`。前端构建及浏览器验证见[成像检查](../../03_imaging/output/check.md)。后续更换训练模型时需同时核对通道版本和内部留出集结果。

## 2026-12-12 · 桌面实验分析

批量分析支持明场、荧光和按编号配对（如 01_Ch3.ome.jpg、01_Ch4.ome.jpg）。手动关联入口在人工审核区。结果保留独立预测、参考、人工意见与最终阶段。按通道分组统计成功预测与人工采用数，支持 CSV 与离线 HTML。四阶段图按最终标签汇总，非重新计算概率。

使用说明见 README。运行 scripts/start.ps1 -ApiPort 8012 -WebPort 5174 后访问 /#/analysis。复核快捷键 Ctrl + Enter 限当前通道及同类来源。分割更新会清除当前采用状态，需复核。测试样本 32898 的两通道输出不同，已验证可对照原图与查看分歧。未改变模型或扩大输入适用范围。下一步如增加完整视野分析，需要独立验证检测和裁剪后的输入兼容性。

## 2026-12-12 · 工作台 0.4

[快速上手](../../../docs/quickstart.md)记录整视野、审核、统计、项目库及本地训练。powershell -ExecutionPolicy Bypass -File scripts/start.ps1 -ApiPort 8012 -WebPort 5174 可启动开发版。scripts/weights.py 校验并解包两套默认模型，保留已有文件。npm --prefix frontend run build 后运行 python scripts/windows_bundle.py 生成本地 data/CellCycleLab-0.4-Windows.zip。当时的包中包含两套模型和 20 组来源图像。Docker Compose 只对本机开放端口，SQLite 使用命名数据卷。

对照 20 张 Ch4 示例重复拼接为 120 格的 16 位 OME TIFF，直径 25 px 时初始 138 框，30 张裁剪分析失败。用户主动选择相邻小目标合框后 120 框均收到结果。并非独立采样或精度验证；真实实验务必检查漏检、错误拆分或合并。后续需要独立平台数据和多用户、时序功能另行验收。

## 2026-12-12 · 顶栏 GitHub 仓库入口

在顶栏项目区（保存状态左侧）增加 GitHub 仓库圆角线框图标链接，新标签页打开 [Xey1H/Cell-Lab](https://github.com/Xey1H/Cell-Lab)。桌面与窄屏高度及边框与项目按钮对齐，不挤占主导航或引起移动端横向溢出。未修改后端接口、训练代码或冻结模型产物。

## 2026-12-13 · 0.4 顶栏整合

将远端仓库入口与 0.4 新导航合并。复用 lucide-vue-next 的 Github 图标，保留新标签页跳转、无障碍名称和键盘焦点。更新本地 Windows 包。

## 2026-12-13 · 视野、审核与微调流程

默认进入视野分析，单细胞工作台在页内切换成像方式。批量与统计保留项目数据，基线评价移到模型与微调。旧荧光和评价地址保留跳转。

视野图支持保留预览调参、直径参考、拖动补框与适合画布。单细胞页任一边超过 160 px 的图可带入视野页。两张[教学示例](../../../docs/third-party.md)使用真实原始视野，仅验证交互，不能用于评价模型。外部视野裁剪仍需复核。

策略采用单独记录，可撤销并计入分布，不参与训练。未复核预览独立于正式图表，组间检验仅接受人工审核阶段。四阶段适配在拟合和推理前均先合并分裂期概率。已验证 12 张测试记录可训练、保存、恢复，并显示新来源候选。此测试使用构造标签，未测量模型准确率。下一步需要独立标注视野评估检测与阶段识别。操作见[快速上手](../../../docs/quickstart.md)。

Windows 包位于 data/CellCycleLab-0.4-Windows.zip。验证命令及范围见[检查记录](check.md)。

## 2026-12-13 · 配对图像验证

历史验证确认 Cell 32898 的明场与荧光预测存在分歧。


## 2026-12-13 · GitHub 项目介绍

中文 README.md 与英文 README.en.md 互链，均从 Windows、macOS、Linux 或 Docker Compose 启动，使用 Cell 32898 对照两种预测。首页展示 Cell 41039 后期示意、荧光视野和信号剖面，另附 G1 及中期预览。About 使用一条中英文简介。未改动程序或模型。

批量审核和启动包说明见[使用指南](../../../docs/quickstart.md)，数据准备、训练命令和逐阶段评价见[模型文档](../../../docs/models.md)。五张截图位于 docs/screenshots/quickstart。下一步可在 macOS、Linux 和 Docker 环境分别按首页命令执行全新安装，完成后更新验证范围。

## 2026-12-13 · 扩充双语 README

首页新增输入规格表、视野修框、双通道配对、复核快捷键、统计纳入和检验条件、快照与本地适配说明。中英文版都链接两份原始评价报告。仅更新文档，未变更程序、模型、截图和仓库简介。更换模型时请同步更新两版指标和示例预测。

## 2026-12-14 · 冷冻电镜钛黑主题

[设计规范](../../../DESIGN.md)和[界面契约](../../../docs/surface.md)已同步。使用 Chromium 在 1536×880 重新截取双语 README 共用的 5 张图。视野为内置 Root-mitosis.tif，荧光为 Cell 32898，后期标注为 Cell 41039，G1 为 Cell 34551，中期为 Cell 992 的阶段预览。预览保持原有预测与参考标签。

构建、pytest、Playwright 与链接检查命令及结果见[交付检查](check.md)。验证覆盖 Windows 上的 Chromium。后续如需跨浏览器验收，可补测 Safari 和 Firefox 的毛玻璃效果。此次未改模型权重、推理过程和原图数据。

## 2026-12-14 · 精简操作与信息层级

更新[界面规范](../../../docs/surface.md)、[使用指南](../../../docs/quickstart.md)和两版 README 共用的 5 张 1536×880 截图。保留原示例来源和阶段，截图由本机 Chromium 直接采集。交付范围和命令见[检查](check.md)。交付分支为 Xey1H/Cell-Lab 的 main。

## 2026-12-15 · v0.5.0 本地交付

已更新中英文 README、快速开始、设计说明及六张截图。视野支持队列、分块检查点和 .celllab 项目往返。交互设门关联缩略图与视野。统计按独立生物学重复汇总，支持 PCA、真实细胞胶片、双语图注和 A/B/C 拼版。组间检验要求确认独立重复，荧光参考峰需对照校准。

Windows 包位于 data/CellCycleLab-0.5-Windows.zip。首次运行需要 Python 3.11 与网络。已执行 `python scripts/windows_bundle.py`。解压包在临时目录使用现有 Python 环境通过首页、模型状态与示例加载检查。未在新 Windows、macOS、Linux 或 Docker 环境试装。

本轮构建、后端和 Chromium 测试通过，命令和范围见[同阶段验收](check.md)。下一步用独立显微镜的带标注视野复核框选、适用性和分期表现。

## 2026-12-20 · 小白入口与极简文案

首页聚焦多细胞显微视野导入与自动框选裁剪；工作台、统计和模型保留示意非重建、仅筛查、样本少等科研标记。同步更新四份 Playwright spec、双语 README、快速上手和前端契约。

最终 dist 已生成，由现有 backend.web（8011）提供。全套 Vite Playwright 34/34，最终静态定向 10/10，实际 320、390、1366 px 布局已核对。额外检测 40 张示例预测与包内记录一致，权重完整性通过。隔离脚本受 Python 3.11 沙盒访问限制未执行成功，详见[本轮检查](check.md)。


## 2026-12-21 · P0 科研能力交接

完成四项能力，沿用 Cryo-EM Titanium Black 设计及可折叠分析界面。

- `backend/experiments.py` 与 ResearchLab / CycleTrajectory：7 等距相位中心（兼容 4 阶段的 M 区间中心），输入模型概率圆均值；标准化特征的近邻角度微调（0.15 权重、最多四分之一扇区），原概率 resultant length r 表示定位一致性。圆均值不可定位时省略该点；28 环形分箱三箱移动均值仅使用有限实测信号，空窗留白。静态拟时序为相对顺序，未进行活细胞追踪。
- `backend/model_catalog.py`、ModelTraining / ModelDiagnostics / JointDiagnostics：从真实报告读取计数及行归一化混淆矩阵，按全量重要性归入四个生物学特征组；使用真实选择集扫描及同批测试对照，#32898 单通道使用仓库已计算预测，联合调用在线模型实时计算。
- GroupPlot / ResearchLab / ExperimentSummary：稀疏二列使用 Fisher，较大稀疏表使用固定边际 Monte Carlo Fisher–Freeman–Halton（seed=73，9999 次，加一校正）；独立重复的 Kruskal–Wallis 及两组 Welch、Mann–Whitney U，组均值±SD、差值。展示 MI、G2/G1 和带基准的阶段比例 log2FC（每阶段 0.5 伪计数，双零留空）。
- ExperimentSummary 与 /api/health：QC 统计排除未完成、失败、超范围和不合格样本，历史人工标签仍留在项目和逐图记录。阶段组成使用质控后采用样本，实际组间检验另受独立性约束。Methods 记录通道、版本、加载产物 SHA-256 与校验状态、实际口径、组及重复编号、检验结果，并随离线 HTML 导出；历史版本哈希无法核验时明确标注。

验收：完整后端 36 项、前端构建、全量 Chromium 37 项均通过，命令及环境差异见 [check.md](check.md)。现有 .venv 的原 Python 3.11 启动失败，替代环境执行了同一测试集合；模型与报告全部 56 项 SHA-256 前后一致，未训练或改动权重。

## 2026-12-21 · 真实明场视野与全站 UI

视野教学明场改为 BBBC030v1 的 CHO 真实分散细胞场景，预设直径 68 px。原始 PNG 字节完整，许可归属见[第三方来源](../../../docs/third-party.md)；删除旧明场切片资产。检测 22 框，默认 21 框送分析，16 张通过质控。全部框的适用性分布为 2 可分析、15 建议复核、3 超范围、2 不合格。原始视野没有逐细胞真值。

重塑全站深色设计令牌与扁平控制；顶栏 50px，窄屏 86px 双排。检查器优先显示预测、候选与人工审核，补充解释移至审核之后。统计平铺 QC、组别效应、Methods，收敛统计与模型页面最大宽度，诊断图表统一令牌并保留论文印刷导出配色。更新[设计规范](../../../DESIGN.md)、[界面契约](../../../docs/surface.md)及双语使用资料。

最终构建、37 项全量 Playwright、36 项后端测试及隔离部署均通过，三种指定视口通过布局断言。保护产物校验详见[交付检查](check.md)。未写入任何预训练权重或完整性清单。

## 2026-12-21 · 期末作业与科研工具严谨性收口

- ExperimentSummary / ResearchLab：概览与统计、交互图表与轨迹、明细与 Methods 三段平级切换。质控采用状态统一，移除重复总量；离线 HTML 在任意分段均含完整漏斗、阶段分布、效应、原始预测、逐图记录和双语方法。ModelTraining 拆为内置诊断及本地适配微调。FieldLab 将坐标 CSV 纳入导出，结果就绪时提供审核队列链接；Workspace 删除重复成像模式按钮。
- base / training / experiments 等 CSS 与 spatial.ts：次要折叠与导航操作中性灰白，阶段标记使用柔和科研色板，保留阶段文字及描边；主数据柱维持 #38bdf8。趋势图用淡虚线分隔等宽区间。设计契约与中英文使用文档已同步。
- experiments.py / CycleTrajectory：保留概率圆均值及近邻微调，在同一标准化实测特征 PCA 上用 PC1/PC2 的原始极角构造无监督对照；半径归一化为 0.2–1，中心零径向点角度未定义。原始起点及方向不做标签对齐，以保持分类器输出独立。对匹配角度计算 Jammalamadaka–Sarma 圆相关，少于三点或退化时返回 null，趋势复用 28 箱环形三箱均值。静态示例所见关联只用于探索。
- backend/cli.py 直接复用两个 Predictor，支持本地图像或递归目录，输出标准 CSV 与可选 JSON，单张错误进入结果，退出码 0/1/2。新增 test_cli.py 和无监督边界测试。
- notebooks/benchmark_and_error_analysis.ipynb 的四节分析已保存真实执行输出。内置 4,698 对冻结测试基准与选择集权重扫描、7×7 行归一化混淆矩阵、稀有类及特征组、20 对实例独立复核。#32898 由明场 G2 到荧光 Telophase，归档概率反温度后复算联合 Telophase 约 95.1%，实时联合 API 也验证 Telophase。原始 PCA 圆相关明场 0.6508、荧光 −0.3311，轴向任意且例图经阶段挑选，未用于外部验证。
- 最终构建、后端 40/40、Playwright 37/37、Notebook 4/4、隔离部署与 0 断链全部通过。完整命令、解释器差异和 57 个文件 SHA-256 零变化证据见 [check.md](check.md)。未改动权重及真实评价产物，未提交或推送。

验收临时 API 8017 已关闭。Windows 拒绝终止本轮 Vite 的两个子进程，端口 5173/5177 仍可能被占用；原有 8011 API 未被停止。

## 2026-12-21 · 五项功能入口精简与统一优化

- App / shell：保存状态归入项目菜单标题副标题，双通道就绪时顶栏保留蓝色圆点，状态提示含版本并支持点击刷新；未就绪时显示警告文字。项目菜单常用操作统一为 .celllab 保存和 .zip 结果导出，旧版 JSON 在高级折叠中；打开本地项目继续支持两种格式。
- FieldLab / experiments：载入视野后的重复标题移除。画布顶部四种图层采用分段选择，窄屏自动调整。
- Workspace / studio：明场、荧光采用同一组「原图与轮廓」「2D 示意」「3D 示意」，保留样本库折叠与成像控制。
- ModelTraining / ModelDiagnostics / JointDiagnostics / BaselineEvaluation / training：内置模型用三段切换；单通道直接呈现真实评估与逐阶段表（明场取 per_class），完整明场评价可查看随机森林及其他基线，荧光 JSON 下载保留。联合诊断打开即显示扫描曲线、4,698 对同批测试表及 #32898 配对细胞实时纠偏。规划模型占位从主入口移除，本地适配微调仍为独立分段。
- 同步 DESIGN、工作台契约、快速上手、中英文 README 及 8 份浏览器测试。最终构建、37/37 Chromium、40/40 后端、隔离部署、三视口布局检查、57 文件 SHA-256 零变化均通过。命令、环境及限制见 [验收检查](check.md)。

本轮为入口与显示层优化，科研权重、冻结评估与训练记录均保持原始字节。
