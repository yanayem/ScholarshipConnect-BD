"""Fetch the pinned Xenova ONNX conversion of multilingual-e5-small."""

import hashlib
import os
from pathlib import Path
from tempfile import NamedTemporaryFile

import requests

BASE = "https://huggingface.co/Xenova/multilingual-e5-small/resolve/761b726dd34fb83930e26aab4e9ac3899aa1fa78/"
FILES = {
    "onnx/model_quantized.onnx": "f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193",
    "tokenizer.json": "0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39",
}


def main():
    if not os.getenv("RAG_MODEL_DIR"):
        raise SystemExit("Set RAG_MODEL_DIR to a private model directory")
    folder = Path(os.environ["RAG_MODEL_DIR"])
    folder.mkdir(parents=True, exist_ok=True)
    for remote, expected in FILES.items():
        target = folder / Path(remote).name
        if target.exists():
            with target.open("rb") as f:
                if hashlib.file_digest(f, "sha256").hexdigest() != expected:
                    raise ValueError("Unexpected existing file: " + target.name)
        else:
            with NamedTemporaryFile(dir=folder, delete=False) as f:
                temp = Path(f.name)
                try:
                    h = hashlib.sha256()
                    with requests.get(
                        BASE + remote, stream=True, timeout=(10, 90)
                    ) as r:
                        r.raise_for_status()
                        for part in r.iter_content(1024 * 1024):
                            h.update(part)
                            f.write(part)
                    if h.hexdigest() != expected:
                        raise ValueError("Checksum mismatch")
                    f.close()
                    temp.replace(target)
                finally:
                    temp.unlink(missing_ok=True)
        print("Verified", target.name)


if __name__ == "__main__":
    main()
