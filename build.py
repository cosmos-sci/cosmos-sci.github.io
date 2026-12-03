"""Build the COSMOS project page.

Writes index.html from src/index.html and the images under static/images/ from the paper's figure PDFs.
Every number on the page is read from the paper's results folder, never typed into the page:

  round2-core/tab-main.tex    the main results table (Table 2 of the paper), cell by cell
  round2-core/numbers.csv     the release totals and the five disciplines; also cross-checks the table

  image-correct-counts/per_image.csv
                              how many of the nineteen models answered each question correctly on each image

The images, contexts, questions and correct answers of the interactive sections come from the released dataset
(its parquet files), chosen in src/items.json. The totals of the release are fixed below; the build stops if the
results disagree with them.

Usage (Python 3.10+ with Pillow and pyarrow; pdftocairo from Poppler on the PATH):

  python build.py --figures <the paper's figures/ folder> --results <the results folder> --dataset <the dataset's data/ folder>

Add --no-counts to preview the page before the per-image counts exist; the counts are then left out.
"""

import argparse
import csv
import io
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import pyarrow.parquet as pq
from PIL import Image

HERE = Path(__file__).resolve().parent
IMAGES = HERE / "static" / "images"
DATA = HERE / "static" / "data"
QUESTIONS = ("anomaly", "law", "form")
# Phenomena whose released images or texts changed after release v11, on which the per-image counts were
# computed (v12: one sentence of the rainbow's context; v13: bank erosion's c3 redrawn). The quiz shows counts,
# so it must not use them; the other sections show no counts and may.
CHANGED_AFTER_V11 = {"phen-03486", "phen-00362"}
DATA_IMAGE_WIDTH = 1200

# The release the paper reports (v11; the published v12 differs only in one sentence of one context).
EXPECTED = {"phenomena": 639, "images": 1641, "questions": 4923, "pairs": 1002, "disciplines": 5, "models": 19}

