#!/usr/bin/env python3
"""Build docs/DevapatlaOne-Website-Guide.pdf from the Markdown guide
(docs/DevapatlaOne-Website-Guide.md), which the site footer links to.

This is a faithful text rendering: headings, paragraphs, lists and code
blocks are kept; Markdown markup and screenshot image references are
dropped (the screenshots in docs/img/ are not part of the repo).
Requires fpdf2:  pip install fpdf2
Usage:            python3 scripts/generate-guide-pdf.py
"""
import os
import re

from fpdf import FPDF

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC = os.path.join(ROOT, "docs", "DevapatlaOne-Website-Guide.md")
OUT = os.path.join(ROOT, "docs", "DevapatlaOne-Website-Guide.pdf")

REPLACEMENTS = {
    "—": "-", "–": "-", "‘": "'", "’": "'", "“": '"', "”": '"',
    "…": "...", "·": "-", "•": "-", "→": "->", "≥": ">=", "≤": "<=",
    "×": "x", "₹": "Rs ",
}


def plain(text):
    """Strip Markdown inline markup and force latin-1 (core PDF fonts)."""
    text = re.sub(r"!\[([^\]]*)\]\([^)]*\)", r"[Screenshot: \1]", text)
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)
    text = text.replace("**", "").replace("__", "").replace("~~", "")
    text = re.sub(r"`([^`]*)`", r"\1", text)
    text = re.sub(r"(?<!\w)\*([^*]+)\*(?!\w)", r"\1", text)
    text = re.sub(r"^>\s?", "", text)
    for src, dst in REPLACEMENTS.items():
        text = text.replace(src, dst)
    return text.encode("latin-1", "ignore").decode("latin-1").strip()


class Guide(FPDF):
    def footer(self):
        self.set_y(-15)
        self.set_font("helvetica", "I", 8)
        self.set_text_color(120, 120, 120)
        self.cell(0, 10, f"DevapatlaOne Website Guide - Page {self.page_no()}/{{nb}}",
                  align="C")


def main():
    lines = open(SRC, encoding="utf-8").read().splitlines()
    pdf = Guide(orientation="P", unit="mm", format="A4")
    pdf.set_auto_page_break(True, margin=20)
    pdf.set_margins(15, 15, 15)
    pdf.add_page()
    pdf.set_title("DevapatlaOne - Website Guide")
    pdf.set_author("DevapatlaOne")

    in_code = False
    for raw in lines:
        line = raw.rstrip()
        if line.startswith("```"):
            in_code = not in_code
            continue
        if in_code:
            pdf.set_font("courier", "", 8.5)
            pdf.set_text_color(40, 40, 40)
            pdf.multi_cell(0, 4.6, plain(line) or " ", new_x="LMARGIN", new_y="NEXT")
            continue
        if not line.strip():
            pdf.ln(2.2)
            continue
        pdf.set_text_color(0, 0, 0)
        heading = re.match(r"^(#{1,4})\s+(.*)", line)
        if heading:
            level, text = len(heading.group(1)), plain(heading.group(2))
            if level == 1:
                pdf.set_font("helvetica", "B", 20)
                pdf.ln(4)
                pdf.multi_cell(0, 9, text, new_x="LMARGIN", new_y="NEXT")
                pdf.ln(1)
            elif level == 2:
                pdf.set_font("helvetica", "B", 14)
                pdf.ln(3)
                pdf.multi_cell(0, 7, text, new_x="LMARGIN", new_y="NEXT")
            else:
                pdf.set_font("helvetica", "B", 11.5)
                pdf.ln(2)
                pdf.multi_cell(0, 6, text, new_x="LMARGIN", new_y="NEXT")
            continue
        if re.match(r"^\s*\|.*\|\s*$", line):  # Markdown table row -> plain text
            if re.match(r"^\s*\|[\s:|-]+\|\s*$", line):
                continue  # separator row
            cells = [plain(c) for c in line.strip().strip("|").split("|")]
            pdf.set_font("helvetica", "", 9.5)
            pdf.multi_cell(0, 5.2, " | ".join(cells), new_x="LMARGIN", new_y="NEXT")
            continue
        text = plain(line)
        if not text:
            continue
        pdf.set_font("helvetica", "", 10.5)
        pdf.multi_cell(0, 5.6, text, new_x="LMARGIN", new_y="NEXT")

    pdf.output(OUT)
    print("wrote", OUT, f"({os.path.getsize(OUT)} bytes, {pdf.page_no()} pages)")


if __name__ == "__main__":
    main()
