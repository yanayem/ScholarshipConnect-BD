import csv
import io
import json
import re
import zipfile
from pathlib import Path

from bs4 import BeautifulSoup
from charset_normalizer import from_bytes
from defusedxml.ElementTree import fromstring

from .schema import FIELDS, clean

MAX = 3_000_000


def decode(data):
    if data.startswith((b"\xff\xfe", b"\xfe\xff")):
        return data.decode("utf-16")
    if b"\0" in data:
        raise ValueError("Binary input")
    try:
        return data.decode("utf-8-sig")
    except UnicodeError:
        match = from_bytes(data).best()
        if not match or match.chaos > 0.15:
            raise ValueError("Unsupported encoding")
        return str(match)


def labelled(text):
    out = {}
    names = {
        "শিরোনাম": "title",
        "দেশ": "country",
        "শেষ তারিখ": "deadline",
        "বিশ্ববিদ্যালয়": "provider",
        "university": "provider",
        "organization": "provider",
        "minimum cgpa": "cgpa",
        "funding type": "funding",
        "application url": "application_url",
    }
    for line in text.splitlines():
        k, sep, v = line.strip("# -*|").replace("**", "").partition(":")
        k = clean(k.lower()) or ""
        k = names.get(k, k.replace(" ", "_"))
        if sep and k in FIELDS:
            if k in out and out[k] != v.strip():
                raise ValueError("Conflicting " + k)
            out[k] = v.strip()
    return out


def parse(name, data):
    ext = Path(name).suffix.lower()
    if not 0 < len(data) <= MAX:
        raise ValueError("Invalid document size")
    if ext == ".pdf":
        from pypdf import PdfReader

        if not data.startswith(b"%PDF-"):
            raise ValueError("PDF signature")
        pdf = PdfReader(io.BytesIO(data), strict=True)
        if pdf.is_encrypted or len(pdf.pages) > 40:
            raise ValueError("PDF policy")
        for i, page in enumerate(pdf.pages, 1):
            text = page.extract_text()
            if len(text) > 80000:
                raise ValueError("Page too large")
            yield f"page {i}", labelled(text), text
        return
    if ext == ".xlsx":
        from openpyxl import load_workbook

        with zipfile.ZipFile(io.BytesIO(data)) as z:
            if (
                len(z.filelist) > 300
                or sum(x.file_size for x in z.filelist) > 12000000
                or any(
                    "vbaproject" in x.lower()
                    or "externallinks" in x.lower()
                    or x.lower().endswith(".bin")
                    for x in z.namelist()
                )
            ):
                raise ValueError("Unsafe workbook")
        book = load_workbook(io.BytesIO(data), read_only=True, keep_links=False)
        try:
            for sheet in book:
                if (sheet.max_row or 0) > 501 or (sheet.max_column or 0) > 64:
                    raise ValueError("Workbook limits")
                rows = sheet.iter_rows(max_col=64)
                first = next(rows)
                if any(c.data_type == "f" for c in first):
                    raise ValueError("Formula")
                header = [c.value for c in first]
                for i, cells in enumerate(rows, 2):
                    if any(c.data_type == "f" for c in cells):
                        raise ValueError("Formula")
                    yield (
                        f"{sheet.title} row {i}",
                        {k: c.value for k, c in zip(header, cells) if k},
                        None,
                    )
        finally:
            book.close()
        return
    text = decode(data)
    if ext == ".json":
        items = json.loads(text)
        if isinstance(items, dict):
            items = [items]
        if not isinstance(items, list):
            raise ValueError("Expected objects")
    elif ext == ".csv":
        items = csv.DictReader(io.StringIO(text), strict=True)
    elif ext == ".xml":
        root = fromstring(text)
        items = [
            {c.tag: c.text for c in el}
            for el in (
                [root] if root.tag == "scholarship" else root.findall("scholarship")
            )
        ]
    elif ext in {".html", ".htm"}:
        soup = BeautifulSoup(text, "html.parser")
        if not soup.find():
            raise ValueError("Missing HTML")
        items = []
        for a in soup.select("article") or [soup]:
            d = labelled(a.get_text("\n", strip=True))
            if a.h1:
                d["title"] = a.h1.get_text(strip=True)
            items.append(d)
    elif ext == ".md":
        items = []
        for block in re.split(r"(?m)^---\s*$", text):
            d = labelled(block)
            if block.strip().startswith("# "):
                d.setdefault("title", block.strip().splitlines()[0][2:])
            items.append(d)
    else:
        raise ValueError("Unsupported document")
    for i, d in enumerate(items, 1):
        if not isinstance(d, dict) or not d or None in d:
            raise ValueError("Malformed record")
        yield f"record {i}", d, None
