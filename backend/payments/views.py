import uuid
from django.db import transaction
import stripe
import requests
from rest_framework import views, status, permissions
from rest_framework.response import Response
from django.conf import settings
from django.shortcuts import redirect
from .models import Payment
from .serializers import PaymentSerializer, BKashExecuteSerializer, CheckoutSerializer
from drf_spectacular.utils import extend_schema, OpenApiResponse
from accounts.models import Profile
from notifications.utils import send_notification

# Configure Stripe
stripe.api_key = getattr(settings, 'STRIPE_SECRET_KEY', None) or ""

EXPECTED_PRO_AMOUNT = 599
EXPECTED_CURRENCY = "BDT"


def _allow_mock_payments() -> bool:
    """Mock payment execution is strictly restricted to explicit dev mode."""
    return bool(getattr(settings, 'DEBUG', False) and getattr(settings, 'ALLOW_MOCK_PAYMENTS', False))


def _activate_pro_subscription(user, payment_method: str, title: str, message: str) -> None:
    profile, _ = Profile.objects.get_or_create(user=user)
    profile.upgrade_to_pro(90)
    send_notification(
        user=user,
        title=title,
        message=message,
        send_email=True,
    )

class StripePaymentIntentView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary="Create Stripe Payment Intent",
        request=None,
        responses={200: OpenApiResponse(description="Payment intent created")}
    )
    def post(self, request):
        profile = request.user.get_profile()
        if profile.is_currently_pro and not profile.pro_expiry:
            return Response({"error": "Lifetime Pro is already active."}, status=400)
        try:
            stripe_key = getattr(settings, 'STRIPE_SECRET_KEY', '')
            if not stripe_key or 'placeholder' in stripe_key:
                if not _allow_mock_payments():
                    return Response(
                        {'error': 'Stripe payment gateway is not configured.'},
                        status=status.HTTP_503_SERVICE_UNAVAILABLE,
                    )
                # Mock Sandbox fallback for explicit dev testing only
                intent_id = f"pi_mock_{uuid.uuid4().hex[:16]}"
                client_secret = f"{intent_id}_secret_{uuid.uuid4().hex[:16]}"
                Payment.objects.create(
                    user=request.user,
                    transaction_id=intent_id,
                    amount=EXPECTED_PRO_AMOUNT,
                    status='PENDING',
                    payment_method='Stripe'
                )
                return Response({'clientSecret': client_secret})

            amount = EXPECTED_PRO_AMOUNT * 100
            intent = stripe.PaymentIntent.create(
                amount=amount,
                currency='bdt',
                automatic_payment_methods={
                    'enabled': True,
                },
            )
            
            # Create payment record
            Payment.objects.create(
                user=request.user,
                transaction_id=intent['id'],
                amount=EXPECTED_PRO_AMOUNT,
                status='PENDING',
                payment_method='Stripe'
            )

            return Response({
                'clientSecret': intent['client_secret']
            })
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

class BKashCreatePaymentView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary="Create bKash Payment (Mock)",
        request=None,
        responses={200: OpenApiResponse(description="Payment created")}
    )
    def post(self, request):
        profile = request.user.get_profile()
        if profile.is_currently_pro and not profile.pro_expiry:
            return Response({"error": "Lifetime Pro is already active."}, status=400)
        if not _allow_mock_payments():
            return Response({"error": "Sandbox disabled."}, status=403)
        # bKash Sandbox Mock logic
        # In production, you would call bKash APIs for Token and Payment Create
        transaction_id = f"BK-{str(uuid.uuid4())[:8].upper()}"
        
        Payment.objects.create(
            user=request.user,
            transaction_id=transaction_id,
            amount=EXPECTED_PRO_AMOUNT,
            status='PENDING',
            payment_method='bKash'
        )

        return Response({
            "status": "success",
            "paymentID": transaction_id,
            "message": "OTP sent to your bKash number (Mock)"
        })

