# 工作台 — Operate 界面契约
## Direction contract
THESIS: 中央细胞成像是主工作面，工具围绕成像组织。
OWN-WORLD: 用户指定 #0B1017 应用底色、#141C26 面板、青绿选中与紫色 DNA；细线分组、4px 网格、紧凑文字。
STORY: 导入单细胞、读取实际测量和模型状态，观察结构，再导出示意。
FIRST VIEWPORT: 56px 顶栏，224px 样本侧栏，原图证据与大型示意视口并列，336px 可调参数侧栏，64px 可滚动阶段导航。手机使用96px双排导航与抽屉。
FORM: seed: none (pinned)。任务书：“采用紧凑的顶部导航与左、中、右三栏结构。”
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

标志交互：点击周期节点切换示意结构；保留原始模型预测。所有运动可关闭，离屏暂停渲染。

2026-12-10 用户授权执行独立审查建议，更新阅读密度、证据布局与项目工作流，保留深色科学工作台视觉体系。

本轮界面细化：项目操作集中于原生可键盘操作的菜单；画布提供成像模式、视角预设、缩放/适合画布、可逆聚焦；首次使用引导指向真实样本。当前预览阶段与原始预测分列，独立Atlas已取消，其他阶段仅在识别工作台作示意预览。荧光识别为用户明确要求的开发中入口，不提供伪造预测。
