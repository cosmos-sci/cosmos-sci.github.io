"""Build the COSMOS project page.

Writes index.html from src/index.html and the images under static/images/ from the paper's figure PDFs.
Every number on the page is read from the paper's results folder, never typed into the page:

  round2-core/tab-main.tex    the main results table (Table 2 of the paper), cell by cell
  round2-core/numbers.csv     the release totals and the five disciplines; also cross-checks the table

The totals of the release are fixed below; the build stops if the results disagree with them.

Usage (Python 3.10+ with Pillow; pdftocairo from Poppler on the PATH):

  python build.py --figures <the paper's figures/ folder> --results <the results folder>
"""

import argparse
import csv
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
IMAGES = HERE / "static" / "images"

# The release the paper reports (v11; the published v12 differs only in one sentence of one context).
EXPECTED = {"phenomena": 639, "images": 1641, "questions": 4923, "pairs": 1002, "disciplines": 5, "models": 19}

# Figures drawn with photographs: rendered to WebP at this pixel width.
RASTER_FIGURES = {
    "fig1_reasoning": 2400,  # Figure 1, the teaser
    "fig_family": 2000,      # one phenomenon under Visual Deduction
    "fig_curation": 2400,    # the construction
    "fig_examples": 2400,    # examples from four natural sciences
}
LOGO_HEIGHT = 256  # the COSMOS logo, a PNG with transparency
VENDOR_ICONS = ["claude", "openai", "gemini", "qwen", "hunyuan", "deepseek", "kimi", "gemma", "zai", "minimax", "xiaomi"]

NUMBER_WORDS = {5: "five", 19: "nineteen"}
DISCIPLINES = ["Physics", "Chemistry", "Biology", "Earth science", "Astronomy"]


def fail(message):
    sys.exit(f"build.py: {message}")


def pdf_to_webp(pdf, out, width):
    with tempfile.TemporaryDirectory() as tmp:
        stem = Path(tmp) / "page"
        subprocess.run(["pdftocairo", "-png", "-singlefile", "-scale-to-x", str(width), "-scale-to-y", "-1",
                        str(pdf), str(stem)], check=True)
        with Image.open(f"{stem}.png") as im:
            im.convert("RGB").save(out, "WEBP", quality=88, method=6)


def pdf_to_svg(pdf, out):
    subprocess.run(["pdftocairo", "-svg", str(pdf), str(out)], check=True)


def build_images(figures):
    (IMAGES / "icons").mkdir(parents=True, exist_ok=True)
    for name, width in RASTER_FIGURES.items():
        pdf_to_webp(figures / f"{name}.pdf", IMAGES / f"{name}.webp", width)
    with Image.open(figures / "cosmos_logo.png") as im:
        width = round(im.width * LOGO_HEIGHT / im.height)
        im.convert("RGBA").resize((width, LOGO_HEIGHT), Image.LANCZOS).save(IMAGES / "cosmos_logo.png", optimize=True)
    for name in VENDOR_ICONS:
        pdf_to_svg(figures / "icons" / f"{name}.pdf", IMAGES / "icons" / f"{name}.svg")


def read_totals(numbers_csv):
    rows = list(csv.DictReader(numbers_csv.open(encoding="utf-8")))
    text = {r["row"]: int(float(r["value"])) for r in rows if r["table"] == "text" and r["row"].startswith("release v11, ")}
    totals = {
        "phenomena": text["release v11, families"],
        "images": text["release v11, images"],
        "questions": text["release v11, questions"],
        "pairs": text["release v11, pairs"],
    }
    composition = {r["row"].removesuffix(", counterfactual images") for r in rows
                   if r["table"] == "fig:composition" and r["row"].removesuffix(", counterfactual images") in DISCIPLINES}
    totals["disciplines"] = len(composition)
    # Acc_all of each model, to cross-check the table's last column.
    all_values = sorted(float(r["value"]) for r in rows
                        if r["table"] == "tab:main" and r["row"] == "Image + context, All" and r["model"])
    return totals, all_values


