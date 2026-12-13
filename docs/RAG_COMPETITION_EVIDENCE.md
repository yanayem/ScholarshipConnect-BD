# AI Builders Competition — RAG Evidence

- **Implemented:** Database-grounded multilingual sparse RAG (`backend/ai_assistant/rag.py`) integrated into `AILiveSupportView` (`backend/ai_assistant/views.py`).
- **Libraries Used:** `scikit-learn` (`TfidfVectorizer`, `cosine_similarity`) — zero extra vector-DB overhead.
- **Test Evidence:** `4/4` RAG unit tests passing (`1.894s`).
- **Known Limitation:** Dense embedding retrieval (`intfloat/multilingual-e5-small` + FAISS) is not enabled in this environment; sparse TF-IDF + multilingual normalization is active and verified.
