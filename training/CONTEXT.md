# training — 真实数据准备、划分、训练与评价

按[开发阶段](../CONTEXT.md)进入契约。明场使用 BBBC048 Ch3，荧光独立使用 Ch4。外部明场数据在核验图像、细分标签、来源独立性和许可后可作为候选。网页模型训练入口支持当前项目的适配训练，见 backend/experiments.py。

- `prepare_dataset.py`：准备官方数据，许可与通道见[来源](../docs/data-provenance.md)。
- `rebuild_baseline.py`、`train.py`、`blend.py`：按冻结ID复现v0.3基线与空间模型。
- `recover_rare.py`：使用[_shared/rare-recovery.json](../_shared/rare-recovery.json)校验原图、字节重复、训练ID和分割，恢复5个原先失败的稀有训练样本。
- `supplement_rare.py`：新增有效训练样本的独立候选实验，保持验证/校准/策略/测试输入不变；达标后由`promote.py`推广。
- `fluorescence.py` 从官方归档提取 Ch4 数据，按冻结细胞 ID 划分训练、校准、策略与留出集，写入独立模型产物。见[荧光重建说明](../docs/fluorescence-development.md)。

不要把既有细胞恢复、图像增强、同一细胞不同通道或公开数据镜像算成新增独立细胞。当前外部新增为0，核查与待补数据范围见[本轮补充记录](../docs/rare-data-supplement.md)。

新一轮配对明场数据核查见[外部来源复查](../docs/external-brightfield-recheck.md)；没有获得可直接补入稀有细分阶段的独立样本，因此本轮未训练。浏览官方模型资料不触发训练。field_candidate.py 为离线 Conv16 对照实验，不覆盖默认模型。
