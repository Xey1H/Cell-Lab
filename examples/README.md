# CellCycleLab 展示图像 / Sample images

| 本地文件 | 使用方式 |
| --- | --- |
| `fields/` | 拖入「视野分析」，先选明场或荧光。CHO 明场图 `brightfield_cho_cells.png` 直接拖入即可默认估算直径并框出约 18–26 个整胞候选；高级参数仍可手动设置 68 px。 |
| `paired_cells/` | 单张拖入「单细胞工作台」，或全选拖入「批量与统计」并选「双通道配对」。打开 #32898、#44601、#47789 查看分歧和实时联合预测。 |

命令行（仓库根目录）：`python -m backend.cli predict examples/paired_cells --modality brightfield --out results.csv`

16 对 BBBC048 原始图像（Ch3 明场、Ch4 荧光），人工审核参考阶段：
- G1：24520、34551、18783；S：1816、44659、9233；G2：35816、45400、13686。
- Prophase：33990、45114；Metaphase：44601；Anaphase：41039、47789；Telophase：4497、32898。

数据来源与许可（文件字节保持原样）：
- [BBBC030v1](https://bbbc.broadinstitute.org/BBBC030) · Peter Horvath、Krisztián Koós · CHO 明场视野 · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。
- [David Root](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.human_mitosis) · 人细胞有丝分裂荧光视野 · CC0。
- [BBBC048，Andrew Filby](https://bbbc.broadinstitute.org/BBBC048) · [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/)。
