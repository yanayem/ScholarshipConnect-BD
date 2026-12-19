from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('payments', '0002_alter_payment_amount')]
    operations = [
        migrations.AlterField('payment', 'status', models.CharField(
            max_length=20, default='PENDING',
            choices=[('PENDING', 'Pending'), ('COMPLETED', 'Completed'),
                     ('FAILED', 'Failed'), ('SIMULATED', 'Simulated')]))
    ]
