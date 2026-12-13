# CellCycleLab

[简体中文](README.md) · **English** · [User guide (Chinese)](docs/quickstart.md) · [Report an issue](https://github.com/Xey1H/Cell-Lab/issues)

CellCycleLab analyzes brightfield and fluorescence microscopy images on your computer. Detect and crop cells from a field of view or import individual cells. Review the predicted cell cycle stages, then compare stage distributions across experimental groups.

![Single-cell workspace with the brightfield image of Cell 41039, its segmentation outline, an annotated 3D illustration of anaphase and the model prediction](docs/screenshots/quickstart/anaphase.png)

The image on the left shows Cell 41039. The center panel illustrates anaphase. The 2D and 3D views show typical structures for each stage and cannot reconstruct the interior of an individual cell. See also [G1](docs/screenshots/quickstart/g1.png) and the [metaphase preview](docs/screenshots/quickstart/metaphase.png).

## Quick start

Both pretrained models and a sample project are included. No training dataset is required. [Download and extract the ZIP](https://github.com/Xey1H/Cell-Lab/archive/refs/heads/main.zip) or clone the repository with Git.

```sh
git clone https://github.com/Xey1H/Cell-Lab.git
cd Cell-Lab
```

Open a terminal in the project folder and choose one way to run the app.

**Docker Compose (Windows, macOS, Linux)**

Run `docker compose up --build`. Once the server starts, open [http://127.0.0.1:8011](http://127.0.0.1:8011/).

**Native installation**

Install Python 3.11 and Node.js 24. The initial setup needs internet access. Expand the instructions for your system, run the commands, then open [http://127.0.0.1:5173](http://127.0.0.1:5173/).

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

## Compare two predictions for the same cell

The workspace is in Chinese. Select **入门 → English** for the English tour. On the home screen, select **打开完整示例** (Open sample project). A new tab opens with 40 paired images of 20 cells across seven stages.

1. Start with **Cell 32898**. The brightfield model predicts G2. Switch to **荧光** (Fluorescence) to see the telophase prediction. Compare the two bright regions with the intensity profile.
2. Select **练习审核** (Practice review). Check each image and record your decisions. The other 19 pairs already count toward the distribution using the dataset’s reference labels.
3. Open **查看统计** (Statistics) to compare channels and export a CSV, an SVG chart or an HTML report. Refreshing resets the sample. Save your work first with **项目 → 保存项目文件** (Project → Save project file).

| Detect and crop cells in a field of view | Check fluorescence contours and intensity |
| --- | --- |
| ![Candidate cells in a fluorescence field of view](docs/screenshots/quickstart/field.png) | ![Two fluorescent regions and the intensity profile for Cell 32898](docs/screenshots/quickstart/fluorescence.png) |

**Using your own images?** Open **视野分析** (Field analysis) for full fields, including 16-bit TIFFs. Drag individual crops into **单细胞工作台** (Single-cell workspace). Under **模型与微调** (Models and fine-tuning), export confirmed labels or use them to fit a four- or seven-stage classifier on top of the model’s predictions for this project.

## Interpreting predictions

Both models have only been evaluated internally on Jurkat cells from BBBC048. Macro-F1 was **0.511** for brightfield and **0.757** for fluorescence. Different samples passed preprocessing in each channel. The brightfield test set contained just nine metaphase images, with an F1 of zero for that stage. Manually check mitotic predictions and results from other imaging conditions. The sample project was curated by stage and cannot estimate population frequencies.

[Training and evaluation (Chinese)](docs/models.md) · [Data sources](docs/data-provenance.md) · [Third-party licenses](docs/third-party.md)

The code is licensed under [MIT](LICENSE). Andrew Filby’s [BBBC048](https://bbbc.broadinstitute.org/BBBC048) images, the sample project and screenshots containing those images are licensed under [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/). The fluorescence field image is by David Root (CC0).
