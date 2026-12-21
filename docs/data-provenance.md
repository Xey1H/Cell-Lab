---
type: evidence
status: verified
---
# BBBC048 — 数据与通道核验

2026-12-10 从 [BBBC048 官方页面](https://bbbc.broadinstitute.org/BBBC048) 核验数据来源与下载链接。
官方外层 ZIP 为 1,611,429,608 bytes，含多个其他项目；通过 ZIP 中央目录与 HTTP Range 仅下载其中未压缩存储的 CellCycle.zip（180,824,533 bytes）。脚本每次动态解析偏移，支持已有部分文件续传。

子包 SHA-256：`1421caf43d3957859dd5402d051829994abe69aeb23482a679dc83b819f2f590`。CRC 检查通过，共 129,075 个条目。

实际目录包含七阶段文件夹、img.lst、每细胞 Ch3/Ch4/Ch6 的 66×66 灰度 JPEG 和 merged 图像。img.lst 与官方 [Ground_truth.lst](https://data.broadinstitute.org/bbbc/BBBC048/Ground_truth.lst) 的列结构为图像序号、标签、相对图像路径。准备脚本只提取 Ch3 图像，并以路径中的细胞 ID 为唯一标识，拒绝跨类别重复 ID。

通道检查：同一细胞 10003 的 Ch3 显示灰色背景上的明场轮廓和胞内纹理，Ch4 显示黑背景亮核，Ch6 为散射通道；本地检查拼图位于 data/inspection/channels.png（不随代码分发）。明场模型使用 Ch3，[荧光模型](fluorescence-development.md)独立使用 Ch4。此前研究的 ImageStream 流程亦明确使用 Channel 3 作为明场，参见 [Filby 等，2011](https://onlinelibrary.wiley.com/doi/full/10.1002/cyto.a.21091)。[Eulenberg 等，2017](https://doi.org/10.1038/s41467-017-00623-3) 使用明场与暗场模型，并说明荧光标注来源及可能的通道串色；本项目不是其深度学习模型的复现。

真实类别数量来自 manifest：G1 14,333；S 8,616；G2 8,601；Prophase 606；Metaphase 68；Anaphase 15；Telophase 27。
没有可靠批次字段，采用细胞 ID 分层 70/15/15 划分；仅在训练池内下采样主要间期类别，验证和测试保留原始分布。分割失败单独记录，评价仅适用于成功测量的图像，不能解释为全部输入图像上的成功率。

数据、标签和样本图像版权属于 Andrew Filby，遵循 [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/)。数据许可不被项目代码 MIT 许可覆盖。包含真实缩略图的界面截图须保留上述数据归属与许可。仓库包含预训练权重归档及 [examples/](../examples/README.md) 下 16 对 Ch3、Ch4 原始 JPEG。32 张图像均已逐字节对照官方 CellCycle.zip，参考阶段与原归档目录一致。完整数据集与个人项目不随仓库分发。详见[示例许可](third-party.md)。
