---
type: requirement
source: taskbook-v2.txt
---
# 12. Analysis Lab 批量分析与模型评估

将批量分析和模型评价整合至一个页面，使用两个内部标签页。

### Batch Analysis

- 一次上传约 10–50 张单细胞图片。
- 批量处理进度。
- 细胞缩略图矩阵。
- 阶段预测及概率。
- 按阶段筛选。
- 不确定及失败样本筛选。
- 点击样本返回 Studio。
- 周期数量及比例分布图。
- CSV 结果导出。

### Model Evaluation

读取真实 eval_report.json。

展示：

- Accuracy、Macro-F1、Balanced Accuracy。
- Random Forest 与 XGBoost 对比图。
- 七分类混淆矩阵。
- 四阶段汇总评价。
- 各类别 F1-score。
- 特征重要性 Top 10。
- 数据集划分数量及类别分布。
- 模型参数及版本。

使用 ECharts，图表风格与工作台统一。

混淆矩阵支持原始数量和按真实类别归一化的比例显示。

不开发 UMAP、在线训练管理、复杂统计检验及实验组数据库。

---

