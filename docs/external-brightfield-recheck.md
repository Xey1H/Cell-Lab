# 外部明场稀有阶段数据 — 第二轮核查

2026-12-10，用户要求继续保留明场，找到可用稀有阶段图像时加入训练。本轮没有把“不同细胞系或尺寸”作为一票否决，重点检查有无明场输入、可靠细分阶段标签、可读图像及来源独立性。

## 已实际检查

| 候选来源 | 本轮检查和结论 |
|---|---|
| [RPE1配对明场/H2B时序](https://zenodo.org/records/14987478) | 官方元数据为5188条完整训练轨迹，CC BY 4.0。读取16.59GB训练ZIP的中央目录（20760项），并按ZIP64偏移实际提取1个标签文件，校验CRC32；没有下载全部16.59GB。该样本为float16、形状2×218×1，包含382个不同连续值，符合两路FUCCI目标，不是七阶段离散真值。需要细分标注后才能补入当前稀有阶段训练；不同细胞系/64px尺寸本身不是拒绝理由。 |
| [Blasi 2016 / CellProfiler原始图像与分类例子](https://raw.githubusercontent.com/CellProfiler/cellprofiler.github.com/master/imagingflowcytometry/IFC_label_free.html) | 找到原始单细胞TIFF与分类输入ZIP链接。两者HTTPS读取均遇SSL EOF，按原发布HTTP链接重试均连接被拒绝。未读到图像或标签，不能确认与BBBC048的独立性、许可及标签对应，因此没有计入训练。每个链接仅执行2次访问，未循环下载。 |
| [Cell-APP配对透射光/SiR-DNA](https://pmc.ncbi.nlm.nih.gov/articles/PMC11785174.1/) | 存在配对无标记图像，但论文中的最终分类没有提供所需有丝分裂四个细分阶段，后期与死细胞标签未纳入最终训练分类。需要额外标注。 |
| [Static2Dynamic周期数据](https://biocompibens.github.io/static2dynamic/) | 项目声明使用重处理的Blasi Jurkat明场图及生成例子；重裁剪和生成视频不能证明新增独立细胞，未计作扩充。 |
| [FUCCI(CA)2 / Dryad工作流](https://pmc.ncbi.nlm.nih.gov/articles/PMC11584176/) | 研究报告采集明场，但阶段分配为G1、G1/S、S、G2/M，缺少中/后/末期细分标签；Dryad原始元数据访问遇SSL EOF，未取得图像。 |

完整结果与实际标签样本的校验记录见[机器可读清单](external-brightfield-recheck.json)。本地检查文件位于data/external-audit，包括ZIP目录、标签样本、CRC及请求错误。没有用模型预测或固定时间窗口自动生成可靠阶段标签。

## 训练结果与边界

本轮外部新增细胞为0，没有启动新的训练，没有更新生产模型或评价数字。继续使用v0.3.1、9851张有效训练图像的既有模型；先前恢复的5张图像没有再次计作新增。生产二进制与评价文件SHA-256继续符合[完整性清单](artifact-integrity.json)。

这些结论仅针对本轮核查的来源，不宣称不存在其他适用数据。上述时序或配对数据具有后续人工细分标注价值；在取得标签前，不能作为中期、后期、末期的新增监督样本直接混训。
