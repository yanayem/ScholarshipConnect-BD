from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('accounts', '0005_emailotp')]
    operations = [
        migrations.AddField('profile', 'ai_meter', models.TextField(null=True, editable=False))
    ]
