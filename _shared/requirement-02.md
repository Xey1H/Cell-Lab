---
type: requirement
source: taskbook-v2.txt
---
# 2. 技术栈与工程范围

### 前端

Vue 3 + TypeScript + Vite + Tailwind CSS + Three.js + SVG + ECharts + Lucide Icons。

### 后端

Python 3.11/3.12 + FastAPI + Uvicorn + NumPy + Pandas + Pillow + scikit-image + scikit-learn + XGBoost + joblib。

根据实际环境使用兼容的稳定依赖版本。

### 工程范围

仅开发三个主要页面：

1. Studio：单细胞成像与分析工作台。
2. Cell Atlas：交互式细胞周期图谱。
3. Analysis Lab：批量分析与模型评估。

后端采用无状态 API，不使用数据库，不开发用户登录系统。

成像引擎与机器学习后端解耦，确保没有训练模型或后端未启动时，细胞周期图谱仍能独立运行。

优先兼容 Windows PowerShell，同时支持 Linux。

---

