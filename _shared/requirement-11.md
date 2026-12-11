---
type: requirement
source: taskbook-v2.txt
---
# 11. 后端 API 与前后端契约

采用 FastAPI 无状态架构。

通过 Pydantic Schema 和前端 TypeScript Interface 统一字段结构。

至少实现：

- POST /api/predict
- POST /api/predict-batch
- GET /api/model-metrics
- GET /api/health

单张上传使用 multipart/form-data，字段名 file。

批量上传字段名 files。

### 11.1 单细胞预测响应

以下 JSON 仅为接口结构演示，其中数值不属于真实实验结果。

```json
{
  "schema_version": "1.0",
  "sample_id": "jurkat_example",
  "image_size": {
    "width": 66,
    "height": 66
  },
  "quality": {
    "status": "ok",
    "warnings": []
  },
  "contour": [
    [18, 22],
    [20, 19],
    [23, 18]
  ],
  "features": {
    "area_px2": 1245.5,
    "perimeter_px": 135.0,
    "aspect_ratio": 1.14,
    "circularity": 0.859,
    "eccentricity": 0.48,
    "orientation_rad": 0.32,
    "mean_intensity": 0.54,
    "intensity_std": 0.12,
    "glcm_contrast": 12.4,
    "shannon_entropy": 4.82
  },
  "prediction": {
    "stage": "Metaphase",
    "stage_zh": "中期",
    "max_probability": 0.87,
    "uncertain": false,
    "probabilities": {
      "G1": 0.02,
      "S": 0.01,
      "G2": 0.03,
      "Prophase": 0.05,
      "Metaphase": 0.87,
      "Anaphase": 0.02,
      "Telophase": 0.00
    },
    "four_phase_summary": {
      "G1": 0.02,
      "S": 0.01,
      "G2": 0.03,
      "M": 0.94
    }
  },
  "render_params": {
    "area_scale": 1.06,
    "aspect_ratio": 1.14,
    "orientation_rad": 0.32,
    "predicted_stage": "Metaphase"
  },
  "model_info": {
    "name": "XGBoost",
    "version": "1.0.0",
    "feature_importance_scope": "global",
    "probability_calibrated": false
  }
}
```

### 11.2 字段约定

- 阶段枚举固定为 G1、S、G2、Prophase、Metaphase、Anaphase、Telophase。
- 概率使用 0–1 浮点值，前端负责百分比格式化。
- 七阶段概率总和应在浮点误差范围内等于 1。
- contour 使用原始图像像素坐标 [x, y]，左上角为原点。
- 统一主轴角度定义：相对于图像 x 轴，以图像坐标系为准，单位为弧度。
- 如果使用 scikit-image 的 orientation，必须进行必要的坐标转换。
- area_scale 使用训练集参考面积生成稳定的相对显示尺度。
- render_params 必须设置合理的范围约束。
- 模型无法预测时，prediction 为 null。
- 无法提取的特征使用 null，不填写伪造默认数值。
- quality.status 使用 ok、warning、failed 三种状态。
- 未经校准的概率称为模型预测概率，不描述为经过验证的可靠置信度。

### 11.3 参数驱动成像

- Area：控制相对尺寸，推荐使用面积比例平方根生成显示缩放。
- Aspect Ratio：控制二维及示意三维形变。
- Orientation：控制初始朝向。
- Contour：控制实际二维轮廓显示。
- Predicted Stage：控制结构阶段配置。

二维测量结果不能推导真实三维厚度、体积及细胞器位置。

未知深度采用统一示意模板。

### 11.4 其他接口及错误处理

POST /api/predict-batch：

返回逐样本结果、成功数量、失败数量及失败原因。

单张失败不影响整批任务。

GET /api/model-metrics：

返回由实际训练过程生成的评估报告。

GET /api/health：

至少包含后端状态、模型就绪状态及模型版本。

统一错误结构：

```json
{
  "error": {
    "code": "MODEL_NOT_READY",
    "message": "模型尚未训练或加载"
  }
}
```

应区分无效图像、分割失败、模型未就绪、文件过大、服务异常等状态。

设置合理的上传数量和文件大小限制。

后端模型未就绪时，前端自动进入明确的图谱预览模式。

---

