from rest_framework import serializers
from .models import Payment

class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = '__all__'
        read_only_fields = ('user', 'status', 'transaction_id')

class BKashExecuteSerializer(serializers.Serializer):
    paymentID = serializers.CharField(required=True, help_text="bKash Transaction ID (e.g. BK-1A2B3C4D)")
    otp = serializers.CharField(required=False, allow_blank=True, default="", help_text="bKash OTP")
    pin = serializers.CharField(required=False, allow_blank=True, default="", help_text="bKash PIN")

class CheckoutSerializer(serializers.Serializer):
    payment_method = serializers.ChoiceField(
        choices=['bKash', 'Nagad', 'DirectCard', 'BanglaQR', 'SSLCommerz'],
        default='bKash',
        help_text="Payment method"
    )

