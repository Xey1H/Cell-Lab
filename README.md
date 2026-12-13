# CellCycleLab

**简体中文** · [English](README.en.md) · [使用指南](docs/quickstart.md) · [反馈问题](https://github.com/Xey1H/Cell-Lab/issues)

CellCycleLab 在本机分析明场和荧光显微图像。你可以从整张视野图中框选并批量裁剪细胞，也可以直接导入单细胞图，逐张核对周期预测，再按实验组统计各阶段的占比。

![单细胞工作台展示 Cell 41039 的明场原图、分割轮廓、带标注的后期三维示意和预测结果](docs/screenshots/quickstart/anaphase.png)

上图左侧是 Cell 41039 的明场原图，中央是分裂后期的结构示意。2D 和 3D 图用于比较不同阶段的典型结构，无法还原单个细胞的内部细节。另见 [G1 期](docs/screenshots/quickstart/g1.png)和[中期预览](docs/screenshots/quickstart/metaphase.png)。

## 快速开始

仓库已包含两个通道的预训练模型和示例项目，无需下载训练集。可直接[下载 ZIP](https://github.com/Xey1H/Cell-Lab/archive/refs/heads/main.zip) 并解压，或用 Git 获取源码。

```sh
git clone https://github.com/Xey1H/Cell-Lab.git
cd Cell-Lab
```

在项目根目录打开终端，任选一种方式启动。

**Docker Compose（Windows、macOS、Linux）**

运行 `docker compose up --build`，构建完成后打开 [http://127.0.0.1:8011](http://127.0.0.1:8011/)。

**本机安装**

先安装 Python 3.11 和 Node.js 24。首次安装依赖需要联网。按系统展开命令，启动后打开 [http://127.0.0.1:5173](http://127.0.0.1:5173/)。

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

## 用同一个细胞对照两种预测

首页点击 **打开完整示例**。新标签页会载入 20 个细胞的 40 张配对图，覆盖七个周期阶段。

1. 看 **Cell 32898**。明场模型预测为 G2，切换到「荧光」后，模型预测为末期。对照两个亮区和下方的灰度曲线。
2. 点「练习审核」，核对两张原图，分别记录判断。其余 19 对样本已按数据集参考标签计入统计。
3. 点「查看统计」，按通道查看阶段分布，导出 CSV 明细、SVG 图表或 HTML 报告。刷新会重置示例，需要保留时先点「项目 → 保存项目文件」。

| 视野分析 · 检查自动选框，批量裁剪 | 荧光复核 · 对照信号轮廓与灰度曲线 |
| --- | --- |
| ![荧光视野中的候选细胞与选框](docs/screenshots/quickstart/field.png) | ![Cell 32898 的两处荧光信号和灰度剖面](docs/screenshots/quickstart/fluorescence.png) |

**换用自己的图像**时，整张显微图（含 16 位 TIFF）请从「视野分析」导入，已裁好的单细胞图可直接拖入「单细胞工作台」。在「模型与微调」里，可以导出人工确认的标注，或用它们训练本项目的四阶段或七阶段适配层。

## 如何看待预测结果

两个模型只在 BBBC048 的 Jurkat 单细胞图像上做过内部测试。明场和荧光的 Macro-F1 分别为 **0.511** 和 **0.757**，通过预处理的样本不同。明场测试集只有 9 张中期图，该阶段 F1 为 0。请人工复核分裂期和其他成像条件下的预测。示例按阶段选取，不能用来估算原始群体的比例。

[模型训练与评估](docs/models.md) · [数据来源](docs/data-provenance.md) · [第三方许可](docs/third-party.md)

代码采用 [MIT](LICENSE) 许可。Andrew Filby 的 [BBBC048](https://bbbc.broadinstitute.org/BBBC048) 图像、示例项目及含这些图像的截图遵循 [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/)。荧光视野示例由 David Root 提供（CC0）。
