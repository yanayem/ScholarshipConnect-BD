"""
ScholarshipConnect-BD MCP Server (FastMCP).

Exposes 7 read-only MCP tools, 2 public resources, and 3 reusable prompt templates
for scholarship discovery, eligibility checking, and 100-point IELTS-based matching.
"""
import os
import sys
from datetime import date, datetime, timedelta
from types import SimpleNamespace
from typing import Any, Dict, List, Optional

from mcp.server.mcpserver import MCPServer

# Ensure backend/ is importable so we reuse ai_assistant.matchmaker directly
_REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_BACKEND_DIR = os.path.join(_REPO_ROOT, "backend")
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from ai_assistant.matchmaker import (  # noqa: E402
    compute_tfidf_similarities,
    parse_scholarship_ielts_requirement,
    score_single_scholarship,
    validate_ielts_band,
)
from .client import BackendAPIError, ScholarshipBackendClient  # noqa: E402
from .config import (  # noqa: E402
    DEFAULT_LIMIT,
    MAX_RESULT_LIMIT,
    MCP_ALLOWED_ORIGINS,
    MCP_HTTP_HOST,
    MCP_HTTP_PORT,
    MCP_RATE_LIMIT_REQUESTS,
    MCP_RATE_LIMIT_WINDOW_SECONDS,
    MCP_READ_ONLY,
    MCP_REMOTE_AUTH_TOKEN,
    MCP_REMOTE_ENABLED,
    MCP_TRANSPORT,
    REQUEST_TIMEOUT_SECONDS,
)
from .security import MCPStreamableHTTPSecurityMiddleware, SlidingWindowRateLimiter  # noqa: E402

mcp = MCPServer("ScholarshipConnect-BD")
_default_client = ScholarshipBackendClient()


def _clamp_limit(limit: Optional[int]) -> int:
    if limit is None:
        return DEFAULT_LIMIT
    if not isinstance(limit, int) or limit < 1:
        raise ValueError("limit must be a positive integer.")
    return min(limit, MAX_RESULT_LIMIT)


def _parse_deadline(raw_deadline: Any) -> Optional[date]:
    if not raw_deadline or not isinstance(raw_deadline, str):
        return None
    try:
        return datetime.strptime(raw_deadline[:10], "%Y-%m-%d").date()
    except ValueError:
        return None


def _to_namespace(s: Dict[str, Any]) -> SimpleNamespace:
    return SimpleNamespace(
        id=s.get("id"),
        title=s.get("title", ""),
        provider=s.get("provider", ""),
        country=s.get("country", ""),
        field=s.get("field", ""),
        category=s.get("category", ""),
        level=s.get("level", ""),
        description=s.get("description", ""),
        eligibility=s.get("eligibility", ""),
        min_cgpa=s.get("min_cgpa"),
        min_ielts=s.get("min_ielts"),
        deadline=s.get("deadline"),
        amount=s.get("amount"),
        funding_type=s.get("funding_type"),
        official_link=s.get("official_link", ""),
    )


def _format_scholarship_summary(s: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": s.get("id"),
        "title": s.get("title"),
        "provider": s.get("provider"),
        "country": s.get("country"),
        "level": s.get("level"),
        "field": s.get("field"),
        "funding_type": s.get("funding_type") or s.get("amount"),
        "deadline": s.get("deadline"),
        "official_link": s.get("official_link"),
    }


@mcp.tool()
def scholarship_data_quality() -> Dict[str, int]:
    """Count active scholarships and missing deadlines or official links. No private records."""
    return _default_client.quality_summary()


@mcp.tool()
def search_scholarships(
    query: Optional[str] = None,
    destination_country: Optional[str] = None,
    academic_level: Optional[str] = None,
    field_of_study: Optional[str] = None,
    funding_type: Optional[str] = None,
    limit: int = DEFAULT_LIMIT,
) -> Dict[str, Any]:
    """Search active scholarships with optional filters and bounded result limits."""
    bounded_limit = _clamp_limit(limit)
    api = _default_client
    records = api.list_scholarships()

    q = (query or "").strip().lower()
    c = (destination_country or "").strip().lower()
    lvl = (academic_level or "").strip().lower()
    fld = (field_of_study or "").strip().lower()
    fnd = (funding_type or "").strip().lower()

    matched = []
    for s in records:
        text = f"{s.get('title', '')} {s.get('provider', '')} {s.get('description', '')}".lower()
        if q and q not in text:
            continue
        if c and c not in (s.get("country") or "").lower():
            continue
        if lvl and lvl not in (s.get("level") or "").lower():
            continue
        if fld and fld not in f"{s.get('field', '')} {s.get('title', '')}".lower():
            continue
        if fnd and fnd not in f"{s.get('funding_type', '')} {s.get('amount', '')}".lower():
            continue
        matched.append(_format_scholarship_summary(s))
        if len(matched) >= bounded_limit:
            break

    return {"count": len(matched), "scholarships": matched}


