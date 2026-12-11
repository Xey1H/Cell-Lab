# CellCycleLab — 开发工作区导航

这是将单细胞图像转为测量、周期预测与科学示意的项目，采用 Pipeline + 源码产品区。

## 按任务进入
| 任务 | 入口 |
|---|---|
| 当前状态和下一步 | [开发流程](CONTEXT.md) |
| 基础与数据 | [阶段一](stages/01_foundation/CONTEXT.md) |
| UI 与代表模型 | [阶段二](stages/02_representative/CONTEXT.md) |
| 七阶段成像 | [阶段三](stages/03_imaging/CONTEXT.md) |
| 模型与闭环 | [阶段四](stages/04_learning/CONTEXT.md) |
| 验收与交付 | [阶段五](stages/05_delivery/CONTEXT.md) |
| 前端、后端、训练 | [前端](frontend/CONTEXT.md)、[后端](backend/CONTEXT.md)、[训练](training/CONTEXT.md) |
| 原始约束 | [任务书](_shared/taskbook-v2.txt) |
| 启动使用 | [README](README.md) |

## 运行规则
按阶段契约加载输入；每次结束留下 output/handoff.md 与 check.md。
自动检查首行为 pass 或 fail: 原因；失败先修复。数据不可用分支见阶段四。
状态以文件为准。复制 [_templates](_templates/CONTEXT.md) 开始新工作。
