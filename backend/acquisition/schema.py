"""Source policy and canonical, reviewable award data."""

import hashlib
import re
import unicodedata
from datetime import UTC, date, datetime
from typing import Literal
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from dateutil.parser import parse
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


def now():
    return datetime.now(UTC)


def digest(data):
    return hashlib.sha256(
        data if isinstance(data, bytes) else data.encode()
    ).hexdigest()


def clean(x):
    if not isinstance(x, str):
        return x
    x = " ".join(unicodedata.normalize("NFC", x).replace("\u200b", "").split())
    return (
        None
        if x.casefold() in {"", "-", "null", "unknown", "not specified", "উল্লেখ নেই"}
        else x
    )


def canonical(url):
    if (
        not isinstance(url, str)
        or re.search(r"[\s\\\x00-\x1f]", url)
        or len(url) > 2000
    ):
        raise ValueError("Invalid URL")
    u = urlsplit(url)
    if (
        u.scheme != "https"
        or u.port not in (None, 443)
        or not u.hostname
        or u.username is not None
    ):
        raise ValueError("Public HTTPS required")
    h = u.hostname.encode("idna").decode().lower()
    if not re.fullmatch(r"[a-z0-9.-]+\.[a-z]{2,63}", h) or h.endswith(
        (".local", ".internal", ".localhost")
    ):
        raise ValueError("Invalid host")
    q = [
        (k, v)
        for k, v in parse_qsl(u.query, keep_blank_values=True)
        if not k.lower().startswith(("utm_", "fbclid", "gclid"))
    ]
    if any(
        re.search(r"token|password|secret|api_key|signature", k, re.IGNORECASE)
        for k, v in q
    ):
        raise ValueError("Credential URL")
    return urlunsplit(("https", h, u.path or "/", urlencode(q), ""))


class Source(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=100)
    url: str
    method: Literal["beautifulsoup", "scrapy", "playwright", "llm", "document"]
    terms_approved: Literal[True]
    verified: bool = False
    enabled: bool = True
    scheduled: bool = False
    preferred: Literal["groq", "gemini", "openrouter"] = "groq"
    listing: str | None = None
    next_page: str | None = None
    load_more: str | None = None
    selectors: dict[str, str] = Field(
        default_factory=lambda: {"title": "h1", "description": "main p"}
    )
    pages: int = Field(2, ge=1, le=8)
    limit: int = Field(10, ge=1, le=50)
    delay: float = Field(1, ge=0.5, le=60)
    timeout: int = Field(12, ge=2, le=30)
    _url = field_validator("url")(canonical)

    @model_validator(mode="after")
    def check(self):
        import soupsieve

        if not self.selectors.keys() <= set(FIELDS):
            raise ValueError("Unknown field selector")
        for css in [
            self.listing,
            self.next_page,
            self.load_more,
            *self.selectors.values(),
        ]:
            if css:
                if len(css) > 180:
                    raise ValueError("Selector too long")
                soupsieve.compile(css)
        return self


aliases = {
    "country": {
        "usa": "United States",
        "u.s.a.": "United States",
        "us": "United States",
        "যুক্তরাষ্ট্র": "United States",
        "uk": "United Kingdom",
        "যুক্তরাজ্য": "United Kingdom",
        "বাংলাদেশ": "Bangladesh",
        "জার্মানি": "Germany",
    },
    "level": {
        "msc": "Masters",
        "master": "Masters",
        "master's": "Masters",
        "মাস্টার্স": "Masters",
        "bsc": "Bachelors",
        "স্নাতক": "Bachelors",
        "পিএইচডি": "PhD",
        "ph.d.": "PhD",
    },
    "field": {
        "cse": "Computer Science and Engineering",
        "cs": "Computer Science",
        "কম্পিউটার বিজ্ঞান": "Computer Science",
    },
    "funding": {
        "full": "Fully Funded",
        "fully funded": "Fully Funded",
        "পূর্ণ বৃত্তি": "Fully Funded",
        "partial": "Partially Funded",
    },
}
months = [
    "জানুয়ারি",
    "ফেব্রুয়ারি",
    "মার্চ",
    "এপ্রিল",
    "মে",
    "জুন",
    "জুলাই",
    "আগস্ট",
    "সেপ্টেম্বর",
    "অক্টোবর",
    "নভেম্বর",
    "ডিসেম্বর",
]