def read_table(tab_main):
    """The rows of tab-main.tex: [('group', name)] or [('model', icon, name, [(value, bold), ...])]."""
    body = tab_main.read_text(encoding="utf-8").split("\\midrule", 1)[1].split("\\bottomrule", 1)[0]
    rows = []
    for line in body.splitlines():
        line = line.strip().removesuffix("\\\\").strip()
        if not line or line == "\\addlinespace":
            continue
        group = re.fullmatch(r"\\multicolumn\{14\}\{@\{\}l\}\{\\textit\{(.+?)\}\}", line)
        if group:
            rows.append(("group", group.group(1)))
            continue
        model = re.fullmatch(r"\\micon\{(\w+)\}(.+?) & (.+)", line)
        if not model:
            fail(f"unreadable row in {tab_main.name}: {line}")
        cells = []
        for cell in model.group(3).split("&"):
            cell = cell.strip()
            bold = cell.startswith("\\bfseries ")
            value = cell.removeprefix("\\bfseries ").strip()
            if not re.fullmatch(r"-?\d+\.\d", value):
                fail(f"unreadable cell {cell!r} in {tab_main.name}")
            cells.append((value, bold))
        if len(cells) != 13:
            fail(f"{model.group(2)} has {len(cells)} cells, not 13")
        rows.append(("model", model.group(1), model.group(2), cells))
    return rows


def table_html(rows):
    head = (
        '<thead>\n<tr><th rowspan="2" class="model">Model</th>'
        '<th colspan="4">Anomaly</th><th colspan="4">Law</th><th colspan="4">Form</th>'
        '<th rowspan="2" class="all">Acc<sub>all</sub></th></tr>\n<tr>'
        + '<th>Acc<sub>real</sub></th><th>Acc<sub>cf</sub></th><th>&Delta;</th><th class="both">Acc<sub>both</sub></th>' * 3
        + "</tr>\n</thead>"
    )
    lines = []
    for row in rows:
        if row[0] == "group":
            lines.append(f'<tr class="group"><td colspan="14">{row[1]}</td></tr>')
            continue
        _, icon, name, cells = row
        tds = []
        for i, (value, bold) in enumerate(cells):
            classes = []
            if i % 4 == 2 and i < 12:
                classes.append("delta")
            if i % 4 == 3 and i < 12:
                classes.append("both")
            if i == 12:
                classes.append("all")
            if bold:
                classes.append("best")
            shown = value.replace("-", "&minus;")
            attr = f' class="{" ".join(classes)}"' if classes else ""
            tds.append(f"<td{attr}>{shown}</td>")
        lines.append(f'<tr><td class="model"><img src="static/images/icons/{icon}.svg" alt="" class="icon">{name}</td>'
                     + "".join(tds) + "</tr>")
    return f'<table class="results">\n{head}\n<tbody>\n' + "\n".join(lines) + "\n</tbody>\n</table>"


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--figures", type=Path, required=True, help="the paper's figures/ folder (PDFs)")
    parser.add_argument("--results", type=Path, required=True, help="the results folder holding round2-core/")
    args = parser.parse_args()
    if shutil.which("pdftocairo") is None:
        fail("pdftocairo (Poppler) is not on the PATH")

    totals, all_values = read_totals(args.results / "round2-core" / "numbers.csv")
    rows = read_table(args.results / "round2-core" / "tab-main.tex")
    models = [r for r in rows if r[0] == "model"]
    totals["models"] = len(models)
    for key, expected in EXPECTED.items():
        if totals[key] != expected:
            fail(f"{key}: the results give {totals[key]}, the release has {expected}")
    if sorted(float(r[3][12][0]) for r in models) != all_values:
        fail("the table's Acc_all column does not match numbers.csv")

    build_images(args.figures)

    values = {
        "n_phenomena": f"{totals['phenomena']:,}",
        "n_images": f"{totals['images']:,}",
        "n_questions": f"{totals['questions']:,}",
        "n_disciplines": str(totals["disciplines"]),
        "n_disciplines_word": NUMBER_WORDS[totals["disciplines"]],
        "n_models": str(totals["models"]),
        "n_models_word": NUMBER_WORDS[totals["models"]],
        "N_models_word": NUMBER_WORDS[totals["models"]].capitalize(),
        "results_table": table_html(rows),
    }
    page = (HERE / "src" / "index.html").read_text(encoding="utf-8")
    used = set(re.findall(r"\{\{(\w+)\}\}", page))
    if used - values.keys():
        fail(f"unknown placeholders in src/index.html: {sorted(used - values.keys())}")
    for key in used:
        page = page.replace("{{" + key + "}}", values[key])
    (HERE / "index.html").write_text(page, encoding="utf-8", newline="\n")
    print(f"index.html written: {totals['models']} models, {totals['phenomena']} phenomena, "
          f"{totals['images']} images, {totals['questions']} questions")


if __name__ == "__main__":
    main()
