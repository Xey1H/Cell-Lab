"""Read-only model descriptions from real evaluation artifacts; no training controls."""
from pathlib import Path
import json
from .schemas import STAGES

def confusion(matrix):
    return dict(labels=list(STAGES), counts=matrix,
                normalized=[[v/sum(row) if sum(row) else None for v in row] for row in matrix])


def feature_groups(importance, fluorescence=False):
    if isinstance(importance, dict):
        importance = [dict(feature=k, importance=v) for k, v in importance.items()]
    labels = (['核面积与形态', '核分离与多级拓扑', '荧光强度分布', '边缘梯度与背景']
              if fluorescence else ['形态与几何', '轮廓边界', '灰度强度', '局部纹理与梯度'])
    def group(name):
        if fluorescence:
            if name == 'regions' or name.endswith(('_components', '_second_fraction', '_separation')):
                return 1
            if name.startswith('signal_') or name == 'saturated_fraction':
                return 2
            if name.startswith(('gradient_', 'background', 'laplace_')):
                return 3
            return 0
        if name in ('perimeter_px', 'circularity', 'solidity'):
            return 1
        if name.startswith(('intensity_', 'mean_intensity', 'patch_')):
            return 2
        if name.startswith(('glcm_', 'hog_', 'lbp_', 'shannon_')):
            return 3
        return 0
    bins = [[] for _ in labels]
    for item in importance:
        bins[group(item['feature'])].append(item)
    total = sum(item['importance'] for item in importance)
    return [dict(label=label, count=len(items),
                 share=sum(item['importance'] for item in items)/total if total else None,
                 top=sorted(items, key=lambda item: -item['importance'])[:3])
            for label, items in zip(labels, bins)]


def fluorescence_entry(report, deployed_version):
    counts = report['split_counts']
    parameters = report['parameters']
    test = report['test']
    calibration = report['calibration']
    return {
        'id': 'fluorescence-current',
        'name': '模型四 · 荧光识别',
        'kind': report['model'],
        'channel': 'fluorescence',
        'status': 'deployed' if report['version'] == deployed_version else 'trained',
        'version': report['version'],
        'description': '根据 BBBC048 Ch4 核荧光信号识别单细胞周期，使用独立的七阶段分类器。',
        'training_summary': '按细胞 ID 隔离训练和留出集。校准与复核门槛分别在独立的验证子集拟合。',
        'dataset': {
            'source': f"{report['dataset']} · Jurkat 单细胞（{report['source_cell_count']:,} 张原始图像）",
            'modality': 'Ch4 单通道荧光',
            'image_shape': ' × '.join(map(str, report['size'])) + ' px · 8 位灰度',
            'license': 'CC BY-NC-SA 3.0 · Andrew Filby',
            'classes': STAGES,
            'training_count': counts['train'],
            'validation_count': counts['calibration'] + counts['policy'],
            'calibration_count': counts['calibration'],
            'policy_count': counts['policy'],
            'test_count': counts['test'],
            'scope': f"按内部留出集评价。{report['excluded_by_split']['test']} 张未通过预处理的留出图未纳入指标。",
            'note': '划分和预处理规则可用随仓库提供的脚本复现。',
        },
        'features': {'count': report['feature_count'], 'description': '荧光前景形态、像素信号和五个强度层级的区域特征'},
        'metrics': {key: test[key] for key in ('accuracy', 'macro_f1', 'balanced_accuracy')},
        'confusion_matrix': confusion(test['confusion_matrix']),
        'feature_groups': feature_groups(report['feature_importance'], True),
        'stage_metrics': [{
            'stage': stage,
            'training_count': report['class_counts']['train'][stage],
            'class_weight': (counts['train'] / (len(STAGES) * report['class_counts']['train'][stage])) ** .5,
            'test_count': int(test['classes'][stage]['support']),
            'precision': test['classes'][stage]['precision'],
            'recall': test['classes'][stage]['recall'],
            'f1': test['classes'][stage]['f1-score'],
            'review_threshold': calibration['policy']['rules'][str(i)]['threshold'],
        } for i, stage in enumerate(STAGES)],
        'settings': [
            {'label': '提升轮数', 'value': str(parameters['n_estimators'])},
            {'label': '最大深度', 'value': str(parameters['max_depth'])},
            {'label': '学习率', 'value': str(parameters['learning_rate'])},
            {'label': '样本 / 特征采样', 'value': f"{parameters['subsample']:.0%} / {parameters['colsample_bytree']:.0%}"},
            {'label': '类别权重', 'value': '平衡类别权重的平方根'},
            {'label': '温度校准 T', 'value': f"{calibration['temperature']:.3f}"},
            {'label': '随机种子', 'value': str(parameters['random_state'])},
        ],
        'importance': [{'feature': key, 'importance': value} for key, value in sorted(
            report['feature_importance'].items(), key=lambda item: -item[1])[:6]],
        'limits': [
            '内部验证限于 BBBC048 Jurkat / ImageStream 及同类图像条件。',
            '后期和末期留出样本极少，需结合原图人工复核。',
            '概率来自自动分割；手动轮廓只用于修正实测结果。',
        ],
    }


