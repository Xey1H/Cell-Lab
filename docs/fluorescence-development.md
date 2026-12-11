# 荧光识别

从主导航进入“荧光识别”，上传与 BBBC048 Ch4 同类型的单细胞暗背景裁剪图，或分析七个留出集示例。支持 66 × 66 px、8 位灰度、单帧 PNG、JPEG 和 TIFF。页面展示原图、可切换的荧光分割轮廓、前景面积、区域数量、平均像素灰度、七阶段概率和预测阶段示意。已知参考标签与模型预测分开显示。

平均灰度是图像像素测量。模型适用范围为 BBBC048 的 Jurkat/ImageStream 图像及与之相近的输入条件。其他细胞系、染料、设备或曝光设置需独立验证。分割可能保留相邻的两个亮区域，晚分裂阶段的两个子核会在同一张图中出现。

## 数据与模型

BBBC048 提供 32,266 个 Jurkat 细胞。训练脚本从官方 `CellCycle.zip` 读取这些细胞对应的 Ch4，按 `img.lst` 核对标签与配对 ID。逐阶段检查显示 Ch4 为暗背景下的亮核信号。官方数据说明同时记载 PI 和 MPM2 染色，仓库以可直接核验的归档通道号 Ch4 定义输入。参考 [BBBC048 数据说明](https://bbbc.broadinstitute.org/BBBC048) 与 [原研究](https://doi.org/10.1038/s41467-017-00623-3)。

荧光使用独立 XGBoost 和 50 项灰度、荧光前景与多个强度阈值下的区域形态特征。脚本沿用冻结的训练池、验证池、留出集细胞 ID，将验证池按标签分为温度校准和复核门槛各用一半。重复文件按 SHA-256 核验，跨划分或标签冲突的重复组全部排除。评估针对通过图像质量筛查的留出图；同一数据集和图像通道的结果只支持内部评价。

## 留出集结果

fl-1.0.0 使用 22,310 张图训练，2,382 张做温度拟合，2,398 张做复核门槛验证。4,840 张留出图中 4,772 张通过前处理，覆盖率 98.60%。有效留出集准确率 **80.93%**、Macro-F1 **0.7568**、平衡准确率 **77.03%**。详细结果见[评价报告](../artifacts/fluorescence/eval_report.json)。

| 阶段 | 有效测试数 | F1 |
| --- | ---: | ---: |
| G1 | 2,115 | 0.892 |
| S | 1,278 | 0.680 |
| G2 | 1,272 | 0.824 |
| 前期 | 91 | 0.470 |
| 中期 | 10 | 0.632 |
| 后期 | 2 | 0.800 |
| 末期 | 4 | 1.000 |

策略验证支持 G1 和 G2 的概率门槛，其余阶段显示复核提示。后期与末期的测试样本极少。温度拟合后测试 top-label ECE 从 0.00728 变为 0.00796，报告保留前后数值。

网页实际结果见[桌面](screenshots/fluorescence-results/desktop.png)和[手机](screenshots/fluorescence-results/mobile.png)。

## 重建

```powershell
.\.venv\Scripts\python.exe -m training.fluorescence
# 使用已有的官方内层归档
.\.venv\Scripts\python.exe -m training.fluorescence --source D:/datasets/CellCycle.zip
```

缺少默认归档时，脚本从官方 BBBC048 下载内层归档至 `data/CellCycle.zip`。模型二进制、示例缓存本地生成。重启 API 后加载新模型。缺少模型时仍可分割和测量。

模型报告和划分记录在 `artifacts/fluorescence/`，明场报告与模型保存在原位置。BBBC048 图像、标签和截图中的真实样本归 Andrew Filby，遵循 CC BY-NC-SA 3.0。代码许可详见 [第三方来源与许可](third-party.md)。
