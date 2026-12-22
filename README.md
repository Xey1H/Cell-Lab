# CellCycleLab

**简体中文** · [English](README.en.md) · [使用指南](docs/quickstart.md) · [反馈问题](https://github.com/Xey1H/Cell-Lab/issues)

CellCycleLab 在本机分析明场和荧光显微图像。你可以从整张视野图中框选并批量裁剪细胞，也可以直接导入单细胞图，逐张核对周期预测，再按实验组统计各阶段的占比。

![单细胞工作台展示 Cell 41039 的明场原图、分割轮廓、带标注的后期三维示意和预测结果](docs/screenshots/quickstart/anaphase.png)

上图左侧是 Cell 41039 的明场原图，中央是分裂后期的结构示意。2D 和 3D 图用于比较不同阶段的典型结构，无法还原单个细胞的内部细节。另见 [G1 期](docs/screenshots/quickstart/g1.png)和[中期预览](docs/screenshots/quickstart/metaphase.png)。

工作台覆盖 G1、S、G2 和有丝分裂的前期、中期、后期、末期。拖动模型可以旋转视角，打开「结构标注」能看到染色体和纺锤体的位置。按 `←` / `→` 切换示意阶段，原始预测会保留。需要制作课件时，可导出 3D 视图的 PNG 或可编辑的 2D SVG 插图。

## 快速开始

仓库已包含两个通道的预训练模型和外部展示图像，无需下载训练集。可直接[下载 ZIP](https://github.com/Xey1H/Cell-Lab/archive/refs/heads/main.zip) 并解压，或用 Git 获取源码。

```sh
git clone https://github.com/Xey1H/Cell-Lab.git
cd Cell-Lab
```

在项目根目录打开终端，任选一种方式启动。

**Docker Compose（Windows、macOS、Linux）**

运行 `docker compose up --build`，构建完成后打开 [http://127.0.0.1:8011](http://127.0.0.1:8011/)。

**本机安装**

先安装 Python 3.11–3.13 和 Node.js 24（以下命令以 3.11 为例）。首次安装依赖需要联网。按系统展开命令，启动后打开 [http://127.0.0.1:5173](http://127.0.0.1:5173/)。

<details>
<summary>Windows · PowerShell</summary>

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd --prefix frontend ci
powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

</details>

<details>
<summary>macOS · 终端</summary>

如果 XGBoost 提示缺少 `libomp`，可用 Homebrew 运行 [`brew install libomp`](https://xgboost.readthedocs.io/en/stable/install.html)，然后重新启动。

```sh
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm --prefix frontend ci
sh scripts/start.sh
```

</details>

<details>
<summary>Linux · 终端</summary>

请确认 Python 3.11 支持 `venv`。Debian 或 Ubuntu 如缺少 OpenMP 运行库，可运行 `sudo apt install libgomp1`。

```sh
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm --prefix frontend ci
sh scripts/start.sh
```

</details>

本机启动已在 Windows 验证。macOS、Linux 和 Docker 尚未实机验证。使用时保持终端开启，按 `Ctrl+C` 停止。

**再次启动**时，本机安装只需在项目根目录运行对应系统代码块的最后一行。若能打开页面却看不到预测，请检查 [API 状态](http://127.0.0.1:8011/api/health)。默认端口下，`model_ready` 和 `fluorescence_ready` 都应为 `true`。更换端口的方法见[本地运行与打包](docs/quickstart.md#本地运行与打包)。

## 用同一个细胞对照两种预测

下载仓库的 [examples/](examples/README.md)，其中有两张整视野原图和 16 对单细胞图，覆盖七个周期阶段。

1. 打开「批量与统计」，选择「双通道配对」，全选导入 `examples/paired_cells/` 的 32 张 JPEG。
2. 打开 **Cell 32898** 的明场或荧光结果，查看 G2 与 Telophase 分歧，点击「双通道联合」计算联合候选。核对原图和分割后人工确认或改判。
3. 进入「实验统计」，按通道查看阶段分布，导出 CSV、SVG 或 HTML 报告。通过「项目 → 保存项目 (.celllab)」保存工作。

在 Cell 32898 的荧光图里，A 和 B 标出了两个亮区的形心，相距约 18.8 px。灰度曲线沿两点连线取样。把鼠标移到曲线上，原图会标出对应像素。调亮画面或切换伪彩只影响显示，导出的灰度值和模型预测保持不变。

| 视野分析 · 检查自动选框，批量裁剪 | 荧光复核 · 对照信号轮廓与灰度曲线 |
| --- | --- |
| ![荧光视野中的候选细胞与选框](docs/screenshots/quickstart/field.png) | ![Cell 32898 的两处荧光信号和灰度剖面](docs/screenshots/quickstart/fluorescence.png) |

## 导入自己的图像

| 手里的数据 | 从哪里开始 | 导入前检查 |
| --- | --- | --- |
| 多细胞视野 | 视野分析 | PNG、JPEG 或 TIFF，最大 64 MB，每个平面最多 1600 万像素。支持 16 位和多页 TIFF。 |
| 一张单细胞裁剪图 | 单细胞工作台 | 每张最大 10 MB。支持单帧 PNG、JPEG、TIFF（8 位、16 位或浮点灰度）。荧光边长 16–512 px，非 66 × 66 px 图像居中补齐后缩放；明场模型按 66 × 66 px 居中裁剪图训练。 |
| 一批单细胞图 | 批量与统计 → 批量列表 | 先选通道并填写实验组。一次最多导入 5,000 张，或 2,500 对明场与荧光图。 |

### 0.5 的分析流程

- 可一次拖入多张视野，统一填写实验组和生物学重复编号。检查平场校正、邻胞擦除与辅助通道后开始分析。中断后可在批量页继续。
- 在审核队列按「高价值优先审核」找出不确定且形态不同的细胞。若只显示「分裂期 M」，请查看候选并自行判断子期。七阶段预测统计把这些样本单列为 M，超出分布的样本不自动定级。
- 在实验统计切换至「交互图表与轨迹」，拖框筛选并定位回原视野。填写重复编号后可查看各重复占比、均值和标准差。拼版可导出 SVG 和 300 DPI PNG，附中英文图注。

![16 张待审核荧光样本的 PCA 投影和当前候选阶段代表图](docs/screenshots/quickstart/projection.png)

### 从整张视野图裁剪细胞

选择成像方式，再拖入图像。多页 TIFF 先选页码，彩色图选择要分析的通道。可拖入 `examples/fields/` 中的原始视野图。CHO 明场图直接拖入即可自动估计整胞直径并框选细胞。

1. 先看自动选框。需要时展开「高级检测参数」调节「预计直径」，让金色参考圆接近图中细胞的大小。漏检较多时，把灵敏度向右调，再点「更新选框」。
2. 仔细检查靠近图像边缘和互相接触的细胞。漏掉的可用「补框」拖出方框，同一细胞被拆成两块时可手动合框。重新检测会替换手工修改，建议先调参数再修框。
3. 点「批量分析」，程序会裁剪选中的区域并缩放到 66 × 66 px。需要回查位置时，返回视野页看「周期空间分布」。点击图例筛选，点细胞进入精审。可导出坐标 CSV、QuPath GeoJSON 和 Fiji 16 位标签 TIFF。后两种格式记录自动分割实例，手动合框与补框请保留项目文件。

### 对照同一细胞的两个通道

在批量列表选择「双通道配对」，把同一细胞的图像命名为 `01_Ch3.ome.jpg`（明场）和 `01_Ch4.ome.jpg`（荧光）。两个模型独立预测，可筛选「双通道预测分歧」优先核对。在荧光原图打开「明场对照 → 叠加 → 自动对齐」，再微调平移。配准只影响显示。确认来源一致后点「双通道联合」查看融合候选。

## 从复核到统计

进入「批量与统计 → 审核队列」，打开样本，先看「原图与轮廓」。如果分割包含邻近细胞，可调整阈值或手绘轮廓后重新分析。荧光高位深图像按单图有效动态范围线性归一化；手工修正轮廓后同步重算测量、特征、预测与解释，模型基于自动分割训练，请结合原图复核。勾选「已检查原图与分割」，确认预测或改选阶段。按 `Ctrl + Enter` 保存并转到同通道下一张。证据不足时可以选「无法判断」。

**为什么分析完，统计里仍是 0？** 批量列表显示模型预测，实验统计默认只计算已采用的阶段。待审图可以先预览分布。符合条件的间期预测可批量采用并撤销，视野裁剪、分裂期和冲突样本仍需逐张复核。

在「实验统计 → 概览与统计」选通道和实验组，查看各阶段占比及 95% 置信区间。四阶段视图把前期到末期合并为 M。荧光积分灰度直方图统计的是分割区域内 8 位像素值之和，不能直接据此判定 2C 或 4C DNA 含量。

**比较处理组和对照组**时，请在导入前填写实验组。组间卡方检验要求阶段经人工确认、分组完整、观测相互独立，且每格期望计数至少为 5。同一视野中的多个细胞不能当作独立重复。若使用了批量采用的结果，仍可查看占比，组间检验会暂停。

### 保存项目与复用标注

普通项目自动保存到当前浏览器。「项目 → 本机项目管理」可搜索、改名和复制快照。换电脑请导出 `.celllab`，它按文件指纹保存原始视野、裁剪、掩膜、审核记录和结果表。旧版 JSON 仍可打开。

在「模型与微调 → 本地适配微调」按通道导出标注 ZIP，内含图像、`labels.csv` 和 `measurements.csv`。每类至少有 3 张不同的人工确认图像后，可用明场 222 维或荧光 50 维特征与对数概率拟合四阶段或七阶段适配层。旧记录缺少特征时仅用概率。批量策略采用的结果不参与训练。适配结果保存在项目内，默认模型保持不变。

## 命令行批处理（CLI）

安装项目依赖后，在根目录使用虚拟环境的 Python。若只有预训练压缩包，先运行 `python scripts/weights.py` 解包。无需启动网页服务。

```powershell
python -m backend.cli predict examples/paired_cells --modality brightfield --out results.csv --json results.json
python -m backend.cli predict ./cell.png --modality fluorescence --out fluorescence.csv
python -m backend.cli --help
```

支持本地单细胞 PNG、JPEG、TIFF 文件或递归目录。CSV 包含适用性、七阶段概率、实测指标和错误；JSON 可保留完整响应。退出码 0 表示全部得到预测，1 表示有图未得到预测，2 表示输入或输出错误。超范围候选及建议复核记录需人工核对。

## 可复现分析 Notebook

打开 [benchmark_and_error_analysis.ipynb](notebooks/benchmark_and_error_analysis.ipynb)，逐格运行四节分析即可核验内置产物、复现 4,698 对测试细胞的基准、分析混淆矩阵与特征分组，以及比较 16 对现场预测的配对图的环向排序。特征空间环向基于标准化实测向量的 PCA 原始极角，其与有监督概率相位排序的相关性仅是静态对照。先启动本机模型服务（可设置 CELLCYCLE_API_URL），无需下载训练集或安装绘图库。

## 如何看待预测结果

### 双通道在相同样本上的表现

[联合验证报告](artifacts/joint/report.json)记录了同一批 4,698 个配对细胞的内部测试。明场、荧光和联合模型的七阶段 Macro-F1 分别为 0.511、0.714 和 0.806，四阶段分别为 0.677、0.730 和 0.778。联合权重由独立的选择集确定。此处比较的是通过两种预处理的配对样本，未按新增的适用性规则筛除异常图。下表列出各单通道完整测试集上的结果。

两个模型仅在 BBBC048 的 Jurkat 单细胞图像上做过内部测试。下表只统计通过预处理的图像，两种通道的测试样本略有不同。Macro-F1 对七个阶段的 F1 取等权平均，便于看出少数类别对整体表现的影响。

| 通道 | 训练图像 | 测试图像 | 准确率 | Macro-F1 |
| --- | ---: | ---: | ---: | ---: |
| [明场 Ch3](artifacts/eval_report.json) | 9,851 | 4,707 | 75.08% | 0.511 |
| [荧光 Ch4](artifacts/fluorescence/eval_report.json) | 22,310 | 4,772 | 80.93% | 0.757 |

明场测试集仅有 9 张中期图，该阶段 F1 为 0。荧光测试集只有 2 张后期图和 4 张末期图。即使单张图的预测概率很高，遇到这些阶段或更换细胞系、显微镜时，仍应结合原图人工复核。仓库展示图像按阶段挑选，不能用来估算原始群体的比例。

[模型训练与评估](docs/models.md) · [数据来源](docs/data-provenance.md) · [第三方许可](docs/third-party.md)

代码采用 [MIT](LICENSE) 许可。Andrew Filby 的 [BBBC048](https://bbbc.broadinstitute.org/BBBC048) 图像及含这些图像的截图遵循 [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/)。明场视野示例为 BBBC030v1 CHO 分散细胞原图（Peter Horvath 与 Krisztián Koós，CC BY 3.0，可使用默认自动直径）。荧光视野示例由 David Root 提供（CC0）。
