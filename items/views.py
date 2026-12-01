from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import BasePermission, IsAuthenticated, IsAuthenticatedOrReadOnly
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import LostItem, SupportTicket, ActivityLog, Notice
from .serializers import (
    LostItemSerializer, LostItemReportSerializer, SupportTicketSerializer, ActivityLogSerializer,
    SystemLogSerializer, MyReportSerializer, NoticeSerializer,
    DESCRIPTION_MAX_LENGTH, DESCRIPTION_REQUIRED_MESSAGE,
)
from .maintenance import run_maintenance, notify
from . import exports as export_files
from django.db import transaction
from django.db.models import Q
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_date


def _get_reason(request):
    """Deletion reason sent by the admin (JSON body, or ?reason= as a fallback)."""
    reason = request.data.get('reason') if hasattr(request.data, 'get') else None
    reason = reason or request.query_params.get('reason') or ''
    return str(reason).strip()

class IsAdminRole(BasePermission):
    """Strictly allows access only to authenticated ADMIN users."""
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == 'ADMIN'
        )


class LostItemList(generics.ListCreateAPIView):
    serializer_class = LostItemSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]

    def get_serializer_class(self):
        user = self.request.user
        is_admin = user.is_authenticated and user.role == 'ADMIN'
        if self.request.method == 'POST' and not is_admin:
            return LostItemReportSerializer
        return LostItemSerializer

    def get_queryset(self):
        run_maintenance()  # rate limited: does real work at most once every few minutes
        queryset = LostItem.objects.select_related('logged_by').order_by('-date_logged')
        is_admin = self.request.user.is_authenticated and self.request.user.role == 'ADMIN'

        archived_view = self.request.query_params.get('archived', None)
        if archived_view == 'true':
            if not is_admin:
                raise PermissionDenied("Only admins can view the archive.")
            return queryset.filter(is_archived=True).order_by('-archived_at')

        # Everything below this point never includes archived items.
        queryset = queryset.filter(is_archived=False)

        reports_view = self.request.query_params.get('reports', None)
        if reports_view == 'true':
            if not is_admin:
                raise PermissionDenied("Only admins can view submitted reports.")
            # The Reports page is a queue of PENDING reports only; once approved
            # (or claimed) an item lives on the Lost / Found page instead.
            return queryset.filter(status='LOST_REPORTED').exclude(logged_by__role='ADMIN')

        public_view = self.request.query_params.get('public', None)
        if public_view == 'true':
            return queryset.filter(status__in=['AVAILABLE_MAIN', 'AVAILABLE_CSA'])

        found_view = self.request.query_params.get('found', None)
        if found_view == 'true':
            return queryset.filter(status='CLAIMED')

        # Non-admins can never list private LOST_REPORTED records
        if not is_admin:
            queryset = queryset.filter(status__in=['AVAILABLE_MAIN', 'AVAILABLE_CSA', 'CLAIMED'])

        status_param = self.request.query_params.get('status', None)
        if status_param is not None:
            queryset = queryset.filter(status=status_param)

        return queryset

    def perform_create(self, serializer):
        if self.request.user.role == 'GUEST':
            raise PermissionDenied("Guests cannot submit item reports.")

        if self.request.user.role == 'ADMIN':
            item = serializer.save(logged_by=self.request.user)
            ActivityLog.objects.create(
                user=self.request.user,
                action_type='ADD_ITEM',
                description=f"Added an item to the system: '{item.item_name}'."
            )
        else:
            # Force non-admin submissions to private LOST_REPORTED status
            item = serializer.save(logged_by=self.request.user, status='LOST_REPORTED')
            ActivityLog.objects.create(
                user=self.request.user,
                action_type='SUBMIT_REPORT',
                description=f"Submitted a lost item report for: '{item.item_name}'."
            )


