"""
ScholarConnect AI — 100-Point IELTS-Based Scholarship Matchmaker Engine.

Scoring Distribution (Total = 100):
- IELTS: 20 pts
- Country: 25 pts
- Field / Major / Skills: 25 pts
- Academic Level: 15 pts
- NLP Similarity (TF-IDF + Cosine): 15 pts
"""
import re
from typing import Any, Dict, List, Optional, Tuple


COUNTRY_ALIASES = {
    'usa': ['usa', 'us', 'united states', 'america'],
    'uk': ['uk', 'united kingdom', 'britain', 'england'],
    'canada': ['canada', 'cad'],
    'germany': ['germany', 'ger', 'deutschland'],
    'australia': ['australia', 'aus'],
    'japan': ['japan'],
    'china': ['china'],
    'europe': ['europe', 'eu'],
}

LEVEL_ALIASES = {
    'bachelors': ['bachelors', 'undergraduate', 'undergrad', 'bsc', 'ba', 'b.sc', 'hsc'],
    'masters': ['masters', 'postgraduate', 'postgrad', 'msc', 'ma', 'm.sc'],
    'phd': ['phd', 'doctorate', 'doctoral'],
}


def validate_ielts_band(value: Any) -> Optional[float]:
    """
    Validate an IELTS band score on the 0.0 - 9.0 scale in 0.5 increments.
    Returns None for None or empty string.
    Raises ValueError for invalid values instead of silently correcting them.
    """
    if value is None:
        return None
    if isinstance(value, str):
        stripped = value.strip()
        if not stripped:
            return None
        value = stripped

    try:
        num = float(value)
    except (ValueError, TypeError) as exc:
        raise ValueError(f"Invalid IELTS score '{value}': must be a number between 0.0 and 9.0.") from exc

    if num < 0.0 or num > 9.0:
        raise ValueError(f"Invalid IELTS score {num}: must be between 0.0 and 9.0.")

    # Must be a valid 0.5 increment (e.g., 6.0, 6.5, 7.0)
    if round(num * 2) != num * 2:
        raise ValueError(f"Invalid IELTS score {num}: must be in 0.5 band increments.")

    return round(num, 1)


def safe_parse_ielts_band(value: Any) -> Optional[float]:
    """Safely parse a stored IELTS band; returns None if missing or malformed."""
    try:
        return validate_ielts_band(value)
    except ValueError:
        return None


def parse_scholarship_ielts_requirement(scholarship: Any) -> Dict[str, Any]:
    """
    Determine the scholarship's IELTS requirement state without assuming a 6.5 default.
    Returns:
      {
        'status': 'required' | 'not_required' | 'alternative_accepted' | 'waiver_available' | 'unknown',
        'min_ielts': Optional[float],
      }
    """
    min_ielts = safe_parse_ielts_band(getattr(scholarship, 'min_ielts', None))
    text = f"{getattr(scholarship, 'eligibility', '') or ''} {getattr(scholarship, 'description', '') or ''}".lower()

    if any(kw in text for kw in ['ielts not required', 'no ielts', 'without ielts', 'ielts is not required']):
        return {'status': 'not_required', 'min_ielts': None}

    if min_ielts is not None and min_ielts > 0:
        return {'status': 'required', 'min_ielts': min_ielts}

    match = re.search(r'ielts\s*(?:score|band|minimum|min|of|:|>=|>)?\s*(\d+(?:\.\d+)?)', text, re.IGNORECASE)
    if match:
        parsed = safe_parse_ielts_band(match.group(1))
        if parsed is not None and parsed > 0:
            return {'status': 'required', 'min_ielts': parsed}

    if any(kw in text for kw in ['ielts waiver', 'english proficiency waiver', 'english waiver']):
        return {'status': 'waiver_available', 'min_ielts': None}

    if any(kw in text for kw in ['toefl', 'pte', 'duolingo', 'moi', 'medium of instruction']):
        return {'status': 'alternative_accepted', 'min_ielts': None}

    return {'status': 'unknown', 'min_ielts': None}


