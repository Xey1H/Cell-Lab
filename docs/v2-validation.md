---
type: validation
status: passed-with-limitations
---
# CellCycleLab v0.2 — 评审改进验证

本次根据用户授权修改独立审查的五类问题。应用保留深色科学工作台体系，最终视觉核对在本地完成；外部文档复核角色不可用，未声称新一轮独立评分。

## 实际功能与证据

- Vue Router + 共享会话 + KeepAlive：批量样本切到 Studio 后返回，列表保留；浏览器前进/后退与页面同步。
- IndexedDB 自动保存项目；项目文件导出/恢复包含原始图像、模型结果、人工标签与备注。恢复中断任务后可重试。原图哈希与处理历史保留，人工标签不覆盖模型预测。
- 原图、分割遮罩与三维并列；支持缩放、显示对比度、阈值/极性、手绘多边形重测、用户空间标定和原图+轮廓导出。
- 参考与预测不一致时明确提示；4497 仍可能预测错误，不隐藏错误结果。人工审核和批量待复核筛选均可用。
- 完整 CSV/ZIP 包含20维特征、七/四阶段概率、模型版本、来源图像与哈希、分割坐标、处理历史、人工审核及渲染设置。
- 重排 G1 染色质与中期染色体；微管连接实际示意染色体位置。七阶段所有线粒体网格顶点通过膜内约束检查。修改透明度复用几何体。
- Atlas 独立于样本，支持相邻阶段比较、结构点选/高亮/定位、S期复制位点概念示意。手机时间轴横滑，参数与样本库抽屉保留空间。

## 实际检查

`npm --prefix frontend run build` 通过，仍有 Three.js/ECharts 包体积提示。
`python -m pytest backend/test_core.py -q`：7项通过。
`npm --prefix frontend exec -- playwright test --config frontend/playwright.config.ts`：5个完整浏览器工作流与1个取消/重试及双样本比较补充流程通过，包括参考冲突、人工审核、刷新恢复、路由和批次保留、完整ZIP、手绘分割历史、几何约束与手机离线图谱。

[Studio 1366](screenshots/v2-studio/1366x768.png)、[Studio 1920](screenshots/v2-studio/1920x1080.png)、[手机](screenshots/v2-studio/390x844.png)、[中期](screenshots/v2-metaphase/1366x768.png)、[末期](screenshots/v2-telophase/1366x768.png)、[二维插图](screenshots/v2-illustration/1366x768.png)。

截图为运行中的产品；含BBBC048缩略图者遵守Andrew Filby CC BY-NC-SA 3.0。没有使用生成图片代替实时三维模型。

## 科研结果

基础七分类 Accuracy 66.67%、Macro-F1 0.3541，稀有阶段仍较弱。验证集分成选择/校准/策略互斥子集，ID清单写入 split_manifest.json；测试集未参与温度或阈值拟合，但沿用v0.1同一测试集，不是新的外部验证。

温度 0.915886；测试 ECE 0.029314 → 0.039189，未改善。测试 log-loss 0.803909 → 0.803071。策略仅G1满足最低支持数与Wilson下界要求，其余阶段全部要求复核。接受覆盖率0.3901，接受部分准确率0.8769，不能解释为全体样本准确率或个例保证。

## 限制

没有外部细胞系/批次验证；内部校准不能消除高概率错判。三维仍是程序化示意，不是实际重建。新项目清空有确认，本地浏览器存储可能受配额影响，需导出备份。图像任意裁剪工具、跨批次外部验证和连续生物过程形态动画不在本次已完成项中。Linux尚未在当前Windows环境实测。
