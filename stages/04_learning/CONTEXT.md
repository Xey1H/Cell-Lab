---
type: stage
---
# 04_learning — 真实机器学习与闭环

## Inputs
- Working: `../03_imaging/output/handoff.md`
- Working: `../03_imaging/output/check.md`
- Reference: `../../_shared/requirement-09.md`
- Reference: `../../_shared/requirement-10.md`
- Reference: `../../_shared/requirement-11.md`
- Reference: `../../_shared/requirement-12.md`

Do NOT load: 其他阶段参考、完整工作区或数据集二进制。

## Process
1. 检查输入与上一关口；失败时先修复。
2. 按引用任务书实现真实机器学习与闭环，源码写入产品区，不创建空占位文件。
3. 将实际命令、结果、限制和下一步写入 output/handoff.md。数据不可用时可交付降级版：记录错误与重试次数，check 仅确认降级逻辑和脚本，通过不等于真实模型验收通过。真实训练及评价标记 blocked，禁止伪造产物。

## Outputs
- `output/handoff.md`：真实交接证据。
- `output/check.md`：关口结论。

## Check
开发者核对本阶段引用章节的必需项，运行与改动相关的构建、接口或视觉检查；把执行命令和未满足项写入 output/check.md，首行 pass 或 fail: 原因。不得用编译成功替代视觉检查。
