from unittest.mock import patch

from django.contrib.auth.models import User
from django.test import SimpleTestCase, override_settings
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.test import APIRequestFactory

from applications.views import (
    ScholarshipApplicationListCreateView,
    ScholarshipApplicationUpdateView,
)

from .authentication import FirebaseAuthentication
from .models import Profile
from .serializers import ProfileSerializer, UserSerializer


@override_settings(FIREBASE_ADMIN_UIDS={"staff-uid"})
class SecurityTests(SimpleTestCase):
    def setUp(self):
        self.user = User(
            pk=1, username="staff-uid", email="staff@example.org", is_staff=True
        )
        self.profile = Profile(user=self.user, full_name="Test", scholar_points=300)
        self.request = APIRequestFactory().get("/", HTTP_AUTHORIZATION="Bearer example")
        self.claims = {
            "uid": "staff-uid",
            "email": "staff@example.org",
            "email_verified": True,
        }

    def authenticate(self):
        with (
            patch(
                "accounts.authentication.auth.verify_id_token", return_value=self.claims
            ) as verify,
            patch.object(
                User.objects, "get_or_create", return_value=(self.user, False)
            ),
            patch.object(
                Profile.objects, "get_or_create", return_value=(self.profile, False)
            ),
        ):
            result = FirebaseAuthentication().authenticate(self.request)
            verify.assert_called_once_with(
                "example", check_revoked=True, clock_skew_seconds=10
            )
            return result[0]

    def test_staff(self):
        self.assertTrue(self.authenticate().is_staff)
        self.assertFalse(self.user.is_superuser)

    def test_staff_must_be_verified(self):
        self.claims["email_verified"] = False
        with self.assertRaises(AuthenticationFailed):
            self.authenticate()
        self.claims.update(email_verified=True, email="other@example.org")
        with self.assertRaises(AuthenticationFailed):
            self.authenticate()

    @override_settings(FIREBASE_ADMIN_UIDS=set())
    def test_removed_staff(self):
        with self.assertRaises(AuthenticationFailed):
            self.authenticate()

    def test_inactive(self):
        self.user.is_active = False
        with self.assertRaises(AuthenticationFailed):
            self.authenticate()

    @override_settings(ADMIN_EMAILS="staff@example.org")
    def test_no_promotion(self):
        self.user.is_staff = False
        self.assertFalse(self.authenticate().is_staff)

    def test_rejected_token(self):
        with (
            patch(
                "accounts.authentication.auth.verify_id_token",
                side_effect=ValueError("private detail"),
            ),
            self.assertRaises(AuthenticationFailed) as ctx,
        ):
            FirebaseAuthentication().authenticate(self.request)
        self.assertNotIn("private detail", str(ctx.exception))

    def test_profile_protection(self):
        for active in [True, False]:
            self.profile.is_pro = active
            data = {
                "is_pro": not active,
                "scholar_points": 999,
                "is_staff": True,
                "username": "changed",
                "email": "changed@example.org",
                "full_name": "New name",
                "pro_expiry": None,
            }
            s = ProfileSerializer(self.profile, data=data, partial=True)
            self.assertTrue(s.is_valid(), s.errors)
            with patch.object(self.profile, "save") as save:
                s.save()
                save.assert_called_once_with(update_fields={"updated_at", "full_name"})
            self.assertEqual(self.profile.is_pro, active)
            self.assertEqual(self.profile.scholar_points, 300)
            self.assertEqual(self.user.username, "staff-uid")
            self.assertEqual(self.user.email, "staff@example.org")

    def test_directory_privacy(self):
        self.request.user = User(pk=2)
        row = UserSerializer(self.user, context={"request": self.request}).data
        self.assertNotIn("email", row)
        self.assertNotIn("phone_number", row["profile"])

    @override_settings(ADMIN_EMAILS="staff@example.org")
    def test_student_application_scope(self):
        self.user.is_staff = False
        self.request.user = self.user
        self.request.query_params = {"admin": "true"}
        view = ScholarshipApplicationListCreateView()
        view.request = self.request
        with patch("applications.views.ScholarshipApplication.objects.filter") as query:
            view.get_queryset()
            query.assert_called_once_with(user=self.user)
        self.assertEqual(
            ScholarshipApplicationUpdateView().patch(self.request, 1).status_code, 403
        )
