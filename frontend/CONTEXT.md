# frontend — Vue 细胞识别与示意成像

按[开发阶段](../CONTEXT.md)路由到对应契约。本目录只承担Vue 细胞识别与示意成像。

模型训练入口为`/training`，仅从GET /api/model-catalog读取当前/对照/规划模型资料；选择查看对象不切换识别模型，网页训练与部署操作未开放。详见[页面说明](../docs/model-training-validation.md)。

`/fluorescence` 提供荧光单图上传、分割证据与七阶段预测。留出集示例和评价与明场项目独立，见[荧光识别说明](../docs/fluorescence-development.md)。
