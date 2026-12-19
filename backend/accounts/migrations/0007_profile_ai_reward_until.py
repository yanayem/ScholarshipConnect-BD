from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('accounts', '0006_profile_ai_meter')]
    operations = [
        migrations.AddField("profile", "ai_reward_until", models.DateTimeField(null=True, editable=False)),
    ]
