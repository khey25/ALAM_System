from django.db import models
from django.conf import settings
from django.utils import timezone

class LostItem(models.Model):
    STATUS_CHOICES = (
        ('LOST_REPORTED', 'Lost (Reported Missing)'), 
        ('AVAILABLE_CSA', 'Available at CSA'),
        ('AVAILABLE_MAIN', 'Available at MAIN Security Office'),
        ('CLAIMED', 'Claimed by Owner'),
    )

    CATEGORY_CHOICES = (
        ('ELECTRONICS', 'Electronics'),
        ('ID_CARDS', 'ID & Wallets'),
        ('CLOTHING', 'Clothing & Accessories'),
        ('DOCUMENTS', 'Documents'),
        ('OTHER', 'Other'),
    )

    item_name = models.CharField(max_length=100)
    # Admin-only record line built by the forms ("Surrendered by: ... | Holding Office: ... | Date: ... | Time: ...").
    # The found date/time is read from it, so it is NOT the user-facing description.
    description = models.TextField(help_text="Color, brand, identifying marks, etc.")
    # What the item looks like, written by the student or admin. Shown to logged-in users
    # and used for matching reports with found items. Required on new items (see serializers).
    item_description = models.CharField(max_length=500, blank=True, default='')
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, default='OTHER')
    location_found = models.CharField(max_length=255, help_text="Where on the LPU campus was this found or lost?")
    
    date_logged = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='AVAILABLE_MAIN')
    
    surrendered_by_name = models.CharField(max_length=255, blank=True, null=True, help_text="Name of the person who turned this in")
    surrendered_by_id = models.CharField(max_length=50, blank=True, null=True, help_text="LPU ID Number (Leave blank if guest)")

    logged_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)

    # --- NEW: CLAIM RECEIPT FIELDS ---
    claimed_by_name = models.CharField(max_length=255, blank=True, null=True)
    claimed_by_email = models.EmailField(blank=True, null=True)
    claimed_date = models.DateField(blank=True, null=True)
    claimed_time = models.TimeField(blank=True, null=True)
    claimed_location = models.CharField(max_length=255, blank=True, null=True)

    # --- NEW: 30-DAY COUNTDOWN + ARCHIVE ---
    # The exact moment the item landed on its current page (Reports, Lost, or Found).
    # Set automatically by save(); the 30-day countdown is measured from this moment.
    page_entered_at = models.DateTimeField(blank=True, null=True)
    is_archived = models.BooleanField(default=False)
    archived_at = models.DateTimeField(blank=True, null=True)

    @property
    def is_from_report(self):
        """True when a student/staff account submitted this item (not an admin walk-in)."""
        return self.logged_by.role != 'ADMIN'

    def save(self, *args, **kwargs):
        # Restart the countdown whenever the item is created or moves to a different page.
        now = timezone.now()
        if self.pk is None or self.page_entered_at is None:
            self.page_entered_at = now
        else:
            previous = LostItem.objects.filter(pk=self.pk).values_list('status', flat=True).first()
            if previous is not None and previous != self.status:
                self.page_entered_at = now
        super().save(*args, **kwargs)

    def __str__(self):
        return f"[{self.get_status_display()}] {self.item_name}"

class SupportTicket(models.Model):
    subject = models.CharField(max_length=200)
    message = models.TextField(help_text="The user's inquiry or issue")
    submitted_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    date_submitted = models.DateTimeField(auto_now_add=True)
    is_resolved = models.BooleanField(default=False)

    def __str__(self):
        status = "RESOLVED" if self.is_resolved else "OPEN"
        return f"[{status}] {self.subject} - {self.submitted_by.email}"

class ActivityLog(models.Model):
    # user is empty for automatic actions done by the system itself (shown as "System").
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, blank=True)
    action_type = models.CharField(max_length=50) # e.g., 'ADDED_ITEM', 'DELETED_ITEM'
    description = models.TextField() # e.g., 'Deleted a Lost Item: Black Hydro Flask'
    timestamp = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        who = self.user.email if self.user else 'System'
        return f"[{self.action_type}] {who} - {self.timestamp.strftime('%Y-%m-%d %H:%M')}"


class Notice(models.Model):
    """A short message shown above the student's My Reports cards until they close it."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notices')
    notice_type = models.CharField(max_length=30)  # e.g. 'APPROVED', 'CLAIMED', 'ARCHIVED'
    message = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    is_dismissed = models.BooleanField(default=False)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"[{self.notice_type}] {self.user.email}"
