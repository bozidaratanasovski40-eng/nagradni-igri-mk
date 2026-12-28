"""Bound OCR work per source and keep failures local to the attachment."""
import os
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import BoundedSemaphore

workers = BoundedSemaphore(2)


def run(args, data):
    return subprocess.run(args, input=data, capture_output=True, timeout=18,
                          env={**os.environ, "OMP_THREAD_LIMIT": "1"}, check=True).stdout


def recognize(data):
    with workers:
        output = run(["tesseract", "stdin", "stdout", "-l", "mkd+eng+sqi", "--psm", "6"], data)
    return " ".join(output.decode(errors="replace").split())


def pdf_blocks(data):
    try:
        text = run(["pdftotext", "-layout", "-", "-"], data).decode(errors="replace")
    except subprocess.SubprocessError:
        text = ""
    pages = text.rstrip("\f").split("\f")
    with TemporaryDirectory() as folder:
        # Render only pages without a usable text layer, including mixed scans.
        for index, page in enumerate(pages[:4]):
            if sum(c.isalpha() for c in page) >= 60:
                continue
            number = str(index + 1)
            prefix = Path(folder) / "scan"
            try:
                run(["pdftoppm", "-f", number, "-l", number, "-singlefile",
                     "-scale-to", "2200", "-png", "-", str(prefix)], data)
                pages[index] = recognize(prefix.with_suffix(".png").read_bytes()) or page
            except (OSError, subprocess.SubprocessError):
                continue
    return [block for page in pages for block in page.split("\n\n") if block.strip()]