def digits(x):
    return str(x).translate(str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789"))


def day(x):
    if isinstance(x, datetime):
        return x.date()
    if not isinstance(x, str):
        return x
    x = digits(x)
    for i, m in enumerate(months, 1):
        x = x.replace(unicodedata.normalize("NFC", m), date(2000, i, 1).strftime("%B"))
    if re.fullmatch(r"\d{4}[-/]\d{1,2}[-/]\d{1,2}", x):
        return parse(x, yearfirst=True).date()
    if (
        not re.search(r"\b\d{4}\b", x)
        or not re.search("[A-Za-z]", x)
        or not re.search(r"\b\d{1,2}\b", x)
    ):
        raise ValueError("Ambiguous date")
    return parse(x).date()


State = Literal["confirmed", "not_applicable", "not_specified", "unverified"]


class Award(BaseModel):
    model_config = ConfigDict(extra="forbid", str_max_length=12000, allow_inf_nan=False)
    title: str = Field(min_length=2, max_length=255)
    description: str | None = None
    provider: str | None = Field(None, max_length=255)
    country: str | None = Field(None, max_length=100)
    level: str | None = Field(None, max_length=100)
    field: str | None = Field(None, max_length=255)
    funding: str | None = Field(None, max_length=255)
    tuition: str | None = None
    living: str | None = None
    travel: str | None = None
    cgpa: float | None = Field(None, ge=0, le=100)
    scale: float | None = Field(None, gt=0, le=100)
    ielts: float | None = Field(None, ge=0, le=9, multiple_of=0.5)
    alternative_language: str | None = None
    nationality: str | None = None
    opens: date | None = None
    deadline: date | None = None
    application_url: str | None = None
    source_url: str
    method: Literal["beautifulsoup", "scrapy", "playwright", "llm", "document"]
    extracted_at: datetime = Field(default_factory=now)
    verified_at: datetime | None = None
    content_hash: str = Field(pattern="^[a-f0-9]{64}$")
    evidence: dict[str, str]
    reference: str | None = None
    requirements: dict[str, State] = Field(default_factory=dict)
    confidence: float | None = Field(None, ge=0, le=1)
    warnings: list[str] = Field(default_factory=list)
    completeness: float = 0
    quality: Literal["review", "expired", "verified"] = "review"

    @model_validator(mode="before")
    @classmethod
    def normalize(cls, data):
        d = {k: clean(v) for k, v in data.items()}
        for k, m in aliases.items():
            if d.get(k):
                d[k] = m.get(str(d[k]).casefold(), d[k])
        if d.get("provider"):
            d["provider"] = re.sub(
                r"^Univ\.\s+", "University ", d["provider"], flags=re.IGNORECASE
            )
        for k in ["cgpa", "ielts", "scale"]:
            if d.get(k) is None:
                continue
            v = digits(d[k])
            if k != "scale" and v.casefold() in {
                "not required",
                "not applicable",
                "প্রয়োজন নেই",
                "প্রয়োজন নেই",
                "নেই",
            }:
                d[k] = None
                d.setdefault("requirements", {})[k] = "not_applicable"
                continue
            if k == "cgpa" and "/" in v:
                v, scale = v.split("/", 1)
                if d.get("scale") and float(scale) != float(d["scale"]):
                    raise ValueError("Conflicting scales")
                d["scale"] = float(scale)
            d[k] = float(
                re.sub(r"^(?:IELTS|CGPA)\s*[:≥]?\s*", "", v, flags=re.IGNORECASE)
            )
        return d

    @field_validator("opens", "deadline", mode="before")
    @classmethod
    def dates(cls, v):
        return day(v)

    @field_validator("application_url", "source_url")
    @classmethod
    def urls(cls, v):
        return canonical(v) if v else v

    @model_validator(mode="after")
    def check(self):
        if self.opens and self.deadline and self.opens > self.deadline:
            raise ValueError("Inverted dates")
        if self.scale and self.cgpa is not None and self.cgpa > self.scale:
            raise ValueError("CGPA outside scale")
        for key in ("ielts", "cgpa", "alternative_language", "nationality"):
            value = getattr(self, key)
            self.requirements.setdefault(
                key, "not_specified" if value is None else "unverified"
            )
            if self.requirements[key] == "not_applicable" and value is not None:
                raise ValueError("Conflicting requirement")
        self.completeness = round(
            sum(getattr(self, k) is not None for k in FIELDS) / len(FIELDS), 3
        )
        if self.deadline and self.deadline < now().date():
            self.quality = "expired"
        return self


FIELDS = list(Award.model_fields)[: list(Award.model_fields).index("source_url")]


def row(award):
    """Flat scalar row for a future Arrow writer."""
    import json

    return {
        k: json.dumps(v, ensure_ascii=False, sort_keys=True)
        if isinstance(v, (dict, list))
        else v
        for k, v in award.model_dump(mode="json").items()
    }
