# n8n Setup Guide

```bash
cd n8n
cp .env.example .env
# Set N8N_ENCRYPTION_KEY in .env (e.g. openssl rand -hex 32)
docker compose up -d
```

Open `http://127.0.0.1:5678` and import the JSON files from `n8n/workflows/`.
