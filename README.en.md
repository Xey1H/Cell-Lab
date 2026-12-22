<div align="center">

# CellCycleLab

**Local-First Brightfield & Nuclear-Fluorescence Cell-Cycle Microscopy Workbench**

[![CI](https://github.com/Xey1H/Cell-Lab/actions/workflows/ci.yml/badge.svg)](https://github.com/Xey1H/Cell-Lab/actions/workflows/ci.yml)
[![Code: MIT](https://img.shields.io/badge/Code-MIT-0f766e)](LICENSE)
[![Data & Weights](https://img.shields.io/badge/Data_%26_Weights-CC_BY--NC--SA_3.0-0369a1)](docs/third-party.md)
[![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)](requirements.txt)
[![Vue + Three.js](https://img.shields.io/badge/Vue-3.5_%2B_Three.js-42b883?logo=vuedotjs&logoColor=white)](frontend/package.json)
[![Platform](https://img.shields.io/badge/Platform-Windows_%7C_macOS_%7C_Linux_%7C_Docker-475569)](#quick-start)
[![Local First](https://img.shields.io/badge/Local--First-No_Login_%C2%B7_Offline_Inference-1d4ed8)](#quick-start)

[简体中文](README.md) · **English** · [Quick start](#quick-start) · [Features](#features) · [CLI & API](#input-specifications-cli--rest-api) · [Statistics](#statistical-analysis-circular-trajectory--reproducibility) · [Benchmarks](#dual-channel-fusion-benchmarks--scientific-boundaries) · [Usage guide](docs/quickstart.md) · [Issues](https://github.com/Xey1H/Cell-Lab/issues)

</div>

---

In a typical microscopy workflow, you crop cells in Fiji or ImageJ, run separate Python scripts to segment and measure them, then copy classifier outputs into a spreadsheet. A brightfield-only model can mistake a late-mitotic binucleate cell for G2 interphase. Treating dozens of cells from a single field as independent biological replicates also makes group tests vulnerable to pseudoreplication.

**CellCycleLab** brings field detection, single-cell segmentation and pixel measurements, paired-channel registration and temperature-calibrated log-probability fusion into one local workbench. After prioritized manual review, you can compare experimental groups and biological replicates, examine static circular trajectories, and export 300 DPI figures with bilingual Methods recording model SHA-256 digests. A headless Python CLI supports batch screening as well. Routine inference requires no training dataset.

> **All analysis runs locally and offline, with no account or cloud connection. Three frozen pretrained model configurations and original multichannel microscopy examples are included.**

![Cell 41039 brightfield image, measured outline and illustrative anaphase structure](docs/screenshots/quickstart/anaphase.png)

*The example above is BBBC048 Cell #41039. The Measured dock on the left shows the brightfield image and segmentation contour. The central Illustrative view constrains the anaphase schematic's outer shape to the measured contour. The right-hand Predicted and Measured inspector presents calibrated probabilities, review actions and morphometrics. The rare-stage review policy retains M (88.1%) as the fallback, with Anaphase leading the seven-stage candidates at 87.6%. The workspace interface is in Chinese; English menu translations are provided below.*

---

## Contents

- [Why CellCycleLab](#why-cellcyclelab)
- [Features](#features)
- [Quick Start](#quick-start)
- [3-Minute Walkthrough with Real Microscopy Examples](#3-minute-walkthrough-with-real-microscopy-examples)
- [Input Specifications, CLI & REST API](#input-specifications-cli--rest-api)
- [Statistical Analysis, Circular Trajectory & Reproducibility](#statistical-analysis-circular-trajectory--reproducibility)
- [Dual-Channel Fusion, Benchmarks & Scientific Boundaries](#dual-channel-fusion-benchmarks--scientific-boundaries)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Project Layout & Verification](#project-layout--verification)
- [Citation & License](#citation--license)

---

## Why CellCycleLab

| Analysis problem | ImageJ / Fiji + manual spreadsheets | Ad hoc scripts / single-channel classifier | CellCycleLab (local workbench + CLI) |
| --- | --- | --- | --- |
| Field cropping and neighboring cells | Manually select ROIs and track coordinates and calibration | Detection and crops may lose source linkage | OME-TIFF calibration, flat-field correction, watershed, neighbor-instance erasure, QuPath GeoJSON and Fiji 16-bit label TIFF |
| Late mitosis in brightfield and paired-channel evidence | Compare corresponding images manually | Single-channel predictions miss nuclear evidence | Subpixel phase cross-correlation overlay, inverse-temperature log-probability fusion; seven-stage Macro-F1 rises from 0.511 / 0.714 to **0.806** on 4,698 matched test pairs |
| Segmentation errors and prediction review | Update measurements manually after contour edits | Masks and predictions can drift apart | Threshold/polygon editing, recomputed 222/50-dimensional features and predictions, TreeSHAP, Top 12 uncertainty/diversity review |
| Domain shift across experiments | Exclude atypical images by eye | Reuse a classifier on new data as-is | Four-tier applicability gate, frozen-feature L2 logistic local head, source-grouped StratifiedGroupKFold evaluation |
| Pseudoreplication and statistical rigor | Manually distinguish cells, fields and replicates | Counting cells alone can ignore independence | Four-step QC funnel, cell-level Fisher/Monte Carlo, replicate-level Welch *t*, Mann–Whitney *U*, Kruskal–Wallis and circular correlation |
| Publication figures and traceable methods | Assemble figures and record parameters by hand | Outputs scattered across run directories | 300 DPI PNG / editable SVG A–B–C panels, .celllab archive, Methods with SHA-256, CLI and reproducible notebook |

---

## Features

| Information label | Source and use |
| --- | --- |
| **Measured** | Pixel measurements calculated from the image and segmentation mask, including area, aspect ratio, intensity and texture. |
| **Predicted** | Calibrated screening probabilities for G1, S, G2, Prophase, Metaphase, Anaphase and Telophase, with applicability flags and manual image review. |
| **Illustrative** | Procedural 2D SVG / 3D WebGL references for cell-cycle structures. Organelle and chromosome positions follow schematic rules. A single image lacks the optical sections required for 3D reconstruction. |

### 1. Multi-cell field detection and spatial maps

- **Field analysis (视野分析, `/#/field`)**: Load PNG, JPEG, 8/16-bit TIFF including multipage OME-TIFF, select a plane and grayscale or R/G/B. Read isotropic OME physical pixel sizes automatically or enter μm/px.
- **Detection and cropping**: Flat-field correction reduces background gradients. In brightfield, adaptive gradient-envelope closing and hole filling estimate whole-cell diameters for low-solidity candidates. Fluorescence uses intensity thresholding. Distance transforms and watershed help separate touching cells. Adjust diameter and sensitivity, add or merge boxes, undo and select candidates. Redetection replaces manual edits.
- **Source and neighbors**: Resize crops to 66 × 66 px and retain the source image, digest, page, calibration and coordinates. Erase neighboring automatic instances within crops and measure background-corrected signal from an aligned, same-size auxiliary plane.
- **Spatial overlays and export**: Switch between original field, detection contours, phase map and applicability/quality. Click cells to inspect review records. Export top-left-origin coordinate CSV, QuPath GeoJSON and Fiji 16-bit instance TIFF (background 0, instance IDs from 1). Manual boxes retain their bounds without a measured instance mask.

### 2. Single-cell workspace, registration and paired-channel fusion

- **Pixel measurements (Studio, 单细胞工作台, `/#/studio`)**: Brightfield segmentation uses Otsu and foreground polarity. Fluorescence combines Otsu, background and peak intensity. Manual thresholds and polygon drawing (up to two fluorescence regions) recompute measurements, 222/50-dimensional features, applicability, probabilities and TreeSHAP. Review again after edits.
- **Same-cell channel evidence**: Match Ch3 and Ch4 by common Cell ID or manually pair them. In fluorescence, Brightfield comparison → Overlay → Auto align (明场对照 → 叠加 → 自动对齐) estimates subpixel translation via phase cross-correlation for display. Joint inference combines and calibrates log-probabilities. Review each channel when applicability is outside the supported range.
- **Per-cell explanations and signal profiles**: TreeSHAP reports contributions to the selected class's raw score, combining both brightfield submodels. The fluorescence profile samples the line between A/B region centroids and links hovering to source pixels.
- **Structure and review**: The 3D WebGL view uses a smoothed radial approximation of the measured contour to constrain its outer shape. Rotate, zoom, show structure labels, switch to simulated fluorescence and export editable 2D SVG or 3D PNG. Stage preview preserves predictions. The seven/four-stage inspector offers one-click confirmation, corrected adoption, exclusion or undecided status, with a collapsed group, pairing and notes form.

### 3. Prioritized batch review, experimental statistics and circular trajectories

- **Batch and statistics (批量与统计, `/#/analysis`)**: Import up to 5,000 images or 2,500 pairs per batch. Four workers process images with checkpoints every 32 results for resume. Page size is 60 records; filter by modality, stage, disagreement, failure or uncertainty.
- **Priority review**: High-value priority review (高价值优先审核, Top 12) combines uncertainty and morphological diversity. Check low-confidence, conflicting, mitotic and applicability-flagged predictions. Confirmation, corrected adoption, exclusion and undecided status are recorded. `Ctrl + Enter` confirms and advances to the next pending cell of the same modality. Eligible warning-free interphase predictions can be adopted in bulk and reverted.
- **Experiments and plots**: Summarize formally included stages by channel, group and replicate. Box-gated scatterplots, PCA projection, seven-stage representative filmstrip, integrated-intensity histogram, boxplots, circular trajectories and replicate comparisons support exploration and source review. See [statistics and reproducibility](#statistical-analysis-circular-trajectory--reproducibility).

### 4. Model diagnostics and project-specific adaptation

- **Models and adaptation (模型与微调, `/#/training`)**: Read frozen evaluation reports and show 7 × 7 row-normalized confusion matrices, global feature importance grouped by biology, fusion-weight scans and matched holdout evaluation.
- **Local adaptation head**: Fit class-balanced L2 logistic regression using frozen 222-dimensional brightfield or 50-dimensional fluorescence features and log-probabilities. Four-stage fitting aggregates M first; older projects without features use probabilities alone. At least three distinct manually confirmed images per class are required. Conflicting duplicate digests abort fitting.
- **Grouped evaluation and annotation reuse**: When source groups permit, use three-fold `StratifiedGroupKFold` evaluation and out-of-fold temperature calibration. The head stays with the project for comparison on new sources. Export reviewed annotations by modality as a ZIP of images, `labels.csv` and `measurements.csv`, omitting policy-adopted, undecided and excluded records.

---

## Quick Start

You need Python 3.11+ and Node.js 24 (including npm). Network access is needed for first-time dependency installation and image builds.

Clone the repository or [download the ZIP](https://github.com/Xey1H/Cell-Lab/archive/refs/heads/main.zip).

```sh
git clone https://github.com/Xey1H/Cell-Lab.git
cd Cell-Lab
```

<details open>
<summary><b>Windows (single-process launcher / PowerShell development)</b></summary>

Install 64-bit Python 3.11+ (CI uses 3.11) and Node.js 24. First-time dependency installation requires internet access.

**Single-process launch** (a packaged Windows build with the UI already present can be launched by double-clicking):

```powershell
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
.\Start-CellCycleLab.cmd
```

The launcher tries `py -3.11`, `py -3` and `python` in order to create the virtual environment, installs dependencies and verifies models. Open [http://127.0.0.1:8011/](http://127.0.0.1:8011/) and keep the command window open.

**PowerShell development mode**

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe scripts\weights.py
npm.cmd --prefix frontend ci
powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

If Python 3.11 is unavailable, use `py -3 -m venv .venv` or `python -m venv .venv` after confirming the version is at least 3.11. Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/) for development.

</details>

<details>
<summary><b>macOS (Homebrew + terminal)</b></summary>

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

Build and serve UI and API in one process

```sh
npm --prefix frontend run build
.venv/bin/python scripts/weights.py
.venv/bin/python -m uvicorn backend.web:app --host 127.0.0.1 --port 8011
```

</details>

<details>
<summary><b>Linux (Ubuntu / Debian and others)</b></summary>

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

Build and serve UI and API in one process

```sh
npm --prefix frontend run build
.venv/bin/python scripts/weights.py
.venv/bin/python -m uvicorn backend.web:app --host 127.0.0.1 --port 8011
```

</details>

<details>
<summary><b>Docker Compose (cross-platform offline container)</b></summary>

Install Docker and Compose on Windows, macOS or Linux. From the repository root:

```sh
docker compose up --build
```

Open [http://127.0.0.1:8011/](http://127.0.0.1:8011/). The image includes the built UI, backend, sample images and pretrained archive. Project snapshots use the named `projects` volume. Stop with `docker compose down`. The image can also run the CLI directly.

</details>

### Development and production services

| Mode | Processes and ports |
| --- | --- |
| Development | Vite on 5173 proxies API calls to Uvicorn on 8011. Frontend source changes reload automatically. |
| Production | After the frontend build, Uvicorn serves both the UI and API, on 8011 by default. Vite need not run. |

| Configuration | Default and meaning |
| --- | --- |
| `PORT` | 5173, Vite port for the Unix development script; PowerShell uses `-WebPort`. |
| `CELLCYCLE_API_PORT` | 8011, API and Vite proxy port in development; PowerShell uses `-ApiPort`. |
| `CELL_LAB_STORAGE` | `data/projects` locally, for SQLite snapshots; `/var/lib/cellcyclelab` in Docker. |

Set the production port with Uvicorn's `--port`. Check [API health](http://127.0.0.1:8011/api/health) after each launch: `model_ready`, `fluorescence_ready` and `joint_ready` should all be true. See [GitHub Actions](https://github.com/Xey1H/Cell-Lab/actions/workflows/ci.yml) for the three-platform CI and Docker build checks.

> Keep the terminal open during use. Development uses port 5173; production uses 8011. Press Ctrl+C to stop.

---

## 3-Minute Walkthrough with Real Microscopy Examples

[examples/](examples/README.md) contains two original multi-cell fields and 16 matched pairs (32 BBBC048 images) covering all seven stages. Import the files directly into the running application.

### A. From a field to a spatial map

1. In Field analysis (视野分析), select brightfield and drop in the [CHO field](examples/fields/brightfield_cho_cells.png) (1376 × 1032 px). The default diameter is about 58 px, typically yielding 18–26 candidates. For comparison, set 68 px (22 boxes in the fixed deployment check).
2. Inspect cells near the border and touching cells. Zoom in, add or merge boxes, and rerun detection with adjusted sensitivity if needed. Click Batch analysis (批量分析) to send selected crops to review.
3. Switch between spatial stage and applicability overlays; click cells to recover predictions and reviewed labels. Export coordinate CSV, GeoJSON or instance-label TIFF.
4. Switch to fluorescence and import the [human mitosis field](examples/fields/fluorescence_human_mitosis.tif) (512 × 512 px). The default diameter is 10 px, with 311 boxes in the fixed check. Inspect neighbors, dividing nuclei and edge candidates before analysis.

These two fields demonstrate the workflow and lack the per-cell stage ground truth required for performance evaluation.

### B. Channel disagreement and joint inference on a paired cell

1. Open Batch and statistics → Batch list (批量与统计 → 批量列表), select Paired channels (双通道配对), then import all 32 JPEGs from [paired_cells](examples/paired_cells/). Filenames such as `32898_Ch3.ome.jpg` and `32898_Ch4.ome.jpg` share the numeric cell ID.
2. Filter the review queue for channel disagreement and open Cell **#32898**. Its reference stage is Telophase. The table shows the frozen seven-stage probabilities; the inspector uses the review-policy fallback M for the rare mitotic subphase.

| Channel | Screening stage | Probability |
| --- | --- | ---: |
| Brightfield Ch3 | G2 | 51.3% |
| Fluorescence Ch4 | Telophase | 99.7% |
| Joint | Telophase | 95.1% |

The two fluorescent regions have centroids 18.8 px apart. Inspect the line profile between A and B, enable brightfield overlay and auto-alignment, then click Joint prediction (双通道联合). Display brightness and pseudocolor leave the original measurements unchanged. Use the reference label, signal contours and probabilities during review.

3. In Manual review (人工审核), confirm, correct and adopt the stage, or mark it undecided. Enter group and biological replicate IDs under Group, pairing and notes (分组、配对与备注). Apply group testing to genuinely independent experimental observations.
4. Open Experimental statistics (实验统计), review the QC funnel, adopted stage distribution and effects. In Interactive plots and trajectories (交互图表与轨迹), compare supervised probability phases with unsupervised PCA circular ordering and gate individual cells. Run statistical tests on projects with appropriate independent groups and replicates. These curated examples cannot estimate population proportions or serve as independent biological replicates.
5. Review all records under Details and Methods (明细与 Methods), export CSV, HTML, SVG or generate a figure panel for a project with a source field. Use Project → Save project (.celllab) (项目 → 保存项目) to archive and reopen the analysis.

| Multi-cell detection · candidate selection and spatial QC | Paired review · Cell #32898 nuclear contours and intensity profile |
| --- | --- |
| ![Multi-cell detection · candidate selection and spatial QC](docs/screenshots/quickstart/field.png) | ![Paired review · Cell #32898 nuclear contours and intensity profile](docs/screenshots/quickstart/fluorescence.png) |

*The CHO field on the left has 24 detected candidates, with 23 non-border crops analyzed for the spatial phase map. Amber dashed contours require review. The right shows the two nuclei of #32898, the intensity profile, channel disagreement and the fused M fallback (95.9%).*

See the [usage guide](docs/quickstart.md) and [sample reference labels](examples/README.md).

---

## Input Specifications, CLI & REST API

### Input formats and size limits

| Analysis entry | Files and capacity | Preprocessing / constraints |
| --- | --- | --- |
| Field analysis | PNG, JPEG, 8/16-bit TIFF including OME-TIFF; ≤ 64 MB, ≤ 16 million pixels per plane, shortest side ≥ 16 px | One-based TIFF page, grayscale or R/G/B, automatic isotropic OME calibration or manual μm/px. Plane intensities map to the 0.1 / 99.9 percentiles with min/max fallback; some compressed TIFFs require conversion to uncompressed TIFF. |
| Brightfield single cells | Single-frame PNG, JPEG, TIFF, ≤ 10 MB; side lengths 16–4096 px, ≤ 16 million pixels | Measure the native image and resize spatial descriptors. Studio suggests field analysis for images larger than 160 px on either side; batch and API accept crops within supported limits. |
| Nuclear fluorescence single cells | Same single-frame formats, ≤ 10 MB, side lengths 16–512 px | Pad to square with the edge-background median, smoothly resize to 66 × 66; areas, contours and intensities use the normalized crop. Non-training sizes are flagged for review. |
| Batch / paired import | ≤ 5,000 images / 2,500 pairs per import | Match Ch3 / Ch4 by ID; missing or duplicate channels block the import. Chunked checkpoints support resume; total project size depends on memory and storage. |
| Projects | .celllab import ≤ 250 MB, decompressed ≤ 512 MB; local SQLite snapshot request ≤ 256 MB | Browser progress, manual local snapshots and archives. SQLite defaults to `data/projects/library.sqlite3`. |

Both single-cell predictors use native 66 × 66 grayscale training crops. High-bit-depth and floating-point grayscale inputs are linearly normalized per image. For pseudocolor RGB or multipage TIFF, select a channel or plane in field analysis first.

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

---

## Statistical Analysis, Circular Trajectory & Reproducibility

### Quality control, stage proportions and cycle effects

- **QC attrition funnel**: Total → QC passed → adopted → included in statistics. Seven-stage composition retains unresolved M separately; four-stage G1/S/G2/M composition merges the mitotic subphases. Stage proportions include Wilson 95% confidence intervals.
- **Cycle effects**: Mitotic index (MI), G2/G1 ratio and Jeffreys-smoothed $\log_2\mathrm{FC}$ (+0.5 pseudocount for each class; double zero omitted).
- **Cell-level tests**: Compare group contingency counts using $\chi^2$, Fisher's exact test for sparse 2 × 2 tables, or fixed-margin Monte Carlo Fisher–Freeman–Halton (seed 73, 9,999 draws, add-one correction). Tests require manual confirmation, complete group assignments and independent observations.
- **Biological replicate tests**: Weight each replicate's phase proportions equally and report means, sample standard deviations and replicate points. Independent replicate comparisons use Welch's *t*, Mann–Whitney *U* or Kruskal–Wallis. Cells from a single field cannot be treated as independent biological replicates. Policy adoption suspends group tests. Kruskal–Wallis comparisons for a selected stage require at least two groups with at least two independent replicates each. Small-sample asymptotic p-values are exploratory, and repeated stage tests require additional correction.

### Cross-sectional trajectories and morphology space

- **Scatter gating and bimodal reference**: Exploration includes pending predictions and excludes rejected, out-of-domain and manually excluded cells. Box-gate points to review thumbnails and source fields. PCA uses standardized measured features. Display a 2N/4N reference signal distribution at $n \ge 20$ only when the two-Gaussian model has lower BIC than the single Gaussian.
- **Supervised and unsupervised comparison**: The probability-phase circular mean uses seven equally spaced phase centers and bounded local feature-neighbor refinement; radius indicates consistency. Unsupervised ordering uses raw PC1/PC2 polar angles of standardized features. Jammalamadaka–Sarma circular correlation compares matched points, with insufficient or degenerate samples omitted. Signal trends use 28 circular bins with neighboring three-bin means, leaving empty windows blank.
- **Representative cells**: A seven-stage filmstrip shows independent real cells. In the screenshots below the 16 paired examples were manually adopted using their reference stages, populating all seven slots. For fluorescence (n = 16), circular correlation between probability phases and raw PCA angle is about -0.50 (PCA direction can reverse). These static relative angles have no absolute time unit.

| Static circular pseudotime · supervised vs unsupervised PCA | PCA morphology projection · seven-stage real-cell filmstrip |
| --- | --- |
| ![Static circular pseudotime · supervised vs unsupervised PCA](docs/screenshots/quickstart/trajectory.png) | ![PCA morphology projection · seven-stage real-cell filmstrip](docs/screenshots/quickstart/projection.png) |

### Publication figures and project archives

- **Publication panels**: For projects with a source field, generate A/B/C panels (source field, representative cell and scatterplot or replicate comparison). Export editable SVG, 300 DPI PNG and bilingual captions with paper, presentation or titanium-black themes.
- **Traceable reports**: The self-contained offline HTML includes statistics, per-image records and bilingual Methods documenting modality, model version, actual inclusion rules, tests and model SHA-256 verification. Detail CSVs retain pairing IDs, review states and final stages.
- **Archives**: `.celllab` retains original images, crops, masks, pairing, groups and review state for reopening and editing. The results `.zip` contains tables, charts and reports; the annotation `.zip` contains reviewed images, labels and measurements by modality for adaptation. SQLite supports local project snapshots. Export the project and back up source files before moving computers.

---

## Dual-Channel Fusion, Benchmarks & Scientific Boundaries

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

| Model diagnostics · confusion matrix and biological feature groups | 3D and 2D stage reference · G1 interphase schematic |
| --- | --- |
| ![Model diagnostics · confusion matrix and biological feature groups](docs/screenshots/quickstart/diagnostics.png) | ![3D and 2D stage reference · G1 interphase schematic](docs/screenshots/quickstart/g1.png) |

*The fluorescence diagnostics on the left show row-normalized percentages and raw counts from the internal holdout. Nuclear separation and multilevel topology account for 67.7% of grouped importance. The right shows the brightfield G1 reference for Cell #34551. See also the [metaphase schematic for Cell #44601](docs/screenshots/quickstart/metaphase.png).*

### Scientific boundaries and known limitations

- Training data come from a single Jurkat suspension-cell imaging-flow cytometry dataset. The cell-ID holdout is internal validation. Brightfield metaphase has only nine test images (F1 = 0); fluorescence anaphase has two and telophase four. Review high-confidence calls as well, especially rare mitotic subphases.
- Different microscopes, cell lines, stains and acquisition conditions can shift the input distribution. The applicability gate uses training reference ranges and image quality to flag analyzable, review-recommended, out-of-domain and rejected samples. Inspect the source image, review labels and evaluate local adaptation using independent annotations.
- Integrated 8-bit fluorescence intensity sums segmented pixel values. High-bit-depth input is linearly normalized per image. Absolute 2C/4C DNA content requires uniform staining, exposure and known-ploidy calibration controls.
- Thresholding and watershed can miss, split or merge cells in densely touching tissue sections. Multipage TIFF is processed page by page without inferring time or Z axes. Static trajectory angles cannot establish real time, DNA replication progress or causality.
- Organelle position, number and internal arrangement in the 2D/3D views are representative illustrations. Smoothed outer shapes may distort concave or overlapping contours.

---

## Keyboard Shortcuts

Keyboard shortcuts are available in Studio. Ordinary keys are not intercepted while editing inputs or selectors. Focus the intensity profile or a trajectory point with Tab to use its controls.

| Key | Action | Key | Action |
| --- | --- | --- | --- |
| `← / →` | Previous / next schematic phase | `Space` | Play / pause stage preview |
| `R` | Reset WebGL view | `F` | Fit WebGL view to canvas |
| `Ctrl + Enter` | Confirm stage and advance to next pending cell of same modality | `Esc` | Leave focused view, close inspector drawer or project menu |
| `← / →` (profile focused) | Inspect adjacent intensity pixels | `Home / End` (profile focused) | Jump to profile start / end |
| `Enter` (trajectory point focused) | Open cell for review | `Shift + drag` (drawing mode) | Pan original image |

---

## Project Layout & Verification

### Repository layout

```text
Cell-Lab/
├── frontend/             # Vue 3, TypeScript, Vite, Three.js, ECharts and Playwright tests
├── backend/              # FastAPI, image processing, inference, statistics, local projects, CLI
├── training/             # Dataset preparation, training, calibration, baselines and promotion
├── artifacts/            # Frozen model archive, feature schema, splits and evaluation reports
├── examples/             # Two original fields and 16 matched image pairs
├── notebooks/            # Benchmark and error-analysis notebook
├── scripts/              # Cross-platform launchers, weights, deployment checks, Windows bundle
├── docs/                 # Usage, model and provenance documentation and screenshots
├── stages/               # Development-stage handoffs and verification evidence
└── .github/workflows/    # Multi-platform CI and container inference checks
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

Further documentation: [Usage guide](docs/quickstart.md) · [Models and evaluation](docs/models.md) · [Data provenance](docs/data-provenance.md) · [Third-party attribution](docs/third-party.md) · [Interface specification](docs/surface.md)

<details>
<summary><b>Troubleshooting (FAQ)</b></summary>

**Why are my statistics empty after batch inference?** Formal statistics count QC-passing adopted stages. Confirm or correct and adopt labels in the review queue. Pending cells can be previewed; policy-adopted cells may suspend group testing.

**XGBoost reports a missing OpenMP library on macOS/Linux.** Install `brew install libomp` on macOS or `sudo apt install libgomp1` on Debian/Ubuntu, then restart. See the [XGBoost installation guide](https://xgboost.readthedocs.io/en/stable/install.html).

**What is the difference between .celllab and the results .zip?** A .celllab archive retains source images, crops, masks, groups and review state for reopening and editing. The results ZIP shares tables, figures and reports. The annotation ZIP from Models and adaptation contains reviewed images and labels.

**A port is already in use.** In PowerShell, use `-ApiPort 8012 -WebPort 5174`; on Unix use `CELLCYCLE_API_PORT=8012 PORT=5174 sh scripts/start.sh`. For the single-process service, change `--port 8012`; for Compose, change the host port mapping (container port remains 8011).

**The API is running but a model is unavailable.** Inspect all three readiness flags and SHA-256 status. Run `python scripts/weights.py`. If a mismatch is reported, back up custom weights, move the conflicting file aside to restore it from the archive, and restart the service.

</details>

---

## Citation & License

If you use CellCycleLab in a research project or publication, cite the software as follows.

```bibtex
@software{cellcyclelab,
  author  = {Xey1H},
  title   = {CellCycleLab: Local-First Brightfield and Nuclear-Fluorescence Cell-Cycle Microscopy Workbench},
  year    = {2026},
  version = {0.5.0},
  url     = {https://github.com/Xey1H/Cell-Lab},
  license = {MIT}
}
```

| Content | Source | License |
| --- | --- | --- |
| Original project code | CellCycleLab | [MIT](LICENSE) |
| Ch3/Ch4 images, labels, derived weights and screenshots containing originals | Andrew Filby, [BBBC048](https://bbbc.broadinstitute.org/BBBC048) | [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/) |
| Original CHO DIC field and screenshots containing it | Peter Horvath and Krisztián Koós, [BBBC030v1](https://bbbc.broadinstitute.org/BBBC030) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Human fluorescence field | David Root, [human_mitosis](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.human_mitosis) | CC0 |

See [third-party attribution](docs/third-party.md) for details. Credit the original authors and retain the applicable license when reusing data or methods.

- Filby et al. (2011). An imaging flow cytometric method for measuring cell division history and molecular symmetry during mitosis. [Cytometry A](https://doi.org/10.1002/cyto.a.21091).
- Blasi et al. (2016). Label-free cell cycle analysis for high-throughput imaging flow cytometry. [Nature Communications](https://doi.org/10.1038/ncomms10256).
- Eulenberg et al. (2017). Reconstructing cell cycle and disease progression using deep learning. [Nature Communications](https://doi.org/10.1038/s41467-017-00623-3).
- Koós et al. (2016). DIC image reconstruction using an energy minimization framework to visualize optical path length distribution. [Scientific Reports](https://doi.org/10.1038/srep30420).

Report reproducible problems on [GitHub Issues](https://github.com/Xey1H/Cell-Lab/issues), including the operating system, Python/Node versions, steps and input images or logs that can be shared.
