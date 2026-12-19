"""
FIREBASE AUTH: Custom authentication backend for DRF.
- Verifies Firebase ID Tokens from the mobile app.
- Maps Firebase UID to Django User model.
- Maps pre-provisioned staff without changing privileges.
- Connected to: accounts.models.Profile, settings.REST_FRAMEWORK.
"""

from django.conf import settings
from django.contrib.auth.models import User
from drf_spectacular.extensions import OpenApiAuthenticationExtension
from firebase_admin import auth
from firebase_admin.exceptions import FirebaseError
from requests.exceptions import RequestException
from rest_framework import authentication, exceptions

from .models import Profile


class FirebaseAuthenticationScheme(OpenApiAuthenticationExtension):
    target_class = "accounts.authentication.FirebaseAuthentication"
    name = "FirebaseAuth"

    def get_security_definition(self, auto_schema):
        return {
            "type": "http",
            "scheme": "bearer",
            "bearerFormat": "JWT",
            "description": "Firebase Authentication ID Token (Bearer <token>)",
        }


class FirebaseAuthentication(authentication.BaseAuthentication):
    def authenticate(self, request):
        auth_header = request.META.get("HTTP_AUTHORIZATION")
        if not auth_header:
            # Unauthenticated guest request - proceed as Anonymous User silently
            return None

        parts = auth_header.split()
        if len(parts) != 2 or parts[0].lower() != "bearer":
            raise exceptions.AuthenticationFailed("Invalid authorization header.")
        try:
            claims = auth.verify_id_token(
                parts[1], check_revoked=True, clock_skew_seconds=10
            )
        except (ValueError, FirebaseError, RequestException) as exc:
            raise exceptions.AuthenticationFailed(
                "Invalid or expired session."
            ) from exc

        uid = claims.get("uid")
        if not isinstance(uid, str) or not uid.strip() or len(uid) > 128:
            raise exceptions.AuthenticationFailed("Invalid identity.")
        verified = claims.get("email_verified") is True
        email = (claims.get("email") or "").strip().lower() if verified else ""
        user, created = User.objects.get_or_create(
            username=uid, defaults={"email": email}
        )
        if not user.is_active or user.username != uid:
            raise exceptions.AuthenticationFailed("Account unavailable.")
        if user.is_staff or user.is_superuser:
            if not (
                user.is_staff
                and uid in settings.FIREBASE_ADMIN_UIDS
                and email
                and email == user.email.strip().lower()
            ):
                raise exceptions.AuthenticationFailed("Staff identity not authorized.")
        elif not created and email and user.email != email:
            user.email = email
            user.save(update_fields=["email"])

        profile, _ = Profile.objects.get_or_create(user=user)
        name = claims.get("name")
        if not profile.full_name and isinstance(name, str) and name:
            profile.full_name = name[:255]
            profile.save(update_fields=["full_name"])
        return user, None

    def authenticate_header(self, request):
        return "Bearer"
