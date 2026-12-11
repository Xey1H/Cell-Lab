# CellCycleLab — 阶段与状态入口

依次进入 [01](stages/01_foundation/CONTEXT.md) → [02](stages/02_representative/CONTEXT.md) → [03](stages/03_imaging/CONTEXT.md) → [04](stages/04_learning/CONTEXT.md) → [05](stages/05_delivery/CONTEXT.md)。

读取每阶段 output/handoff.md 与 check.md 判断完成情况；缺失表示未执行。根目录 check.md 仅表示 ICM 结构检查，不代表产品验收。

产品源码保持任务书约定的 frontend、backend、training 目录。编号阶段保存过程证据和交接文件，避免搬动源码及依赖路径。数据、模型二进制和截图是必要的非纯文本产品；其来源与状态记录在旁边的清单中。

一次只读当前契约和所列输入；原始任务书保留为档案，开发读取按章节拆分的派生文件，更新时应重新从原文生成，不能独立维护两个版本。

首次构建例外：为满足持续开发，独立的数据训练与成像实现交错推进，关口文件根据实际验证结果回填，未宣称预先通过。之后的变更按阶段关口推进。科研指标与硬件成像质量的界限见交付证据。