class LostItemDetail(generics.RetrieveUpdateDestroyAPIView):
    queryset = LostItem.objects.all()
    serializer_class = LostItemSerializer
    permission_classes = [IsAuthenticated, IsAdminRole]

    def perform_update(self, serializer):
        old_status = serializer.instance.status
        new_status = serializer.validated_data.get('status', old_status)

        if serializer.instance.is_archived:
            raise ValidationError("Archived items are view-only. Restore the item to the Lost page first.")
        # A pending report must be approved (Found at CSA / Main) before it can be claimed,
        # because a claim needs the claimer's details recorded through the claim form.
        if old_status == 'LOST_REPORTED' and new_status == 'CLAIMED':
            raise ValidationError("A pending report cannot be claimed directly. Approve it first, then process the claim from the Lost page.")

        old_item_description = serializer.instance.item_description
        item = serializer.save()
        description_changed = item.item_description != old_item_description

        if item.status == old_status:
            if description_changed:
                ActivityLog.objects.create(
                    user=self.request.user, action_type='EDIT_DESCRIPTION',
                    description=f"Edited the description of '{item.item_name}' from "
                                f"'{old_item_description or 'none'}' to '{item.item_description}'.",
                )
            return

        status_labels = dict(LostItem.STATUS_CHOICES)
        if item.status == 'CLAIMED':
            action_type = 'CLAIM_ITEM'
            claimer = item.claimed_by_name or 'unrecorded claimer'
            description = f"Processed a claim for '{item.item_name}' (claimed by {claimer})."
            if item.is_from_report:
                notify(item.logged_by, 'CLAIMED', f"Your item '{item.item_name}' has been claimed. Open the card to see the claim details.")
        elif old_status == 'LOST_REPORTED' and item.status in ('AVAILABLE_CSA', 'AVAILABLE_MAIN'):
            action_type = 'APPROVE_REPORT'
            description = f"Approved a lost item report: '{item.item_name}' ({status_labels[item.status]})."
            message = f"Your report for '{item.item_name}' was approved. The item is now available at: {status_labels[item.status]}."
            if description_changed:
                # The admin adjusted the student's description while approving.
                description += (
                    f" Updated the description from '{old_item_description or 'none'}' "
                    f"to '{item.item_description}'."
                )
                message += f" An admin updated the description to: '{item.item_description}'."
            if item.is_from_report:
                notify(item.logged_by, 'APPROVED', message)
        else:
            action_type = 'UPDATE_STATUS'
            description = (
                f"Changed the status of '{item.item_name}' from "
                f"'{status_labels.get(old_status, old_status)}' to '{status_labels.get(item.status, item.status)}'."
            )

        ActivityLog.objects.create(user=self.request.user, action_type=action_type, description=description)

    def perform_destroy(self, instance):
        # Items that started as a student's report need a typed reason, which the student sees.
        # Walk-in items (logged by an admin) have no account to notify, so no reason is needed.
        reason = _get_reason(self.request)
        if instance.is_from_report and not reason:
            raise ValidationError({'reason': 'A reason is required when deleting an item that came from a student report.'})

        if instance.status == 'LOST_REPORTED':
            action_type = 'DELETE_REPORT'
            description = f"Deleted a lost item report: '{instance.item_name}' (submitted by {instance.logged_by.email})."
            notice = f"Your report for '{instance.item_name}' was removed by an administrator. Reason: {reason}"
        else:
            action_type = 'DELETE_ITEM'
            description = f"Deleted item record: '{instance.item_name}'."
            notice = f"Your item '{instance.item_name}' was removed from the system by an administrator. Reason: {reason}"
        if reason:
            description += f" Reason: {reason}"

        with transaction.atomic():
            ActivityLog.objects.create(user=self.request.user, action_type=action_type, description=description)
            if instance.is_from_report:
                notify(instance.logged_by, 'REMOVED', notice)
            instance.delete()


class ReturnToReports(APIView):
    """Undo an approval: send a student's item back to the pending Reports queue."""
    permission_classes = [IsAuthenticated, IsAdminRole]

    def post(self, request, pk):
        with transaction.atomic():
            item = get_object_or_404(LostItem.objects.select_for_update().select_related('logged_by'), pk=pk)
            if not item.is_from_report:
                raise ValidationError("Only items that came from a student report can be returned to Reports.")
            if item.is_archived or item.status not in ('AVAILABLE_CSA', 'AVAILABLE_MAIN'):
                raise ValidationError("Only approved, unclaimed items can be returned to Reports.")

            item.status = 'LOST_REPORTED'  # save() restarts the 30-day countdown
            item.save()
            ActivityLog.objects.create(
                user=request.user, action_type='RETURN_REPORT',
                description=f"Returned an approved item to the Reports queue: '{item.item_name}'.",
            )
            notify(item.logged_by, 'RETURNED', f"Your report for '{item.item_name}' was returned for review. It is pending again.")
        return Response({"message": "Item returned to Reports."}, status=status.HTTP_200_OK)


