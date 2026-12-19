from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth.models import User
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIRequestFactory, force_authenticate

from accounts.views import UpgradeToProView
from payments.views import PaymentSuccessView, CheckoutView
from payments.models import Payment
from .policy import change, usage
from .views import AIReviewCVView


class PolicyTests(TestCase):
    def setUp(self):
        self.user = User.objects.create(username="policy")
        self.profile = self.user.get_profile()

    def post(self, view, data):
        request = APIRequestFactory().post("/", data, format="json")
        force_authenticate(request, user=self.user)
        return view.as_view()(request)

    def test_quota_refund(self):
        p = self.profile
        self.assertEqual(self.post(AIReviewCVView, {}).status_code, 400)
        for _ in range(2):
            self.assertTrue(change(p.pk, "cv")[0])
        self.assertEqual(self.post(AIReviewCVView, {}).status_code, 429)
        self.assertTrue(change(p.pk, "chat")[0])

    @patch("scholarships.views.send_notification")
    def test_moderation_and_redemption(self, notify):
        from scholarships.views import ScholarshipViewSet
        from scholarships.models import Scholarship
        from scholarships.serializers import ScholarshipSerializer
        staff = User.objects.create(username="staff-" + self.user.username, is_staff=True)
        view = ScholarshipViewSet.as_view({"post": "approve"}, throttle_classes=[])

        def submit(n, suffix=""):
            return Scholarship.objects.create(
                submitted_by=self.user, title=f"Grant {n}", provider=self.user.username,
                official_link=f"https://example.org/{self.user.username}/{n}{suffix}")

        def review(item, action, note="", reviewer=staff):
            request = APIRequestFactory().post("/", {"action": action, "note": note}, format="json")
            force_authenticate(request, user=reviewer)
            return view(request, pk=item.pk)

        first = submit(0)
        self.assertTrue(ScholarshipSerializer().fields["status"].read_only)
        self.assertEqual(review(first, "approve", reviewer=self.user).status_code, 403)
        self.assertEqual(review(first, "approve").data["points_change"], 200)
        self.assertEqual(review(first, "approve").status_code, 409)
        duplicate = submit(0, "/?utm_source=test#details")
        self.assertEqual(review(duplicate, "approve").status_code, 400)
        self.assertEqual(review(duplicate, "reject").data["points_change"], 0)
        bad = submit(9)
        self.assertEqual(review(bad, "invalid").status_code, 400)
        self.assertEqual(review(bad, "invalid", "Fabricated provider").data["points_change"], -300)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.scholar_points, -100)
        self.profile.scholar_points = 0
        self.profile.save(update_fields=["scholar_points"])
        for n in range(1, 6):
            self.assertEqual(review(submit(n), "approve").status_code, 200)
        from .views import AICheckEligibilityView
        data = {"scholarship_id": first.pk}
        for _ in range(3):
            self.assertEqual(self.post(AICheckEligibilityView, data).status_code, 200)
        self.assertEqual(self.post(AICheckEligibilityView, data).status_code, 429)
        res = self.post(UpgradeToProView, {})
        unlocked = self.post(AICheckEligibilityView, data)
        self.assertEqual(unlocked.status_code, 200)
        self.assertIn(first.official_link, unlocked.data["analysis"])
        self.assertEqual(unlocked.data["limit"], 50)
        self.assertEqual(res.data["remaining_points"], 0)
        self.assertFalse(res.data["is_pro"])
        self.assertEqual(res.data["profile"]["ai_quota"]["cv"]["limit"], 15)
        self.assertEqual(self.post(UpgradeToProView, {}).status_code, 400)
        self.profile.refresh_from_db()
        self.assertAlmostEqual((self.profile.ai_reward_until-timezone.now()).total_seconds(), 604800, delta=5)
        self.profile.ai_reward_until = timezone.now() - timedelta(seconds=1)
        self.assertEqual(usage(self.profile)["cv"]["limit"], 2)

    def test_period_and_lifetime(self):
        p = self.profile
        change(p.pk, "sop")
        change(p.pk, "chat")
        p.refresh_from_db()
        with patch("ai_assistant.policy.timezone.localdate", return_value=timezone.localdate()+timedelta(days=32)):
            self.assertEqual(usage(p)["sop"]["used"], 0)
            self.assertEqual(usage(p)["chat"]["used"], 0)
        p.upgrade_to_pro()
        p.upgrade_to_pro(90)
        self.assertIsNone(usage(p)["cv"]["limit"])
        p.pro_expiry = timezone.now() - timedelta(days=1)
        self.assertEqual(usage(p)["cv"]["limit"], 2)

    @override_settings(DEBUG=True, ALLOW_MOCK_PAYMENTS=True, SSLCOMMERZ_STORE_ID="")
    @patch("payments.views.send_notification")
    def test_checkout_and_replay(self, notify):
        self.post(CheckoutView, {"payment_method": "SSLCommerz"})
        payment = Payment.objects.get(user=self.user)
        self.assertEqual(payment.amount, 599)
        data = {"tran_id": payment.transaction_id, "val_id": "test"}
        self.assertEqual(self.post(PaymentSuccessView, data).status_code, 200)
        self.profile.refresh_from_db()
        expiry = self.profile.pro_expiry
        self.assertAlmostEqual((expiry-timezone.now()).total_seconds(), 90*86400, delta=5)
        self.assertEqual(usage(self.profile)["sop"]["limit"], 20)
        self.post(PaymentSuccessView, data)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.pro_expiry, expiry)
        notify.assert_called_once()
        payment.refresh_from_db()
        self.assertEqual(payment.status, "SIMULATED")
