# 模型训练与评估

[返回首页](../README.md) · [使用指南](quickstart.md) · [英文简介](../README.en.md)

日常使用只需要仓库里的[预训练权重](../artifacts/pretrained.zip)。以下命令用于复现实验，在仓库根目录用 PowerShell 执行。请先按首页的 Windows 步骤安装依赖。需要保留现有权重时，请在单独的仓库副本中训练。

## 数据与训练

真实数据为 [BBBC048](https://bbbc.broadinstitute.org/BBBC048) 的 32,266 个 Jurkat 单细胞。明场模型仅输入 Ch3 明场图，不使用荧光通道。图像为 66×66 像素。真实类别、通道核验、下载校验和许可见[数据来源](data-provenance.md)。

**荧光模型**单独读取 Ch4。需要重建荧光模型时，在仓库根目录运行 `.\.venv\Scripts\python.exe -m training.fluorescence`。脚本默认读取 `data/CellCycle.zip`，文件缺失时会下载官方归档。已有内层归档可追加 `--source D:/datasets/CellCycle.zip`。脚本会生成模型和 20 张示例图，完成后重启 API。具体参数见[荧光模型重建](fluorescence-development.md#重建)。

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

## 模型评价

[Conv16 实验](../artifacts/conv16-selection.json)：在 22,586 张明场训练池图像上训练，固定选择集 1,576 张，Macro-F1 为 0.517，低于现用组合模型同一选择集的 0.618，未替换默认权重。训练池里的额外图像来自常见阶段。复现命令为 python -m training.field_candidate，需先准备明场图像。

[荧光模型 fl-1.0.0](../artifacts/fluorescence/eval_report.json) 使用 22,310 张图训练。4,840 张内部留出图中有 4,772 张通过前处理，准确率为 **80.93%**，Macro-F1 为 **0.7568**。其中后期只有 2 张，末期只有 4 张。两个通道通过前处理的样本不同，不能直接用准确率差值判断哪个模型更适合自己的图像。

**明场模型**

以下来自当前 [eval_report.json](../artifacts/eval_report.json)，比较相同的内部留出测试集。该集合已用于多轮开发报告，不是新的盲测或外部验证。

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

v0.3.1 从原训练集恢复了 3 张前期图和 2 张中期图，未新增外部样本。仅 XGBoost 用新增样本重训，随机森林对照沿用 v0.3。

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

[早期模型训练资料页记录](model-training-validation.md)仅描述只读版本，当前已支持项目内适配训练。外部数据的[第二轮核查](external-brightfield-recheck.md)没有接纳新增细胞，保持已训练模型。

当前操作与界面见[工作台说明](surface.md)。明场补样见[明场稀有阶段补充](rare-data-supplement.md)，荧光单图流程见[荧光识别说明](fluorescence-development.md)。原 v0.3 交付见[历史记录](v3-validation.md)。

[AGENTS.md](../AGENTS.md) 与 [CONTEXT.md](../CONTEXT.md) 导航开发工作区。frontend / backend / training 保存产品源码，stages 保存阶段检查和交接，_shared 保存原始约束。

代码使用 [MIT](../LICENSE)。**BBBC048 图像及包含真实缩略图的截图归 Andrew Filby，遵循 CC BY-NC-SA 3.0，不适用 MIT。** 详见[第三方许可](third-party.md)。参考研究：[Eulenberg et al., 2017](https://doi.org/10.1038/s41467-017-00623-3)；本项目不是该论文模型的复现。
