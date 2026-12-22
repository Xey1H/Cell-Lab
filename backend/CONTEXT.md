# backend — 本机 API、项目与测量

按[开发阶段](../CONTEXT.md)路由到对应契约。本目录负责图像测量、预测、实验统计和本地数据管理。

`/api/fluorescence/predict` 分析 Ch4 同类型图像，接受可选阈值或一至两个手绘轮廓。人工修正会同步重算测量、50 维特征、适用性、预测和解释，模型基于自动分割训练，需结合原图复核。`/api/fluorescence/info` 仅提供荧光评价报告，`/api/model-catalog` 聚合明场与荧光的只读训练资料。荧光模型独立从 `artifacts/fluorescence` 加载。

/api/field 处理单平面视野，/api/projects 保存 SQLite 快照，/api/experiments 提供适配层训练与统计检验。仅用于本机，不提供多用户权限隔离。