@mcp.tool()
def get_scholarship_details(
    scholarship_id: int,
) -> Dict[str, Any]:
    """Retrieve verified details for a specific scholarship by ID."""
    api = _default_client
    s = api.get_scholarship(scholarship_id)
    req_info = parse_scholarship_ielts_requirement(_to_namespace(s))
    return {
        "id": s.get("id"),
        "title": s.get("title"),
        "provider": s.get("provider"),
        "country": s.get("country"),
        "level": s.get("level"),
        "field": s.get("field"),
        "funding_type": s.get("funding_type") or s.get("amount"),
        "min_cgpa": s.get("min_cgpa"),
        "min_ielts": req_info["min_ielts"],
        "ielts_requirement_status": req_info["status"],
        "deadline": s.get("deadline"),
        "eligibility": s.get("eligibility"),
        "description": s.get("description"),
        "official_link": s.get("official_link"),
    }


@mcp.tool()
def check_eligibility(
    scholarship_id: int,
    cgpa: Optional[float] = None,
    cgpa_scale: float = 4.0,
    ielts_score: Optional[float] = None,
    academic_level: Optional[str] = None,
    field_of_study: Optional[str] = None,
    nationality: Optional[str] = None,
) -> Dict[str, Any]:
    """Check student eligibility against a scholarship's mandatory requirements."""
    if cgpa_scale <= 0:
        raise ValueError("cgpa_scale must be positive.")
    normalized_cgpa: Optional[float] = None
    if cgpa is not None:
        if cgpa < 0 or cgpa > cgpa_scale:
            raise ValueError(f"cgpa must be between 0 and {cgpa_scale}.")
        normalized_cgpa = round((cgpa / cgpa_scale) * 4.0, 2)

    validated_ielts = validate_ielts_band(ielts_score) if ielts_score is not None else None
    api = _default_client
    s = api.get_scholarship(scholarship_id)
    ns = _to_namespace(s)

    scored = score_single_scholarship(
        scholarship=ns,
        student_ielts=validated_ielts,
        user_cgpa=normalized_cgpa,
        target_countries=[],
        pref_fields=[field_of_study.lower()] if field_of_study else [],
        skills=[],
        user_level=(academic_level or "").lower(),
        nlp_sim=0.0,
    )

    matched_reqs: List[str] = []
    if ns.min_cgpa and normalized_cgpa is not None and normalized_cgpa >= float(ns.min_cgpa):
        matched_reqs.append(f"CGPA {normalized_cgpa:.2f} >= {float(ns.min_cgpa):.2f}")
    if scored["english_proficiency_status"] == "meets_requirement":
        matched_reqs.append(f"IELTS {validated_ielts:.1f} meets requirement")

    status_label = {
        "eligible": "Eligible",
        "ineligible": "Not Eligible",
        "verification_pending": "Verification Required",
    }[scored["eligibility_status"]]

    return {
        "scholarship_id": scholarship_id,
        "title": s.get("title"),
        "eligibility_status": status_label,
        "is_eligible": scored["is_eligible"],
        "english_proficiency_status": scored["english_proficiency_status"],
        "matched_requirements": matched_reqs,
        "failed_requirements": scored["failed_requirements"],
        "missing_requirements": scored["missing_requirements"],
        "nationality_checked": nationality or "Not specified",
    }


