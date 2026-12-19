from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('scholarships', '0008_auto_20261129_2102')]
    operations = [
        migrations.CreateModel(name="SubmissionDecision", fields=[
            ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
            ("submission", models.IntegerField(unique=True)),
            ("reviewer", models.IntegerField()),
            ("contributor", models.IntegerField(null=True)),
            ("source", models.CharField(max_length=512, unique=True)),
            ("identity", models.CharField(max_length=600, unique=True)),
            ("points", models.IntegerField()),
            ("reason", models.TextField(blank=True)),
            ("created_at", models.DateTimeField(auto_now_add=True)),
        ])
    ]
