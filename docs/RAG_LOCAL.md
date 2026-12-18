# Bengali and English hybrid retrieval

Use Python 3.12 in the backend virtual environment. From backend, with the normal Django environment configured, run the following commands.

```bash
python -m pip install -r requirements.txt -r requirements-rag.txt
export RAG_MODEL_DIR="$(pwd)/../../scholarconnect-e5"
python -m acquisition.download_model
python -m unittest phase2_tests.test_rag
python manage.py runserver 127.0.0.1:8000
```

Choose a writable directory outside the repository. Persist the absolute RAG_MODEL_DIR in the server environment for subsequent starts. The downloader checks SHA-256 digests for the [pinned model and tokenizer](https://huggingface.co/Xenova/multilingual-e5-small/tree/761b726dd34fb83930e26aab4e9ac3899aa1fa78). The weights are separate from the source archive. No inference API key is required for retrieval. Use the existing Groq, Gemini or OpenRouter setup for generated prose.

## Demonstration

Sign in and open [Scholarships](http://localhost:3000/scholarships), [AI Matchmaker](http://localhost:3000/ai-tools/matchmaker) or [Scholarship Matchmaker](http://localhost:3000/scholarships/matchmaker). Expand **Search supporting passages**. Search in Bengali for a topic described in an English award. The authenticated GET /api/acquisition/evidence/?q=... returns mode and citations. Matchmaker restricts the evidence query to the selected award ID. Eligibility scores and default listing order remain unchanged. Open the citation to check the award.

In [Support bot](http://localhost:3000/ai-tools/support-bot) ask the same question. POST /api/ai/live-support/ retrieves up to five awards. If an answer omits numeric references or references an absent result, the API returns numbered excerpts when available. Source numbers validate references only. They cannot guarantee factual entailment. General advice without evidence is still possible when a chat provider is enabled.

## Execution and limits

- The ONNX model uses E5 query and passage prefixes, masked mean pooling and normalized 384-dimensional embeddings. Qdrant local mode holds a per-process in-memory collection. It rebuilds on demand after restart. Only current content IDs from active, unexpired records in scope may match. Changing a passage changes its ID. Repeated queries reuse indexed passage vectors.
- The lexical ranker combines record and passage matches. Weighted reciprocal rank fusion merges those ranks with cosine retrieval. Default RAG_MIN_SCORE is 0.83 and hits must be within 0.025 of the best dense hit. Tune on representative data before rollout. UI labels distinguish the overall search mode from each citation's retrieval method.
- Each worker serializes local vector access. First lookup embeds all in-scope passages and can be slow. More than 10,000 unique passages, missing model configuration or a model error falls back to lexical search. Query-time scans, 256-token truncation and process-local memory constrain scale. There is no external Qdrant service or Graph RAG in this implementation.
- Real local E5 and Qdrant execution retrieved the correct first English award for two Bengali queries and one English paraphrase from two controlled awards. A separate DRF test with a forced test identity and local MongoDB returned HTTP 200 for evidence and chat. For “ক্যান্সার চিকিৎসা” both returned Medicine with “Oncology and cancer treatment training”. Chat used numbered extractive fallback. Hosted generation and Firebase browser login were not tested. This small check is not an accuracy estimate.
