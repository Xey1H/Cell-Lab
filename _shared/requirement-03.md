---
type: requirement
source: taskbook-v2.txt
---
# 3. UI 设计规范（高优先级）

### 3.1 产品设计方向

采用 Scientific Imaging Workspace 风格。

重点参考以下产品的科学成像、结构图层控制、专业工作台布局及可视化表现：

- Allen Cell Explorer：https://www.allencell.org/
- Integrated Mitotic Stem Cell：https://alleninstitute.org/education-resources/integrated-mitotic-stem-cell
- Vol-E：https://vole.allencell.org/
- BioRender：https://www.biorender.com/
- Napari：https://napari.org/

参考其设计思想，不直接复制页面或外部资产。

整体设计应具有现代科研软件、显微图像分析工具和三维编辑器的综合质感。

不采用通用 SaaS 后台模板，不使用大面积装饰性卡片、廉价玻璃拟态、强烈霓虹灯或无意义渐变。

### 3.2 全局 Design Tokens

统一建立 CSS Variables 或 Tailwind Design Tokens。

颜色：

- App Background：#0B1017
- Panel Background：#141C26
- Viewport Background：#06090F
- Hover Background：#1B2734
- Border：#293440
- Divider：#1E293B
- Primary Accent：#45D6C5
- Secondary Accent：#8295E8
- Primary Text：#E4EDF5
- Secondary Text：#94A3B8
- Muted Text：#64748B
- Warning：#E6B86A
- Error：#E87979

布局：

- 全屏应用壳：100dvh、100% 宽度、overflow-hidden。
- 禁止桌面端整个页面出现双滚动条。
- 内部面板使用独立滚动区域及约 4px 的低对比度滚动条。
- 顶部导航栏高度：44–48px。
- 底部周期导航条高度：52–56px。
- 左侧面板宽度：220–240px。
- 右侧面板宽度：300–320px。
- 中央视口：占据剩余全部空间。
- 常规容器圆角：4–6px。
- 间距采用 4px 基础网格，常用 8px、12px、16px、24px。
- 分组之间使用 1px 低对比度分割线。

字体：

- 使用 Inter、系统无衬线字体及系统中文字体。
- 数值采用 JetBrains Mono 或本地等宽字体回退。
- 所有概率、像素尺寸和统计指标启用 font-variant-numeric: tabular-nums。
- 面板分组标题采用 11px 左右字号及适当字距。
- 正文标签约 12–14px。
- 预测阶段标题约 24–28px。
- 中文为主要交互语言，英文用于生物学术语及必要副标。

优先适配 1920×1080、1440×900、1366×768。

较小屏幕下通过折叠侧栏或工具组保持中央成像空间，不允许工具栏相互覆盖。

### 3.3 全局应用布局

采用紧凑的顶部导航与左、中、右三栏结构。

顶部导航包含：

- CellCycleLab 品牌标识。
- Studio、Cell Atlas、Analysis Lab 页面切换。
- 模型服务状态。
- GitHub 或项目说明入口。

导航栏不占用大量垂直空间。

视觉焦点始终是中央细胞模型。

首次进入应用时默认展示高质量代表性细胞模型，而不是空白上传界面。后端模型未就绪时，明确进入图谱预览状态，不显示虚假的预测数据。

---

