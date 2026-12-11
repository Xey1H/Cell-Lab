---
type: stage
---
# 01_foundation — 基础与数据管线

## Inputs
- Working: `../../PRODUCT.md`
- Reference: `../../_shared/requirement-01.md`
- Reference: `../../_shared/requirement-02.md`
- Reference: `../../_shared/requirement-09.md`
- Reference: `../../_shared/requirement-11.md`
- Reference: `../../_shared/requirement-14.md`

Do NOT load: 其他阶段参考、完整工作区或数据集二进制。

## Process
1. 检查输入与上一关口；失败时先修复。
2. 按引用任务书实现基础与数据管线，源码写入产品区，不创建空占位文件。
3. 将实际命令、结果、限制和下一步写入 output/handoff.md。

## Outputs
- `output/handoff.md`：真实交接证据。
- `output/check.md`：关口结论。

## Check
开发者核对本阶段引用章节的必需项，运行与改动相关的构建、接口或视觉检查；把执行命令和未满足项写入 output/check.md，首行 pass 或 fail: 原因。不得用编译成功替代视觉检查。
