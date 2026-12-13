# frontend — Vue 细胞识别与示意成像

按[开发阶段](../CONTEXT.md)路由到对应契约。本目录只承担Vue 细胞识别与示意成像。

模型与微调入口 `/training` 读取 `GET /api/model-catalog`，支持查看明场、荧光、对照和规划模型资料。`/training?model=fluorescence-current` 直达荧光模型。模型选择用于查看资料。项目适配使用 POST /api/experiments/fit，支持四阶段和七阶段，默认模型冻结。

单细胞工作台使用 `/studio`，荧光由 `?channel=fluorescence` 选择。旧入口 `/fluorescence` 自动跳转。项目内按通道区分激活样本、模型请求和显示设置。历史项目中未标记通道的记录按明场读取。荧光核信号轮廓支持多个区域，见[荧光识别说明](../docs/fluorescence-development.md)。

默认首页 /field 提供整视野检测与裁剪，/guide 提供双语导览。/analysis 区分人工判断、策略采用和待审预览，策略采用不参与训练和组间检验。基线评价在 /training 展示。详见[快速上手](../docs/quickstart.md)。
