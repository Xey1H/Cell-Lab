---
type: requirement
source: taskbook-v2.txt
---
# 13. 项目目录建议

```text
CellCycleLab/
├── frontend/
│   ├── src/
│   │   ├── views/
│   │   │   ├── Studio.vue
│   │   │   ├── CellAtlas.vue
│   │   │   └── AnalysisLab.vue
│   │   ├── components/
│   │   ├── renderer/
│   │   │   ├── core/
│   │   │   ├── organelles/
│   │   │   ├── stages/
│   │   │   ├── materials/
│   │   │   ├── shaders/
│   │   │   └── svg/
│   │   ├── services/
│   │   ├── stores/
│   │   ├── types/
│   │   └── styles/
│   └── public/
├── backend/
│   ├── main.py
│   ├── schemas.py
│   ├── preprocessing.py
│   ├── features.py
│   └── inference.py
├── training/
│   ├── prepare_dataset.py
│   ├── train.py
│   └── evaluate.py
├── artifacts/
├── data/
├── scripts/
├── docs/
├── requirements.txt
├── README.md
├── LICENSE
└── .gitignore
```

允许根据实际实现调整。

不要为了满足目录结构创建大量空文件。

不要将全部 Three.js 代码集中在一个 Vue 文件内。

---

