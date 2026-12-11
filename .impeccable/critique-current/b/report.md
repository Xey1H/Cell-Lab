# Assessment B — 运行与机械证据

范围：当前 live http://127.0.0.1:5173；未编辑任何应用源代码或启动额外服务。独立于 Assessment A，未读取 A 输出。通过新建独立 Playwright Chromium 页面检查交互及控制台。URL detector 也分别创建自己的浏览器页面。

## 检测器

源码检查：App.vue、AnalysisLab.vue、CellIllustration.vue、CellViewport.vue、Chart.vue；返回 0 条。此结果只表示机械规则无命中，不表示设计无问题；未传入 CSS-only 文件。

URL 使用默认未选中样本的 Studio：

| 视口 | 总数 | undersized-ui-text | tiny-text | low-contrast |
|---|---:|---:|---:|---:|
| 1366×768 | 53 | 48 | 4 | 1 |
| 1920×1080 | 53 | 48 | 4 | 1 |
| 390×844 | 22 | 22 | 0 | 0 |

不可将同一缺陷在两个断点的重复节点当作不同问题。规则名、selector 和具体片段在各 JSON 中。

主要定位：
- `.view-switch > button` 小屏文字 9px；主导航小屏 10px；周期导航标签小屏实际 8px。
- `.library-caption`、`.sample span`、`div.provenance > span` 和大量辅助内容仅 9–10px，过密。
- `section.inspector-group.biology > p` 为 11px正文；检测器 tiny-text 规则为严格质量条而非 WCAG 绝对字号法定下限。
- `.provenance > span:nth-of-type(1)`（Measured）在未导入样本时测得 4.2:1 文字对比度，低于其使用的 4.5:1目标。此时它是未激活的来源状态，降低透明度可解释设计意图，但不应把科研来源提示做成难读标签。

命令的实际 exit_code 保存在 commands.json。初次 PowerShell 重定向使中文片段转码，已改用 subprocess 原始 UTF-8字节重采集，最终 JSON完整可解析；并非额外一轮设计审查。

## 可复现的交互缺陷

### P1：批量结果切往 Studio 后丢失

复现：导入真实 `data/examples/34551_Ch3.ome.jpg` → 等待 1/1 完成，结果为 G1 60.7% → 点击该批量样本进入 Studio → 点击 Analysis Lab 返回。

实际：批量列表从 1 个变为 0 个，重新显示“让一组细胞进入视野”。逐个复核批量样本的核心工作流被截断，用户可能尚未导出 CSV 就丢掉会话。

代码定位：`components/AnalysisLab.vue:5` 的 `items=ref([])` 仅存在组件内部；`App.vue` 使用 v-if 卸载该组件；`AnalysisLab.vue:19` 在卸载时释放对象 URL。应将批次任务、结果、筛选和选中样本放入父级或会话 store，页面切换只改变视图；提供清空批次和保存会话操作。

### P1/P2：浏览器后退只改 URL，不改实际页面

复现：进入 Studio → 顶部 Analysis Lab → 浏览器 Back。

实际：URL hash 从 #analysis 回到空，但仍显示 Analysis Lab（analysisVisible=1,workspaceVisible=0）。URL 和界面失配，刷新又会显示另一页。

代码定位：`App.vue:8` 只在初始化读取 location.hash；`navigate` 写 hash，却没有 hashchange/popstate监听或正式 router。建议使用 Vue Router 或受控 hash响应。

### P2：错误导出组合允许点击，之后才提示

复现：选中原图与轮廓 → 导出标签 → 导出 PNG。

实际：弹出“请切换 2D 或 3D 导出科学示意”，未下载。错误处理明确，但本应在导出面板提前禁用并说明当前视图支持的格式，或提供原图+轮廓作为真实分析图导出。此项不是崩溃，而是额外回退和发现成本。

## 小屏可用性

390×844 实测 document scrollWidth/Height = 390/844，无全页溢出。

可见控件实际尺寸包括：
- 模型状态按钮 16×9 px，文本 font-size=0，仅剩状态点。
- 右上 HUD 图标按钮 26×30 px。
- 样本库开关 31×31 px。
- 参数与图层 93×31 px。
- 上/下一阶段 22×36 px。

控件可点击与移动端好用是不同标准。建议保留常用三项大触摸控制，其余收纳菜单；图谱阶段使用可滚动横轨或当前阶段+上/下一阶段，避免七个英文阶段压成8px。正文与功能文字应整体增加字号并允许信息折叠。

## 运行状态与边界

真实样本预测和批量API均返回，模型状态为 CPU 模型就绪。此次交互未观察到 JS pageerror 或失败网络请求（不代表所有错误路径无问题）。有 Chromium SwiftShader环境中的 ReadPixels/GPU stall 警告，主要在导出/读回画布时出现；不能据此判定真实 GPU 性能不合格。源码在渲染器创建时设置 preserveDrawingBuffer=true，每次显示参数更新重建整个细胞，存在可优化成本，但未做帧率基准，不能报告为已测卡顿。

浏览器可变脚本注入/用户可见 overlay 未执行：本次父任务明确要求只读检查、不要启动额外服务，因此没有运行 live-server 或在用户浏览器插入检测脚本。没有可靠的用户可见 overlay；证据由 URL detector 与独立 Playwright 运行记录提供。

## 文件

- commands.json：命令状态和规则计数。
- source.json / url-1366.json / url-1920.json / url-mobile.json：完整机械检测输出。
- runtime.json：实际交互、尺寸、console、请求记录。
- runtime.mjs：此次只读交互检查脚本，保存在审查目录，不属于产品源码。
