"""Bound OCR work per source and keep failures local to the attachment."""
import os
from io import BytesIO
from PIL import Image, ImageOps
from periods import period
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
        try:
            with Image.open(BytesIO(data)) as original:
                if original.width*original.height>24000000:
                    return ""
                img=ImageOps.exif_transpose(original).convert("RGBA")
                bg=Image.new("RGB",img.size,"white")
                bg.paste(img,mask=img.getchannel("A"))
                scale=min(2,2200/max(img.size))
                gray=ImageOps.autocontrast(bg.convert("L").resize(
                    tuple(max(1,round(n*scale)) for n in img.size),Image.Resampling.LANCZOS))
                if gray.resize((1,1)).getpixel((0,0))<100:
                    gray=ImageOps.invert(gray)
        except (OSError,ValueError,Image.DecompressionBombError):
            return ""
        best=""
        for mode,image,langs in [(6,gray,"mkd+eng+sqi"),(11,gray.point(lambda n:255 if n>145 else 0),"mkd+eng+sqi"),(4,gray,"mkd")]:
            if langs=="mkd" and not any("А"<=ch<="я" for ch in best) and best.count(".")>=4:
                break
            buf=BytesIO()
            image.save(buf,format="PNG")
            try:
                output=run(["tesseract","stdin","stdout","-l",langs,"--psm",str(mode)],buf.getvalue())
            except (OSError,subprocess.SubprocessError):
                continue
            text=" ".join(output.decode(errors="replace").split())
            if period([text]):
                return text
            if len(text)>len(best):
                best=text
        return best


def pdf_blocks(data):
    try:
        text = run(["pdftotext", "-layout", "-", "-"], data).decode(errors="replace")
    except (OSError,subprocess.SubprocessError):
        text = ""
    if not text.strip():
        try:
            info=run(["pdfinfo","-"],data).decode(errors="replace")
            count=next(int(line.split(":")[1]) for line in info.splitlines() if line.startswith("Pages:"))
            text="\f".join([" "]*min(count,6))
        except (OSError,subprocess.SubprocessError,ValueError,StopIteration):
            pass
    pages = text.rstrip("\f").split("\f")
    with TemporaryDirectory() as folder:
        # Render only pages without a usable text layer, including mixed scans.
        for index, page in enumerate(pages[:6]):
            if not (index<2 and "наград" in page.lower() and not period([page])) and sum(c.isalpha() for c in page) >= 60 and page.count("�") < 4 and page.count("(cid:") < 3:
                continue
            number = str(index + 1)
            prefix = Path(folder) / "scan"
            try:
                run(["pdftoppm", "-f", number, "-l", number, "-singlefile",
                     "-scale-to", "2200", "-png", "-", str(prefix)], data)
                scan = recognize(prefix.with_suffix(".png").read_bytes())
                if scan and (period([scan]) or len(scan)>len(page.strip())):
                    pages[index] = page+"\n\n"+scan
            except (OSError, subprocess.SubprocessError):
                continue
    return [block for page in pages for block in page.split("\n\n") if block.strip()]