class RestoreArchivedItem(APIView):
    """Move an unclaimed archived item back to its Lost page with a fresh 30 days."""
    permission_classes = [IsAuthenticated, IsAdminRole]

    def post(self, request, pk):
        with transaction.atomic():
            item = get_object_or_404(LostItem.objects.select_for_update().select_related('logged_by'), pk=pk)
            if not item.is_archived:
                raise ValidationError("This item is not archived.")
            if item.status == 'CLAIMED':
                raise ValidationError("Claimed items are final and cannot be restored.")

            item.is_archived = False
            item.archived_at = None
            item.page_entered_at = timezone.now()
            item.save()
            ActivityLog.objects.create(
                user=request.user, action_type='RESTORE_ITEM',
                description=f"Restored an archived item to the Lost page: '{item.item_name}'.",
            )
            if item.is_from_report:
                notify(item.logged_by, 'RESTORED', f"Your item '{item.item_name}' was restored and is available again.")
        return Response({"message": "Item restored."}, status=status.HTTP_200_OK)


class BulkDeleteLostItems(APIView):
    permission_classes = [IsAuthenticated, IsAdminRole]

    def post(self, request):
        item_ids = request.data.get('item_ids', [])
        if not item_ids:
            return Response({"error": "No items provided"}, status=status.HTTP_400_BAD_REQUEST)

        items_to_delete = list(LostItem.objects.select_related('logged_by').filter(id__in=item_ids))
        deleted_count = len(items_to_delete)
        report_items = [i for i in items_to_delete if i.is_from_report]

        # One reason covers the whole selection, required only if it includes report-based items.
        reason = _get_reason(request)
        if report_items and not reason:
            return Response(
                {"error": "A reason is required because the selection includes items from student reports.",
                 "requires_reason": True},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            if deleted_count > 0:
                description = f"Permanently removed {deleted_count} items from the system."
                if reason:
                    description += f" Reason: {reason}"
                ActivityLog.objects.create(user=request.user, action_type='BULK_DELETE', description=description)
            for item in report_items:
                notify(item.logged_by, 'REMOVED', f"Your item '{item.item_name}' was removed from the system by an administrator. Reason: {reason}")
            LostItem.objects.filter(id__in=[i.id for i in items_to_delete]).delete()
        return Response({"message": "Items deleted successfully"}, status=status.HTTP_200_OK)


class SupportTicketListCreate(generics.ListCreateAPIView):
    serializer_class = SupportTicketSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        # Admins can see all tickets; Students/Staff can only see their own
        if self.request.user.role == 'ADMIN':
            return SupportTicket.objects.all().order_by('-date_submitted')
        return SupportTicket.objects.filter(submitted_by=self.request.user).order_by('-date_submitted')

    def perform_create(self, serializer):
        if self.request.user.role == 'GUEST':
            raise PermissionDenied("Guests cannot submit support tickets.")
        ticket = serializer.save(submitted_by=self.request.user)
        ActivityLog.objects.create(
            user=self.request.user,
            action_type='SUBMIT_TICKET',
            description=f"Submitted a support ticket regarding: '{ticket.subject}'."
        )


class ActivityLogList(generics.ListAPIView):
    """Personal Account History: every logged-in user sees only their own activity."""
    serializer_class = ActivityLogSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return ActivityLog.objects.filter(user=self.request.user).order_by('-timestamp')


def _filtered_system_logs(params):
    """
    The admin Logs page filters, shared by the list and the export.
    Returns (queryset newest first, the date range, a list of (label, value) for the filters used).
    Dates are whole days in Philippine time (settings.TIME_ZONE); both ends are included.
    """
    queryset = ActivityLog.objects.select_related('user').order_by('-timestamp')
    used = []

    def read_date(key, label):
        raw = (params.get(key) or '').strip()
        if not raw:
            return None
        try:
            value = parse_date(raw)
        except ValueError:
            value = None
        if value is None:
            raise ValidationError({key: f'{label} must be a date in YYYY-MM-DD format.'})
        return value

    date_from = read_date('date_from', 'From date')
    date_to = read_date('date_to', 'To date')
    if date_from and date_to and date_from > date_to:
        raise ValidationError({'date_from': 'The From date must be on or before the To date.'})
    if date_from:
        queryset = queryset.filter(timestamp__date__gte=date_from)
    if date_to:
        queryset = queryset.filter(timestamp__date__lte=date_to)

    search = (params.get('search') or '').strip()
    if search:
        queryset = queryset.filter(Q(user__email__icontains=search) | Q(description__icontains=search))
        used.append(('Search', f'"{search}"'))

    action = (params.get('action') or '').strip()
    if action:
        queryset = queryset.filter(action_type=action)
        used.append(('Action', export_files.action_label(action)))

    role = (params.get('role') or '').strip()
    if role == 'SYSTEM':
        queryset = queryset.filter(user__isnull=True)  # automatic actions
        used.append(('User', 'System (automatic)'))
    elif role:
        queryset = queryset.filter(user__role=role)
        used.append(('User', export_files.role_label(role)))

    return queryset, date_from, date_to, used


class SystemLogList(APIView):
    """Admin-only audit log of every user's activity. Read-only: no edit or delete endpoints exist."""
    permission_classes = [IsAuthenticated, IsAdminRole]
    MAX_LIMIT = 200

    def get(self, request):
        queryset, _, _, _ = _filtered_system_logs(request.query_params)

        try:
            limit = min(max(int(request.query_params.get('limit', self.MAX_LIMIT)), 1), self.MAX_LIMIT)
            offset = max(int(request.query_params.get('offset', 0)), 0)
        except ValueError:
            limit, offset = self.MAX_LIMIT, 0

        page = list(queryset[offset:offset + limit + 1])
        return Response({
            'results': SystemLogSerializer(page[:limit], many=True).data,
            'has_more': len(page) > limit,
        })


class SystemLogExport(APIView):
    """
    Admin-only download of the audit log as Excel or PDF.
    Uses the same filters as the Logs page and exports the most recent 500, 1000 or 2000 matches.
    Every export is itself recorded in the audit log.
    """
    permission_classes = [IsAuthenticated, IsAdminRole]
    ALLOWED_LIMITS = (500, 1000, 2000)
    FILE_TYPES = {
        'xlsx': ('Excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
        'pdf': ('PDF', 'application/pdf'),
    }

    def get(self, request):
        # Note: the query parameter is "file_type", because DRF reserves "format".
        file_type = (request.query_params.get('file_type') or '').strip().lower()
        if file_type not in self.FILE_TYPES:
            raise ValidationError({'file_type': 'Choose "xlsx" or "pdf".'})
        try:
            limit = int(request.query_params.get('limit', 500))
        except ValueError:
            limit = 0
        if limit not in self.ALLOWED_LIMITS:
            raise ValidationError({'limit': 'Choose 500, 1000 or 2000 entries.'})

        queryset, date_from, date_to, used = _filtered_system_logs(request.query_params)
        matching = queryset.count()
        if matching == 0:
            raise ValidationError({'error': 'No log entries match these filters, so there is nothing to export.'})

        rows = [
            {
                'email': log.user.email if log.user else 'System',
                'role': log.user.role if log.user else 'SYSTEM',
                'action_type': log.action_type,
                'description': log.description,
                'local_dt': timezone.localtime(log.timestamp).replace(tzinfo=None),
            }
            for log in queryset[:limit]
        ]
        meta = {
            'date_from': date_from,
            'date_to': date_to,
            'filters': used,
            'generated_by': request.user.email,
            'generated_at': timezone.localtime(timezone.now()).replace(tzinfo=None),
            'exported': len(rows),
            'matching': matching,
            'limit': limit,
        }

        label, content_type = self.FILE_TYPES[file_type]
        if file_type == 'xlsx':
            content = export_files.build_xlsx(rows, meta)
        else:
            content = export_files.build_pdf(rows, meta)
        filename = export_files.build_filename(meta, file_type)

        # Recorded after the file is built, so it appears in later exports, not in this one.
        scope = export_files.date_range_text(meta)
        if used:
            scope += '; ' + export_files.filters_text(meta)
        ActivityLog.objects.create(
            user=request.user,
            action_type='EXPORT_LOGS',
            description=f"Exported {len(rows)} audit log entries as {label} ({scope}).",
        )

        response = HttpResponse(content, content_type=content_type)
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        response['Cache-Control'] = 'no-store'
        return response


class IsMemberRole(BasePermission):
    """Students and staff only (admins log their own items directly; guests have no account)."""
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role in ('STUDENT', 'STAFF'))


class MyReportList(generics.ListAPIView):
    """My Reports: the signed-in student's own items that are not archived yet."""
    serializer_class = MyReportSerializer
    permission_classes = [IsAuthenticated, IsMemberRole]

    def get_queryset(self):
        run_maintenance()
        return LostItem.objects.filter(logged_by=self.request.user, is_archived=False).order_by('-date_logged')


class MyReportDetail(APIView):
    """
    A student's own report, while it is still pending:
      PATCH  -> edit its Description
      DELETE -> cancel (delete) it
    Once an admin approves it, it is locked.
    """
    permission_classes = [IsAuthenticated, IsMemberRole]

    def patch(self, request, pk):
        new_text = str(request.data.get('item_description') or '').strip()
        if not new_text:
            raise ValidationError({'item_description': DESCRIPTION_REQUIRED_MESSAGE})
        if len(new_text) > DESCRIPTION_MAX_LENGTH:
            raise ValidationError({'item_description': f'Keep the description under {DESCRIPTION_MAX_LENGTH} characters.'})

        with transaction.atomic():
            # Lock the row so an admin approving at the same moment cannot race with the edit.
            item = get_object_or_404(LostItem.objects.select_for_update(), pk=pk, logged_by=request.user)
            if item.status != 'LOST_REPORTED' or item.is_archived:
                raise PermissionDenied("This report can no longer be edited because an admin already processed it.")
            if new_text != item.item_description:
                old_text = item.item_description
                item.item_description = new_text
                item.save(update_fields=['item_description'])  # status unchanged: countdown keeps running
                ActivityLog.objects.create(
                    user=request.user, action_type='EDIT_REPORT',
                    description=f"Edited the description of their report '{item.item_name}' from "
                                f"'{old_text or 'none'}' to '{new_text}'.",
                )
        return Response(MyReportSerializer(item).data, status=status.HTTP_200_OK)

    def delete(self, request, pk):
        with transaction.atomic():
            # Lock the row so an admin approving at the same moment cannot race with the cancel.
            item = get_object_or_404(LostItem.objects.select_for_update(), pk=pk, logged_by=request.user)
            if item.status != 'LOST_REPORTED' or item.is_archived:
                raise PermissionDenied("This report can no longer be cancelled because an admin already processed it.")
            ActivityLog.objects.create(
                user=request.user, action_type='CANCEL_REPORT',
                description=f"Cancelled their own lost item report: '{item.item_name}'.",
            )
            item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class NoticeList(generics.ListAPIView):
    """The signed-in user's notices that they have not closed yet."""
    serializer_class = NoticeSerializer
    permission_classes = [IsAuthenticated, IsMemberRole]

    def get_queryset(self):
        run_maintenance()
        return Notice.objects.filter(user=self.request.user, is_dismissed=False)


class NoticeDismiss(APIView):
    """Closing a notice is saved on the server so it stays closed on every device."""
    permission_classes = [IsAuthenticated, IsMemberRole]

    def post(self, request, pk):
        notice = get_object_or_404(Notice, pk=pk, user=request.user)
        notice.is_dismissed = True
        notice.save(update_fields=['is_dismissed'])
        return Response(status=status.HTTP_204_NO_CONTENT)