def score_ielts(student_ielts: Optional[float], req_info: Dict[str, Any]) -> Tuple[float, str, bool]:
    """
    Compute IELTS points (0 - 20) and English proficiency status.
    Returns (points, english_status, is_applicable_for_normalization).
    """
    req_status = req_info['status']
    req_band = req_info['min_ielts']

    if req_status == 'not_required':
        return 0.0, 'not_required', False

    if req_status == 'required' and req_band is not None:
        if student_ielts is None:
            return 0.0, 'verification_pending', True
        diff = round(req_band - student_ielts, 2)
        if diff <= 0:
            return 20.0, 'meets_requirement', True
        if diff == 0.5:
            return 10.0, 'slightly_below', True
        if diff == 1.0:
            return 5.0, 'below_requirement', True
        return 0.0, 'ineligible_below_band', True

    if req_status in ('alternative_accepted', 'waiver_available'):
        if student_ielts is not None:
            return 15.0, req_status, True
        return 0.0, req_status, True

    # Unknown requirement
    return 0.0, 'verification_pending', True


def compute_tfidf_similarities(profile_text: str, scholarship_texts: List[str]) -> Optional[List[float]]:
    """Preserve classical TF-IDF + cosine similarity (up to 15 pts)."""
    try:
        from sklearn.feature_extraction.text import TfidfVectorizer
        from sklearn.metrics.pairwise import cosine_similarity
    except ImportError:
        return None

    if not profile_text.strip() or not scholarship_texts:
        return None

    try:
        vectorizer = TfidfVectorizer(stop_words='english')
        tfidf_matrix = vectorizer.fit_transform([profile_text] + scholarship_texts)
        sims = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:]).flatten()
        return [max(0.0, min(1.0, float(v))) for v in sims]
    except Exception:
        return None


