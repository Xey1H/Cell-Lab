---
type: stage
---
# 02_representative — UI 与 G1/中期模型

## Inputs
- Working: `../01_foundation/output/handoff.md`
- Working: `../01_foundation/output/check.md`
- Reference: `../../_shared/requirement-03.md`
- Reference: `../../_shared/requirement-04.md`
- Reference: `../../_shared/requirement-05.md`

Do NOT load: 其他阶段参考、完整工作区或数据集二进制。

## Process
1. 检查输入与上一关口；失败时先修复。
2. 按引用任务书实现UI 与 G1/中期模型，源码写入产品区，不创建空占位文件。
3. 将实际命令、结果、限制和下一步写入 output/handoff.md。

## Outputs
- `output/handoff.md`：真实交接证据。
- `output/check.md`：关口结论。

## Check
开发者核对本阶段引用章节的必需项，运行与改动相关的构建、接口或视觉检查；把执行命令和未满足项写入 output/check.md，首行 pass 或 fail: 原因。不得用编译成功替代视觉检查。
