# backend — 无状态 API 与共享测量

按[开发阶段](../CONTEXT.md)路由到对应契约。本目录只承担无状态 API 与共享测量。

`/api/fluorescence/predict` 分析 Ch4 同类型图像，接受可选阈值或一至两个手绘轮廓。人工修正仅用于实测，分类仍使用自动分割。`/api/fluorescence/info` 提供荧光评价和示例，`/api/model-catalog` 聚合明场与荧光的只读训练资料。荧光模型独立从 `artifacts/fluorescence` 加载。
