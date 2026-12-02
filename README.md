# COSMOS project page

The project page of *Can VLMs Do Visually Grounded Scientific Reasoning in Counterfactual Worlds?* It is one static page, `index.html`, with its stylesheet and images under `static/`, and needs no framework or server.

## Building

`index.html` is written by `build.py` from `src/index.html`; edit the source, not the output. The build also renders the paper's figures for the web (WebP for the figures with photographs, SVG for the logo and the vendor marks).

```
python build.py --figures <the paper's figures/ folder> --results <the results folder>
```

It needs Python 3.10 or later with Pillow, and `pdftocairo` from Poppler on the PATH.

Every number on the page comes from the paper's results folder: the main results table from `round2-core/tab-main.tex`, cell by cell, and the release totals (phenomena, images, questions, disciplines) from `round2-core/numbers.csv`. The build stops if these disagree with the totals of the release (639 phenomena, 1,641 images, 4,923 questions, 19 models) or if the table's last column disagrees with `numbers.csv`.

## Before release

- Fill in the links of the Paper, arXiv, Code and Dataset buttons in `src/index.html` and drop their `pending` class.
- Once the paper has an arXiv id, make the BibTeX entry an `@article` with `journal = {arXiv preprint arXiv:<id>}`.

## Previewing

Open `index.html` in a browser.

## Hosting

The page is served by GitHub Pages at https://cosmos-sci.github.io/ from the root of the `main` branch of the public repository `cosmos-sci/cosmos-sci.github.io`; the code lives beside it in `cosmos-sci/COSMOS`. `.nojekyll` tells Pages to serve the files as they are.
