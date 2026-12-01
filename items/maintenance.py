import logging
from datetime import timedelta

from django.core.cache import cache
from django.db import transaction
from django.utils import timezone

from .models import LostItem, ActivityLog, Notice

logger = logging.getLogger(__name__)

RETENTION_DAYS = 30
RUN_INTERVAL_SECONDS = 300  # 5 minutes
_LOCK_KEY = 'alam_maintenance_last_run'


def notify(user, notice_type, message):
    """Create a notice that appears on the user's My Reports page until they close it."""
    Notice.objects.create(user=user, notice_type=notice_type, message=message)


def run_maintenance(force=False):
    """Run the 30-day cleanup. Safe to call on every request: it is rate limited."""
    # cache.add only succeeds if the key is absent, so only one caller runs per interval.
    if not force and not cache.add(_LOCK_KEY, True, RUN_INTERVAL_SECONDS):
        return
    try:
        cutoff = timezone.now() - timedelta(days=RETENTION_DAYS)
        _delete_stale_pending_reports(cutoff)
        _archive_stale_items(cutoff)
    except Exception:  # never let cleanup break the page that triggered it
        logger.exception('ALAM maintenance run failed')


def _delete_stale_pending_reports(cutoff):
    stale = LostItem.objects.select_related('logged_by').filter(
        status='LOST_REPORTED', is_archived=False, page_entered_at__lte=cutoff,
    )
    for item in stale:
        with transaction.atomic():
            ActivityLog.objects.create(
                user=None,
                action_type='AUTO_DELETE_REPORT',
                description=(
                    f"Automatically deleted a pending report after {RETENTION_DAYS} days "
                    f"without admin action: '{item.item_name}' (submitted by {item.logged_by.email})."
                ),
            )
            if item.is_from_report:
                notify(
                    item.logged_by, 'AUTO_DELETED',
                    f"Your report for '{item.item_name}' was automatically deleted because it "
                    f"stayed pending for {RETENTION_DAYS} days. You can submit it again if you are "
                    f"still looking for it.",
                )
            item.delete()


def _archive_stale_items(cutoff):
    stale = LostItem.objects.select_related('logged_by').filter(
        is_archived=False, page_entered_at__lte=cutoff,
    ).exclude(status='LOST_REPORTED')
    now = timezone.now()
    for item in stale:
        with transaction.atomic():
            item.is_archived = True
            item.archived_at = now
            item.save(update_fields=['is_archived', 'archived_at'])
            ActivityLog.objects.create(
                user=None,
                action_type='AUTO_ARCHIVE',
                description=f"Automatically archived '{item.item_name}' after {RETENTION_DAYS} days on its page.",
            )
            if item.is_from_report:
                notify(
                    item.logged_by, 'ARCHIVED',
                    f"Your item '{item.item_name}' was moved to the archive after {RETENTION_DAYS} days. "
                    f"If it is still unclaimed, please visit the office that holds it.",
                )