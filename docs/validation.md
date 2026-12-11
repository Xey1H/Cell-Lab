---
type: validation
status: passed-with-limitations
---
# CellCycleLab — 实际验证与交付边界

验证日期：2026-12-10，Windows + Python 3.11 + Node 24。

## 构建与接口

- `npm --prefix frontend run build`：Vue/TypeScript 检查及生产构建通过。主入口约 149 kB，Three.js 与 ECharts 已拆分；图表包仍触发 Vite 大包提示，不影响构建。
- `.venv/Scripts/python.exe -m pytest backend/test_core.py -q`：5 项通过，覆盖主轴角度约定、无效分割、真实概率及批量隔离、未训练降级、细胞 ID 数据泄漏。
- 实际数据校验：CellCycle.zip CRC 通过；32,266 个唯一原始细胞 ID、三通道结构和 66×66 灰度图已经检查。详见[来源](data-provenance.md)。
- 两个 CPU 模型已实际训练，验证集选中 XGBoost。指标仅取自[实际报告](../artifacts/eval_report.json)，分类较弱与稀有样本限制保留在 README 和界面。

## 浏览器工作流

`npm --prefix frontend exec -- playwright test --config frontend/playwright.config.ts`：3 项通过。

1. 真实测试样本 → 概率与示意；手动切换阶段保留原预测；图层切换；SVG 含可编辑路径且无伪装 PNG；二维 PNG 下载；真实评价图表；有效与无效图片混合批量处理。
2. 阻断全部 API 后独立使用 Atlas 七阶段和二维插图；无全页溢出。
3. 390×844 打开样本抽屉、触发文件选择器、关闭抽屉、打开参数面板、导出含标注的三维 PNG，验证 PNG 签名及 1920px 宽度。

默认与手动旋转的三维透明队列采用内部结构在先、核膜和细胞膜在后，透明膜不写深度；交互中的几何与纹理复用，销毁释放资源。低性能设备使用无 Bloom 的模拟荧光材质。

## 实际界面

- [Studio 1366×768](screenshots/studio/1366x768.png)、[1920×1080](screenshots/studio/1920x1080.png)
- [中期](screenshots/metaphase/1366x768.png)、[模拟荧光](screenshots/fluorescence/1366x768.png)
- [二维插图](screenshots/illustration/1366x768.png)、[评价页](screenshots/evaluation/1366x768.png)
- [视觉复核与修复结论](visual-review.md)

## 启动与 ICM

PowerShell 启动脚本已实际以 ApiPort=8012、WebPort=5174 启动，并通过前端地址访问 /api/health 确认代理与模型就绪。脚本保存为 UTF-8 BOM，兼容 Windows PowerShell 5.1。日常默认端口为 8011/5173；测试进程单独停止。

`python -I _tools/links.py` 检查相对链接与契约输入。根入口不到 60 行，每个阶段读取范围约 1,400–4,800 token（字符估算，非精确分词），小于约 8,000 的预算。当前状态由各 stage/output 下的交接与 check.md 判断，源数据、实测产物和参考资料分离。

## 限制

Linux 启动脚本未在本环境实测；模型未作跨批次外部验证；稀有末期识别能力不足；透明材质与程序化细胞器属于科研示意而非物理或生物实体重建。未实施可选 SHAP/消融实验，不阻塞任务书定义的两个主要模型和七/四阶段评价。
