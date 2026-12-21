# 第三方来源与许可

项目原创代码采用 [MIT](../LICENSE)。程序化三维模型和 SVG 由本地代码生成，未使用外部三维模型、贴图或付费资产。

- BBBC048 图像与标签：Andrew Filby，CC BY-NC-SA 3.0。来源、引用与限制见[数据来源](data-provenance.md)。代码许可不会扩展到这些数据。
- ICM 检查脚本及模板：Van Clief & McDermott，Interpretable Context Methodology，MIT；从用户本地 icm-architect 技能复制。原始出处信息保存在文件头及工作区任务书中。
- Vue、Three.js、Vite、Tailwind CSS：MIT；ECharts：Apache-2.0；Lucide：ISC。
- FastAPI、Uvicorn、scikit-learn、scikit-image、XGBoost 等依赖各自保留原始许可证，以安装包的 LICENSE 为准。
- 设计思想参考 [Allen Cell Explorer](https://www.allencell.org/)、[Integrated Mitotic Stem Cell](https://imsc.allencell.org/)、[Vol-E](https://vol-e.allencell.org/)、[BioRender](https://www.biorender.com/)、[napari](https://napari.org/)，未复制其界面或资产。

## BBBC048 配对展示图像

[examples/paired_cells/](../examples/paired_cells/) 保存 Andrew Filby 的 [BBBC048](https://bbbc.broadinstitute.org/BBBC048) 留出集 16 对 Ch3 / Ch4 原始 JPEG，遵循 [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/)。原字节来自官方数据归档，人工审核参考阶段见 [examples/README.md](../examples/README.md)。这些图像可由用户按普通项目样本导入。

## 视野分析示例

这两张原始视野分别来自 Broad Bioimage Benchmark Collection 与 scikit-image 数据库，用于体验候选检测、手工修框和批量裁剪。两张图都没有本项目所需的逐细胞阶段真值，不能据此评估模型性能。视野裁剪仍须按正常质控和人工审核流程处理。

- `examples/fields/brightfield_cho_cells.png` 为 [BBBC030v1](https://bbbc.broadinstitute.org/BBBC030) 的 `images/cho40.png`，中国仓鼠卵巢（CHO）细胞明场 / DIC 分散视野。Peter Horvath 与 Krisztián Koós，*Scientific Reports*（2016），[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。原图未修改，SHA-256 为 `88c7cacd5729071b7bf87d943f50e5c731d59b81835ece5ebfcc491b895ccfc9`。
- `examples/fields/fluorescence_human_mitosis.tif` 为 David Root 的[人细胞有丝分裂视野](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.human_mitosis)，CC0。SHA-256 为 `2751ba667c4067c5d30817cff004aa06f6f6287f1cdbb5b8c9c6a500308cb456`。
