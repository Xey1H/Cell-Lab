# CellCycleLab

[简体中文](README.md) · **English** · [User guide (Chinese)](docs/quickstart.md) · [Report an issue](https://github.com/Xey1H/Cell-Lab/issues)

CellCycleLab analyzes brightfield and fluorescence microscopy images on your computer. Detect and crop cells from a field of view or import individual cells. Review the predicted cell cycle stages, then compare stage distributions across experimental groups.

![Single-cell workspace with the brightfield image of Cell 41039, its segmentation outline, an annotated 3D illustration of anaphase and the model prediction](docs/screenshots/quickstart/anaphase.png)

The image on the left shows Cell 41039. The center panel illustrates anaphase. The 2D and 3D views show typical structures for each stage and cannot reconstruct the interior of an individual cell. See also [G1](docs/screenshots/quickstart/g1.png) and the [metaphase preview](docs/screenshots/quickstart/metaphase.png).

The workspace covers G1, S, G2 and the four stages of mitosis (prophase, metaphase, anaphase and telophase). Drag to rotate the 3D model and enable **结构标注** (Labels) to locate the chromosomes and spindle. Use `←` / `→` to preview another stage without changing the prediction. Export the 3D view as a PNG or the 2D illustration as an editable SVG.

## Quick start

Both pretrained models and external sample images are included. No training dataset is required. [Download and extract the ZIP](https://github.com/Xey1H/Cell-Lab/archive/refs/heads/main.zip) or clone the repository with Git.

```sh
git clone https://github.com/Xey1H/Cell-Lab.git
cd Cell-Lab
```

Open a terminal in the project folder and choose one way to run the app.

**Docker Compose (Windows, macOS, Linux)**

Run `docker compose up --build`. Once the server starts, open [http://127.0.0.1:8011](http://127.0.0.1:8011/).

**Native installation**

Install Python 3.11–3.13 and Node.js 24 (the commands below use 3.11). The initial setup needs internet access. Expand the instructions for your system, run the commands, then open [http://127.0.0.1:5173](http://127.0.0.1:5173/).

<details>
<summary>Windows · PowerShell</summary>

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd --prefix frontend ci
powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

</details>

<details>
<summary>macOS · Terminal</summary>

If XGBoost reports a missing `libomp` library, run [`brew install libomp`](https://xgboost.readthedocs.io/en/stable/install.html) with Homebrew and restart the app.

```sh
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm --prefix frontend ci
sh scripts/start.sh
```

</details>

<details>
<summary>Linux · Terminal</summary>

Make sure Python 3.11 includes `venv`. On Debian or Ubuntu, run `sudo apt install libgomp1` if the OpenMP runtime is missing.

```sh
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm --prefix frontend ci
sh scripts/start.sh
```

</details>

The native setup has been tested on Windows. The macOS, Linux and Docker instructions remain unverified. Keep the terminal open while using the app. Press `Ctrl+C` to stop it.

**To restart a native installation**, run only the last line for your system from the project folder. If the page opens without predictions, check [API status](http://127.0.0.1:8011/api/health) on the default port. Both `model_ready` and `fluorescence_ready` should be `true`. See [local setup (Chinese)](docs/quickstart.md#本地运行与打包) for alternative ports.

## Compare two predictions for the same cell

The workspace is in Chinese. Download the [example images](examples/README.md): two fields of view and 16 matched cell pairs spanning all seven stages.

1. Open **批量与统计** (Batch and statistics), select **双通道配对** (Paired channels), and import all 32 JPEGs in `examples/paired_cells/`.
2. Open **Cell 32898** in either channel. Compare the G2 and Telophase calls, calculate the joint prediction with **双通道联合**, and review both images.
3. Open **实验统计** (Statistics) to compare the reviewed distribution and export results. Save the project through **项目 → 保存项目 (.celllab)**.

In the fluorescence image of Cell 32898, A and B mark the centers of two bright regions about 18.8 px apart. The profile samples pixel values along the line through these points. Hover over the curve to locate a pixel in the image. Brightness and pseudocolor controls affect only the display. Exported intensities and predictions stay the same.

| Detect and crop cells in a field of view | Check fluorescence contours and intensity |
| --- | --- |
| ![Candidate cells in a fluorescence field of view](docs/screenshots/quickstart/field.png) | ![Two fluorescent regions and the intensity profile for Cell 32898](docs/screenshots/quickstart/fluorescence.png) |

## Import your own images

| Input | Where to start | What to check |
| --- | --- | --- |
| A field of view with multiple cells | 视野分析 (Field analysis) | PNG, JPEG or TIFF up to 64 MB and 16 megapixels per plane. Supports 16-bit and multipage TIFFs. |
| One cropped cell | 单细胞工作台 (Single-cell workspace) | Up to 10 MB. Single-frame PNG, JPEG and TIFF (8-bit, 16-bit or floating-point grayscale). Fluorescence crops allow 16–512 px per side and are centered, padded and resized to 66 × 66 px. The brightfield model was trained on centered 66 × 66 px crops. |
| A batch of crops | 批量与统计 → 批量列表 (Batch list) | Choose the channel and enter the experimental group. Import up to 5,000 images or 2,500 brightfield and fluorescence pairs per batch. |

### Working with version 0.5

- Queue multiple fields, assign a group and biological replicate ID, then inspect the automatic detections. Advanced settings include background correction, neighbor removal and an auxiliary measurement channel.
- Pause or resume the batch and prioritize uncertain, diverse cells for review. A broad M call leaves the finer mitotic stage for review. The seven-stage model summary counts unresolved M calls separately. Out-of-domain images are excluded from automatic grading.
- In **实验统计**, open **交互设门** to brush points and locate cells in their source field. Compare repeat-level proportions, inspect the montage and export an editable SVG or 300 DPI PNG with a bilingual caption.

![PCA projection of 16 unreviewed fluorescence images with representatives of the current candidate phases](docs/screenshots/quickstart/projection.png)

### Crop cells from a field of view

Choose the imaging mode and drop a file into the workspace. Select a page for a multipage TIFF or a channel for a color image. The two original field images in `examples/fields/` can be imported directly. Drop the CHO field directly to estimate the cell diameter and detect whole-cell candidates automatically.

1. Adjust **预计直径** (Estimated diameter) until the gold circle matches a typical cell. If the detector misses cells, move the sensitivity slider to the right and select **更新选框** (Update boxes).
2. Inspect touching cells and cells near the edges. Use **补框** to draw missing boxes or merge regions that belong to one cell. Redetection replaces manual edits.
3. Select **批量分析**. The selected crops are resized to 66 × 66 px. Return to the spatial map and click a stage or cell. Export coordinates as CSV, or automatic instances as QuPath GeoJSON and 16-bit Fiji label TIFF. Keep the project to preserve manually added or merged boxes.

### Compare channels for the same cell

Select **双通道配对** (Pair channels) in the batch list. Give each pair a shared ID, such as `01_Ch3.ome.jpg` for brightfield and `01_Ch4.ome.jpg` for fluorescence. The models predict independently. Filter by **双通道预测分歧** (Channel disagreement) to inspect conflicting results first. In the fluorescence workspace choose **明场对照 → 叠加 → 自动对齐** to estimate a translation. Adjust the visual overlay by hand if needed. Once you have verified the pair, select **双通道联合** for a combined prediction. Alignment does not change the model input.

## Review and analyze results

Open a cell in **批量与统计 → 审核队列** (Review queue) and inspect **原图与轮廓** (Image and outline). If the mask includes a neighboring cell, adjust the threshold or draw an outline and rerun the analysis. High-bit-depth fluorescence images are linearly normalized per image. Manual segmentation edits recompute measurements, features, predictions and explanations; review them against the original because the model was trained on automatic segmentation. Check **已检查原图与分割** to confirm you inspected the image and mask. Accept or change the stage, then press `Ctrl + Enter` to save and advance within the same channel. Choose **无法判断** (Uncertain) if the evidence is inconclusive.

**Why does the report still show zero cells?** The batch list shows predictions. Statistics count only accepted stages by default. You can preview pending predictions separately. Eligible interphase predictions can be accepted in bulk and undone. Field crops, mitotic predictions and conflicting results require individual review.

In **实验统计 → 概览与统计** (Statistics → Overview), select a channel and experimental group to see stage proportions with 95% confidence intervals. The four-stage view combines all mitotic stages into M. The fluorescence histogram uses the sum of 8-bit pixel values inside each mask. These values alone cannot establish 2C or 4C DNA content.

**Comparing treatment and control groups?** Assign groups before importing. The chi-square test requires manually confirmed stages, complete group assignments, independent observations and expected counts of at least five in every table cell. Multiple cells from one field do not count as independent replicates. Bulk-accepted results contribute to the proportions but disable the test.

### Save projects and reuse labels

Regular projects autosave in the browser. Use **项目 → 本机项目管理** to search, rename or duplicate local snapshots. For transfer, export a `.celllab` archive containing original fields, crops, masks, review records and a results table. Legacy JSON projects still open.

Under **模型与微调 → 本地适配微调** (Models → Local adaptation), export a ZIP for each channel with images, `labels.csv` and `measurements.csv`. With at least three distinct, manually confirmed images per class, you can fit a four- or seven-stage classifier using image features (222 brightfield or 50 fluorescence) and log probabilities. Older projects without vectors use probabilities alone. Training excludes bulk-accepted labels. The fitted classifier stays in your project and leaves the default model unchanged.

## Command-line batch inference (CLI)

After installing dependencies, run the virtual environment's Python from the repository root. If only the pretrained archive is present, unpack it with `python scripts/weights.py`. The web service is optional.

```sh
python -m backend.cli predict examples/paired_cells --modality brightfield --out results.csv --json results.json
python -m backend.cli predict ./cell.png --modality fluorescence --out fluorescence.csv
python -m backend.cli --help
```

Accepts cropped single-cell PNG, JPEG and TIFF files or directories scanned recursively. CSV contains applicability, seven-phase probabilities, measured features and errors. Optional JSON preserves complete responses. Exit codes are 0 for all images predicted, 1 if any image lacks a prediction and 2 for input/output errors. Review flagged and out-of-domain candidates manually.

## Reproducible analysis notebook

Open [benchmark_and_error_analysis.ipynb](notebooks/benchmark_and_error_analysis.ipynb) and run its four sections to verify artifact hashes, reproduce the 4,698-pair benchmark, inspect confusion matrices and feature groups, and compare circular orderings on 16 pairs using live prediction. The feature-only ordering uses raw PCA angles of standardized measurements. Its correlation with probability phases is a cross-sectional comparison. Start the local model API first (override its URL with CELLCYCLE_API_URL). No dataset download or plotting package is required.

## Interpreting predictions

[Paired benchmark](artifacts/joint/report.json) on 4,698 internal test pairs passing both preprocessing pipelines, before applicability screening. Seven-stage macro F1 was 0.511 for brightfield, 0.714 for fluorescence and 0.806 for fusion. Four-stage scores were 0.677, 0.730 and 0.778, respectively. The fusion weight was selected on a separate selection set. The table below uses each channel’s full evaluation cohort.

Both models have only been evaluated internally on Jurkat cells from BBBC048. The counts below include only images that passed preprocessing, so the test sets differ slightly. Macro-F1 gives each of the seven stages equal weight, including rare stages.

| Channel | Training images | Test images | Accuracy | Macro-F1 |
| --- | ---: | ---: | ---: | ---: |
| [Brightfield Ch3](artifacts/eval_report.json) | 9,851 | 4,707 | 75.08% | 0.511 |
| [Fluorescence Ch4](artifacts/fluorescence/eval_report.json) | 22,310 | 4,772 | 80.93% | 0.757 |

The brightfield test set had just nine metaphase images, with an F1 of zero for that stage. The fluorescence test set had only two anaphase and four telophase images. Check the original images for these stages and whenever you switch cell lines or microscopes, even if the predicted probability is high. The repository sample images were curated by stage and cannot estimate population frequencies.

[Training and evaluation (Chinese)](docs/models.md) · [Data sources](docs/data-provenance.md) · [Third-party licenses](docs/third-party.md)

The code is licensed under [MIT](LICENSE). Andrew Filby’s [BBBC048](https://bbbc.broadinstitute.org/BBBC048) images and screenshots containing those images are licensed under [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/). The brightfield example is an unmodified BBBC030v1 field of dispersed CHO cells (Peter Horvath and Krisztián Koós, CC BY 3.0, automatic diameter supported). The fluorescence field image is by David Root (CC0).
