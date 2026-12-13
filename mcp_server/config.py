"""Configuration for the ScholarshipConnect-BD MCP Server."""
import os


BACKEND_API_URL = os.environ.get("SCHOLARCONNECT_API_URL", "http://127.0.0.1:8000/api").rstrip("/")
REQUEST_TIMEOUT_SECONDS = float(os.environ.get("MCP_REQUEST_TIMEOUT", "10.0"))
MAX_RESULT_LIMIT = int(os.environ.get("MCP_MAX_LIMIT", "25"))
DEFAULT_LIMIT = 10

# Remote Streamable HTTP transport is disabled by default unless explicitly enabled with a token
MCP_TRANSPORT = os.environ.get("MCP_TRANSPORT", "stdio").strip().lower()
MCP_REMOTE_ENABLED = os.environ.get("MCP_REMOTE_ENABLED", "false").strip().lower() == "true"
MCP_REMOTE_AUTH_TOKEN = os.environ.get("MCP_REMOTE_AUTH_TOKEN", "")
