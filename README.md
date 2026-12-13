# CellCycleLab

导入明场或荧光显微视野，检查候选框并批量裁剪，或直接上传单细胞图像。可人工复核周期候选，比较实验组，导出报告、标注和矢量图。

![Cell 34551 的明场原图、G1 结构示意和预测结果](docs/screenshots/desktop-review/workbench.png)

两通道的[预训练权重](artifacts/pretrained.zip)随项目提供，启动脚本校验解包，不需要先下载训练数据。完整示例项目和两张练习用视野图随应用提供。首次使用请看[快速上手 / Quick start](docs/quickstart.md)，或打开右上角「入门」学习七阶段并测验。模型训练来源仅限 BBBC048，外部图像请人工复核。

## 先试一个完整项目

启动后，在首页或「项目」菜单点 **打开完整示例**。新标签页直接载入 20 个细胞、40 张明场和荧光配对原图，覆盖七个周期阶段。无需下载数据集或运行训练。可直接查看[示例项目文件](frontend/src/assets/BBBC048.cellcycle.json)。

1. 先看 Cell 32898。明场预测 G2，切换到荧光，查看同一细胞的两块信号区域，并与数据集标签对照。
2. 点击「练习审核」，分别判断这两张图。其他 19 对已按数据集参考标签计数，标为「示例参考」。
3. 打开「查看统计」，切换通道对比分布，导出 CSV、SVG 或 HTML。示例按阶段挑选，不能用它推算总体比例或评价模型精度。

示例与自己的项目分开。刷新或点「重置示例」可重新开始。要保留练习结果，请在刷新前点「项目 → 保存项目文件」。[BBBC048 数据来源与许可](docs/third-party.md)。

## 快速启动