@mcp.tool()
def match_scholarships(
    academic_level: Optional[str] = None,
    field_of_study: Optional[str] = None,
    preferred_countries: Optional[List[str]] = None,
    skills: Optional[List[str]] = None,
    ielts_score: Optional[float] = None,
    cgpa: Optional[float] = None,
    limit: int = DEFAULT_LIMIT,
) -> Dict[str, Any]:
    """Rank active scholarships using the 100-point IELTS-based hybrid Matchmaker."""
    bounded_limit = _clamp_limit(limit)
    validated_ielts = validate_ielts_band(ielts_score) if ielts_score is not None else None
    if cgpa is not None and (cgpa < 0 or cgpa > 4.0):
        raise ValueError("cgpa must be between 0.0 and 4.0.")

    api = _default_client
    records = api.list_scholarships()
    today = date.today()
    active_records = [
        s for s in records
        if _parse_deadline(s.get("deadline")) is None or _parse_deadline(s.get("deadline")) >= today
    ]
    if not active_records:
        return {"count": 0, "recommendations": []}

    profile_text = " ".join(
        [
            academic_level or "",
            field_of_study or "",
            " ".join(preferred_countries or []),
            " ".join(skills or []),
        ]
    ).lower()
    scholarship_texts = [
        f"{s.get('title', '')} {s.get('provider', '')} {s.get('country', '')} {s.get('field', '')} {s.get('level', '')} {s.get('description', '')} {s.get('eligibility', '')}".lower()
        for s in active_records
    ]
    sims = compute_tfidf_similarities(profile_text, scholarship_texts)

    target_countries = [c.strip().lower() for c in (preferred_countries or []) if c.strip()]
    pref_fields = [field_of_study.strip().lower()] if field_of_study and field_of_study.strip() else []
    skill_list = [sk.strip().lower() for sk in (skills or []) if sk.strip()]
    user_level = (academic_level or "").strip().lower()

    results = []
    for idx, s in enumerate(active_records):
        nlp_sim = sims[idx] if (sims is not None and idx < len(sims)) else 0.0
        scored = score_single_scholarship(
            scholarship=_to_namespace(s),
            student_ielts=validated_ielts,
            user_cgpa=cgpa,
            target_countries=target_countries,
            pref_fields=pref_fields,
            skills=skill_list,
            user_level=user_level,
            nlp_sim=nlp_sim,
        )
        results.append({
            "scholarship_id": s.get("id"),
            "title": s.get("title"),
            "country": s.get("country"),
            "official_link": s.get("official_link"),
            **scored,
        })

    results.sort(
        key=lambda x: (x["eligibility_status"] != "ineligible", x["match_score"]),
        reverse=True,
    )
    return {"count": min(len(results), bounded_limit), "recommendations": results[:bounded_limit]}


@mcp.tool()
def get_upcoming_deadlines(
    days_ahead: int = 60,
    destination_country: Optional[str] = None,
    academic_level: Optional[str] = None,
    limit: int = DEFAULT_LIMIT,
) -> Dict[str, Any]:
    """Return upcoming scholarship deadlines, excluding expired ones."""
    if days_ahead < 1 or days_ahead > 365:
        raise ValueError("days_ahead must be between 1 and 365.")
    bounded_limit = _clamp_limit(limit)
    api = _default_client
    records = api.list_scholarships()

    today = date.today()
    cutoff = today + timedelta(days=days_ahead)
    c = (destination_country or "").strip().lower()
    lvl = (academic_level or "").strip().lower()

    upcoming = []
    for s in records:
        if c and c not in (s.get("country") or "").lower():
            continue
        if lvl and lvl not in (s.get("level") or "").lower():
            continue
        d = _parse_deadline(s.get("deadline"))
        if d is None:
            upcoming.append({**_format_scholarship_summary(s), "deadline_status": "rolling_or_unknown"})
        elif today <= d <= cutoff:
            upcoming.append({
                **_format_scholarship_summary(s),
                "deadline_status": "upcoming",
                "days_left": (d - today).days,
            })
        if len(upcoming) >= bounded_limit:
            break

    return {"count": len(upcoming), "deadlines": upcoming}


@mcp.tool()
def get_funding_details(
    scholarship_id: int,
) -> Dict[str, Any]:
    """Return verified funding details for a scholarship without fabricating missing fields."""
    api = _default_client
    s = api.get_scholarship(scholarship_id)
    text = f"{s.get('amount') or ''} {s.get('description') or ''} {s.get('eligibility') or ''}".lower()
    return {
        "scholarship_id": s.get("id"),
        "title": s.get("title"),
        "funding_type": s.get("funding_type") or s.get("amount") or "Not specified",
        "tuition_coverage_mentioned": any(k in text for k in ["tuition", "full funded", "fully funded", "waiver"]),
        "living_allowance_mentioned": any(k in text for k in ["stipend", "living allowance", "monthly allowance"]),
        "airfare_mentioned": any(k in text for k in ["airfare", "travel", "flight"]),
        "health_insurance_mentioned": "insurance" in text,
        "official_link": s.get("official_link"),
    }


