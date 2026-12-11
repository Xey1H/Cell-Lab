# CellCycleLab

上传单细胞明场或同类 Ch4 荧光裁剪图，检查分割并查看阶段预测及对应结构示意。两个入口使用同一套单细胞工作台。G1、S、G2、前期、中期、后期和末期均可进行独立的结构示意预览。

![单细胞识别工作台](docs/screenshots/v3-studio/1366x768.png)

## 当前功能 · v0.3.1

- **细胞识别**：单图导入与拖放、真实样本库、原图与分割核对、20 项形态/纹理测量、七阶段概率和人工复核。可以修正分割、提供 μm/px 标定，并保留处理历史与人工标签。
- **细胞示意**：预测后默认显示对应阶段。其他阶段明确标为“其他阶段示意预览”，切换时保留原预测，可一键返回。支持三维/二维、结构图层、拟真/模拟荧光、旋转缩放、视角预设、聚焦、标注，以及 PNG / 可编辑 SVG 导出。
- **分析与评估**：最多 50 张批量处理、取消重试、审核队列、双样本比较、CSV / 完整 ZIP、模型对照和逐阶段精确率/召回率/F1。
- **模型训练**：查看明场组合模型、随机森林对照、荧光模型及规划模型的资料。荧光模型展示训练划分、参数、类别权重、逐阶段评价和复核策略，并支持下载完整评价 JSON。网页提供只读资料。
- **荧光识别**：支持 BBBC048 Ch4 同类型的 66 × 66 px、8 位灰度单细胞裁剪图。与明场共用样本、3D／2D／原图工作区、图层、复核和导出操作，并额外提供荧光显示增强。20 个配对案例覆盖七阶段。详见[荧光识别说明](docs/fluorescence-development.md)。
- **项目保存**：IndexedDB 自动保存、项目 JSON 导入导出、原图 SHA-256 与测量历史。旧版结果不会被静默覆盖，可使用当前模型重新分析。

独立 Cell Atlas 页面已取消；旧 `#atlas` / `#/atlas` 链接兼容跳转到识别工作台。

![中期结构示意](docs/screenshots/v3-metaphase/1366x768.png)
![二维细胞插图](docs/screenshots/v3-illustration/1366x768.png)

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
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8011
npm --prefix frontend run dev
```

启动脚本支持 `-ApiPort 8012 -WebPort 5174`，不会停止其他程序。缺少模型时仍提供图像测量和示意预览，不显示虚构概率。Linux 启动脚本见 scripts/start.sh，尚未在本环境验证。

## 数据与训练

真实数据为 [BBBC048](https://bbbc.broadinstitute.org/BBBC048) 的 32,266 个 Jurkat 单细胞，仅输入 Ch3 明场；不使用荧光通道。图像为 66×66 像素。真实类别、通道核验、下载校验和许可见[数据来源](docs/data-provenance.md)。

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

中间特征缓存按处理代码、描述特征代码、数据清单和请求 ID 校验，变更时重新计算。模型产物写入 artifacts；重启 API 后才加载新模型。旧基线 recipe 和归档评价在 artifacts/baseline-v02；模型二进制、完整数据和缓存不纳入 Git。

## 实际评价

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

染色体使用有着丝粒收缩、渐细末端和轻微表面变化的曲面。中期在赤道面分布，后期单体分离向两极，末期形成双核和连续收缩膜。染色质改为较短的局部纤维；微管按阶段连接，线粒体受膜内约束。二维插图采用错落布局、曲线染色单体和带嵴的线粒体。结构规则依据 [NCBI Bookshelf：Mitosis](https://www.ncbi.nlm.nih.gov/books/NBK26934/)。

细胞器位置、数量、内部三维形状和 DNA 含量没有从当前图像实测；形态只约束外形缩放、长宽比和方向。代表性染色体不是完整人类核型。其他阶段预览、自动播放和模拟荧光都属于示意，不表示同一个细胞被连续观测。

支持 PNG / JPEG / TIFF、单图最大 10 MB；不支持任意成像类型、多细胞视野或组织切片。当前模型尚无其他细胞系、批次或显微平台验证。

## 检查与目录

```powershell
npm --prefix frontend run build
.\.venv\Scripts\python.exe -m pytest backend/test_core.py -q
npm --prefix frontend exec -- playwright install chromium
npm --prefix frontend exec -- playwright test --config frontend/playwright.config.ts
.\.venv\Scripts\python.exe -I _tools/links.py
```

本轮新增的[模型训练资料页](docs/model-training-validation.md)为只读开发状态，外部数据的[第二轮核查](docs/external-brightfield-recheck.md)没有接纳新增细胞，保持已训练模型。

当前操作与界面见[工作台说明](docs/surface.md)。明场补样见[明场稀有阶段补充](docs/rare-data-supplement.md)，荧光单图流程见[荧光识别说明](docs/fluorescence-development.md)。原 v0.3 交付见[历史记录](docs/v3-validation.md)。

[AGENTS.md](AGENTS.md) 与 [CONTEXT.md](CONTEXT.md) 导航开发工作区。frontend / backend / training 保存产品源码，stages 保存阶段检查和交接，_shared 保存原始约束。

代码使用 [MIT](LICENSE)。**BBBC048 图像及包含真实缩略图的截图归 Andrew Filby，遵循 CC BY-NC-SA 3.0，不适用 MIT。** 详见[第三方许可](docs/third-party.md)。参考研究：[Eulenberg et al., 2017](https://doi.org/10.1038/s41467-017-00623-3)；本项目不是该论文模型的复现。
