<div align="center">

# CellCycleLab

**本地离线运行的明场与核荧光单细胞周期显微分析工作台**

[![CI](https://github.com/Xey1H/Cell-Lab/actions/workflows/ci.yml/badge.svg)](https://github.com/Xey1H/Cell-Lab/actions/workflows/ci.yml)
[![Code: MIT](https://img.shields.io/badge/Code-MIT-0f766e)](LICENSE)
[![Data & Weights](https://img.shields.io/badge/Data_%26_Weights-CC_BY--NC--SA_3.0-0369a1)](docs/third-party.md)
[![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)](requirements.txt)
[![Vue + Three.js](https://img.shields.io/badge/Vue-3.5_%2B_Three.js-42b883?logo=vuedotjs&logoColor=white)](frontend/package.json)
[![Platform](https://img.shields.io/badge/Platform-Windows_%7C_macOS_%7C_Linux_%7C_Docker-475569)](#快速开始)
[![Local First](https://img.shields.io/badge/Local--First-无需登录_%C2%B7_离线推理-1d4ed8)](#快速开始)

**简体中文** · [English](README.en.md) · [快速开始](#快速开始) · [核心功能](#核心功能) · [CLI 与 API](#输入规范命令行与接口) · [统计与复现](#实验统计环向轨迹与可复现导出) · [模型基准](#双通道融合模型基准与适用边界) · [使用指南](docs/quickstart.md) · [反馈问题](https://github.com/Xey1H/Cell-Lab/issues)

</div>

---

做单细胞周期显微分析时，往往要先在 Fiji / ImageJ 里裁剪整视野，再用几段 Python 脚本分割、提取形态和灰度特征，最后把分类结果抄进统计表。明场单通道模型尤其容易将有两个子核的晚期分裂细胞归为 G2 间期；如果把同一视野的几十个细胞直接当作几十个独立生物学重复，组间检验还会面临假重复问题。

**CellCycleLab** 将视野检测、单细胞分割及像素测量、双通道配准与温度校准的对数概率融合放在同一个本机工作台。逐图核对预测后，可以按实验组和生物学重复统计、对照静态环向轨迹，导出 300 DPI 论文图和含模型 SHA-256 的双语 Methods。批量筛查也可使用无头 Python CLI，常规推理无需下载训练集。

> **全程本机离线运行，无需注册账号，无需连接云端；仓库内置三套冻结预训练模型与原始多通道显微示例图。**

![Cell 41039 明场原图、实测轮廓与分裂后期结构示意](docs/screenshots/quickstart/anaphase.png)

*上图为 BBBC048 Cell #41039。左侧 Measured 是明场原图及分割轮廓，中间 Illustrative 是以轮廓约束外形的分裂后期三维示意，右侧 Predicted 与 Measured 显示校准概率、人工审核及形态测量。依据稀有阶段的复核规则，顶部暂归为 M（88.1%），七阶段候选中 Anaphase 为 87.6%，供人工核对。*

---

## 目录

- [为什么选择 CellCycleLab](#为什么选择-cellcyclelab)
- [核心功能](#核心功能)
- [快速开始](#快速开始)
- [3 分钟跑通真实显微示例](#3-分钟跑通真实显微示例)
- [输入规范、命令行与接口](#输入规范命令行与接口)
- [实验统计、环向轨迹与可复现导出](#实验统计环向轨迹与可复现导出)
- [双通道融合、模型基准与适用边界](#双通道融合模型基准与适用边界)
- [常用快捷键](#常用快捷键)
- [项目结构与开发验证](#项目结构与开发验证)
- [引用与许可](#引用与许可)

---

## 为什么选择 CellCycleLab

| 分析环节与痛点 | ImageJ / Fiji + 手工表格 | 零散脚本 / 单通道分类器 | CellCycleLab（本机工作台 + CLI） |
| --- | --- | --- | --- |
| 多细胞视野裁剪与邻胞干扰 | 逐个选 ROI、整理坐标和标定 | 检测与裁剪各自保存，来源易丢失 | OME-TIFF 标定、平场校正、分水岭与邻胞实例擦除；QuPath GeoJSON / Fiji 16 位标签 TIFF |
| 明场晚期分裂漏判与多通道协同 | 人工并排比对同源图像 | 单通道对双核证据利用有限 | 亚像素相位互相关叠加、反温度加权对数概率融合；同批 4,698 对七阶段 Macro-F1 从 0.511 / 0.714 到 **0.806** |
| 分割误差与黑箱预测复核 | 修改轮廓后需手工更新表格 | 掩膜与预测结果容易脱节 | 阈值 / 多边形编辑，重算 222 / 50 维特征、TreeSHAP 与概率，Top 12 不确定度及多样性优先复核 |
| 分布偏移与跨实验迁移 | 逐图凭经验排除异常 | 新来源直接套用模型 | 四级适用性门控、冻结特征的 L2 逻辑回归局部适配、按来源 StratifiedGroupKFold 评估 |
| 假重复风险与统计严谨性 | 手工区分细胞、视野、重复 | 仅按细胞计数易忽略独立性 | 四步 QC 漏斗、细胞级 Fisher / Monte Carlo、重复级 Welch *t* / Mann–Whitney *U* / Kruskal–Wallis、两法环相关 |
| 论文出图与方法学追溯 | 手工拼图、记录模型参数 | 输出分散于多次运行目录 | 300 DPI PNG / 可编辑 SVG A–B–C 组合图、.celllab 归档、带 SHA-256 的 Methods、CLI 与复现 Notebook |

---

## 核心功能

| 信息标记 | 来源与用途 |
| --- | --- |
| **Measured** | 从输入图像与分割掩膜直接计算面积、长宽比、灰度、纹理等像素测量。 |
| **Predicted** | 经校准的 G1、S、G2、Prophase、Metaphase、Anaphase、Telophase 七阶段筛查概率及适用性提示，须结合图像人工复核。 |
| **Illustrative** | 程序化 2D SVG / 3D WebGL 周期结构参照。细胞器和染色体空间位置由示意规则决定，单张图无法提供断层三维重建所需的信息。 |

### 1. 多细胞视野检测与空间图谱

- **视野分析（`/#/field`）**：读取 PNG、JPEG、8 / 16 位 TIFF（含多页 OME-TIFF），逐页选择灰度或 R/G/B 通道，自动读取等距 OME 物理像素标定，亦可手填 μm/px。
- **检测与裁剪**：平场校正缓解背景梯度；明场低实心度候选通过自适应梯度包络闭合及孔洞填充估算整胞直径，荧光采用亮区阈值，距离变换与分水岭分离接触细胞。支持直径、灵敏度、补框、合框、撤销及选择；重新检测会替换手工编辑。
- **源图与邻胞**：缩放裁剪至 66 × 66 px，记录来源指纹、原图、页码、标定及坐标。可擦除自动框内其他实例，使用同尺寸已对齐的辅助平面测量背景校正信号。
- **空间图层与导出**：在原始视野、检测轮廓、周期空间分布、适用性与质量之间切换，点击候选回查审核；左上原点坐标 CSV、QuPath GeoJSON、Fiji 16 位实例标签 TIFF（背景 0，实例从 1 编号）。手工补框保存范围，缺少实测实例掩膜。

### 2. 单细胞工作台与双通道配准融合

- **逐像素测量（`/#/studio`）**：明场使用 Otsu 与前景极性，荧光使用 Otsu、背景及峰值定阈值；支持手调阈值、手绘多边形（荧光至多两个区域），重算测量、222 / 50 维特征、适用性、概率及 TreeSHAP，修正后重新审核。
- **同一细胞的双通道证据**：按 Ch3 / Ch4 的共同 Cell ID 配对，也可手动关联。荧光页「明场对照 → 叠加 → 自动对齐」以亚像素相位互相关估计平移，仅用于显示；联合预测融合通道对数概率并校准，超范围时先核对各通道。
- **逐图解释与信号剖面**：TreeSHAP 展示所选类的原始得分贡献，明场合成两个子模型贡献。荧光双亮区沿 A/B 形心连线采样，悬停剖面回查原图像素。
- **示意与复核**：实测轮廓的平滑径向近似约束 WebGL 外形，支持旋转、缩放、结构标注、模拟荧光，导出可编辑 2D SVG 或 3D PNG。阶段预览保留预测。检查器设七阶段 / 四阶段候选切换，直接确认预测、改判采用、排除或无法判断；实验组、配对与备注集中在折叠项。

### 3. 批量优先复核、实验统计与环向轨迹

- **批次（`/#/analysis`）**：每次 5,000 张或 2,500 对，四路处理，每 32 个结果写入检查点，支持继续未完成任务。每页 60 张，按通道、阶段、分歧、失败或不确定预测筛选。
- **人工优先审核**：高价值优先审核 Top 12 综合不确定度与形态多样性，核查低置信、冲突、分裂期或适用性异常。确认、改判采用、排除及无法判断均留痕。`Ctrl + Enter` 确认并转到同通道下一张。符合策略的无冲突间期预测可批量采用、撤销。
- **实验与图表**：按通道、实验组和生物学重复汇总正式纳入的阶段；散点框选、PCA 形态空间投影、七阶段代表细胞胶片、积分灰度双峰、箱线图、周期轨迹和重复对比支持探索及回查。检验与导出细节见[实验统计与复现](#实验统计环向轨迹与可复现导出)。

### 4. 模型诊断与项目内局部适配

- **模型与微调（`/#/training`）**：读取冻结的真实评价报告，呈现 7 × 7 行归一化混淆矩阵、按生物学分组的全局特征重要性、双通道融合权重扫描和同批留出评估。
- **局部适配层**：在冻结明场 222 维或荧光 50 维特征及对数概率上拟合类别均衡 L2 逻辑回归。四阶段先合并 M 概率，旧项目缺特征时使用概率。每类至少 3 张不同人工确认图像，重复指纹标签冲突时中止。
- **分组验证及标签复用**：来源分组条件满足时使用 `StratifiedGroupKFold` 三折评估及折外温度校准。适配头随项目保存，供新来源样本对照；可按通道导出审核图像、`labels.csv` 和 `measurements.csv` 的 ZIP，排除策略采用、未决及排除样本。

---

## 快速开始

需要 Python 3.11+ 和 Node.js 24（含 npm），仅首次安装依赖及构建镜像需要联网。

获取源码（也可[下载 ZIP](https://github.com/Xey1H/Cell-Lab/archive/refs/heads/main.zip)）。

```sh
git clone https://github.com/Xey1H/Cell-Lab.git
cd Cell-Lab
```

<details open>
<summary><b>Windows（一键单进程启动 / PowerShell 开发模式）</b></summary>

安装 64 位 Python 3.11+（CI 使用 3.11）及 Node.js 24。首次安装依赖需要网络。

**单进程启动**（已构建 UI 的 Windows 包可直接双击启动器）：

```powershell
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
.\Start-CellCycleLab.cmd
```

启动器依序检查 `py -3.11`、`py -3`、`python` 创建虚拟环境并安装依赖、核验模型。打开 [http://127.0.0.1:8011/](http://127.0.0.1:8011/)，后续使用保持命令行窗口开启。

**PowerShell 开发模式**

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe scripts\weights.py
npm.cmd --prefix frontend ci
powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

若未安装 3.11，可使用 `py -3 -m venv .venv` 或 `python -m venv .venv`（先确认版本 ≥ 3.11）。开发模式打开 [http://127.0.0.1:5173/](http://127.0.0.1:5173/)。

</details>

<details>
<summary><b>macOS（Homebrew + 终端）</b></summary>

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

构建后以单进程提供网页及 API

```sh
npm --prefix frontend run build
.venv/bin/python scripts/weights.py
.venv/bin/python -m uvicorn backend.web:app --host 127.0.0.1 --port 8011
```

</details>

<details>
<summary><b>Linux（Ubuntu / Debian 等）</b></summary>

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

构建后以单进程提供网页及 API

```sh
npm --prefix frontend run build
.venv/bin/python scripts/weights.py
.venv/bin/python -m uvicorn backend.web:app --host 127.0.0.1 --port 8011
```

</details>

<details>
<summary><b>Docker Compose（跨平台离线容器）</b></summary>

Windows、macOS、Linux 安装 Docker 与 Compose 后，在项目根目录执行。

```sh
docker compose up --build
```

打开 [http://127.0.0.1:8011/](http://127.0.0.1:8011/)。镜像包含已构建前端、后端、示例图像和预训练包，项目快照保存在命名卷 `projects`。停止用 `docker compose down`。容器也可直接进行 CLI 推理。

</details>

### 开发与生产服务

| 模式 | 进程与端口 |
| --- | --- |
| 开发 | Vite 5173 代理 API 至 Uvicorn 8011，修改前端源码自动更新。 |
| 生产 | 前端构建后 Uvicorn 同时提供网页和 API，默认 8011，无需常驻 Vite。 |

| 配置 | 默认值与含义 |
| --- | --- |
| `PORT` | 5173，Unix 开发脚本的 Vite 端口；PowerShell 使用 `-WebPort`。 |
| `CELLCYCLE_API_PORT` | 8011，开发 API 与 Vite 代理端口；PowerShell 使用 `-ApiPort`。 |
| `CELL_LAB_STORAGE` | 本机 `data/projects`，存储 SQLite 快照；容器为 `/var/lib/cellcyclelab`。 |

生产端口用 Uvicorn `--port` 修改。首次及再次启动应查看 [API 健康状态](http://127.0.0.1:8011/api/health)，确认 `model_ready`、`fluorescence_ready`、`joint_ready` 均为 true。三系统 CI 与 Docker 构建检查配置在 [GitHub Actions](https://github.com/Xey1H/Cell-Lab/actions/workflows/ci.yml)。

> 运行期间保持终端窗口开启。开发模式访问 5173，生产模式访问 8011；按 Ctrl+C 停止服务。

---

## 3 分钟跑通真实显微示例

[examples/](examples/README.md) 内有两张原始整视野图和 16 对（32 张）BBBC048 原始配对图，覆盖七阶段。软件启动后直接导入文件。

### A. 从视野到空间分布

1. 在「视野分析」先选明场，拖入 [CHO 明场视野](examples/fields/brightfield_cho_cells.png)（1376 × 1032 px）。默认自动直径约 58 px，通常得到 18–26 个候选。可设 68 px 对照（冻结自检为 22 框）。
2. 检查边缘及接触细胞，放大视野，补框或合框；必要时修改灵敏度重新检测。点「批量分析」，将选中裁剪送入审核队列。
3. 在视野页切换周期空间分布与适用性图层，点击单细胞回查预测与人工标签。导出坐标 CSV、GeoJSON 或实例 TIFF。
4. 切换荧光，导入 [人细胞有丝分裂视野](examples/fields/fluorescence_human_mitosis.tif)（512 × 512 px）。默认直径 10 px，冻结自检为 311 框。检查邻胞、分裂双核和边缘候选后再分析。

上述两张视野用于操作演示，缺少本项目的逐细胞阶段真值。

### B. 同一细胞的双通道分歧与联合预测

1. 打开「批量与统计 → 批量列表」，选择「双通道配对」。全选 [paired_cells](examples/paired_cells/) 的 32 张 JPEG。文件名如 `32898_Ch3.ome.jpg` 和 `32898_Ch4.ome.jpg`，共同的数字为 Cell ID。
2. 在审核队列筛选双通道预测分歧，打开 Cell **#32898**。其参考阶段为 Telophase。下表为当前冻结模型的七阶段概率，界面顶部按稀有子期复核策略退回 M。

| 通道 | 筛查阶段 | 概率 |
| --- | --- | ---: |
| 明场 Ch3 | G2 | 51.3% |
| 荧光 Ch4 | Telophase | 99.7% |
| 双通道融合 | Telophase | 95.1% |

荧光图中两个亮区形心相距 18.8 px。检查 A/B 连线上的灰度剖面，启用明场叠加与自动对齐，并点击「双通道联合」。调整显示亮度或伪彩不改变原始测量。参考标签、信号轮廓与概率一起用于人工确认。

3. 在人工审核区确认或改判、采用，或标记无法判断。选择分组、配对与备注填写实验组及重复编号；对真实独立实验再执行组间检验。
4. 进入「实验统计」，检查漏斗、已采用阶段分布与效应。切换「交互图表与轨迹」，比较有监督概率相位与无监督 PCA 环向排序，框选定位样本。在具有独立组及合适重复的项目中进行统计检验；精选例图不能用作真实总体比例或独立生物学重复。
5. 通过「明细与 Methods」查看全部记录，导出 CSV、HTML、SVG 等，或在有源视野的项目生成论文组合图。用「项目 → 保存项目 (.celllab)」归档，之后可打开继续分析。

| 多细胞视野检测 · 候选框选与空间质控 | 双通道复核 · Cell #32898 双核轮廓与灰度剖面 |
| --- | --- |
| ![多细胞视野检测 · 候选框选与空间质控](docs/screenshots/quickstart/field.png) | ![双通道复核 · Cell #32898 双核轮廓与灰度剖面](docs/screenshots/quickstart/fluorescence.png) |

*左图为 CHO 明场视野实际检测的 24 个候选，23 个非边界框送入批量分析后显示周期空间分布，金色虚线标出需核对的候选。右图为 #32898 荧光双核、灰度剖面、单通道分歧与联合 M 回退结果（95.9%）。*

详见[使用指南](docs/quickstart.md)和[示例参考标签](examples/README.md)。

---

## 输入规范、命令行与接口

### 输入格式与尺寸限制

| 分析入口 | 文件与容量 | 预处理 / 约束 |
| --- | --- | --- |
| 视野分析 | PNG、JPEG、8 / 16 位 TIFF（含 OME-TIFF）；≤ 64 MB，单平面 ≤ 1600 万像素，短边 ≥ 16 px | TIFF 页码从 1 开始，灰度或 R/G/B；读取等距 OME 标定，其他输入手填 μm/px。平面灰度按 0.1 / 99.9 百分位映射，必要时回退最小 / 最大值；部分压缩 TIFF 需转换为无压缩 TIFF。 |
| 明场单细胞 | 单帧 PNG、JPEG、TIFF，≤ 10 MB，边长 16–4096 px，总像素 ≤ 1600 万 | 源图测量，空间描述子统一缩放。工作台任一边超过 160 px 时提示转入视野分析，批量及 API 可直接处理合规裁剪。 |
| 核荧光单细胞 | 同上单帧格式，≤ 10 MB，边长 16–512 px | 以边缘背景中位数补方，平滑缩放至 66 × 66，面积、轮廓和灰度基于规范化图；非训练尺寸标注复核。 |
| 批量 / 配对 | 单次 ≤ 5,000 张 / 2,500 对 | Ch3 / Ch4 同编号配对；缺图、重复通道阻止该次导入。分块检查点支持中断后继续；项目总量受内存和存储空间限制。 |
| 项目 | .celllab 导入 ≤ 250 MB，解压 ≤ 512 MB；本机 SQLite 快照请求 ≤ 256 MB | 浏览器内保存进度，也可手工另存本机快照或归档；默认 SQLite 位于 `data/projects/library.sqlite3`。 |

两种单细胞模型均以原生 66 × 66 灰度图训练。16 位及浮点灰度输入按单图有效动态范围线性归一化，伪彩 RGB 或多页 TIFF 请先在视野页选择通道或页码。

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

---

## 实验统计、环向轨迹与可复现导出

### 质控、阶段占比与周期效应

- **纳入漏斗**：总数 → 质控通过 → 已采用 → 纳入统计。七阶段组成含未明确子期的 M，四阶段（G1/S/G2/M）将四个分裂子期合并。阶段占比报告 Wilson 95% 置信区间。
- **周期效应**：计算有丝分裂指数（MI）、G2/G1 比率以及 Jeffreys 平滑的 $\log_2\mathrm{FC}$（每类 +0.5 伪计数，双零留空）。
- **细胞级检验**：组间列联计数使用 $\chi^2$、稀疏 2 × 2 表 Fisher 精确检验，或固定边际的 Monte Carlo Fisher–Freeman–Halton（种子 73，9,999 次，加一校正）。检验仅使用人工确认、分组完整及独立观测。
- **生物学重复级检验**：每个重复的阶段占比等权汇总，报告均值、样本标准差和重复散点。适合的独立重复比较使用 Welch *t*、Mann–Whitney *U* 或 Kruskal–Wallis。来自同一视野的多细胞不当作独立重复；存在策略采用记录时暂停组间检验，Kruskal–Wallis 对比选定阶段至少需要两组、每组至少两个独立重复。小样本渐近 p 值仅供探索，多阶段重复检验需另行校正。

### 横截面轨迹与形态空间

- **散点设门与双峰参考**：可探索范围含待审核预测，排除不合格、超范围和人工排除项。拖框查看细胞缩略图及原视野；PCA 基于标准化实测特征。2N/4N 参考信号双峰需 $n \ge 20$，且双高斯 BIC 低于单高斯才显示。
- **有监督与无监督对照**：七个等距阶段中心的校准概率圆均值经有界特征近邻微调，半径表示一致性；无监督直接采用标准化特征 PC1/PC2 原始极角。Jammalamadaka–Sarma 圆形相关系数比较匹配点，点数不足或退化时留空。信号曲线按 28 个环形分箱取邻近三箱均值，空窗留白。
- **代表细胞**：胶片按七阶段展示独立真实细胞。以下截图使用 16 对配对例图，按参考阶段人工采用后，每个阶段都有缩略图。荧光 n = 16，概率相位与 PCA 原始极角圆相关约 -0.50（PCA 方向可反转）。静态排序只有相对角度，没有绝对时间单位。

| 静态拟时序环向轨迹 · 有监督与无监督 PCA 对照 | PCA 形态空间投影 · 七阶段代表细胞胶片 |
| --- | --- |
| ![静态拟时序环向轨迹 · 有监督与无监督 PCA 对照](docs/screenshots/quickstart/trajectory.png) | ![PCA 形态空间投影 · 七阶段代表细胞胶片](docs/screenshots/quickstart/projection.png) |

### 论文图与项目归档

- **论文组合图**：在有源视野的项目中生成 A/B/C 组合图（源视野、代表细胞、散点或重复对比），支持可编辑 SVG、300 DPI PNG、双语图注和科研论文 / 学术汇报 / 钛黑展示主题。
- **可追溯报告**：独立离线 HTML 包含统计、逐图记录及中英文 Methods，注明通道、模型版本、实际纳入规则、检验结果与模型 SHA-256 校验摘要；明细 CSV 可追踪配对编号、审核状态和最终阶段。
- **归档用途**：`.celllab` 保存原图、裁剪、掩膜、配对、分组及审核记录，可重新打开编辑；结果 `.zip` 包含表格、图表与报告；标注 `.zip` 按通道导出人工确认图像、标签和测量供局部适配。SQLite 可保存本机项目快照，换机前请导出项目并备份原件。

---

## 双通道融合、模型基准与适用边界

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

| 模型诊断 · 混淆矩阵与生物学特征组贡献 | 三维与二维周期参照 · G1 间期结构示意 |
| --- | --- |
| ![模型诊断 · 混淆矩阵与生物学特征组贡献](docs/screenshots/quickstart/diagnostics.png) | ![三维与二维周期参照 · G1 间期结构示意](docs/screenshots/quickstart/g1.png) |

*左图为荧光模型真实留出集诊断，矩阵同时标注行归一化比例与原计数，核分离与多级拓扑贡献占 67.7%。右图为 Cell #34551 的 G1 明场示意。另见 [Cell #44601 的分裂中期（Metaphase）示意](docs/screenshots/quickstart/metaphase.png)。*

### 适用边界与已知局限

- 数据源限于单一 Jurkat 悬浮细胞的成像流式数据，细胞 ID 留出测试属于内部验证。明场中期仅 9 张（F1=0），荧光后期仅 2 张、末期 4 张。高置信候选仍必须复核，尤其是稀有分裂子期。
- 跨显微镜、细胞系、染色和获取条件时，输入分布会变化。适用性门控依据训练参考特征范围与图像质量，分为可分析、建议复核、超范围和不合格；结合原图、人工审核及独立标注局部适配评估。
- 荧光 8 位积分灰度为分割像素之和，高位深输入先按单图动态范围线性归一化。未用统一染色、曝光和已知倍性对照校准时不能定量解释绝对 2C/4C DNA 含量。
- 传统阈值及分水岭对高密度粘连组织切片容易漏检或误拆/合并。多页 TIFF 按页处理，不自动推断时间或 Z 轴。静态拟时序角度不能推断真实时间、DNA 复制进度或因果关系。
- 2D/3D 细胞器位置、数目、内部分布是典型示意；真实轮廓驱动外形有平滑误差，凹形和重叠目标尤其明显。

---

## 常用快捷键

单细胞工作台支持以下快捷键。输入框、下拉框等正在编辑时，工作台不抢占普通按键。灰度剖面和周期轨迹的数据点可用 Tab 聚焦后操作。

| 快捷键 | 功能 | 快捷键 | 功能 |
| --- | --- | --- | --- |
| `← / →` | 切换上一 / 下一周期示意阶段 | `Space` | 播放 / 暂停周期阶段预览 |
| `R` | 重置 WebGL 视角 | `F` | WebGL 视图适合画布 |
| `Ctrl + Enter` | 确认当前阶段并转到同通道下一张待审样本 | `Esc` | 退出聚焦示意、关闭检查器抽屉或项目菜单 |
| `← / →`（剖面聚焦） | 逐像素查看灰度 | `Home / End`（剖面聚焦） | 跳到剖面线首 / 尾 |
| `Enter`（轨迹点聚焦） | 打开该细胞精审 | `Shift + 拖动`（描绘模式） | 平移原图 |

---

## 项目结构与开发验证

### 目录结构

```text
Cell-Lab/
├── frontend/             # Vue 3、TypeScript、Vite、Three.js、ECharts 工作台与 Playwright 测试
├── backend/              # FastAPI、图像处理、预测、统计、本机项目库及 CLI
├── training/             # 数据准备、训练、校准、基线对照与推广脚本
├── artifacts/            # 冻结模型包、特征 schema、划分与评价报告
├── examples/             # 两张原始视野及 16 对配对图
├── notebooks/            # 基准及错误分析 Notebook
├── scripts/              # 跨平台启动、权重校验、隔离部署、Windows 打包
├── docs/                 # 操作、模型与来源文档及截图
├── stages/               # 开发阶段交付证据
└── .github/workflows/    # 多平台 CI 与容器推理检查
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

更多专题文档：[使用指南](docs/quickstart.md) · [模型训练与评估](docs/models.md) · [数据来源与划分](docs/data-provenance.md) · [第三方许可](docs/third-party.md) · [工作台界面规范](docs/surface.md)

<details>
<summary><b>常见问题排障（FAQ）</b></summary>

**批量完成后，实验统计为什么为 0？** 正式统计使用质控通过且已采用的阶段。审核队列中确认或改判采用；未审核可预览，策略采用可能暂停组间检验。

**macOS/Linux 提示 OpenMP 库缺失？** macOS 安装 `brew install libomp`，Debian/Ubuntu 安装 `sudo apt install libgomp1` 后重启。[XGBoost 安装说明](https://xgboost.readthedocs.io/en/stable/install.html)。

**.celllab 与结果包 .zip 有什么区别？** .celllab 保存项目的源图、裁剪、掩膜、分组和复核状态，可重新打开编辑。结果 ZIP 用于传递结果表、图表及报告；模型与微调的标注 ZIP 专用于审核图和标签。

**端口被占用？** PowerShell 使用 `-ApiPort 8012 -WebPort 5174`；Unix 用 `CELLCYCLE_API_PORT=8012 PORT=5174 sh scripts/start.sh`。单进程启动时修改 `--port 8012`；Compose 修改宿主端口映射（容器端仍为 8011）。

**API 就绪但模型不可用？** 检查健康接口中的三项状态和 SHA-256。运行 `python scripts/weights.py`；若提示文件不匹配，请先另存自有权重，再移动冲突文件以从预训练包恢复。重启服务。

</details>

---

## 引用与许可

如果在研究或论文中使用 CellCycleLab，可参考以下软件引用格式。

```bibtex
@software{cellcyclelab,
  author  = {Xey1H},
  title   = {CellCycleLab: Local-First Brightfield and Nuclear-Fluorescence Cell-Cycle Microscopy Workbench},
  year    = {2026},
  version = {0.5.0},
  url     = {https://github.com/Xey1H/Cell-Lab},
  license = {MIT}
}
```

| 内容 | 来源 | 许可 |
| --- | --- | --- |
| 原创源码 | CellCycleLab | [MIT](LICENSE) |
| Ch3/Ch4 原图、标签、衍生权重和含原图截图 | Andrew Filby，[BBBC048](https://bbbc.broadinstitute.org/BBBC048) | [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/) |
| CHO DIC 原始视野及含原图截图 | Peter Horvath 与 Krisztián Koós，[BBBC030v1](https://bbbc.broadinstitute.org/BBBC030) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| 人细胞荧光视野 | David Root，[human_mitosis](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.human_mitosis) | CC0 |

完整归属见[第三方许可](docs/third-party.md)。引用数据或方法时请保留原始作者及许可。

- Filby et al. (2011). An imaging flow cytometric method for measuring cell division history and molecular symmetry during mitosis. [Cytometry A](https://doi.org/10.1002/cyto.a.21091).
- Blasi et al. (2016). Label-free cell cycle analysis for high-throughput imaging flow cytometry. [Nature Communications](https://doi.org/10.1038/ncomms10256).
- Eulenberg et al. (2017). Reconstructing cell cycle and disease progression using deep learning. [Nature Communications](https://doi.org/10.1038/s41467-017-00623-3).
- Koós et al. (2016). DIC image reconstruction using an energy minimization framework to visualize optical path length distribution. [Scientific Reports](https://doi.org/10.1038/srep30420).

欢迎通过 [GitHub Issues](https://github.com/Xey1H/Cell-Lab/issues) 报告问题，附安装平台、Python/Node 版本、复现步骤及可共享的输入图像或日志。
