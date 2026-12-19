"""Per-account quotas. Reserve before inference, release on failed responses."""
import json
from datetime import timedelta
from functools import wraps

from django.utils import timezone
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.response import Response

from accounts.models import Profile

LIMITS = {"chat": (10, 100), "sop": (2, 20), "cv": (2, 15), "eligibility": (3, 50)}
POINTS = 1000
REWARD_DAYS = 7


def usage(profile):
    state = json.loads(profile.ai_meter or "{}")
    today = timezone.localdate().isoformat()
    pro = profile.is_currently_pro
    enhanced = pro or bool(profile.ai_reward_until and profile.ai_reward_until > timezone.now())
    result = {}
    for feature, limits in LIMITS.items():
        period = today if feature == "chat" else today[:7]
        row = state.get(feature, {})
        result[feature] = {
            "period": period,
            "used": row.get("used", 0) if row.get("period") == period else 0,
            "limit": None if pro and not profile.pro_expiry else limits[int(enhanced)],
        }
    return result


def redeem(pk):
    for _ in range(10):
        profile = Profile.objects.get(pk=pk)
        now = timezone.now()
        if profile.is_currently_pro and not profile.pro_expiry:
            raise ValidationError({"error": "Lifetime access already includes unlimited usage."})
        if profile.scholar_points < POINTS:
            raise ValidationError({"error": "You need 1,000 ScholarPoints."})
        start = max(now, profile.ai_reward_until or now,
                    profile.pro_expiry if profile.is_currently_pro else now)
        expiry = start + timedelta(days=REWARD_DAYS)
        if Profile.objects.filter(pk=pk, scholar_points=profile.scholar_points,
                                  ai_reward_until=profile.ai_reward_until).update(
                scholar_points=profile.scholar_points - POINTS, ai_reward_until=expiry):
            return expiry
    raise APIException("Balance changed. Please retry.")


def change(pk, feature, refund=None):
    # Compare-and-swap avoids holding a database lock during model calls.
    for _ in range(10):
        profile = Profile.objects.get(pk=pk)
        state = usage(profile)
        row = state[feature]
        if refund:
            if row["period"] == refund:
                row["used"] = max(0, row["used"] - 1)
        elif row["limit"] is None or row["used"] < row["limit"]:
            row["used"] += 1
        else:
            return None, state
        if Profile.objects.filter(pk=pk, ai_meter=profile.ai_meter).update(
                ai_meter=json.dumps(state, sort_keys=True)):
            return row["period"], state
    raise APIException("Account busy. Please retry.")


def metered(feature):
    def decorate(handler):
        @wraps(handler)
        def post(view, request, *args, **kwargs):
            pk = request.user.get_profile().pk
            token, state = change(pk, feature)
            row = state[feature]
            if not token:
                period = "daily" if feature == "chat" else "monthly"
                return Response({"error": f"{feature.upper()} {period} limit reached. See your allowance on the Pro page.",
                                 "ai_quota": state}, status=429)
            try:
                response = handler(view, request, *args, **kwargs)
            except Exception:
                change(pk, feature, token)
                raise
            if any(isinstance(value, str) and value.startswith("ScholarAI system is currently experiencing")
                   for value in response.data.values()):
                response = Response({"error": "AI service unavailable. Please retry."}, status=503)
            if response.status_code >= 400:
                change(pk, feature, token)
            else:
                response.data.update(usage=row["used"], limit=row["limit"], ai_quota=state)
            return response
        return post
    return decorate
