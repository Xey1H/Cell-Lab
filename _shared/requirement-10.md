---
type: requirement
source: taskbook-v2.txt
---
# 10. 图像处理与机器学习

### 10.1 图像处理

使用 scikit-image、NumPy 和 Pillow。

实现：

- 图像解码与灰度转换。
- 必要的尺寸及灰度规范化。
- Otsu 阈值分割。
- 前景亮暗极性判断。
- 最大合理连通域提取。
- 小区域去除。
- 孔洞填充。
- 轮廓提取。
- 基础图像质量检查。

分割失败时明确返回质量警告或失败原因。

不能将整张图片边界强行解释为细胞轮廓。

训练与在线推理必须共享同一套处理代码。

### 10.2 核心特征

几何及形状特征：

- Area。
- Perimeter。
- Equivalent Diameter。
- Major / Minor Axis Length。
- Aspect Ratio。
- Orientation。
- Circularity。
- Eccentricity。
- Solidity。

灰度及纹理特征：

- Mean Intensity。
- Intensity Standard Deviation。
- Intensity Percentiles。
- Shannon Entropy。
- GLCM Contrast。
- GLCM Homogeneity。
- GLCM Energy。
- GLCM Correlation。

根据实际稳定性选择约 15–25 维特征。

灰度归一化与 GLCM 量化方式保持一致。

没有空间标定时，面积使用 px²，长度使用 px。

不从明场图像强行估算 DNA 含量、核质比、细胞器数量等不可可靠获得的指标。

### 10.3 模型训练

仅实现两个主要模型：

- Random Forest。
- XGBoost。

使用 CPU 训练。

Random Forest 使用合理的 balanced 类别权重。

XGBoost 使用根据训练类别分布计算的 sample_weight。

不使用 PyTorch、TensorFlow、大规模网格搜索或复杂神经网络。

优先完成以下两组必要实验：

1. Random Forest 与 XGBoost 性能对比。
2. 七分类评价，以及将有丝分裂四阶段合并为 M 后的四阶段评价。

四阶段概率由对应七阶段概率求和得到。

七分类与四阶段汇总结果分别评价，避免直接将七分类 argmax 的结果作为唯一四分类判定。

评价指标：

- Macro-F1。
- Accuracy。
- Balanced Accuracy。
- 各类 Precision、Recall、F1-score。
- 混淆矩阵。
- 全局特征重要性。

使用验证集 Macro-F1 进行模型选择，独立测试集用于最终评价。

形态与纹理消融实验、Top-K 特征实验及 SHAP 局部解释作为可选加分项，不阻塞主要功能交付。

实际训练后生成：

- model.joblib
- eval_report.json
- feature_schema.json
- model_metadata.json
- dataset_manifest.json
- split_manifest.json

保存类别顺序、特征顺序、模型版本和随机种子。

不预设准确率，不手工构造真实评估指标。

---

