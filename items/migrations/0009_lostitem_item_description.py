from django.db import migrations, models


class Migration(migrations.Migration):
    """Adds the user-facing Description. Existing items get an empty value
    (shown as "No description provided"); no existing data is changed."""

    dependencies = [
        ('items', '0008_archive_notices_countdown'),
    ]

    operations = [
        migrations.AddField(
            model_name='lostitem',
            name='item_description',
            field=models.CharField(blank=True, default='', max_length=500),
        ),
    ]