有 Docker Compose 的用户可在项目根目录执行 `docker compose up --build`，访问 [本机工作台](http://127.0.0.1:8011/)。容器仅映射本机端口，快照存入名为 projects 的卷。本次在 Windows 上验证了同一套编译产物、服务与独立权重加载，未实测容器构建。

Windows 启动包内双击 Start-CellCycleLab.cmd。需要 Python 3.11 和首次联网安装依赖；从源码构建该包先运行 `npm --prefix frontend ci` 和 `npm --prefix frontend run build`，再运行 `python scripts/windows_bundle.py`。包生成在 data 目录。启动包自带完整示例项目。源码开发方式见下方安装步骤。

## 当前功能 · 工作台 0.4

- **视野分析**：16 位 TIFF 与多页选取、RGB 通道、等距 OME 标定、分水岭候选检测、手动或相邻合框、补框、坐标 CSV、批量分析及原视野定位。
- **单细胞工作台**：页内可切换明场和荧光。单图任一边超过 160 px 会提示转入视野分析。支持单图导入与拖放、真实样本库、原图与分割核对、20 项形态/纹理测量、七阶段概率和人工复核。可以修正分割、提供 μm/px 标定，并保留处理历史与人工标签。
- **细胞示意**：预测后默认显示对应阶段。其他阶段标为“预览”，切换时保留原预测，可一键返回。支持三维/二维、结构图层、拟真/模拟荧光、旋转缩放、视角预设、聚焦、标注，以及 PNG / 可编辑 SVG 导出。
- **批量与统计**：最多 5000 张批量处理、取消重试、审核队列、双样本比较、分组统计、SVG 图表、CSV 与完整 ZIP。
- **模型与微调**：查看明场组合模型、随机森林对照、荧光模型及规划模型的资料。荧光模型展示训练划分、参数、类别权重、逐阶段评价和复核策略，并支持下载完整评价 JSON。项目可导出已审核标注 ZIP、训练四阶段或七阶段本地概率适配层，并独立保留原始预测。
- **荧光识别**：支持 BBBC048 Ch4 同类型的 66 × 66 px、8 位灰度单细胞裁剪图。与明场共用样本、3D／2D／原图工作区、图层、复核和导出操作，并额外提供荧光显示增强。20 个配对案例覆盖七阶段。详见[荧光识别说明](docs/fluorescence-development.md)。
- **项目保存**：IndexedDB 自动保存、SQLite 多项目快照、项目 JSON 导入导出、原图 SHA-256 与测量历史。旧版结果不会被静默覆盖，可使用当前模型重新分析。

**试一张荧光图**　在「荧光识别」里搜索 `32898`。图中两个亮区的形心相距 18.8 px，灰度曲线沿两点连线取样。把鼠标移到曲线上，原图会标出对应像素。点击 CSV 可以下载像素坐标和原始灰度。

![Cell 32898 的荧光轮廓和灰度剖面](docs/screenshots/desktop-review/fluorescence.png)

点击「明场对照」可并排查看同一编号的两张图，也可[叠加查看](docs/screenshots/desktop-review/overlay.png)。叠加按像素坐标对齐，未校正通道偏移。明场图只用于目视核对。调节亮度或伪彩不会改变灰度数据和预测结果。

独立 Cell Atlas 页面已取消；旧 `#atlas` / `#/atlas` 链接兼容跳转到识别工作台。

![中期结构示意](docs/screenshots/desktop-review/metaphase.png)
![末期二维细胞插图](docs/screenshots/desktop-review/illustration.png)

## 批量导入、配对与复核

在 **批量与统计 → 批量列表** 里先选明场、荧光或双通道配对，再填实验组并导入。单次最多 5000 张（2500 对），每页 60 张。项目不设张数上限，受内存和存储空间限制。荧光批量输入沿用单图要求。

- **双通道配对**：同一个细胞使用相同编号，例如 `01_Ch3.ome.jpg` 与 `01_Ch4.ome.jpg`。少图或重复通道会阻止本次导入。已分别导入的两个样本可以在人工审核区手动关联。两种模型独立预测，分歧可在批量页筛选。同尺寸的配对图可在荧光工作台并排查看或按像素叠加，未进行通道配准。
- **核对结果**：悬停或聚焦预测概率旁的信息图标，可查看候选阶段在对应版本内部测试集上的样本数与 F1。「相似真实案例」按同通道示例的 24 × 24 标准化灰度网格距离展示最多 5 张，排除当前示例、原文件相同和网格重复的图像。排序不使用标签，不能用作独立验证。
- **记录判断**：先检查原图与分割。勾选后可确认预测，或改选人工阶段再采用。Ctrl + Enter 保存并转到同通道下一张待审图。也可标记无法判断、排除或稍后复核。重新分析或恢复旧测量后需再次确认。
- **批量采用** 在当前筛选范围内，仅对通过模型门槛、无警告和冲突的间期预测启用。视野裁剪、示例、分裂期及已有审核草稿的样本须单独核对。策略采用计入阶段分布，单独标记来源，可撤销。它不生成训练标签，存在此类记录时暂停组间检验。
- **实验统计**：按通道和实验组对照原始预测与已采用的分布。正常项目默认不计内置示例，完整示例项目默认显示教学样本。四阶段视图直接合并四种分裂期标签为 M，不对概率重新分类。HTML 报告支持离线阅读和浏览器打印。CSV 保留配对编号、审核状态及最终阶段，未采用的阶段列留空。

## 安装与运行

当前实际环境为 Windows、Python 3.11、Node.js 24；依赖锁定在 requirements.txt 和 frontend/package-lock.json。

```powershell
git clone https://github.com/Xey1H/Cell-Lab.git
cd Cell-Lab
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm --prefix frontend ci
powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

默认前端 http://127.0.0.1:5173，API http://127.0.0.1:8011。也可分别运行：

```powershell
.\.venv\Scripts\python.exe scripts/weights.py
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8011
npm --prefix frontend run dev
```

启动脚本支持 `-ApiPort 8012 -WebPort 5174`，不会停止其他程序。缺少模型时仍提供图像测量和示意预览，不显示虚构概率。Linux 和 macOS 可在 Python 3.11 的 .venv 中安装依赖、执行 npm --prefix frontend ci，再用 sh scripts/start.sh 启动；这两种系统未在本环境验证。

按默认端口启动后，默认打开[视野分析](http://127.0.0.1:5173/#/field)。[单细胞工作台](http://127.0.0.1:5173/#/studio)可在页内切换[荧光通道](http://127.0.0.1:5173/#/studio?channel=fluorescence)。在 [API 状态页](http://127.0.0.1:8011/api/health)查看 `model_ready` 和 `fluorescence_ready`，两项分别表示明场和荧光模型是否已加载。

## 数据与训练

真实数据为 [BBBC048](https://bbbc.broadinstitute.org/BBBC048) 的 32,266 个 Jurkat 单细胞。明场模型仅输入 Ch3 明场图，不使用荧光通道。图像为 66×66 像素。真实类别、通道核验、下载校验和许可见[数据来源](docs/data-provenance.md)。

**荧光模型**单独读取 Ch4。需要重建荧光模型时，在仓库根目录运行 `.\.venv\Scripts\python.exe -m training.fluorescence`。脚本默认读取 `data/CellCycle.zip`，文件缺失时会下载官方归档。已有内层归档可追加 `--source D:/datasets/CellCycle.zip`。脚本会生成模型和 20 张示例图，完成后重启 API。具体参数见[荧光模型重建](docs/fluorescence-development.md#重建)。

**明场模型**按下面的顺序重建。前两条数据准备命令任选一条，再从 `training.rebuild_baseline` 开始依次运行。未生成本地样本库时，界面使用内置项目提供两种通道的示例。

```powershell
.\.venv\Scripts\python.exe training/prepare_dataset.py
# 已有本地数据时：
.\.venv\Scripts\python.exe training/prepare_dataset.py --source D:/datasets/CellCycle.zip
# 从归档的参数与训练 ID 重建旧基线（已有本地模型时自动跳过）：
.\.venv\Scripts\python.exe -m training.rebuild_baseline
# 扩训、按固定选择子集确定组合权重，再通过检查推广：
.\.venv\Scripts\python.exe -m training.train --per-class 3200 --output artifacts/candidate-spatial-v03
.\.venv\Scripts\python.exe -m training.blend
.\.venv\Scripts\python.exe -m training.recover_rare
.\.venv\Scripts\python.exe -m training.supplement_rare
.\.venv\Scripts\python.exe -m training.promote artifacts/candidate-rare-v031
```

原始细胞 ID 按固定 seed=42 做 70/15/15 分层划分。训练池的 G1/S/G2 每类最多取 3,200 张，稀有阶段保留全部训练样本。实际成功提取特征的训练细胞由 2,591 扩大至 9,846，再恢复5张分割失败的稀有训练图至9,851；验证 4,723、测试 4,707。选择/校准/策略子集分别为 1,576 / 1,574 / 1,573，其 ID 与旧版完全相同，不与训练和测试交叉。

新增 202 个图像描述特征：8×8 灰度块、128 维 HOG、10 维 LBP，与 20 项测量组合为 222 维输入；它们不是观测到的细胞器。归一化按单张图像计算。Random Forest 与三种权重的 XGBoost 在固定选择子集比较；最终使用旧形态模型与扩训空间模型各 50% 的概率组合，权重在选择子集选出，温度与复核门槛另在各自子集拟合。没有以测试集挑权重。

中间特征缓存按处理代码、描述特征代码、数据清单和请求 ID 校验，变更时重新计算。模型产物写入 artifacts；重启 API 后才加载新模型。旧基线 recipe 和归档评价在 artifacts/baseline-v02；除固定预训练包外，完整数据、单独的模型文件和缓存不纳入 Git。

## 实际评价

[Conv16 实验](artifacts/conv16-selection.json)：在 22,586 张明场训练池图像上训练，固定选择集 1,576 张，Macro-F1 为 0.517，低于现用组合模型同一选择集的 0.618，未替换默认权重。训练池里的额外图像来自常见阶段。复现命令为 python -m training.field_candidate，需先准备明场图像。

[荧光模型 fl-1.0.0](artifacts/fluorescence/eval_report.json) 使用 22,310 张图训练。4,840 张内部留出图中有 4,772 张通过前处理，准确率为 **80.93%**，Macro-F1 为 **0.7568**。其中后期只有 2 张，末期只有 4 张。两个通道通过前处理的样本不同，不能直接用准确率差值判断哪个模型更适合自己的图像。

**明场模型**

以下来自当前 [eval_report.json](artifacts/eval_report.json)，比较相同的内部留出测试集。该集合已用于多轮开发报告，不是新的盲测或外部验证。

| 模型 | 训练数 | 准确率 | Macro-F1 | 平衡准确率 |
|---|---:|---:|---:|---:|
| v0.2 形态基线 | 2,591 | 66.67% | 0.3541 | 46.31% |
| v0.3.1 组合模型 | 9,851 | 75.08% | 0.5107 | 51.28% |

模型选择子集 Macro-F1 为 0.5207 → 0.6185。仅扩样的 20 特征候选、仅空间描述候选均未通过超过旧版选择分数的门槛，没有直接部署。全部候选及组合对照保存在本地 artifacts/candidate-*。

| 阶段 | 测试数 | v0.3 F1 |
|---|---:|---:|
| G1 | 2,094 | 0.851 |
| S | 1,251 | 0.619 |
| G2 | 1,258 | 0.751 |
| Prophase | 89 | 0.512 |
| Metaphase | 9 | 0.000 |
| Anaphase | 2 | 0.500 |
| Telophase | 4 | 0.333 |

本轮外部新增细胞为0；前期恢复3张、中期恢复2张，后期/末期数量未增加。随机森林对照保持v0.3，新增样本仅重训XGBoost。

中期仍识别不足，稀有阶段的少量测试样本不能证明可靠性。整体改善不等于七个阶段均已精准。分割失败 ID 全部记录，评价只针对成功处理的图像。

温度校准后测试集 top-label ECE 为 0.0587 → 0.0243；温度不改变七分类 argmax。G1 和 G2 在策略子集获得门槛，其余阶段始终要求复核。测试集接受覆盖率 46.51%、接受部分准确率 88.53%，不等于全部图像准确率，更不能保证单例正确。已知参考标签冲突始终警示。方法参考 [scikit-learn 概率校准](https://scikit-learn.org/stable/modules/calibration.html)。

## 成像逻辑与边界

Vue 工作台把图像发给本地 FastAPI 服务。后端按通道分割图像并调用对应模型，前端用 Three.js 绘制三维结构，用 SVG 绘制二维插图。荧光轮廓只标记信号范围，同一阶段的荧光样本共用结构示意。核对单个样本时，请看原图和灰度剖面。

染色体使用有着丝粒收缩、渐细末端和轻微表面变化的曲面。中期在赤道面分布，后期单体分离向两极，末期形成双核和连续收缩膜。染色质改为较短的局部纤维；微管按阶段连接，线粒体受膜内约束。二维插图采用错落布局、曲线染色单体和带嵴的线粒体。结构规则依据 [NCBI Bookshelf：Mitosis](https://www.ncbi.nlm.nih.gov/books/NBK26934/)。

细胞器位置、数量、内部三维形状和 DNA 含量没有从当前图像实测；形态只约束外形缩放、长宽比和方向。代表性染色体不是完整人类核型。其他阶段预览、自动播放和模拟荧光都属于示意，不表示同一个细胞被连续观测。

单细胞 PNG / JPEG / TIFF 最大 10 MB；多细胞视野入口上限 64 MB、单平面 1600 万像素。基于阈值的候选框可能漏检或误合并，裁剪后的识别不等于整视野模型验证。当前模型尚无其他细胞系、批次或显微平台验证。

## 检查与目录

浏览器测试需要先准备两个通道的模型与示例，并启动本地服务。若使用 5174 端口，运行测试前在 PowerShell 中设置 `$env:CELLCYCLE_TEST_URL='http://127.0.0.1:5174'`。后端全部测试可用 `.\.venv\Scripts\python.exe -m pytest backend -q` 运行。

```powershell
npm --prefix frontend run build
.\.venv\Scripts\python.exe -m pytest backend/test_core.py -q
npm --prefix frontend exec -- playwright install chromium
npm --prefix frontend exec -- playwright test --config frontend/playwright.config.ts
.\.venv\Scripts\python.exe -I _tools/links.py
```

[早期模型训练资料页记录](docs/model-training-validation.md)仅描述只读版本，当前已支持项目内适配训练。外部数据的[第二轮核查](docs/external-brightfield-recheck.md)没有接纳新增细胞，保持已训练模型。

当前操作与界面见[工作台说明](docs/surface.md)。明场补样见[明场稀有阶段补充](docs/rare-data-supplement.md)，荧光单图流程见[荧光识别说明](docs/fluorescence-development.md)。原 v0.3 交付见[历史记录](docs/v3-validation.md)。

[AGENTS.md](AGENTS.md) 与 [CONTEXT.md](CONTEXT.md) 导航开发工作区。frontend / backend / training 保存产品源码，stages 保存阶段检查和交接，_shared 保存原始约束。

代码使用 [MIT](LICENSE)。**BBBC048 图像及包含真实缩略图的截图归 Andrew Filby，遵循 CC BY-NC-SA 3.0，不适用 MIT。** 详见[第三方许可](docs/third-party.md)。参考研究：[Eulenberg et al., 2017](https://doi.org/10.1038/s41467-017-00623-3)；本项目不是该论文模型的复现。
