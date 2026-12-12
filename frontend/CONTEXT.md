# frontend — Vue 细胞识别与示意成像

按[开发阶段](../CONTEXT.md)路由到对应契约。本目录只承担Vue 细胞识别与示意成像。

模型训练入口 `/training` 读取 `GET /api/model-catalog`，支持查看明场、荧光、对照和规划模型资料。`/training?model=fluorescence-current` 直达荧光模型。模型选择用于查看资料。

`/studio` 和 `/fluorescence` 共用工作台与证据组件。项目内按通道区分激活样本、模型请求和显示设置。历史项目中未标记通道的记录按明场读取。荧光核信号轮廓支持多个区域，见[荧光识别说明](../docs/fluorescence-development.md)。

/field 为整视野检测与裁剪，/guide 提供双语导览。实验统计和本地适配仅使用明确采用的标签。详见[快速上手](../docs/quickstart.md)。
