# CellCycleLab 桌面版 · Quick start

Windows 启动包：完整解压到可写目录，安装 64 位 Python 3.11（含 py 启动器），双击 Start-CellCycleLab.cmd。首次运行要联网安装 Python 依赖；不需要 Node、下载数据集或重新训练。服务默认使用 http://127.0.0.1:8011/ ，关闭命令行窗口会结束服务。请在本机使用，项目库没有用户权限隔离。

Windows: Extract the folder, install Python 3.11 with the Python launcher and run Start-CellCycleLab.cmd. Internet is required on first run for dependencies. Keep the terminal open. Choose **入门 → English** for the bilingual tour and quiz. The research workspace is in Chinese.

## 打开完整示例 / Sample project

首页点击「打开完整示例」，也可以从「项目」菜单再次进入。示例在单独标签页打开，查看时无需本机样本目录。Cell 32898 的明场结果与荧光结果存在分歧。在「练习审核」中分别核对两张原图，再进入「查看统计」。每个通道已有 19 条「示例参考」，确认剩余一张后可比较审核前后的分布。数据集参考标签与个人审核分开记录，示例不会作为本地训练标签。练习改动仅保留在该标签页，刷新前可从「项目」另存文件。

Choose **打开完整示例** on the home screen or in **项目**. The example opens in a separate tab with 20 paired cells and all seven stages. Compare both images of Cell 32898, review them under **练习审核**, then export a chart under **查看统计**. Save a copy before refreshing to keep your decisions.

## 第一次分析

1. **视野分析 / Field**：没有图片可直接选明场或荧光示例练习。使用自己的图片时，先选成像方式，再拖入 PNG、JPEG、TIFF。最大 64 MB，单平面不超过 1600 万像素，短边至少 16 px。多页 TIFF 用从 1 起算的页码切换；这是文件中的图像页，不会自动推断时间或 Z 轴。部分压缩格式需先另存为无压缩 TIFF。RGB 图选择灰度或 R/G/B。等距 OME 标定可自动读取，其他情况手填 μm/px。
2. **检查裁剪框**：拖动直径滑块，让金色参考圆与细胞大小接近。把灵敏度向右调可尝试找回漏检。原图和旧框会保留到点击「更新选框」，更新会替换手动编辑。选择「补框」后可直接拖出方框。暗背景亮区和明场局部对比度使用不同的阈值检测规则，分离使用距离变换与分水岭。虚线框不会送入分析。两个亮区属于同一细胞时可手动合框；自动合框仅尝试孤立相邻小框，紫框需要人工核查。坐标 CSV 原点在左上角，单位为源图像像素。
3. **批量分析 / Review**：选中框从预览图裁剪，缩放为 66 × 66。视野灰度按整平面 0.1 和 99.9 百分位映射，必要时使用最小值与最大值。信号与形态测量基于转换后图像。模型只做候选提示，新的细胞系、显微平台及整视野检测均未外部验证。回到视野可点「查看结果」定位对应裁剪。项目快照保留裁剪、来源指纹、坐标、页码和缩放依据，不包含原始整视野文件，请单独留存。
4. **批量与统计 → 实验统计 / Statistics**：选择通道和分组。未复核样本可单独预览分布，预览图不进入正式报告。批量列表和审核队列支持采用通过策略的间期预测，须确认数量，可撤销。视野裁剪、示例及冲突样本需逐张核对。已采用样本可导出带 Wilson 区间的 SVG 和 HTML 报告。卡方检验要求仅使用人工确认的阶段、分组完整、独立观测、各格期望数不小于 5。来自同一视野的多个细胞不会当作独立重复用于检验。荧光积分灰度为分割内 8 位像素之和，不能直接推算 2C/4C。不同曝光、裁剪倍率与映射范围的灰度不能直接比较。
5. **项目 → 本机历史快照**：手动另存 SQLite 快照，每次保存一个新版本，单次请求最大 256 MB。默认在后端 data/projects/library.sqlite3，Docker 使用 projects 数据卷。换电脑请导出项目文件并备份源图。批量导入最多 5000 张，超过时分批；项目无固定张数上限，实际受浏览器内存和存储空间限制。
6. **模型与微调 / Training**：人工采用后按通道导出图像目录和 labels.csv，排除策略采用、内置示例、未决及排除项。默认四阶段将分裂期四类合为 M，先汇总概率再取对数。也可选七阶段，保留分裂期细分。适配层使用当前版本相应类别的对数概率，在每类至少 3 张不同已标注图像时可拟合类别均衡的逻辑回归。重复文件标签冲突会中止。按整视野指纹或单图指纹分组进行三折评估；同一实验拆成多个文件时无法自动识别其相关性。训练结果随项目保存，修改标注后请重新训练。适配层仅在新来源图上显示对照结果，不更改默认模型。

## 范围

支持单平面候选检测与审核，未实现活细胞时序跟踪、原生 FCS/FlowJo 工程、自动通道配准、多人协作和在线托管。两张教学视野及许可见[第三方来源](third-party.md)。单细胞示例来自 Andrew Filby 的 [BBBC048](https://bbbc.broadinstitute.org/BBBC048)，按 [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/) 使用。
