# n8n Workflow Automation Architecture

- **Engine:** Self-hosted n8n Community Edition (`n8nio/n8n:1.76.1`) via `n8n/docker-compose.yml`
- **Persistence:** Isolated Docker volume (`n8n_data`)
- **Timezone:** `Asia/Dhaka`
- **Backend Integration:** Connects to Django REST API via `SCHOLARCONNECT_API_URL` (`http://host.docker.internal:8000/api`)
