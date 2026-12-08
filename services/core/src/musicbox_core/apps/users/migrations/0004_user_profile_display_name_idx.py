from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("users", "0003_deleted_user")]

    operations = [
        migrations.AddIndex(
            model_name="userprofile",
            index=models.Index(fields=["display_name"], name="user_profile_display_name_idx"),
        ),
    ]
