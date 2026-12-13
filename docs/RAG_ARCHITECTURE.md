# Evidence-Grounded Multilingual RAG Architecture

- **Module:** `backend/ai_assistant/rag.py`
- **Integration:** `AILiveSupportView` in `backend/ai_assistant/views.py`
- **Retrieval Method:** Sparse TF-IDF + cosine similarity (`scikit-learn`) with token-overlap fallback
- **Multilingual Support:** Deterministic normalization of English, Bengali (`জার্মানি`, `মাস্টার্স`, `ফুল ফান্ডেড`, `আইইএলটিএস`, `স্কলারশিপ`), and Banglish (`bidesh`, `porashona`, `taka`, `khoroch`) queries
- **Grounding & Citations:** Expired scholarships are excluded; retrieved records are formatted with `[1]`, `[2]` indices and returned in `citations` with `id`, `title`, `country`, `deadline`, and `official_link`