# Figures drawn with photographs: rendered to WebP at this pixel width.
RASTER_FIGURES = {
    "fig_reasoning_forms": 2400,  # Figure 1, forms of scientific reasoning
    "fig_curation": 2400,         # the construction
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


def parse_question(text):
    """The question and lettered options of a question's full text, verbatim (without the shared instruction,
    the context and the answer format)."""
    try:
        question, rest = text.split("\nQuestion: ", 1)[1].split("\n\nOptions:\n", 1)
    except (IndexError, ValueError):
        fail(f"unreadable question text: {text[:80]!r}")
    options = []
    for line in rest.split("\n\n", 1)[0].splitlines():
        m = re.fullmatch(r"([A-Z])\. (.+)", line.strip())
        if not m:
            fail(f"unreadable option line: {line!r}")
        options.append({"letter": m.group(1), "text": m.group(2)})
    return {"question": question.strip(), "options": options}


def read_dataset(folder, phenomenon_ids):
    """Every released row of the given phenomena, with its image as a PIL image."""
    rows = {}
    for f in sorted(folder.glob("*.parquet")):
        pf = pq.ParquetFile(f)
        for g in range(pf.num_row_groups):
            ids = pf.read_row_group(g, columns=["phenomenon_id"]).column(0).to_pylist()
            if not phenomenon_ids.intersection(ids):
                continue
            for r in pf.read_row_group(g).to_pylist():
                if r["phenomenon_id"] in phenomenon_ids:
                    data = r["image"]["bytes"] if isinstance(r["image"], dict) else r["image"]
                    r["image"] = Image.open(io.BytesIO(data)).convert("RGB")
                    rows[r["image_id"]] = r
    found = {r["phenomenon_id"] for r in rows.values()}
    if found != phenomenon_ids:
        fail(f"phenomena missing from the dataset: {sorted(phenomenon_ids - found)}")
    return rows


def image_of(rows, phenomenon_id, suffix):
    matches = [r for r in rows.values() if r["phenomenon_id"] == phenomenon_id and r["image_id"].endswith("-" + suffix)]
    if len(matches) != 1:
        fail(f"{phenomenon_id}: no single image {suffix}")
    return matches[0]


def save_image(row):
    DATA.mkdir(parents=True, exist_ok=True)
    im = row["image"].copy()
    im.thumbnail((DATA_IMAGE_WIDTH, DATA_IMAGE_WIDTH))
    im.save(DATA / f"{row['image_id']}.webp", "WEBP", quality=82, method=6)
    return f"static/data/{row['image_id']}.webp"


# The benchmark shuffles the options of every question; the quiz shows them in one fixed order on every image
# (Silas 12-03): the substantive options first, in their released order, then the fixed closing options.
CLOSING_OPTIONS = {
    "anomaly": ["Yes, it is consistent.", "No, it is inconsistent.", "Cannot determine from the image and the context."],
    "law": ["No law needs to differ", "A law not listed here"],
    "form": ["None of the above"],
}


def fixed_order(q, parsed):
    """The question's options in the fixed order, lettered A, B, ...; and the map from released to shown letters."""
    closing = CLOSING_OPTIONS[q]

    def rank(text):
        for i, start in enumerate(closing):
            if text.startswith(start):
                return i
        return -1

    if q == "anomaly" and sorted(rank(o["text"]) for o in parsed["options"]) != [0, 1, 2]:
        fail(f"unexpected Anomaly options: {parsed['options']}")
    ordered = sorted(parsed["options"], key=lambda o: rank(o["text"]))  # stable: substantive options keep their order
    letters = {o["letter"]: chr(ord("A") + i) for i, o in enumerate(ordered)}
    options = [{"letter": letters[o["letter"]], "text": o["text"]} for o in ordered]
    return {"question": parsed["question"], "options": options}, letters


def read_counts(path):
    counts = {}
    with path.open(encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if int(r["models"]) != EXPECTED["models"] or not 0 <= int(r["correct"]) <= EXPECTED["models"]:
                fail(f"bad count row in {path.name}: {r}")
            counts[(r["image_id"], r["question"])] = int(r["correct"])
    if len(counts) != EXPECTED["questions"]:
        fail(f"{path.name} has {len(counts)} rows, not one per question ({EXPECTED['questions']})")
    return counts


def site_data(rows, items, counts):
    """The data the page's interactive sections read: the hero pair, the law playground and the quiz."""
    hero = items["hero"]
    real = image_of(rows, hero["phenomenon_id"], hero["real"])
    cf = image_of(rows, hero["phenomenon_id"], hero["counterfactual"])
    data = {"models": EXPECTED["models"],
            "hero": {"phenomenon": real["phenomenon"], "real": save_image(real), "counterfactual": save_image(cf)},
            "playground": [], "quiz": []}

    for pid in items["playground"]:
        images = sorted((r for r in rows.values() if r["phenomenon_id"] == pid), key=lambda r: r["image_id"])
        form = parse_question(images[0]["form_question"])
        # The playground shows no context, so it drops the question's opening clause that refers to one.
        lead = "Taking the image and the context above as true, in the world shown in the image, "
        if not form["question"].startswith(lead):
            fail(f"{pid}: the Form question does not open as expected")
        question = form["question"][len(lead)].upper() + form["question"][len(lead) + 1:]
        entry = {"phenomenon": images[0]["phenomenon"], "discipline": images[0]["discipline"],
                 "question": question, "images": []}
        for r in images:
            answer = next(o["text"] for o in form["options"] if o["letter"] == r["form_answer"])
            entry["images"].append({"src": save_image(r), "role": r["image_role"],
                                    "modification": r["modification"] or "", "answer": answer})
        data["playground"].append(entry)

    for item in items["quiz"]:
        pid = item["phenomenon_id"]
        if pid in CHANGED_AFTER_V11:
            fail(f"{pid} changed after release v11, so the quiz cannot show its counts")
        real = next(r for r in rows.values() if r["phenomenon_id"] == pid and r["image_role"] == "real")
        cf = image_of(rows, pid, item["counterfactual"])
        shown = image_of(rows, pid, item["shown"])
        for q in QUESTIONS:
            if real[f"{q}_question"] != cf[f"{q}_question"]:
                fail(f"{pid}: the {q} question differs between its images")
        shown_questions, relabel = {}, {}
        for q in QUESTIONS:
            shown_questions[q], relabel[q] = fixed_order(q, parse_question(real[f"{q}_question"]))

        def image_entry(r):
            entry = {"src": save_image(r), "answers": {q: relabel[q][r[f"{q}_answer"]] for q in QUESTIONS},
                     "correct": None if counts is None else {q: counts[(r["image_id"], q)] for q in QUESTIONS}}
            if r["image_role"] == "counterfactual":
                entry["modification"] = r["modification"]
            return entry

        data["quiz"].append({
            "phenomenon": real["phenomenon"], "discipline": real["discipline"],
            "context": [line[2:] for line in real["context"].splitlines() if line.startswith("- ")],
            "shown": shown["image_role"],
            "questions": shown_questions,
            "images": {"real": image_entry(real), "counterfactual": image_entry(cf)}})
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--figures", type=Path, required=True, help="the paper's figures/ folder (PDFs)")
    parser.add_argument("--results", type=Path, required=True, help="the results folder holding round2-core/")
    parser.add_argument("--dataset", type=Path, required=True, help="the released dataset's data/ folder (parquet)")
    parser.add_argument("--no-counts", action="store_true", help="preview without the per-image counts")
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
    items = json.loads((HERE / "src" / "items.json").read_text(encoding="utf-8"))
    wanted = {items["hero"]["phenomenon_id"], *items["playground"], *(i["phenomenon_id"] for i in items["quiz"])}
    counts = None if args.no_counts else read_counts(args.results / "image-correct-counts" / "per_image.csv")
    if DATA.exists():
        shutil.rmtree(DATA)
    data = site_data(read_dataset(args.dataset, wanted), items, counts)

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
        "site_data": json.dumps(data, ensure_ascii=False).replace("</", "<\\/"),
        "video_hidden": "" if (HERE / "static" / "video" / "teaser.mp4").exists() else "hidden",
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
