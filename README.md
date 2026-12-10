# COSMOS project page

The project page of *Can AI Do Visually Grounded Scientific Reasoning in Counterfactual Worlds?* It is one static page, `index.html`, with its stylesheet, script and images under `static/`, and needs no framework or server.

## Building

`index.html` is written by `build.py` from `src/index.html`; edit the source, not the output. The build also renders the paper's figures for the web (WebP for the figures with photographs, SVG for the vendor marks) and writes the images of the interactive sections to `static/data/`.

```
python build.py
```

By default it reads the folders beside this one: the paper's figures from `COSMOS_paper/arxiv/figures`, the results from `COSMOS_metadata/records/results` and the released dataset from `COSMOS_dataset/data`; `--figures`, `--results` and `--dataset` point elsewhere.

It needs Python 3.10 or later with Pillow and pyarrow, and `pdftocairo` from Poppler on the PATH.

Every number on the page comes from the paper's results folder: the main results table from `round2-core/tab-main.tex`, cell by cell, the release totals (phenomena, images, questions, disciplines) from `round2-core/numbers.csv`, and the number of models that answered each question correctly on an image from `image-correct-counts/per_image.csv`. The build stops if these disagree with the totals of the release (639 phenomena, 1,641 images, 4,923 questions, 19 models) or if the table's last column disagrees with `numbers.csv`.

The interactive sections (the image slider, the law playground and the quiz) take their images, contexts, questions and correct answers verbatim from the released dataset; `src/items.json` chooses the phenomena and images. The quiz shows how many models answered each question correctly on an image, so it must not use a phenomenon whose images or texts changed after the models were evaluated (`CHANGED_AFTER_V11` in `build.py`).

The video is `static/video/teaser.mp4`; the page shows it only if the file exists when the page is built. Its music is 'Aphelion' by Scott Buckley (CC-BY 4.0), credited under the video.

## Previewing

Open `index.html` in a browser.

## Hosting

The page is served by GitHub Pages at https://cosmos-sci.github.io/ from the root of the `main` branch of the public repository `cosmos-sci/cosmos-sci.github.io`; the code is at https://github.com/Silasshi/COSMOS. `.nojekyll` tells Pages to serve the files as they are.
