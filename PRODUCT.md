# Product
<!-- impeccable:product-schema 1 -->
## Platform
web
## Stack
任务书指定 Vue 3、TypeScript、Vite、Tailwind、Three.js、SVG、ECharts、Lucide；Python 3.11 FastAPI 与 scikit-learn/XGBoost。
## Product Purpose
单细胞周期识别与可视化工作台。明场提供图像上传、测量、预测与科学示意导出。荧光提供独立的单图测量、预测与阶段示意。
## Users
由任务书推定为研究与教学用户，具体人群未单独确认。
## Operating Context
Windows PowerShell 本地运行，CPU 训练。工作页包括明场细胞识别、分析与评估、荧光单图识别和模型训练只读资料。
## Capabilities and Constraints
严格标记实测、预测和示意。模型训练页面提供已有模型资料。明场和荧光使用独立模型，荧光输入限定为 BBBC048 Ch4 同类型的 66 × 66 px、8 位灰度单细胞裁剪图。缺少模型时可查看图像测量。
## Brand Commitments
任务书明确指定 Scientific Imaging Workspace、深色紧凑三栏、顶部导航和周期底栏，中文优先。
## Evidence on Hand
原始任务书在 _shared/taskbook-v2.txt。数据来自 BBBC048 Ch3 明场和 Ch4 荧光，实际训练、划分和评价产物位于 artifacts。明场工作台保留其他阶段示意预览。
