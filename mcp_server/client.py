"""Read-only HTTP client for ScholarshipConnect-BD Django REST API."""
from typing import Any, Dict, List, Optional
import httpx

from .config import BACKEND_API_URL, REQUEST_TIMEOUT_SECONDS


class BackendAPIError(Exception):
    """Raised when the backend API returns an error or times out."""


class ScholarshipBackendClient:
    """Thin, read-only client for public scholarship endpoints."""

    def __init__(
        self,
        base_url: str = BACKEND_API_URL,
        timeout: float = REQUEST_TIMEOUT_SECONDS,
        transport: Optional[httpx.BaseTransport] = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self.transport = transport

    def _get(self, path: str, params: Optional[Dict[str, Any]] = None) -> Any:
        url = f"{self.base_url}/{path.lstrip('/')}"
        try:
            with httpx.Client(timeout=self.timeout, transport=self.transport) as client:
                resp = client.get(url, params=params)
                if resp.status_code == 404:
                    raise BackendAPIError("Resource not found.")
                if resp.status_code in (401, 403):
                    raise BackendAPIError("Unauthorized access to backend resource.")
                resp.raise_for_status()
                return resp.json()
        except httpx.TimeoutException as exc:
            raise BackendAPIError("Backend request timed out.") from exc
        except httpx.HTTPError as exc:
            raise BackendAPIError(f"Backend HTTP error: {exc.__class__.__name__}") from exc

    def quality_summary(self) -> Dict[str, int]:
        data = self._get("acquisition/summary/")
        return {key: int(data[key]) for key in ("active", "missing_deadline", "missing_link")}

    def list_scholarships(self, params: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        data = self._get("scholarships/", params=params)
        if isinstance(data, list):
            return data
        if isinstance(data, dict) and isinstance(data.get("results"), list):
            return data["results"]
        return []

    def get_scholarship(self, scholarship_id: int) -> Dict[str, Any]:
        if not isinstance(scholarship_id, int) or scholarship_id <= 0:
            raise ValueError("scholarship_id must be a positive integer.")
        data = self._get(f"scholarships/{scholarship_id}/")
        if not isinstance(data, dict):
            raise BackendAPIError("Unexpected scholarship payload.")
        return data