def catalog(root:Path, deployed_metadata=None, fluorescence_report=None, fluorescence_version=None):
    path=root/'artifacts/eval_report.json'
    if not path.exists():
        if not fluorescence_report:
            raise FileNotFoundError('No evaluated model artifacts')
        return {'training_enabled': True, 'deployed_version': None, 'deployed_model_id': None,
                'artifact_version': None, 'models': [fluorescence_entry(fluorescence_report, fluorescence_version)]}
    report=json.loads(path.read_text(encoding='utf-8'))
    meta=report['metadata'];counts=report['processed_counts'];selected=report['models'][report['selected_model']]
    schema_path=root/'artifacts/feature_schema.json'
    feature_count=len(json.loads(schema_path.read_text())['features']) if schema_path.exists() else len(selected.get('feature_importance',[]))
    live_version=deployed_metadata.get('version') if deployed_metadata else None
    active=bool(deployed_metadata and live_version==meta['version'])
    shared={'source':'BBBC048 · Jurkat 单细胞','modality':'Ch3 明场','image_shape':'66 × 66 px',
            'license':'CC BY-NC-SA 3.0 · Andrew Filby','classes':['G1','S','G2','Prophase','Metaphase','Anaphase','Telophase'],
            'validation_count':counts['validation'],'test_count':counts['test'],
            'scope':'成功处理的内部留出图像；测试集已用于多轮开发报告，尚无外部验证'}
    current={'id':'brightfield-current','name':'模型一 · 明场组合模型','kind':'XGBoost 概率组合','status':'deployed' if active else 'trained',
             'version':meta['version'],'description':'形态基线与扩训空间模型共同预测，随后进行温度校准和复核判断。',
             'training_summary':'离线 CPU 训练已完成；本页仅展示已有记录，不会启动训练或切换识别模型。',
             'dataset':{**shared,'training_count':counts['train'],'independent_external_additions':report.get('rare_supplement',{}).get('new_external_cells',0),
                        'note':f"含{report['rare_supplement']['recovered_training_cells']}张恢复的既有训练图，不计作外部新增细胞。" if report.get('rare_supplement') else '按原始细胞ID划分，训练与评价细胞不交叉。'},
             'features':{'count':feature_count,'description':'20项形态/纹理测量 + 202项灰度块、HOG与LBP图像描述'},
             'metrics':selected['test']['seven'],'selection_macro_f1':selected['validation']['seven']['macro_f1'],
             'settings':[{'label':'形态基线权重','value':f"{(1-meta.get('spatial_blend_weight',.5))*100:.0f}%"},
                         {'label':'空间模型权重','value':f"{meta.get('spatial_blend_weight',.5)*100:.0f}%"},
                         {'label':'温度校准 T','value':f"{report['calibration']['temperature']:.3f}"},
                         {'label':'模型选择依据','value':'固定选择子集七分类 Macro-F1'},
                         {'label':'随机种子','value':str(meta['seed'])}],
             'importance':selected.get('feature_importance',[])[:6],
             'confusion_matrix':confusion(selected['test']['seven']['confusion_matrix']),
             'feature_groups':feature_groups(selected.get('feature_importance',[])),
             'limits':['中期识别仍不足；稀有阶段测试样本少，需要人工复核。','概率组合权重与特征重要性含义不同，均不代表单例判定依据。']}
    models=[current]
    forest=report['models'].get('Random Forest')
    if forest:
        params=forest['parameters'];n=forest.get('training_sample_count',counts['train'])
        models.append({'id':'random-forest-reference','name':'模型二 · 随机森林','kind':'Random Forest','status':'reference',
            'version':'v0.3 对照记录' if forest.get('comparison_note') else meta['version'],
            'description':'多棵决策树共同分类，用于与XGBoost方案比较，当前不参与在线识别。',
            'training_summary':f"离线 CPU 训练已完成；使用 {n:,} 张图像的对照记录。",
            'dataset':{**shared,'training_count':n,'note':'沿用补样前的随机森林对照，本轮未用恢复的5张图重训。' if forest.get('comparison_note') else '仅用于离线对照。'},
            'features':{'count':len(forest.get('feature_importance',[])),'description':'形态、纹理及空间图像描述'},
            'metrics':forest['test']['seven'],'selection_macro_f1':forest['validation']['seven']['macro_f1'],
            'settings':[{'label':'决策树数量','value':str(params['n_estimators'])},
                        {'label':'类别权重','value':str(params.get('class_weight','未指定'))},
                        {'label':'候选特征比例','value':str(params.get('max_features','未指定'))},
                        {'label':'随机种子','value':str(params['random_state'])}],
            'importance':forest.get('feature_importance',[])[:6],
            'confusion_matrix':confusion(forest['test']['seven']['confusion_matrix']),
            'feature_groups':feature_groups(forest.get('feature_importance',[])),
            'limits':['此模型为对照，选择查看不会将它部署到识别工作台。','与当前组合模型的训练量略有差别。']})
    models.append({'id':'brightfield-planned','name':'模型三 · 自定义明场模型','kind':'规划中的模型','status':'planned','version':None,
        'description':'后续可在这里配置明场训练数据和模型方案，当前尚未实现。',
        'training_summary':'未配置数据，未开始训练。','dataset':None,'metrics':None,'features':None,'settings':[],'importance':[],
        'limits':['训练、参数编辑、数据上传和模型部署均尚未开放。']})
    if fluorescence_report:
        models.append(fluorescence_entry(fluorescence_report, fluorescence_version))
    return {'training_enabled':True,'deployed_version':live_version,'deployed_model_id':'brightfield-current' if active else None,
            'artifact_version':meta['version'],'models':models}
