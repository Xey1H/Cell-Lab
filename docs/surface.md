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

明场工作台把阶段概率、实测指标和人工判断分开显示。参考标签与预测有冲突时，用同一条提示提供“去审核”，前两项候选概率与人工标签输入显示在检查器上部。项目菜单可重命名，最近处理和批量页支持确认后删除单个样本。重复选择明场案例会打开已有记录，可显式重新分析。

“原图与轮廓”在空闲状态提供导入与真实案例入口。原图默认按像素显示。放大后可拖动，在描绘模式中可按 Shift 拖动平移、拖动顶点微调、双击或点击首点闭合。手动阈值的黄色遮罩即时响应，应用后以后端重新测量结果为准。

3D 工具集中在同一行，手机端在“观察工具”中展开。3D 支持悬停名称、点选聚焦、空白处清除高亮、轴向视角和平滑相机。2D 使用与 3D 一致的高亮和模拟荧光配色。空格可播放或暂停其他阶段预览。独立的[荧光工作台](fluorescence-development.md)使用专用模型。

界面检查使用 BBBC048 的留出图像。截图中的真实样本归 Andrew Filby，遵循 CC BY-NC-SA 3.0。查看[桌面工作台](screenshots/workspace-refinement/desktop.png)、[分割编辑](screenshots/workspace-refinement/segmentation.png)和[手机布局](screenshots/workspace-refinement/mobile.png)。
