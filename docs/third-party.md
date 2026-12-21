# 第三方来源与许可

项目原创代码采用 [MIT](../LICENSE)。程序化三维模型和 SVG 由本地代码生成，未使用外部三维模型、贴图或付费资产。

- BBBC048 图像、标签与真实示例缩略图：Andrew Filby，CC BY-NC-SA 3.0。来源、引用与限制见[数据来源](data-provenance.md)。代码许可不会扩展到这些数据。
- ICM 检查脚本及模板：Van Clief & McDermott，Interpretable Context Methodology，MIT；从用户本地 icm-architect 技能复制。原始出处信息保存在文件头及工作区任务书中。
- Vue、Three.js、Vite、Tailwind CSS：MIT；ECharts：Apache-2.0；Lucide：ISC。
- FastAPI、Uvicorn、scikit-learn、scikit-image、XGBoost 等依赖各自保留原始许可证，以安装包的 LICENSE 为准。
- 设计思想参考 [Allen Cell Explorer](https://www.allencell.org/)、[Integrated Mitotic Stem Cell](https://imsc.allencell.org/)、[Vol-E](https://vol-e.allencell.org/)、[BioRender](https://www.biorender.com/)、[napari](https://napari.org/)，未复制其界面或资产。

## BBBC048 完整示例项目

BBBC048.cellcycle.json 内含 Andrew Filby 的 [BBBC048](https://bbbc.broadinstitute.org/BBBC048) 留出样本，采用 [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/)。20 对 Ch3 / Ch4 原始 JPEG 以 Base64 存放，参考阶段来自样本清单。新增内容包括应用生成的分割、测量、预测和教学项目状态。示例项目沿用相同许可。Cell 32898 的两个通道留作复核练习，其余 19 对沿用参考标签，未预填人工判断。

## 视野分析示例

这两张原始视野分别来自 Broad Bioimage Benchmark Collection 与 scikit-image 数据库，用于体验候选检测、手工修框和批量裁剪。两张图都没有本项目所需的逐细胞阶段真值，不能据此评估模型性能。应用默认将示例裁剪排除在统计之外，始终排除在本地训练与训练集导出之外。

- `bbbc030-cho.png` 为 [BBBC030v1](https://bbbc.broadinstitute.org/BBBC030) 的 `images/cho40.png`，中国仓鼠卵巢（CHO）细胞明场 / DIC 分散视野。Peter Horvath 与 Krisztián Koós，*Scientific Reports*（2016），[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。原图未修改，SHA-256 为 `88c7cacd5729071b7bf87d943f50e5c731d59b81835ece5ebfcc491b895ccfc9`。
- root-mitosis.tif 为 David Root 的[人细胞有丝分裂视野](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.human_mitosis)，CC0。SHA-256 为 `2751ba667c4067c5d30817cff004aa06f6f6287f1cdbb5b8c9c6a500308cb456`。
