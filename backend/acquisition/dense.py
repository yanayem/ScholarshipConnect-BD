"""Process-local Qdrant index. Only current content IDs are searchable."""

import hashlib
import os
import threading
import uuid
from functools import lru_cache
from pathlib import Path

_lock = threading.Lock()


class Index:
    def __init__(self, folder):
        import onnxruntime as ort
        from qdrant_client import QdrantClient, models
        from tokenizers import Tokenizer

        opt = ort.SessionOptions()
        opt.intra_op_num_threads = 2
        self.session = ort.InferenceSession(
            str(folder / "model_quantized.onnx"),
            opt,
            providers=["CPUExecutionProvider"],
        )
        self.tokenizer = Tokenizer.from_file(str(folder / "tokenizer.json"))
        self.tokenizer.enable_truncation(max_length=256)
        self.tokenizer.enable_padding(pad_id=1, pad_token="<pad>")
        self.db = QdrantClient(":memory:")
        self.db.create_collection(
            "awards",
            vectors_config=models.VectorParams(
                size=384, distance=models.Distance.COSINE
            ),
        )
        self.known = set()

    def encode(self, texts):
        import numpy as np

        batch = self.tokenizer.encode_batch(texts)
        inputs = {
            "input_ids": np.asarray([x.ids for x in batch], dtype=np.int64),
            "attention_mask": np.asarray(
                [x.attention_mask for x in batch], dtype=np.int64
            ),
            "token_type_ids": np.asarray([x.type_ids for x in batch], dtype=np.int64),
        }
        output = self.session.run(
            None, {x.name: inputs[x.name] for x in self.session.get_inputs()}
        )[0]
        mask = inputs["attention_mask"][:, :, None]
        pooled = (output * mask).sum(axis=1) / mask.sum(axis=1)
        return (
            pooled / np.maximum(np.linalg.norm(pooled, axis=1, keepdims=True), 1e-9)
        ).tolist()

    def search(self, query, texts):
        from qdrant_client import models

        keys = {
            str(uuid.UUID(bytes=hashlib.sha256(t.encode()).digest()[:16])): i
            for i, t in enumerate(texts)
        }
        if len(keys) > 10000:
            raise ValueError("Local index capacity exceeded")
        missing = [k for k in keys if k not in self.known]
        if len(self.known) + len(missing) > 12000:
            stale = list(self.known - keys.keys())
            self.db.delete("awards", points_selector=models.PointIdsList(points=stale))
            self.known.difference_update(stale)
        for i in range(0, len(missing), 12):
            batch = missing[i : i + 12]
            vectors = self.encode(["passage: " + texts[keys[k]] for k in batch])
            self.db.upsert(
                "awards",
                points=[
                    models.PointStruct(id=k, vector=v) for k, v in zip(batch, vectors)
                ],
            )
            self.known.update(batch)
        vector = self.encode(["query: " + query])[0]
        hits = self.db.query_points(
            "awards",
            query=vector,
            query_filter=models.Filter(must=[models.HasIdCondition(has_id=list(keys))]),
            limit=40,
            score_threshold=float(os.getenv("RAG_MIN_SCORE", "0.83")),
        ).points
        return [(keys[h.id], float(h.score)) for h in hits]


@lru_cache(maxsize=1)
def index(folder):
    return Index(folder)


def search(query, texts):
    folder = os.getenv("RAG_MODEL_DIR")
    if not folder or not texts:
        return None
    with _lock:
        return index(Path(folder)).search(query, texts)
