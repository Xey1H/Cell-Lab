# CellCycleLab

**简体中文** · [English](README.en.md)

[![CI](https://github.com/Xey1H/Cell-Lab/actions/workflows/ci.yml/badge.svg)](https://github.com/Xey1H/Cell-Lab/actions/workflows/ci.yml)
[![Code: MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE)
[![BBBC048 data and weights: CC BY-NC-SA 3.0](https://img.shields.io/badge/BBBC048%20data%20%26%20weights-CC%20BY--NC--SA%203.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc-sa/3.0/)
[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-blue.svg)](https://www.python.org/)
[![Node.js 24](https://img.shields.io/badge/Node.js-24-green.svg)](https://nodejs.org/)
[![Docker](https://img.shields.io/badge/Docker-supported-blue.svg)](Dockerfile)

[界面](#界面总览) · [功能](#核心功能) · [安装](#安装与启动) · [实操](#示例工作流) · [CLI 与 API](#命令行与接口) · [模型评估](#模型与评估) · [验证](#测试与排障) · [许可](#来源与许可)

CellCycleLab 是一个在本机离线运行的明场和核荧光显微图像分析工具。它从多细胞视野检测、裁剪候选细胞，对单细胞执行分割、形态与灰度测量，并提供经过校准的周期筛查概率、双通道融合、人工优先复核、实验组效应统计、静态拟时序环向轨迹对照及论文组合图导出。可通过浏览器工作台交互分析，也可通过无头 Python CLI 批量推理。仓库内含预训练模型和原始示例图像，常规使用无需下载训练集。

## 界面总览

![Cell 41039 明场原图、实测轮廓与分裂后期结构示意](docs/screenshots/quickstart/anaphase.png)

| 多细胞视野检测 | 双核荧光信号与灰度剖面 |
| --- | --- |
| ![荧光视野候选框](docs/screenshots/quickstart/field.png) | ![Cell 32898 双核轮廓](docs/screenshots/quickstart/fluorescence.png) |
| 特征空间投影与候选样本 | G1 阶段结构示意 |
| ![PCA 投影](docs/screenshots/quickstart/projection.png) | ![G1 三维示意](docs/screenshots/quickstart/g1.png) |

另见[分裂中期示意](docs/screenshots/quickstart/metaphase.png)。工作台使用中文界面。

系统界面区分三类信息来源。

| 标记 | 来源与用途 |
| --- | --- |
| Measured | 输入图像与分割掩膜的像素测量，例如面积、长宽比、灰度、纹理。 |
| Predicted | 模型给出的 G1、S、G2、Prophase、Metaphase、Anaphase、Telophase 七阶段概率及适用性提示，须结合图像复核。 |
| Illustrative | 2D SVG 和 3D WebGL 的典型周期结构，用于教学及阶段特征参照。示意中的细胞器及染色体空间位置来自程序化结构规则，不具备单细胞断层三维重建的含义。 |

## 核心功能

### 多细胞视野检测与空间图谱

**视野分析**（`/#/field`）支持 PNG、JPEG、8 位和 16 位 TIFF，包括多页 OME-TIFF。文件最大 64 MB，单平面不超过 1600 万像素。选择 TIFF 页码（从 1 起算）和灰度或 R/G/B 通道。等距 OME 物理标定可自动读取，其他情况手填 μm/px。

- 平场校正缓解背景梯度。明场低实心度候选通过自适应梯度包络闭合和孔洞填充估计整胞直径，荧光采用亮区阈值；距离变换与分水岭帮助分开接触细胞。
- 调节预计直径与灵敏度、补框、合框、撤销和选中候选。检测更新会替换手工修改，因此先调参数再修框。裁剪时可擦除自动框内的其他实例，选用源平面中的辅助通道测量背景校正信号。
- 裁剪统一缩放至 66 × 66 px，保留原图、页码、标定、位置和来源指纹。空间图可按周期阶段、适用性查看候选，点击回到逐张审核。
- 导出左上角为原点的坐标 CSV、QuPath GeoJSON 和 Fiji 16-bit 实例标签 TIFF（背景 0，实例从 1 编号）。手工补框没有实测实例掩膜，项目文件保留编辑记录。

### 单细胞工作台与双通道分析

**单细胞工作台**（`/#/studio`）支持单帧 PNG、JPEG、TIFF（每张 ≤ 10 MB），含 16 位及浮点灰度图。荧光裁剪图边长 16–512 px；非 66 × 66 图使用边缘中位数补方后缩放，并标注质控提示。明场后端支持 16–4096 px（总像素 ≤ 1600 万），测量使用源图尺寸，空间描述子统一缩放；单细胞页对超过 160 px 的输入提供视野分析入口。两种模型均按原生 66 × 66 训练图建立。

- 明场以 Otsu 与前景极性分割，荧光使用 Otsu、背景和峰值确定阈值。均可调整阈值或手绘多边形（荧光可绘制两个区域），实时重算测量、模型特征、概率、适用性及 TreeSHAP，人工修正后须重新确认。
- 对同一细胞配对 Ch3/Ch4。荧光原图开启「明场对照 → 叠加 → 自动对齐」，以亚像素相位互相关估计平移；对齐用于显示。联合候选将双通道对数概率融合并校准，适用性超范围时先核对单通道。
- 单样本 TreeSHAP 展示所选类别原始得分的特征贡献，明场合成两个子模型贡献；灰度剖面沿荧光双亮区形心连线采样，可悬停回查像素。
- 3D WebGL 使用实测轮廓的平滑径向近似约束外形底座，支持旋转、缩放、结构标注与模拟荧光。二维示意可导出可编辑 SVG，三维视图可导出 PNG。阶段预览保留原始预测。

### 批量处理与实验统计

**批量与统计**（`/#/analysis`）一次最多导入 5,000 张单图或 2,500 对图，分块写入检查点，支持继续未完成批次。在审核队列按不确定度和形态多样性选择「高价值优先审核」（Top 12），核对低置信、分歧、分裂期或适用性异常样本。人工确认、改判采用、排除和无法判断均留痕，`Ctrl + Enter` 保存并转到同通道下一张。符合规则的间期预测可批量采用和撤销。

- 四步质控损耗漏斗：总数 → 质控通过 → 已采用 → 纳入统计。七阶段组成含不确定的 M 类，四阶段将前期至末期合并为 M。分布报告含 Wilson 95% 区间。
- 周期效应含有丝分裂指数（MI）、G2/G1 及 Jeffreys 平滑的 $\log_2\mathrm{FC}$（每类 0.5 伪计数，双零留空）。组间样本级检验使用 $\chi^2$、2 × 2 稀疏表 Fisher 精确检验或固定边际 Monte Carlo Fisher–Freeman–Halton（种子 73，9,999 次，加一校正）。
- 生物学重复等权汇总阶段占比，报告均值、样本标准差和重复散点。独立重复可进行 Welch *t*、Mann–Whitney *U*、Kruskal–Wallis 检验。组间检验要求人工确认、分组完整和独立性；同一视野细胞不作为独立重复。
- 散点框选设门可回查缩略图及原视野；PCA 特征投影和 2N/4N 参考双峰（至少 20 条信号、双高斯 BIC 优于单高斯时显示）供探索。
- 有监督概率相位排序以七个等距阶段中心的概率圆均值及有界近邻特征微调定位；无监督排序以标准化实测特征的 PC1/PC2 原始极角定位。Jammalamadaka–Sarma 圆形相关系数比较匹配点，有效点不足或退化时留空。该轨迹是横截面样本的相对顺序。
- 论文组合图 A/B/C 分别为源视野、代表细胞和散点或重复对比，支持 SVG、300 DPI PNG 和双语图注。离线 HTML 含完整统计、逐图记录及中英文 Methods，注明通道、版本、实际纳入规则、检验和模型 SHA-256 校验摘要。

### 模型诊断与项目内局部适配

**模型与微调**（`/#/training`）读取真实评价报告，呈现 7 × 7 行归一化混淆矩阵、按生物学分组的全局特征重要性、双通道融合权重扫描及同批留出集对照。

人工审核标注可按通道导出 ZIP（图像、`labels.csv`、`measurements.csv`）。冻结主干模型，在 222 维明场或 50 维荧光特征及对数概率上拟合类别均衡 L2 逻辑回归。四阶段模式先合并 M 概率；旧项目缺特征时仅用概率。每类至少 3 张不同人工确认图像，重复指纹冲突会中止。来源分组条件满足时执行 `StratifiedGroupKFold` 三折评估及折外温度校准，适配头保存在当前项目并供新来源样本对照。

## 安装与启动

获取源码（也可[下载 ZIP](https://github.com/Xey1H/Cell-Lab/archive/refs/heads/main.zip)）。

```sh
git clone https://github.com/Xey1H/Cell-Lab.git
cd Cell-Lab
```

### Docker Compose

Windows、macOS、Linux 安装 Docker 与 Compose 后，在项目根目录执行。

```sh
docker compose up --build
```

打开 [http://127.0.0.1:8011/](http://127.0.0.1:8011/)。镜像包含已构建前端、后端、示例图像和预训练包，项目快照保存在命名卷 `projects`。停止用 `docker compose down`。容器也可直接进行 CLI 推理。

### Windows PowerShell

安装 64 位 Python 3.11+（CI 使用 3.11）及 Node.js 24。首次安装依赖需要网络。

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe scripts\weights.py
npm.cmd --prefix frontend ci
powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

若未安装 3.11，可使用 `py -3 -m venv .venv` 或 `python -m venv .venv`（先确认版本 ≥ 3.11）。开发模式打开 [http://127.0.0.1:5173/](http://127.0.0.1:5173/)。

单进程模式先构建前端，再运行 Windows 启动器；已构建 UI 的 Windows 包可直接双击。

```powershell
npm.cmd --prefix frontend run build
.\Start-CellCycleLab.cmd
```

启动器依序检查 `py -3.11`、`py -3`、`python` 创建虚拟环境并安装依赖、核验模型。打开 8011 端口，后续使用保持命令行窗口开启。

### macOS

安装 Python 3.11+、Node.js 24 和 Homebrew OpenMP 运行库（XGBoost 使用）。

```sh
brew install python@3.11 node@24 libomp
# 若 node@24 未加入 PATH，先执行：
export PATH="$(brew --prefix node@24)/bin:$PATH"
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python scripts/weights.py
npm --prefix frontend ci
sh scripts/start.sh
```

### Linux

安装发行版提供的 Python 3.11+（含 venv）和 Node.js 24。Debian/Ubuntu 安装 OpenMP，其他发行版使用对应的包管理器。Node.js 可按[官方安装页](https://nodejs.org/en/download)安装；已使用 nvm 时，可运行 `nvm install 24` 与 `nvm use 24`。

```sh
sudo apt update
sudo apt install python3 python3-venv libgomp1
python3 --version
node --version
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python scripts/weights.py
npm --prefix frontend ci
sh scripts/start.sh
```

若发行版默认 Python 低于 3.11，请安装 3.11 或更新版本并用它创建虚拟环境。macOS/Linux 开发模式均打开 5173，按 Ctrl+C 停止。

### 开发与生产服务

| 模式 | 进程与端口 |
| --- | --- |
| 开发 | Vite 5173 代理 API 至 Uvicorn 8011，修改前端源码自动更新。 |
| 生产 | 前端构建后 Uvicorn 同时提供网页和 API，默认 8011，无需常驻 Vite。 |

macOS/Linux 的单进程命令如下。在 Windows 中用 `.\.venv\Scripts\python.exe` 替换 Python 路径。

```sh
npm --prefix frontend run build
.venv/bin/python scripts/weights.py
.venv/bin/python -m uvicorn backend.web:app --host 127.0.0.1 --port 8011
```

| 配置 | 默认值与含义 |
| --- | --- |
| `PORT` | 5173，Unix 开发脚本的 Vite 端口；PowerShell 使用 `-WebPort`。 |
| `CELLCYCLE_API_PORT` | 8011，开发 API 与 Vite 代理端口；PowerShell 使用 `-ApiPort`。 |
| `CELL_LAB_STORAGE` | 本机 `data/projects`，存储 SQLite 快照；容器为 `/var/lib/cellcyclelab`。 |

生产端口用 Uvicorn `--port` 修改。首次及再次启动应查看 [API 健康状态](http://127.0.0.1:8011/api/health)，确认 `model_ready`、`fluorescence_ready`、`joint_ready` 均为 true。三系统 CI 与 Docker 构建检查配置在 [GitHub Actions](https://github.com/Xey1H/Cell-Lab/actions/workflows/ci.yml)。

## 示例工作流

[examples/](examples/README.md) 内有两张原始整视野图和 16 对（32 张）BBBC048 原始配对图，覆盖七阶段。软件启动后直接导入文件。

### A. 从视野到空间分布

1. 在「视野分析」先选明场，拖入 [CHO 明场视野](examples/fields/brightfield_cho_cells.png)（1376 × 1032 px）。默认自动直径约 58 px，通常得到 18–26 个候选。可设 68 px 对照（冻结自检为 22 框）。
2. 检查边缘及接触细胞，放大视野，补框或合框；必要时修改灵敏度重新检测。点「批量分析」，将选中裁剪送入审核队列。
3. 在视野页切换周期空间分布与适用性图层，点击单细胞回查预测与人工标签。导出坐标 CSV、GeoJSON 或实例 TIFF。
4. 切换荧光，导入 [人细胞有丝分裂视野](examples/fields/fluorescence_human_mitosis.tif)（512 × 512 px）。默认直径 10 px，冻结自检为 311 框。检查邻胞、分裂双核和边缘候选后再分析。

上述两张视野用于操作演示，缺少本项目的逐细胞阶段真值。

### B. 同一细胞的双通道分歧与联合预测

1. 打开「批量与统计 → 批量列表」，选择「双通道配对」。全选 [paired_cells](examples/paired_cells/) 的 32 张 JPEG。文件名如 `32898_Ch3.ome.jpg` 和 `32898_Ch4.ome.jpg`，共同的数字为 Cell ID。
2. 在审核队列筛选双通道预测分歧，打开 Cell **#32898**。其参考阶段为 Telophase。

| 通道 | 筛查阶段 | 概率 |
| --- | --- | ---: |
| 明场 Ch3 | G2 | 51.3% |
| 荧光 Ch4 | Telophase | 99.7% |
| 双通道融合 | Telophase | 95.1% |

荧光图中两个亮区形心相距 18.8 px。检查 A/B 连线上的灰度剖面，启用明场叠加与自动对齐，并点击「双通道联合」。调整显示亮度或伪彩不改变原始测量。参考标签、信号轮廓与概率一起用于人工确认。

3. 在人工审核区确认或改判、采用，或标记无法判断。选择分组、配对与备注填写实验组及重复编号；对真实独立实验再执行组间检验。
4. 进入「实验统计」，检查漏斗、已采用阶段分布与效应。切换「交互图表与轨迹」，比较有监督概率相位与无监督 PCA 环向排序，框选定位样本。在具有独立组及合适重复的项目中进行统计检验；精选例图不能用作真实总体比例或独立生物学重复。
5. 通过「明细与 Methods」查看全部记录，导出 CSV、HTML、SVG 等，或在有源视野的项目生成论文组合图。用「项目 → 保存项目 (.celllab)」归档，之后可打开继续分析。

详见[使用指南](docs/quickstart.md)和[示例参考标签](examples/README.md)。

## 命令行与接口

### 无头 CLI

在根目录使用虚拟环境的 Python。以下用 `python` 表示已激活虚拟环境的解释器（或替换为其完整路径）。

```sh
python scripts/weights.py
python -m backend.cli predict examples/paired_cells/32898_Ch3.ome.jpg --modality brightfield --out brightfield.csv --json brightfield.json
python -m backend.cli predict examples/paired_cells/32898_Ch4.ome.jpg --modality fluorescence --out fluorescence.csv
python -m backend.cli predict examples/paired_cells --modality brightfield --out paired-ch3.csv
python -m backend.cli predict examples/paired_cells --modality fluorescence --out paired-ch4.csv --json paired-ch4.json
```

| 参数 | 说明 |
| --- | --- |
| `source` | 本地单细胞 PNG、JPEG、TIFF，或递归扫描目录，每图 ≤ 10 MB。 |
| `--modality` | 必填，`brightfield` 或 `fluorescence`。混合目录自动过滤文件名含另一通道 Ch3/Ch4 后缀的图，未标明通道的文件全部按指定通道分析。联合预测使用 Web 或 `/api/joint`。 |
| `--out` | 必填，输出 UTF-8 BOM CSV 路径。 |
| `--json` | 可选，输出完整 UTF-8 JSON，路径必须与 CSV、输入文件互异，父目录需存在。 |
| `-h / --help` | 显示用法。 |

CSV 包含 `file`、`modality`、`status`（ok / measurement_only / error）、`applicability`、`predicted_stage`、`max_probability`、`review_recommended`、七列 `prob_<stage>`、测量字段及 `error`。JSON 保存通道、总数、成功/失败数，每张图的完整响应或结构化错误。退出码 0 全部获得预测，1 至少一张无预测，2 输入/输出错误。查看 `review_recommended` 后再采用阶段。

容器内 CLI 烟雾测试（CSV 写到临时容器；若需保留结果，将本机目录挂载到容器并指定该目录下的输出路径）。

```sh
docker build -t cellcyclelab:local .
docker run --rm cellcyclelab:local python -m backend.cli predict examples/paired_cells --modality brightfield --out /tmp/out.csv
```

### REST API

本机服务启动后访问 [OpenAPI 交互文档](http://127.0.0.1:8011/docs)，查看准确请求和响应 schema。

| 方法与路径 | 输入 / 用途 |
| --- | --- |
| GET `/api/health` | 服务、三套模型就绪与 SHA-256 状态 |
| POST `/api/field` | multipart `file`、`mode`、页码、分割参数；候选和裁剪 |
| POST `/api/predict` | multipart `file`，可选阈值、极性、轮廓；明场测量预测 |
| POST `/api/fluorescence/predict` | multipart `file`，可选阈值、轮廓；核荧光测量预测 |
| POST `/api/joint` | multipart `bright`、`signal`、`cell_id`；配对融合 |
| POST `/api/register` | multipart `bright`、`signal`；亚像素平移 dx/dy |
| POST `/api/experiments/compare` | JSON `rows` 列联计数；组间检验 |
| POST `/api/experiments/projection` | JSON 特征、概率及测量；PCA、环向排序、统计探索 |
| POST `/api/experiments/fit` | JSON 阶段数、通道、版本、人工标注 rows；局部适配 |
| GET `/api/model-catalog` | 模型评价、特征贡献和联合报告 |

### 可复现 Notebook

[benchmark_and_error_analysis.ipynb](notebooks/benchmark_and_error_analysis.ipynb) 四节内容：产物与示例 SHA-256 核验；同批 4,698 对留出基准与选择集权重扫描；混淆矩阵、稀有类及特征组；32 张实时预测、16 对联合推理及环相关对照。先启动本机 API，再从项目根目录或 notebooks 目录用 Python 内核逐格运行。Notebook 使用标准库，可设置 `CELLCYCLE_API_URL`。

```sh
python -m pip install jupyterlab
python -m jupyterlab notebooks/benchmark_and_error_analysis.ipynb
```

## 模型与评估

### 特征工程与训练

模型来源为 BBBC048 的 32,266 个 Jurkat 细胞，原图 66 × 66 灰度 JPEG。按细胞 ID 分层 70/15/15 划分（seed=42），选择、校准、策略及测试集合分离。

| 模型 | 输入特征与分类方式 |
| --- | --- |
| 明场 v0.3.1 | 222 维：20 项几何、灰度统计及 GLCM 纹理实测量；64 维 8 × 8 灰度网格、128 维 HOG、10 维 uniform LBP。旧形态 XGBoost 与扩训空间 XGBoost 概率各占 50%。 |
| 荧光 fl-1.0.0 | 50 维：20 项核形态、背景校正强度、径向与梯度特征，加 25%、40%、55%、70%、85% 五级强度阈值各 6 项前景面积、连通域数、次域比例、分离及主/次轴拓扑特征，使用 XGBoost。 |
| 双通道联合 | 单通道概率反温度后加权对数融合，明场权重 0.5（由独立选择集扫描确定），再用联合温度校准。 |

部署使用 [pretrained.zip](artifacts/pretrained.zip) 中固定产物。数据准备、训练、校准和推广命令详见[模型训练与评估](docs/models.md)及[数据来源](docs/data-provenance.md)。复现实验应使用独立仓库副本，避免覆盖发布产物。

### 同批配对留出集

[联合报告](artifacts/joint/report.json)针对通过两种预处理的同批 4,698 对内部测试细胞，未按新增适用性规则筛除。Macro-F1 为各阶段 F1 的等权平均。

| 模型 | 七阶段 Macro-F1 | 四阶段 Macro-F1 |
| --- | ---: | ---: |
| 明场 | 0.511 | 0.677 |
| 荧光 | 0.714 | 0.730 |
| 联合 | **0.806** | **0.778** |

### 单通道完整可用测试集

| 通道 | 训练图像 | 测试图像 | 准确率 | 七阶段 Macro-F1 |
| --- | ---: | ---: | ---: | ---: |
| [明场 Ch3](artifacts/eval_report.json) | 9,851 | 4,707 | 75.08% | 0.511 |
| [荧光 Ch4](artifacts/fluorescence/eval_report.json) | 22,310 | 4,772 | 80.93% | 0.757 |

单通道通过预处理的集合不同，同样本比较应参考上表。明场温度校准使测试 top-label ECE 从 0.0587 降至 0.0243。策略接受覆盖率 46.51%，接受部分准确率 88.53%，均为内部报告。

### 已知局限

- 数据源限于单一 Jurkat 悬浮细胞的成像流式数据，细胞 ID 留出测试属于内部验证。明场中期仅 9 张（F1=0），荧光后期仅 2 张、末期 4 张。高置信候选仍必须复核，尤其是稀有分裂子期。
- 跨显微镜、细胞系、染色和获取条件时，输入分布会变化。适用性门控依据训练参考特征范围与图像质量，分为可分析、建议复核、超范围和不合格；结合原图、人工审核及独立标注局部适配评估。
- 荧光 8 位积分灰度为分割像素之和，高位深输入先按单图动态范围线性归一化。未用统一染色、曝光和已知倍性对照校准时不能定量解释绝对 2C/4C DNA 含量。
- 传统阈值及分水岭对高密度粘连组织切片容易漏检或误拆/合并。多页 TIFF 按页处理，不自动推断时间或 Z 轴。静态拟时序角度不能推断真实时间、DNA 复制进度或因果关系。
- 2D/3D 细胞器位置、数目、内部分布是典型示意；真实轮廓驱动外形有平滑误差，凹形和重叠目标尤其明显。

## 测试与排障

### 目录结构

```text
Cell-Lab/
├── frontend/       Vue 3、TypeScript、Vite、Three.js、ECharts 工作台与 Playwright 测试
├── backend/        FastAPI、图像处理、预测、统计、本机项目库及 CLI
├── training/       数据准备、训练、校准、基线对照与推广脚本
├── artifacts/      冻结模型包、特征 schema、划分与评价报告
├── examples/       两张原始视野及 16 对配对图
├── notebooks/      基准及错误分析 Notebook
├── scripts/        跨平台启动、权重校验、隔离部署、Windows 打包
├── docs/           操作、模型与来源文档及截图
├── stages/         开发阶段交付证据
└── .github/workflows/  多平台 CI 与容器推理检查
```

### 运行验证

在根目录、已安装依赖的虚拟环境中执行。后端 54 项测试，前端构建、端口隔离部署、文档链接检查。

```sh
python scripts/weights.py
python -m pytest backend -q
npm --prefix frontend ci
npm --prefix frontend run build
python scripts/check_deployment.py
python -I _tools/links.py --skip test-results
git diff --check
```

Playwright 37 项 Chromium 测试需先启动开发模式（Vite 5173 + API 8011）。源码级测试直接读取 Vite 模块，请使用开发服务器。另开终端执行。

```sh
npm --prefix frontend exec -- playwright install chromium
npm --prefix frontend exec -- playwright test --config frontend/playwright.config.ts --workers=2
```

若自定义 Vite 端口，设置 `CELLCYCLE_TEST_URL`；Unix 如 `CELLCYCLE_TEST_URL=http://127.0.0.1:5174`，PowerShell 如 `$env:CELLCYCLE_TEST_URL='http://127.0.0.1:5174'`。CI 三平台运行权重校验、全量后端、构建、隔离部署与链接检查，Ubuntu 另构建镜像并实际执行 CLI。

### 常见问题

**批量完成后，实验统计为什么为 0？** 正式统计使用质控通过且已采用的阶段。审核队列中确认或改判采用；未审核可预览，策略采用可能暂停组间检验。

**macOS/Linux 提示 OpenMP 库缺失？** macOS 安装 `brew install libomp`，Debian/Ubuntu 安装 `sudo apt install libgomp1` 后重启。[XGBoost 安装说明](https://xgboost.readthedocs.io/en/stable/install.html)。

**.celllab 与结果包 .zip 有什么区别？** .celllab 保存项目的源图、裁剪、掩膜、分组和复核状态，可重新打开编辑。结果 ZIP 用于传递结果表、图表及报告；模型与微调的标注 ZIP 专用于审核图和标签。

**端口被占用？** PowerShell 使用 `-ApiPort 8012 -WebPort 5174`；Unix 用 `CELLCYCLE_API_PORT=8012 PORT=5174 sh scripts/start.sh`。单进程启动时修改 `--port 8012`；Compose 修改宿主端口映射（容器端仍为 8011）。

**API 就绪但模型不可用？** 检查健康接口中的三项状态和 SHA-256。运行 `python scripts/weights.py`；若提示文件不匹配，请先另存自有权重，再移动冲突文件以从预训练包恢复。重启服务。

## 来源与许可

| 内容 | 来源 | 许可 |
| --- | --- | --- |
| 原创源码 | CellCycleLab | [MIT](LICENSE) |
| Ch3/Ch4 原图、标签、衍生权重和含原图截图 | Andrew Filby，[BBBC048](https://bbbc.broadinstitute.org/BBBC048) | [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/) |
| CHO DIC 原始视野 | Peter Horvath 与 Krisztián Koós，[BBBC030v1](https://bbbc.broadinstitute.org/BBBC030) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| 人细胞荧光视野 | David Root，[human_mitosis](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.human_mitosis) | CC0 |

完整归属见[第三方许可](docs/third-party.md)。引用数据或方法时请保留原始作者及许可。

- Filby et al. (2011). An imaging flow cytometric method for measuring cell division history and molecular symmetry during mitosis. [Cytometry A](https://doi.org/10.1002/cyto.a.21091).
- Blasi et al. (2016). Label-free cell cycle analysis for high-throughput imaging flow cytometry. [Nature Communications](https://doi.org/10.1038/ncomms10256).
- Eulenberg et al. (2017). Reconstructing cell cycle and disease progression using deep learning. [Nature Communications](https://doi.org/10.1038/s41467-017-00623-3).
- Koós et al. (2016). DIC image reconstruction using an energy minimization framework to visualize optical path length distribution. [Scientific Reports](https://doi.org/10.1038/srep30420).

欢迎通过 [GitHub Issues](https://github.com/Xey1H/Cell-Lab/issues) 报告问题，附安装平台、Python/Node 版本、复现步骤及可共享的输入图像或日志。
