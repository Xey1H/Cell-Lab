# Product
<!-- impeccable:product-schema 1 -->
## Platform
web
## Stack
任务书指定 Vue 3、TypeScript、Vite、Tailwind、Three.js、SVG、ECharts、Lucide；Python 3.11 FastAPI 与 scikit-learn/XGBoost。
## Product Purpose
单细胞周期智能识别与可视化工作台。核心操作为单细胞明场图像上传、测量与预测，再观察和导出参数化科学示意。
## Users
由任务书推定为研究与教学用户，具体人群未单独确认。
## Operating Context
Windows PowerShell 本地运行，CPU 训练；两个可用工作页：细胞识别（单图主流程）与分析与评估（批量、审核和真实模型评价）；另有荧光识别开发中页面和模型训练只读资料页。
## Capabilities and Constraints
不伪造数据或概率；严格标记实测、预测和示意；模型训练页面可选择查看真实模型资料，训练和部署操作未开放；荧光识别只显示开发中，没有可用荧光模型；当前训练继续限定明场。没有模型时仅测量并允许阶段示意预览。无登录和数据库，不做真实三维重建。
## Brand Commitments
任务书明确指定 Scientific Imaging Workspace、深色紧凑三栏、顶部导航和周期底栏，中文优先。
## Evidence on Hand
原始任务书在 _shared/taskbook-v2.txt；数据来自 BBBC048 Ch3 明场；实际训练、划分和评价产物位于 artifacts。用户最新指示取消独立 Cell Atlas，保留其他阶段示意预览。
