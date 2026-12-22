# CellCycleLab

[简体中文](README.md) · **English**

[![CI](https://github.com/Xey1H/Cell-Lab/actions/workflows/ci.yml/badge.svg)](https://github.com/Xey1H/Cell-Lab/actions/workflows/ci.yml)
[![Code: MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE)
[![BBBC048 data and weights: CC BY-NC-SA 3.0](https://img.shields.io/badge/BBBC048%20data%20%26%20weights-CC%20BY--NC--SA%203.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc-sa/3.0/)
[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-blue.svg)](https://www.python.org/)
[![Node.js 24](https://img.shields.io/badge/Node.js-24-green.svg)](https://nodejs.org/)
[![Docker](https://img.shields.io/badge/Docker-supported-blue.svg)](Dockerfile)

[Overview](#overview) · [Features](#features) · [Installation](#installation) · [Examples](#example-workflows) · [CLI and API](#command-line-and-api) · [Benchmarks](#models-and-benchmarks) · [Testing](#testing-and-troubleshooting) · [License](#sources-and-license)

CellCycleLab analyzes brightfield and nuclear fluorescence microscopy images locally, offline. It detects and crops candidate cells in multi-cell fields, segments single cells, measures morphology and intensity, screens cell-cycle stages with calibrated probabilities, and combines paired channels. The workspace supports prioritized manual review, experimental-group statistics, static circular trajectory comparisons and publication figure panels. Use the interactive web workspace or the headless Python CLI for batch inference. Pretrained models and original sample images are included; routine use requires no training dataset.

## Overview

![Cell 41039 brightfield image, measured outline and illustrative anaphase structure](docs/screenshots/quickstart/anaphase.png)

| Multi-cell field detection | Fluorescence signals and intensity profile |
| --- | --- |
| ![Candidate boxes in a fluorescence field](docs/screenshots/quickstart/field.png) | ![Two nuclear regions of Cell 32898](docs/screenshots/quickstart/fluorescence.png) |
| Feature-space projection and candidate cells | Illustrative G1 structure |
| ![PCA projection](docs/screenshots/quickstart/projection.png) | ![G1 three-dimensional illustration](docs/screenshots/quickstart/g1.png) |

See also the [metaphase illustration](docs/screenshots/quickstart/metaphase.png). The workspace interface is in Chinese; the English guide below gives the corresponding menu names.

The workspace distinguishes three sources of information.

| Label | Source and use |
| --- | --- |
| Measured | Pixel measurements from the image and segmentation mask, including area, aspect ratio, intensity and texture. |
| Predicted | Screening probabilities for G1, S, G2, Prophase, Metaphase, Anaphase and Telophase, with applicability flags for review against the image. |
| Illustrative | Representative 2D SVG and 3D WebGL cell-cycle structures for teaching and morphological reference. Organelle and chromosome positions follow procedural rules; these views cannot reconstruct the three-dimensional structure of an individual cell from optical sections. |

## Features

### Field detection and spatial maps

**Field analysis** (视野分析, `/#/field`) accepts PNG, JPEG, and 8-bit or 16-bit TIFF, including multipage OME-TIFF. The limit is 64 MB per file and 16 million pixels per plane. Select a TIFF page (one-based) and grayscale or R/G/B. Isotropic OME physical pixel sizes are read automatically; otherwise enter μm/px manually.

- Flat-field correction reduces background gradients. In brightfield images with low-solidity candidates, adaptive gradient-envelope closing and hole filling estimate the whole-cell diameter. Fluorescence detection uses intensity thresholding. Distance transforms and watershed help separate touching cells.
- Adjust expected diameter and sensitivity, add or merge boxes, undo edits and select candidates. Redetection replaces manual edits, so tune parameters first. Cropping can erase neighboring automatic instances; signal can also be measured on an aligned auxiliary plane after background correction.
- Crops are resized to 66 × 66 px, retaining the source image, page, calibration, coordinates and digest. Switch spatial overlays between stage and applicability, and select a cell to open its review record.
- Export coordinate CSV (top-left origin), QuPath GeoJSON and Fiji 16-bit instance-label TIFF (background 0, instance IDs starting at 1). Manually drawn boxes have no measured instance mask; their edits are preserved in the project.

### Single-cell workspace and paired channels

**Studio** (单细胞工作台, `/#/studio`) accepts single-frame PNG, JPEG and TIFF up to 10 MB, including 16-bit and floating-point grayscale. Fluorescence crops have side lengths of 16–512 px. Other than native 66 × 66 images, crops are padded to square with the edge median, resized and flagged for quality review. The brightfield backend accepts 16–4096 px (up to 16 million pixels), measures the native image and resizes spatial descriptors. The studio offers to transfer images larger than 160 px to field analysis. Both predictors were trained on native 66 × 66 images.

- Brightfield segmentation uses Otsu thresholding and foreground polarity; fluorescence combines Otsu with background and peak intensity. Both support manual thresholds and polygon drawing (up to two fluorescence regions), recalculating measurements, features, probabilities, applicability and TreeSHAP after mask edits. Confirm the result again after editing.
- Pair Ch3 and Ch4 images of the same cell. In fluorescence, open Brightfield comparison → Overlay → Auto align (明场对照 → 叠加 → 自动对齐). Subpixel phase cross-correlation estimates translation for display. Joint inference combines channel log-probabilities and calibrates them; review individual channels if applicability falls outside the supported range.
- Per-cell TreeSHAP reports contributions to the selected class's raw score, combining the two brightfield submodels. The fluorescence line profile samples along the centroids of the two bright regions, with hover linking to pixels.
- The 3D WebGL view uses a smoothed radial approximation of the measured contour to constrain its outer shape. Rotate, zoom, show structure annotations and switch to simulated fluorescence. Export editable 2D SVG or 3D-view PNG. Previewing other stages preserves the original prediction.

### Batch review and experimental statistics

**Batch and statistics** (批量与统计, `/#/analysis`) accepts up to 5,000 individual images or 2,500 pairs per import, with chunked checkpoints and resume. The review queue's High-value priority review (高价值优先审核, Top 12) combines uncertainty and morphological diversity. Inspect low-confidence, conflicting, mitotic or applicability-flagged predictions. Confirmation, corrected adoption, exclusion and undecided status are saved; `Ctrl + Enter` saves and advances to the next pending cell in the same modality. Eligible interphase predictions can be adopted in bulk and reverted.

- A four-step QC attrition funnel shows total → QC passed → adopted → included in statistics. Seven-stage composition retains unresolved M separately; four-stage composition merges the four mitotic subphases. Stage proportions include Wilson 95% intervals.
- Cycle effects include mitotic index (MI), G2/G1 and Jeffreys-smoothed $\log_2\mathrm{FC}$ (0.5 pseudocount per class; double zero omitted). Sample-level comparisons use $\chi^2$, Fisher's exact test for sparse 2 × 2 tables, or fixed-margin Monte Carlo Fisher–Freeman–Halton (seed 73, 9,999 draws, add-one correction).
- Biological replicates contribute equally to stage proportions. The workspace reports mean, sample standard deviation and replicate points. Independent replicate comparisons use Welch's *t*, Mann–Whitney *U* and Kruskal–Wallis tests. Group tests require manually confirmed labels, complete group assignments and independent observations; multiple cells from a field do not constitute independent replicates.
- Box-gate scatterplots to inspect thumbnails and return to source fields. Explore PCA features and a 2N/4N reference intensity distribution (shown with at least 20 signals and a lower BIC for a two-Gaussian model).
- Supervised probability-phase ordering uses a circular mean over seven equidistant stage centers and bounded feature-neighbor refinement. Unsupervised ordering uses the raw PC1/PC2 polar angles of standardized measured features. Jammalamadaka–Sarma circular correlation compares matched angles and is omitted for insufficient or degenerate points. Both are relative orderings of cross-sectional observations.
- Publication panels A/B/C contain a source field, representative cell and scatterplot or replicate comparison, with SVG, 300 DPI PNG and bilingual captions. The offline HTML report includes statistics, image-level records and Chinese/English Methods with channel, model version, inclusion rules, test results and model SHA-256 verification.

### Model diagnostics and project-specific adaptation

**Models and adaptation** (模型与微调, `/#/training`) reads the frozen evaluation reports to display 7 × 7 row-normalized confusion matrices, global importance grouped by biological feature type, fusion-weight scans and matched holdout comparisons.

Export reviewed annotations by modality as a ZIP containing images, `labels.csv` and `measurements.csv`. A class-balanced L2 logistic regression head uses frozen 222-dimensional brightfield or 50-dimensional fluorescence features with log-probabilities. Four-stage fitting first aggregates M probabilities; older projects without features use probabilities alone. At least three distinct manually confirmed images per class are required; conflicting duplicate digests abort fitting. Where source groups permit, `StratifiedGroupKFold` provides three-fold evaluation and out-of-fold temperature calibration. The fitted head stays in the project and provides comparisons on new sources.

## Installation

Clone the repository or [download the ZIP](https://github.com/Xey1H/Cell-Lab/archive/refs/heads/main.zip).

```sh
git clone https://github.com/Xey1H/Cell-Lab.git
cd Cell-Lab
```

### Docker Compose

Install Docker and Compose on Windows, macOS or Linux. From the repository root:

```sh
docker compose up --build
```

Open [http://127.0.0.1:8011/](http://127.0.0.1:8011/). The image includes the built UI, backend, sample images and pretrained archive. Project snapshots use the named `projects` volume. Stop with `docker compose down`. The image can also run the CLI directly.

### Windows PowerShell

Install 64-bit Python 3.11+ (CI uses 3.11) and Node.js 24. Initial dependency installation requires internet access.

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe scripts\weights.py
npm.cmd --prefix frontend ci
powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

If Python 3.11 is unavailable, use `py -3 -m venv .venv` or `python -m venv .venv` after confirming the version is at least 3.11. Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/) for development.

For the single-process application, build the UI and run the Windows launcher. A packaged Windows build with the UI already installed can be launched by double-clicking.

```powershell
npm.cmd --prefix frontend run build
.\Start-CellCycleLab.cmd
```

The launcher tries `py -3.11`, `py -3` and `python` in order to create the virtual environment, installs dependencies and verifies models. Open port 8011 and keep the command window open.

### macOS

Install Python 3.11+, Node.js 24 and the Homebrew OpenMP runtime used by XGBoost.

```sh
brew install python@3.11 node@24 libomp
# If node@24 is not on PATH:
export PATH="$(brew --prefix node@24)/bin:$PATH"
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python scripts/weights.py
npm --prefix frontend ci
sh scripts/start.sh
```

### Linux

Install Python 3.11+ with venv support and Node.js 24 for your distribution. Follow the [official Node.js installation page](https://nodejs.org/en/download), or run `nvm install 24` and `nvm use 24` if nvm is already installed. On Debian/Ubuntu, install the OpenMP runtime as follows; use the equivalent package on other distributions.

```sh
sudo apt update
sudo apt install python3 python3-venv libgomp1
python3 --version
node --version
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python scripts/weights.py
npm --prefix frontend ci
sh scripts/start.sh
```

If the distribution's default Python is older than 3.11, install a newer interpreter and use it to create the virtual environment. Development on macOS and Linux uses port 5173. Press Ctrl+C to stop.

### Development and production services

| Mode | Processes and ports |
| --- | --- |
| Development | Vite on 5173 proxies API calls to Uvicorn on 8011. Frontend source changes reload automatically. |
| Production | After the frontend build, Uvicorn serves both the UI and API, on 8011 by default. Vite need not run. |

Single-process commands for macOS/Linux follow. On Windows, substitute `.\.venv\Scripts\python.exe` for the interpreter.

```sh
npm --prefix frontend run build
.venv/bin/python scripts/weights.py
.venv/bin/python -m uvicorn backend.web:app --host 127.0.0.1 --port 8011
```

| Configuration | Default and meaning |
| --- | --- |
| `PORT` | 5173, Vite port for the Unix development script; PowerShell uses `-WebPort`. |
| `CELLCYCLE_API_PORT` | 8011, API and Vite proxy port in development; PowerShell uses `-ApiPort`. |
| `CELL_LAB_STORAGE` | `data/projects` locally, for SQLite snapshots; `/var/lib/cellcyclelab` in Docker. |

Set the production port with Uvicorn's `--port`. Check [API health](http://127.0.0.1:8011/api/health) after each launch: `model_ready`, `fluorescence_ready` and `joint_ready` should all be true. See [GitHub Actions](https://github.com/Xey1H/Cell-Lab/actions/workflows/ci.yml) for the three-platform CI and Docker build checks.

## Example workflows

[examples/](examples/README.md) contains two original multi-cell fields and 16 matched pairs (32 BBBC048 images) covering all seven stages. Import the files directly into the running application.

### A. From a field to a spatial map

1. In Field analysis (视野分析), select brightfield and drop in the [CHO field](examples/fields/brightfield_cho_cells.png) (1376 × 1032 px). The default diameter is about 58 px, typically yielding 18–26 candidates. For comparison, set 68 px (22 boxes in the fixed deployment check).
2. Inspect cells near the border and touching cells. Zoom in, add or merge boxes, and rerun detection with adjusted sensitivity if needed. Click Batch analysis (批量分析) to send selected crops to review.
3. Switch between spatial stage and applicability overlays; click cells to recover predictions and reviewed labels. Export coordinate CSV, GeoJSON or instance-label TIFF.
4. Switch to fluorescence and import the [human mitosis field](examples/fields/fluorescence_human_mitosis.tif) (512 × 512 px). The default diameter is 10 px, with 311 boxes in the fixed check. Inspect neighbors, dividing nuclei and edge candidates before analysis.

These two fields demonstrate the workflow and lack the per-cell stage ground truth required for performance evaluation.

### B. Channel disagreement and joint inference on a paired cell

1. Open Batch and statistics → Batch list (批量与统计 → 批量列表), select Paired channels (双通道配对), then import all 32 JPEGs from [paired_cells](examples/paired_cells/). Filenames such as `32898_Ch3.ome.jpg` and `32898_Ch4.ome.jpg` share the numeric cell ID.
2. Filter the review queue for channel disagreement and open Cell **#32898**. Its reference stage is Telophase.

| Channel | Screening stage | Probability |
| --- | --- | ---: |
| Brightfield Ch3 | G2 | 51.3% |
| Fluorescence Ch4 | Telophase | 99.7% |
| Joint | Telophase | 95.1% |

The two fluorescent regions have centroids 18.8 px apart. Inspect the line profile between A and B, enable brightfield overlay and auto-alignment, then click Joint prediction (双通道联合). Display brightness and pseudocolor leave the original measurements unchanged. Use the reference label, signal contours and probabilities during review.

3. In Manual review (人工审核), confirm, correct and adopt the stage, or mark it undecided. Enter group and biological replicate IDs under Group, pairing and notes (分组、配对与备注). Apply group testing to genuinely independent experimental observations.
4. Open Experimental statistics (实验统计), review the QC funnel, adopted stage distribution and effects. In Interactive plots and trajectories (交互图表与轨迹), compare supervised probability phases with unsupervised PCA circular ordering and gate individual cells. Run statistical tests on projects with appropriate independent groups and replicates. These curated examples cannot estimate population proportions or serve as independent biological replicates.
5. Review all records under Details and Methods (明细与 Methods), export CSV, HTML, SVG or generate a figure panel for a project with a source field. Use Project → Save project (.celllab) (项目 → 保存项目) to archive and reopen the analysis.

See the [usage guide](docs/quickstart.md) and [sample reference labels](examples/README.md).

## Command line and API

### Headless CLI

From the repository root, use the virtual environment's Python. The commands below assume the environment is activated; alternatively supply the interpreter path explicitly.

```sh
python scripts/weights.py
python -m backend.cli predict examples/paired_cells/32898_Ch3.ome.jpg --modality brightfield --out brightfield.csv --json brightfield.json
python -m backend.cli predict examples/paired_cells/32898_Ch4.ome.jpg --modality fluorescence --out fluorescence.csv
python -m backend.cli predict examples/paired_cells --modality brightfield --out paired-ch3.csv
python -m backend.cli predict examples/paired_cells --modality fluorescence --out paired-ch4.csv --json paired-ch4.json
```

| Argument | Meaning |
| --- | --- |
| `source` | Local single-cell PNG, JPEG, TIFF or recursively scanned directory, ≤ 10 MB per image. |
| `--modality` | Required: `brightfield` or `fluorescence`. Mixed directories automatically skip filenames with the opposite Ch3/Ch4 channel suffix. Untagged files are analyzed under the specified modality. Use the web application or `/api/joint` for fused predictions. |
| `--out` | Required UTF-8 BOM CSV output path. |
| `--json` | Optional full UTF-8 JSON output. Paths must differ from CSV and source files; parent directories must exist. |
| `-h / --help` | Show usage. |

CSV columns include `file`, `modality`, `status` (ok / measurement_only / error), `applicability`, `predicted_stage`, `max_probability`, `review_recommended`, seven `prob_<stage>` columns, measurements and `error`. JSON records modality, total, success/failure counts and each full response or structured error. Exit codes: 0 for all predicted, 1 if any image lacks a prediction, 2 for input/output errors. Check `review_recommended` before adopting labels.

Run a CLI smoke test inside Docker. The CSV is written to the temporary container; to retain the results, mount a host directory and write the output there.

```sh
docker build -t cellcyclelab:local .
docker run --rm cellcyclelab:local python -m backend.cli predict examples/paired_cells --modality brightfield --out /tmp/out.csv
```

### REST API

With the local service running, open the [interactive OpenAPI documentation](http://127.0.0.1:8011/docs) for request and response schemas.

| Method and endpoint | Input / purpose |
| --- | --- |
| GET `/api/health` | Service, three model readiness flags and SHA-256 status |
| POST `/api/field` | Multipart `file`, `mode`, plane and segmentation parameters; candidates and crops |
| POST `/api/predict` | Multipart `file`, optional threshold, polarity and contour; brightfield measurements and prediction |
| POST `/api/fluorescence/predict` | Multipart `file`, optional threshold and contours; nuclear fluorescence measurements and prediction |
| POST `/api/joint` | Multipart `bright`, `signal`, `cell_id`; paired fusion |
| POST `/api/register` | Multipart `bright`, `signal`; subpixel dx/dy translation |
| POST `/api/experiments/compare` | JSON `rows` of contingency counts; group tests |
| POST `/api/experiments/projection` | JSON features, probabilities and measurements; PCA, circular ordering and statistical exploration |
| POST `/api/experiments/fit` | JSON stage count, modality, version and reviewed annotation rows; local adaptation |
| GET `/api/model-catalog` | Evaluations, feature importance and joint report |

### Reproducible notebook

[benchmark_and_error_analysis.ipynb](notebooks/benchmark_and_error_analysis.ipynb) has four sections: artifact and sample SHA-256 checks; the shared 4,698-pair holdout benchmark and selection-set weight scan; confusion matrices, rare classes and feature groups; live inference for 32 images and 16 joint pairs, with circular correlation comparisons. Start the API first, then run the cells using a Python kernel from the repository root or notebooks directory. The notebook uses the standard library and accepts `CELLCYCLE_API_URL`.

```sh
python -m pip install jupyterlab
python -m jupyterlab notebooks/benchmark_and_error_analysis.ipynb
```

## Models and benchmarks

### Feature engineering and training

The models use 32,266 Jurkat cells from BBBC048, with original 66 × 66 grayscale JPEGs. A stratified 70/15/15 split by cell ID (seed 42) separates training, selection, calibration, policy and test data.

| Model | Features and classifier |
| --- | --- |
| Brightfield v0.3.1 | 222 dimensions: 20 geometric, intensity and GLCM texture measurements plus 64 intensity-grid (8 × 8), 128 HOG and 10 uniform LBP features. The reference morphology XGBoost and expanded spatial XGBoost each contribute 50% of the probability blend. |
| Fluorescence fl-1.0.0 | 50 dimensions: 20 nuclear morphology, background-corrected intensity, radial and gradient features, plus six topology measurements at each of five intensity thresholds (25%, 40%, 55%, 70%, 85%): area, component count, secondary-region fraction, separation, major and minor axes. XGBoost classifier. |
| Joint | Invert single-channel temperature scaling, blend log-probabilities with brightfield weight 0.5 (chosen on a separate selection set), then apply joint temperature calibration. |

Deployment uses fixed artifacts in [pretrained.zip](artifacts/pretrained.zip). See [model training and evaluation](docs/models.md) and [data provenance](docs/data-provenance.md) for dataset preparation, training, calibration and promotion commands. Reproduce training in a separate repository copy to preserve released artifacts.

### Matched paired holdout

The [joint report](artifacts/joint/report.json) evaluates the same 4,698 internal test pairs that pass both preprocessors, without filtering under the newer applicability rules. Macro-F1 weights each stage's F1 equally.

| Model | Seven-stage Macro-F1 | Four-stage Macro-F1 |
| --- | ---: | ---: |
| Brightfield | 0.511 | 0.677 |
| Fluorescence | 0.714 | 0.730 |
| Joint | **0.806** | **0.778** |

### Full usable single-channel holdouts

| Channel | Training images | Test images | Accuracy | Seven-stage Macro-F1 |
| --- | ---: | ---: | ---: | ---: |
| [Brightfield Ch3](artifacts/eval_report.json) | 9,851 | 4,707 | 75.08% | 0.511 |
| [Fluorescence Ch4](artifacts/fluorescence/eval_report.json) | 22,310 | 4,772 | 80.93% | 0.757 |

The usable single-channel sets differ; use the matched table for like-for-like comparison. Brightfield temperature calibration reduced test top-label ECE from 0.0587 to 0.0243. Policy acceptance covered 46.51% of the test set, with 88.53% accuracy in the accepted subset. These are internal results.

### Known limitations

- Training data come from a single Jurkat suspension-cell imaging-flow cytometry dataset. The cell-ID holdout is internal validation. Brightfield metaphase has only nine test images (F1 = 0); fluorescence anaphase has two and telophase four. Review high-confidence calls as well, especially rare mitotic subphases.
- Different microscopes, cell lines, stains and acquisition conditions can shift the input distribution. The applicability gate uses training reference ranges and image quality to flag analyzable, review-recommended, out-of-domain and rejected samples. Inspect the source image, review labels and evaluate local adaptation using independent annotations.
- Integrated 8-bit fluorescence intensity sums segmented pixel values. High-bit-depth input is linearly normalized per image. Absolute 2C/4C DNA content requires uniform staining, exposure and known-ploidy calibration controls.
- Thresholding and watershed can miss, split or merge cells in densely touching tissue sections. Multipage TIFF is processed page by page without inferring time or Z axes. Static trajectory angles cannot establish real time, DNA replication progress or causality.
- Organelle position, number and internal arrangement in the 2D/3D views are representative illustrations. Smoothed outer shapes may distort concave or overlapping contours.

## Testing and troubleshooting

### Repository layout

```text
Cell-Lab/
├── frontend/       Vue 3, TypeScript, Vite, Three.js, ECharts and Playwright tests
├── backend/        FastAPI, image processing, inference, statistics, local projects, CLI
├── training/       Dataset preparation, training, calibration, baselines and promotion
├── artifacts/      Frozen model archive, feature schema, splits and evaluation reports
├── examples/       Two original fields and 16 matched image pairs
├── notebooks/      Benchmark and error-analysis notebook
├── scripts/        Cross-platform launchers, weights, deployment checks, Windows bundle
├── docs/           Usage, model and provenance documentation and screenshots
├── stages/         Development-stage handoffs and verification evidence
└── .github/workflows/  Multi-platform CI and container inference checks
```

### Run the checks

From the root, with dependencies installed in the virtual environment, run the 54 backend tests, frontend build, isolated deployment and documentation link check.

```sh
python scripts/weights.py
python -m pytest backend -q
npm --prefix frontend ci
npm --prefix frontend run build
python scripts/check_deployment.py
python -I _tools/links.py --skip test-results
git diff --check
```

The 37 Playwright Chromium tests require the development services (Vite 5173 + API 8011). Some source-level tests import Vite modules directly, so use the development server. From a separate terminal:

```sh
npm --prefix frontend exec -- playwright install chromium
npm --prefix frontend exec -- playwright test --config frontend/playwright.config.ts --workers=2
```

For a custom Vite port, set `CELLCYCLE_TEST_URL`, e.g. `CELLCYCLE_TEST_URL=http://127.0.0.1:5174` on Unix or `$env:CELLCYCLE_TEST_URL='http://127.0.0.1:5174'` in PowerShell. CI verifies weights, backend tests, build, isolated deployment and links on all three platforms; the Ubuntu container job builds the image and runs real CLI inference.

### FAQ

**Why are my statistics empty after batch inference?** Formal statistics count QC-passing adopted stages. Confirm or correct and adopt labels in the review queue. Pending cells can be previewed; policy-adopted cells may suspend group testing.

**XGBoost reports a missing OpenMP library on macOS/Linux.** Install `brew install libomp` on macOS or `sudo apt install libgomp1` on Debian/Ubuntu, then restart. See the [XGBoost installation guide](https://xgboost.readthedocs.io/en/stable/install.html).

**What is the difference between .celllab and the results .zip?** A .celllab archive retains source images, crops, masks, groups and review state for reopening and editing. The results ZIP shares tables, figures and reports. The annotation ZIP from Models and adaptation contains reviewed images and labels.

**A port is already in use.** In PowerShell, use `-ApiPort 8012 -WebPort 5174`; on Unix use `CELLCYCLE_API_PORT=8012 PORT=5174 sh scripts/start.sh`. For the single-process service, change `--port 8012`; for Compose, change the host port mapping (container port remains 8011).

**The API is running but a model is unavailable.** Inspect all three readiness flags and SHA-256 status. Run `python scripts/weights.py`. If a mismatch is reported, back up custom weights, move the conflicting file aside to restore it from the archive, and restart the service.

## Sources and license

| Content | Source | License |
| --- | --- | --- |
| Original project code | CellCycleLab | [MIT](LICENSE) |
| Ch3/Ch4 images, labels, derived weights and screenshots containing originals | Andrew Filby, [BBBC048](https://bbbc.broadinstitute.org/BBBC048) | [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/) |
| Original CHO DIC field | Peter Horvath and Krisztián Koós, [BBBC030v1](https://bbbc.broadinstitute.org/BBBC030) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Human fluorescence field | David Root, [human_mitosis](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.human_mitosis) | CC0 |

See [third-party attribution](docs/third-party.md) for details. Credit the original authors and retain the applicable license when reusing data or methods.

- Filby et al. (2011). An imaging flow cytometric method for measuring cell division history and molecular symmetry during mitosis. [Cytometry A](https://doi.org/10.1002/cyto.a.21091).
- Blasi et al. (2016). Label-free cell cycle analysis for high-throughput imaging flow cytometry. [Nature Communications](https://doi.org/10.1038/ncomms10256).
- Eulenberg et al. (2017). Reconstructing cell cycle and disease progression using deep learning. [Nature Communications](https://doi.org/10.1038/s41467-017-00623-3).
- Koós et al. (2016). DIC image reconstruction using an energy minimization framework to visualize optical path length distribution. [Scientific Reports](https://doi.org/10.1038/srep30420).

Report reproducible problems on [GitHub Issues](https://github.com/Xey1H/Cell-Lab/issues), including the operating system, Python/Node versions, steps and input images or logs that can be shared.
