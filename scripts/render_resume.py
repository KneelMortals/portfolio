#!/usr/bin/env python3
"""Generate the one-page resume PDF from assets/resume.html.

The HTML file is the resume's source of truth: the scheduled updater patches
the two FIDE ratings in it, and this script renders it to PDF with headless
Chrome, then proves the result is still one page and free of details that
must never be published (phone number, Class XII marks, scholarship).

Output:
  assets/shaurya-pratap-rai-resume.pdf

Usage:
  python3 scripts/render_resume.py
  python3 scripts/render_resume.py --check-only   # validate html + pdf, no render
"""

import argparse
import os
import re
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RESUME_HTML = os.path.join(ROOT, "assets", "resume.html")
RESUME_PDF = os.path.join(ROOT, "assets", "shaurya-pratap-rai-resume.pdf")

# Personal details the user removed permanently from the resume. The HTML must
# never bring them back.
FORBIDDEN_TEXT = (
    ("Class XII", re.compile(r"class\s*xii|cbse|12th\s*(marks|percentage)", re.I)),
    ("scholarship", re.compile(r"scholarship", re.I)),
    ("phone number", re.compile(r"(?<!\d)[6-9]\d{9}(?!\d)")),
    ("old brand", re.compile(r"stayserve", re.I)),
)

REQUIRED_TEXT = (
    ("name", "Shaurya Pratap Rai"),
    ("project", "DormDost"),
    ("email", "shauryaprataprai2007@gmail.com"),
    ("github", "github.com/KneelMortals"),
    # The updater rewrites this exact phrase with live FIDE ratings.
    ("live FIDE ratings", re.compile(r"FIDE \d+ rapid, \d+ blitz")),
)


def chrome_binary():
    for candidate in (
        os.environ.get("CHROME_BIN"),
        shutil.which("google-chrome"),
        shutil.which("google-chrome-stable"),
        shutil.which("chromium"),
        shutil.which("chromium-browser"),
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ):
        if candidate and os.path.exists(candidate):
            return candidate
    return None


def validate_html(html_text=None):
    """Fail loudly if the resume is missing a required fact or carries a
    removed personal detail."""
    if html_text is None:
        with open(RESUME_HTML, encoding="utf-8") as handle:
            html_text = handle.read()
    text = re.sub(r"<[^>]+>", " ", html_text)
    errors = []
    for label, pattern in FORBIDDEN_TEXT:
        match = pattern.search(text)
        if match:
            errors.append("forbidden %s found: %r" % (label, match.group(0)))
    for label, check in REQUIRED_TEXT:
        if isinstance(check, str):
            if check not in text:
                errors.append("missing required %s: %s" % (label, check))
        elif not check.search(text):
            errors.append("missing required %s (%s)" % (label, check.pattern))
    if errors:
        raise RuntimeError("resume content check failed: " + "; ".join(errors))
    return text


def pdf_page_count(pdf_path=RESUME_PDF):
    """Page count from pypdf when installed, else the Chrome PDF page objects."""
    try:
        import pypdf
        return len(pypdf.PdfReader(pdf_path).pages)
    except ImportError:
        data = open(pdf_path, "rb").read()
        return len(re.findall(rb"/Type\s*/Page[^s]", data))


def check_pdf():
    """Validate the rendered PDF: exists, non-empty, exactly one page."""
    if not os.path.exists(RESUME_PDF):
        raise RuntimeError("resume pdf is missing: %s" % RESUME_PDF)
    if os.path.getsize(RESUME_PDF) < 10000:
        raise RuntimeError("resume pdf is suspiciously small: %d bytes" % os.path.getsize(RESUME_PDF))
    pages = pdf_page_count()
    if pages != 1:
        raise RuntimeError("resume is %d pages, expected 1" % pages)
    return pages


def render_pdf(html_path=RESUME_HTML, pdf_path=RESUME_PDF):
    """Render the resume html to a one-page pdf and validate it."""
    validate_html()
    binary = chrome_binary()
    if not binary:
        raise RuntimeError("no Chrome/Chromium binary found (set CHROME_BIN)")
    subprocess.run(
        [
            binary,
            "--headless",
            "--disable-gpu",
            "--no-sandbox",
            "--no-pdf-header-footer",
            "--print-to-pdf=%s" % pdf_path,
            "file://%s" % html_path,
        ],
        capture_output=True,
        text=True,
        timeout=180,
        check=False,
    )
    return check_pdf()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check-only",
        action="store_true",
        help="validate the resume html and the existing pdf without rendering",
    )
    args = parser.parse_args()

    validate_html()
    print("  resume html: content checks passed")
    if args.check_only:
        pages = check_pdf()
        print("  resume pdf: %d page" % pages)
        return 0
    pages = render_pdf()
    print("  rendered %s (%d page, %d bytes)" % (
        os.path.relpath(RESUME_PDF, ROOT), pages, os.path.getsize(RESUME_PDF)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
