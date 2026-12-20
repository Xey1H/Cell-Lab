pass
# 七阶段结构示意绘图 — 检查

构建通过，8个后端检查与7个浏览器工作流通过。完成桌面、手机及实际细胞/阶段示意的视觉检查；原始预测与人工标签、其他阶段预览保持区分。基线重建与冻结ID核验通过。

结果和科学有效性的明确限制见[交接](handoff.md)及[v0.3交付记录](../../../docs/v3-validation.md)。本结论只确认本次授权修改和相关功能检查，不代表七阶段均能精准识别。

## 绘图方案与小样检查

检查现有中期二维和三维截图及对应渲染代码。用 Playwright Chromium 打开独立 [SVG 小样](../../../docs/cell-rendering-sample.svg)，确认 1200 × 465 视图、39 个内部引用均可解析、无位图嵌入、无 XML 或页面错误。实际截图可辨认 G1 完整核膜、中期赤道板与末期分裂沟。

## 视口交互检查

通过浏览器验证轴向切换时方向引线更新、结构悬停与空白取消高亮、相机变化时标注节点保留、2D 无 3D 控件及 SVG 和 PNG 导出。七个阶段的线粒体网格顶点均通过细胞包络检查，调整透明度不重建几何。软件渲染环境检查功能和布局，未作硬件帧率测量。

## 3D 材质与泛光回归

- `npm --prefix frontend run build` 通过。构建仍报告 Three.js 和图表资源包大小提示。
- 设置 `$env:CELLCYCLE_TEST_URL='http://127.0.0.1:5174'` 后执行 `npm --prefix frontend exec -- playwright test --config frontend/playwright.config.ts`，15 项通过，涵盖七阶段线粒体网格包络、荧光泛光、几何复用、透明 PNG 和两个识别工作台。
- 实际查看 Chromium 中的 G1、中期、末期拟真画面，中期模拟荧光画面和 390 px 窄屏视角。PNG 验证了 1920 px 三种背景，透明版角点 Alpha 为 0，深色与白色背景版为 255。中期绘制含泛光后处理共 24 次。
- 开启微动效后连续截取的画布存在像素变化，切换系统减少动态效果后恢复到与静态设置逐像素相同的画面。
- 同一 WebGL 测试场景内比较前后版本。G1 为 202 → 13，S 为 203 → 14（DNA 复制示意开启），G2 为 220 → 13，前期为 244 → 10，中期与后期均为 264 → 10，末期为 244 → 15。统计使用渲染器的场景绘制调用数。

## 荧光实测视图回归

- `npm --prefix frontend run build` 通过。设置 `$env:CELLCYCLE_TEST_URL='http://127.0.0.1:5174'` 后执行 `npm --prefix frontend exec -- playwright test --config frontend/playwright.config.ts`，15 项全部通过。验证荧光默认视图、双区域连线、纯原图切换、配对原图、阶段示意、手动修正、结果导出、移动端预测与通道隔离。
- 1366 × 768 桌面与 390 × 844 手机截图经实际检查。Cell 32898 与 Cell 4497 均预测末期，实测画面的形心间距分别为 18.8 px 和 19.2 px，轮廓面积比例分别为 91.3% 和 95.2%。Cell 32898 的明场对照链接加载了同 ID 的 Ch3 原图。

## 桌面视图切换与配对对照回归

- `npm --prefix frontend run build` 通过。使用 `$env:CELLCYCLE_TEST_URL='http://127.0.0.1:5174'` 运行 `npm --prefix frontend exec -- playwright test --config frontend/playwright.config.ts`，15 项通过。
- 实际查看 1100、1440 和 1920 px 桌面截图。通过按钮放大和在荧光图中拖动，配对两图的视野同步更新。从 2D 的审核区返回后，焦点回到原图，已放大的视野、青色伪彩与明场对照保持。明场证据的缩放、平移和手绘轮廓流程也通过检查。

## 桌面工作台、荧光灰度剖面与三维取景

- `npm --prefix frontend run build` 通过，Three.js 与图表产物仍有体积提示。
- 项目根目录设置 `$env:CELLCYCLE_TEST_URL='http://127.0.0.1:5174'` 后执行 `.\frontend\node_modules\.bin\playwright.cmd test --config frontend/playwright.config.ts`，16 项通过。检查了剖面 CSV 各行与原图像素一致、键盘定位、同步视野、叠加透明度、纯原图复位、筛选后前后切换与跨通道隔离。兼容旧图层配色后另行回归三维几何、视图控制和透明导出，3 项通过。
- 查看 1440 × 900 和 1366 × 768 桌面截图，核对起始页、预测冲突、明场与荧光、单／双区域灰度剖面、对照叠加、三维拟真及模拟荧光。截图脚本未报告页面或着色器错误。
- `impeccable detect --json --changed` 无报告项。使用 `.\.venv\Scripts\python.exe -I _tools/links.py --skip test-results` 核对工作区链接。

## 2026-12-15 · 视野实例与示意放样

检查平场、相邻实例、已知偏移恢复、自动直径、GeoJSON、多边形、标签 TIFF、空间筛选、显微底座和剖面状态。浏览器测试保留默认几何与透明导出检查。未在 Fiji 或 QuPath 桌面客户端单独验证。

本轮在 Windows 本地运行。

- `npm --prefix frontend run build` 通过。
- `python -m pytest backend -q` 通过 30 项。
- `npm --prefix frontend exec -- playwright test --config frontend/playwright.config.ts --workers=2` 通过 34 项，覆盖 1366×768、1920×1080、390×844 和减少动态效果设置。
- `python scripts/check_deployment.py` 通过。
- `python -I _tools/links.py --skip test-results` 断链 0 项。