@mcp.resource("scholarconnect://info/platform")
def platform_info_resource() -> str:
    """Public overview of ScholarConnect-BD and its 100-point IELTS Matchmaker."""
    return (
        "ScholarConnect-BD is a scholarship discovery and decision-support platform for Bangladeshi students. "
        "Matchmaker scoring (100 points): IELTS (20), Country (25), Field/Skills (25), Level (15), TF-IDF (15)."
    )


@mcp.resource("scholarconnect://info/ielts-policy")
def ielts_policy_resource() -> str:
    """Public IELTS validation and edge-case policy."""
    return (
        "IELTS scores are validated on 0.0-9.0 in 0.5 increments. "
        "Unknown requirements are never defaulted to 6.5 and are marked Verification Required."
    )


@mcp.prompt()
def scholarship_discovery_prompt(
    destination_country: str = "Germany",
    academic_level: str = "Masters",
    field_of_study: str = "Computer Science",
) -> str:
    """Reusable prompt template for scholarship discovery."""
    return (
        f"Use search_scholarships to find {academic_level} scholarships in {destination_country} "
        f"for {field_of_study}, and summarize deadlines and official links."
    )


@mcp.prompt()
def eligibility_assessment_prompt(
    scholarship_id: int,
    cgpa: float = 3.5,
    ielts_score: float = 6.5,
) -> str:
    """Reusable prompt template for student eligibility assessment."""
    return (
        f"Use check_eligibility for scholarship_id={scholarship_id} with cgpa={cgpa} and "
        f"ielts_score={ielts_score}. Clearly separate failed requirements from missing information."
    )


@mcp.prompt()
def personalized_matching_prompt(
    academic_level: str = "Masters",
    field_of_study: str = "Computer Science",
    preferred_countries: str = "Germany, UK",
) -> str:
    """Reusable prompt template for personalized scholarship matching."""
    return (
        f"Use match_scholarships for academic_level={academic_level}, field_of_study={field_of_study}, "
        f"preferred_countries=[{preferred_countries}]. Present match_score and eligibility_status separately."
    )


def create_secured_http_app(
    auth_token: Optional[str] = None,
    allowed_origins: Optional[List[str]] = None,
    rate_limit_requests: Optional[int] = None,
    rate_limit_window: Optional[int] = None,
    timeout_seconds: Optional[float] = None,
    read_only: Optional[bool] = None,
):
    """Build the Streamable HTTP ASGI app wrapped with security middleware."""
    token = MCP_REMOTE_AUTH_TOKEN if auth_token is None else auth_token
    if not token:
        raise RuntimeError(
            "MCP_REMOTE_AUTH_TOKEN must be set to create the Streamable HTTP app."
        )
    limiter = SlidingWindowRateLimiter(
        max_requests=rate_limit_requests if rate_limit_requests is not None else MCP_RATE_LIMIT_REQUESTS,
        window_seconds=rate_limit_window if rate_limit_window is not None else MCP_RATE_LIMIT_WINDOW_SECONDS,
    )
    return MCPStreamableHTTPSecurityMiddleware(
        mcp.streamable_http_app(),
        auth_token=token,
        allowed_origins=MCP_ALLOWED_ORIGINS if allowed_origins is None else allowed_origins,
        rate_limiter=limiter,
        timeout_seconds=REQUEST_TIMEOUT_SECONDS if timeout_seconds is None else timeout_seconds,
        read_only=MCP_READ_ONLY if read_only is None else read_only,
    )


def main() -> None:
    if MCP_TRANSPORT == "streamable-http":
        if not (MCP_REMOTE_ENABLED and MCP_REMOTE_AUTH_TOKEN):
            raise RuntimeError(
                "Remote streamable-http transport is disabled by default. "
                "Set MCP_REMOTE_ENABLED=true and MCP_REMOTE_AUTH_TOKEN to enable."
            )
        import uvicorn

        uvicorn.run(
            create_secured_http_app(),
            host=MCP_HTTP_HOST,
            port=MCP_HTTP_PORT,
        )
    else:
        mcp.run(transport="stdio")


if __name__ == "__main__":
    main()