class BKashExecutePaymentView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary="Execute bKash Payment (Mock Sandbox)",
        request=BKashExecuteSerializer,
        responses={
            200: OpenApiResponse(description="Payment executed successfully"),
            403: OpenApiResponse(description="Forbidden"),
            404: OpenApiResponse(description="Payment ID not found")
        }
    )
    @transaction.atomic
    def post(self, request):
        if not _allow_mock_payments():
            return Response(
                {"error": "Mock bKash execution is disabled outside development mode."},
                status=status.HTTP_403_FORBIDDEN,
            )

        payment_id = request.data.get('paymentID')
        if not payment_id:
            return Response({"error": "paymentID is required."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            payment = Payment.objects.get(transaction_id=payment_id)
        except Payment.DoesNotExist:
            return Response({"error": "Invalid Payment ID"}, status=status.HTTP_404_NOT_FOUND)

        if payment.user != request.user:
            return Response({"error": "You do not own this payment."}, status=status.HTTP_403_FORBIDDEN)

        if payment.status in ('COMPLETED', 'SIMULATED'):
            return Response({"message": "Payment already processed."}, status=status.HTTP_200_OK)

        if payment.amount != EXPECTED_PRO_AMOUNT or payment.currency != EXPECTED_CURRENCY or payment.payment_method != "bKash":
            return Response({"error": "Invalid payment amount."}, status=status.HTTP_400_BAD_REQUEST)

        if not Payment.objects.filter(pk=payment.pk, status="PENDING").update(status="SIMULATED"):
            return Response({"message": "Already processed"}, status=200)

        _activate_pro_subscription(
            payment.user,
            "bKash",
            "bKash sandbox activation",
            "Test pass activated for 90 days. No money was charged.",
        )
        return Response({"message": "bKash Payment Successful!"})

# Note: In production, use SSLCommerz Python SDK or their official API
class CheckoutView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary="Checkout payment session",
        request=CheckoutSerializer,
        responses={201: OpenApiResponse(description="Payment initiated")}
    )
    @transaction.atomic
    def post(self, request):
        profile = request.user.get_profile()
        if profile.is_currently_pro and not profile.pro_expiry:
            return Response({"error": "Lifetime Pro is already active."}, status=400)
        amount = EXPECTED_PRO_AMOUNT # Price for Pro
        transaction_id = str(uuid.uuid4())[:18]
        
        payment_method = request.data.get('payment_method', 'SSLCommerz')
        
        # Create a payment record
        is_simulated = payment_method in ['DirectCard', 'bKash', 'Nagad', 'BanglaQR']
        if is_simulated and not _allow_mock_payments():
            return Response(
                {"error": "Simulated payments are disabled outside development mode."},
                status=status.HTTP_403_FORBIDDEN,
            )

        status_val = 'SIMULATED' if is_simulated else 'PENDING'

        payment = Payment.objects.create(
            user=request.user,
            transaction_id=transaction_id,
            amount=amount,
            status=status_val,
            payment_method=payment_method
        )

        if is_simulated:
            _activate_pro_subscription(
                request.user,
                payment_method,
                f"{payment_method} sandbox activation",
                "Test pass activated for 90 days. No money was charged.",
            )
            return Response({
                "status": "success",
                "transaction_id": transaction_id,
                "message": f"{payment_method} Payment Simulated Successfully"
            }, status=status.HTTP_201_CREATED)

        # SSLCommerz Integration Logic (Simplified for demonstration)
        # In a real scenario, you would call SSLCommerz Init API here
        # settings.SSLCOMMERZ_STORE_ID, settings.SSLCOMMERZ_STORE_PASS
        
        # This URL should be the one provided by SSLCommerz Init API
        gateway_url = f"https://sandbox.sslcommerz.com/gwprocess/v4/api.php?store_id=test_store&tran_id={transaction_id}&total_amount={amount}&currency=BDT&success_url=http://10.0.2.2:8000/api/payments/success/&fail_url=http://10.0.2.2:8000/api/payments/fail/"

        return Response({
            "status": "success",
            "transaction_id": transaction_id,
            "checkout_url": gateway_url 
        }, status=status.HTTP_201_CREATED)

class PaymentSuccessView(views.APIView):
    permission_classes = [permissions.AllowAny]

    @extend_schema(
        summary="Payment Success Webhook",
        request=None,
        responses={200: OpenApiResponse(description="Payment success acknowledged")}
    )
    @transaction.atomic
    def post(self, request):
        # SSLCommerz sends data via POST to this success_url
        transaction_id = request.data.get('tran_id')
        val_id = request.data.get('val_id')
        if not transaction_id or not val_id:
            return Response({"error": "tran_id and val_id are required."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            payment = Payment.objects.get(transaction_id=transaction_id)
        except Payment.DoesNotExist:
            return Response({"error": "Invalid transaction"}, status=status.HTTP_404_NOT_FOUND)

        if payment.status in ('COMPLETED', 'SIMULATED'):
            return Response({"message": "Already processed"}, status=status.HTTP_200_OK)

        if payment.amount != EXPECTED_PRO_AMOUNT or payment.currency != EXPECTED_CURRENCY or payment.payment_method != "SSLCommerz":
            return Response({"error": "Invalid pass. Restart checkout."}, status=400)

        store_id = getattr(settings, 'SSLCOMMERZ_STORE_ID', '')
        store_pass = getattr(settings, 'SSLCOMMERZ_STORE_PASS', '')
        if not store_id or not store_pass:
            if not _allow_mock_payments():
                return Response(
                    {"error": "SSLCommerz credentials are not configured for server-side verification."},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
        else:
            base_url = (
                "https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php"
                if getattr(settings, 'SSLCOMMERZ_SANDBOX', True)
                else "https://securepay.sslcommerz.com/validator/api/validationserverAPI.php"
            )
            try:
                resp = requests.get(
                    base_url,
                    params={
                        "val_id": val_id,
                        "store_id": store_id,
                        "store_passwd": store_pass,
                        "format": "json",
                    },
                    timeout=10,
                )
                resp.raise_for_status()
                validation = resp.json()
            except Exception:
                return Response({"error": "Payment gateway verification failed."}, status=status.HTTP_502_BAD_GATEWAY)

            if validation.get("status") not in ("VALID", "VALIDATED"):
                return Response({"error": "Payment not valid."}, status=status.HTTP_400_BAD_REQUEST)
            if validation.get("tran_id") != transaction_id:
                return Response({"error": "Transaction ID mismatch."}, status=status.HTTP_400_BAD_REQUEST)
            if float(validation.get("amount", 0)) != EXPECTED_PRO_AMOUNT or validation.get("currency") != EXPECTED_CURRENCY:
                return Response({"error": "Amount or currency mismatch."}, status=status.HTTP_400_BAD_REQUEST)

        simulated = not (store_id and store_pass) or getattr(settings, "SSLCOMMERZ_SANDBOX", True)
        final_status = "SIMULATED" if simulated else "COMPLETED"
        if not Payment.objects.filter(pk=payment.pk, status="PENDING").update(status=final_status):
            return Response({"message": "Already processed"}, status=200)

        _activate_pro_subscription(
            payment.user,
            "SSLCommerz",
            "Sandbox activation" if simulated else "Payment Successful! 🌟",
            "Test pass activated. No money was charged." if simulated else "Your payment of 599 BDT via SSLCommerz was successful. Your 90-day Pro membership is now active.",
        )
        return Response({"message": "Payment Successful. You are now a PRO member."}, status=status.HTTP_200_OK)

class PaymentFailView(views.APIView):
    permission_classes = [permissions.AllowAny]

    @extend_schema(
        summary="Payment Fail Webhook",
        request=None,
        responses={400: OpenApiResponse(description="Payment fail acknowledged")}
    )
    def post(self, request):
        return Response({"message": "Payment Failed"}, status=status.HTTP_400_BAD_REQUEST)

class PaymentHistoryView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary="User Payment History",
        responses={200: PaymentSerializer(many=True)}
    )
    def get(self, request):
        payments = Payment.objects.filter(user=request.user).order_by('-created_at')
        serializer = PaymentSerializer(payments, many=True)
        return Response(serializer.data)