def score_single_scholarship(
    scholarship: Any,
    student_ielts: Optional[float],
    user_cgpa: Optional[float],
    target_countries: List[str],
    pref_fields: List[str],
    skills: List[str],
    user_level: str,
    nlp_sim: float = 0.0,
) -> Dict[str, Any]:
    """Score a single scholarship and separate Match Score from Mandatory Eligibility."""
    s_country = (getattr(scholarship, 'country', '') or '').lower()
    s_field = (getattr(scholarship, 'field', '') or '').lower()
    s_level = (getattr(scholarship, 'level', '') or '').lower()
    s_title = (getattr(scholarship, 'title', '') or '').lower()
    s_desc = (getattr(scholarship, 'description', '') or '').lower()
    s_elig = (getattr(scholarship, 'eligibility', '') or '').lower()

    # 1. IELTS Scoring (0 - 20 pts)
    req_info = parse_scholarship_ielts_requirement(scholarship)
    ielts_pts, english_status, ielts_applicable = score_ielts(student_ielts, req_info)

    # 2. Country Scoring (0 - 25 pts) with exact token/alias matching (prevents 'us' matching 'australia')
    if any(c in s_country for c in ['worldwide', 'global', 'international', 'any', 'all', 'open']):
        country_pts = 25.0
    elif target_countries:
        s_country_tokens = set(re.findall(r'[a-z]+', s_country))
        c_match = False
        for tc in target_countries:
            tc_tokens = set(re.findall(r'[a-z]+', tc))
            if tc == s_country or (tc_tokens and tc_tokens == s_country_tokens):
                c_match = True
                break
            for aliases in COUNTRY_ALIASES.values():
                alias_set = set(aliases)
                if (tc in alias_set or bool(tc_tokens & alias_set)) and (s_country in alias_set or bool(s_country_tokens & alias_set)):
                    c_match = True
                    break
            if c_match:
                break
        country_pts = 25.0 if c_match else 8.0
    else:
        country_pts = 15.0

    # 3. Field / Major & Skills Scoring (0 - 25 pts)
    if any(f in s_field for f in ['general', 'any', 'all', 'open', 'multidisciplinary', 'stem']):
        field_pts = 22.0
    elif pref_fields or skills:
        f_match = any(
            pf in s_field or s_field in pf or pf in s_title or pf in s_desc or pf in s_elig
            for pf in pref_fields
        )
        if not f_match and skills:
            f_match = any(
                sk in s_field or sk in s_title or sk in s_desc or sk in s_elig
                for sk in skills
            )
        field_pts = 25.0 if f_match else 10.0
    else:
        field_pts = 15.0

    # 4. Academic Level Scoring (0 - 15 pts)
    if any(l in s_level for l in ['all', 'any', 'open']):
        level_pts = 15.0
    elif user_level:
        level_matched = user_level in s_level or s_level in user_level
        if not level_matched:
            for aliases in LEVEL_ALIASES.values():
                if any(a in user_level for a in aliases) and any(a in s_level for a in aliases):
                    level_matched = True
                    break
        level_pts = 15.0 if level_matched else 6.0
    else:
        level_pts = 10.0

    # 5. NLP Cosine Similarity (0 - 15 pts)
    nlp_pts = round(max(0.0, min(1.0, float(nlp_sim))) * 15.0, 2)

    # Final Score Calculation (0 - 100, no artificial floor of 15)
    if ielts_applicable:
        raw_total = ielts_pts + country_pts + field_pts + level_pts + nlp_pts
        final_score = round(max(0.0, min(100.0, raw_total)), 1)
    else:
        # IELTS explicitly not required -> normalize remaining 80 points to 100
        applicable_raw = country_pts + field_pts + level_pts + nlp_pts
        final_score = round(max(0.0, min(100.0, (applicable_raw / 80.0) * 100.0)), 1)

    # Separate Mandatory Eligibility from Match Score
    failed_requirements: List[str] = []
    missing_requirements: List[str] = []

    # Check mandatory CGPA
    s_min_cgpa = None
    raw_min_cgpa = getattr(scholarship, 'min_cgpa', None)
    if raw_min_cgpa is not None:
        try:
            s_min_cgpa = float(raw_min_cgpa)
        except (ValueError, TypeError):
            s_min_cgpa = None

    if s_min_cgpa is not None and s_min_cgpa > 0:
        if user_cgpa is None:
            missing_requirements.append(f"CGPA required (min {s_min_cgpa:.2f})")
        elif user_cgpa < s_min_cgpa:
            failed_requirements.append(f"CGPA {user_cgpa:.2f} below minimum {s_min_cgpa:.2f}")

    # Check mandatory IELTS
    if req_info['status'] == 'required' and req_info['min_ielts'] is not None:
        if student_ielts is None:
            missing_requirements.append(f"IELTS required (min {req_info['min_ielts']:.1f})")
        elif student_ielts < req_info['min_ielts']:
            failed_requirements.append(f"IELTS {student_ielts:.1f} below minimum {req_info['min_ielts']:.1f}")
    elif req_info['status'] == 'unknown':
        missing_requirements.append("English proficiency requirement unverified")

    if failed_requirements:
        eligibility_status = 'ineligible'
        is_eligible = False
    elif missing_requirements:
        eligibility_status = 'verification_pending'
        is_eligible = False
    else:
        eligibility_status = 'eligible'
        is_eligible = True

    return {
        'match_score': final_score,
        'is_eligible': is_eligible,
        'eligibility_status': eligibility_status,
        'english_proficiency_status': english_status,
        'required_ielts': req_info['min_ielts'],
        'failed_requirements': failed_requirements,
        'missing_requirements': missing_requirements,
        'score_breakdown': {
            'ielts': round(ielts_pts, 1),
            'country': round(country_pts, 1),
            'field': round(field_pts, 1),
            'level': round(level_pts, 1),
            'nlp': round(nlp_pts, 1),
        },
    }
