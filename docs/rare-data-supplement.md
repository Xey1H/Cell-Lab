# 明场稀有阶段补充 · v0.3.1

2026-12-10。用户确认保持明场识别，本轮不将荧光、DIC或其他生物类型直接混入当前训练集。

## 实际完成

恢复5张曾被自动分割排除的BBBC048训练图：前期25399、19978、14981，中期30458、41621。原始图像与完整细胞轮廓可辨认，调整阈值后人工查看边界；阶段标签始终采用官方参考，没有重新宣称生物学专家标注。

| 阶段 | 原有效训练数 | 本轮有效训练数 |
|---|---:|---:|
| G1 | 3101 | 3101 |
| S | 3118 | 3118 |
| G2 | 3131 | 3131 |
| Prophase | 421 | 424 |
| Metaphase | 46 | 48 |
| Anaphase | 10 | 10 |
| Telophase | 19 | 19 |
| 合计 | 9846 | 9851 |

这是恢复5个已有细胞，不是外部新增细胞；没有生成或重复计算增强图片。原始数据仍为32266个细胞。原图SHA-256、阈值、轮廓、来源和标签记录于[_shared/rare-recovery.json](../_shared/rare-recovery.json)与本地data/curation/rare-recovery/manifest.json。原图及轮廓拼图见[恢复样本](screenshots/rare-recovery.png)，该派生图归Andrew Filby，CC BY-NC-SA 3.0。

对全体32266张原始图像做SHA-256比对，每个恢复图仅匹配其自身ID；这是字节级去重，不声称能识别所有近重复或相同生物细胞。划分ID检查确保恢复样本均来自冻结训练列表，未挪用或重新处理任何验证、校准、策略和测试细胞。

## 训练比较

仅重训新增空间特征的XGBoost，并在冻结选择子集比较与旧形态基线的概率组合。接纳条件在读测试缓存前确定：七分类Macro-F1不低于v0.3，且中/后/末期三类平均F1不下降。选择Macro-F1 0.617443 → 0.618462，稀有三类均值0.555556保持不变，因此允许推广。

相同内部测试集上，Accuracy 74.9097% → 75.0797%，Macro-F1 0.508618 → 0.510729，Balanced Accuracy 50.8669% → 51.2837%。提升幅度很小，不宣称统计显著或解决稀有阶段问题；中期测试F1仍为0，后期0.5、末期0.333。测试集沿用且已被多轮查看，不是新外部验证。

随机森林对照保持v0.3的9846张训练，本轮没有重训；评价页明确说明，不能将其视为相同新增样本条件下的重新对照。生产版本为0.3.1，v0.3已归档至artifacts/baseline-v03。候选比较与权重记录见[报告](../artifacts/candidate-rare-v031/supplement-report.json)。

复现：先按README生成v0.3空间模型、概率组合和特征缓存，再执行：

```powershell
.venv/Scripts/python.exe -m training.recover_rare
.venv/Scripts/python.exe -m training.supplement_rare
.venv/Scripts/python.exe -m training.promote artifacts/candidate-rare-v031
```

最后重启API加载模型。recover_rare共享在线分割及特征代码，调整仅针对训练输入；无适用标签时不自动从模型预测生成训练真值。supplement_rare优先引用冻结v0.3归档，缺少模型二进制时引用重建的candidate-blend-v03，不需要先将旧模型部署到线上。

## 外部来源核查

本轮已核查以下来源，尚未接纳任何外部图像。完整机器可读记录见[来源清单](../_shared/rare-source-audit.json)。

| 来源 | 核查结果 |
|---|---|
| [BBBC048](https://bbbc.broadinstitute.org/BBBC048) | 同类数据，稀有训练池已全部选入；此次只恢复5张分割失败图 |
| [HEp-2细胞周期数据](https://pmc.ncbi.nlm.nih.gov/articles/PMC13534591/) | DAPI荧光，不能作为当前明场输入 |
| [Oxford MitoPhase](https://www.robots.ox.ac.uk/~vgg/research/mitosis/data.html) | H2B-mCherry荧光，不是明场 |
| [ALFI](https://www.nature.com/articles/s41597-023-02540-1.pdf) | DIC时序及细胞分裂相关表型标签，需要额外细分标注和领域验证 |
| [DIC_dataset v1b](https://raw.githubusercontent.com/JacquesPecreaux/DIC_dataset/v1b/README.md) | 线虫单细胞胚胎，生物类型及成像方式不匹配 |
| [AICS/WTC-11相关数据说明](https://www.nature.com/articles/s41592-025-02960-4) | 有明场，但含合并阶段与计算标签，不能直接映射为所需细分真值 |

这些结果不等于断言世界上没有合适数据。大规模补充仍需要同类明场图像及可靠阶段标签或可核验下载源，尤其是后期和末期；优先包含细胞ID、原始图像、采集批次、细胞类型、成像方式、标注依据及许可。新增真实样本应按细胞/序列/批次分组，先去重，再制定新的独立评价，不能拿现有测试集补训练。

## 验证

构建通过。9项后端检查通过，新增检查覆盖恢复样本原图校验、官方标签、训练ID和保护集合；7个原有浏览器流程通过。恢复脚本及候选训练实际运行，并按冻结v0.3引用再次复现同一选择与测试结果。荧光页面新增流程的独立验证见[页面检查](fluorescence-development.md)。

BBBC048原图及其派生文件归Andrew Filby，CC BY-NC-SA 3.0；完整数据不提交Git。
