from rest_framework import serializers
from datetime import timedelta
from .models import LostItem, SupportTicket, ActivityLog, Notice
from .maintenance import RETENTION_DAYS
import re


# --- FIELD VISIBILITY (allowlist: anything not listed here is hidden) ---
LPU_EMAIL_MASK_REGEX = re.compile(r'^(\d{4}-\d)-\d{5}(@lpunetwork\.edu\.ph)$', re.IGNORECASE)

# Guests / anonymous visitors
PUBLIC_ITEM_FIELDS = (
    'id', 'item_name', 'category', 'category_display',
    'location_found', 'date_logged', 'status', 'status_display',
    'claimed_date', 'claimed_time', 'claimed_location',
    'found_date', 'found_time',
)

# Students / Staff: public fields + the item's Description + masked claimer email
MEMBER_ITEM_FIELDS = PUBLIC_ITEM_FIELDS + ('item_description', 'claimed_by_email')

DESCRIPTION_MAX_LENGTH = 500
DESCRIPTION_REQUIRED_MESSAGE = 'Please describe the item (color, brand, size, condition).'

# Student reports use "Date Lost:", so they never match this pattern.
FOUND_DATETIME_REGEX = re.compile(r'\|\s*Date:\s*(\d{4}-\d{2}-\d{2})\s*\|\s*Time:\s*(\d{1,2}:\d{2})')


def parse_found_datetime(description):
    match = FOUND_DATETIME_REGEX.search(description or '')
    return (match.group(1), match.group(2)) if match else (None, None)

def mask_email(email):
    """
    LPU email:   2021-1-12345@lpunetwork.edu.ph -> 2021-1-*****@lpunetwork.edu.ph
    Other email: juandelacruz@gmail.com         -> ju*****@gmail.com
    Deterministic on purpose: the same input always gives the same mask,
    so repeated requests can't be combined to rebuild the address.
    """
    if not email:
        return email

    email = email.strip().lower()
    lpu_match = LPU_EMAIL_MASK_REGEX.match(email)
    if lpu_match:
        return f"{lpu_match.group(1)}-*****{lpu_match.group(2)}"

    local, sep, domain = email.partition('@')
    if not sep:
        return '*****'
    visible = local[:2] if len(local) > 2 else local[:1]
    return f"{visible}*****@{domain}"

class LostItemSerializer(serializers.ModelSerializer):
    logged_by = serializers.StringRelatedField(read_only=True)
    reporter_email = serializers.CharField(source='logged_by.email', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    category_display = serializers.CharField(source='get_category_display', read_only=True)
    found_date = serializers.SerializerMethodField()
    found_time = serializers.SerializerMethodField()
    # Admin-only (not in the public/member allowlists): True if a student/staff account submitted it.
    from_report = serializers.BooleanField(source='is_from_report', read_only=True)
    # Required on new items; may be edited later but never cleared. Whitespace is trimmed.
    item_description = serializers.CharField(
        max_length=DESCRIPTION_MAX_LENGTH, allow_blank=True, required=False, trim_whitespace=True,
    )

    class Meta:
        model = LostItem
        fields = '__all__'
        read_only_fields = ['id', 'date_logged', 'logged_by', 'page_entered_at', 'is_archived', 'archived_at']

    def _get_viewer_role(self):
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        if user is None or not user.is_authenticated:
            return None
        return getattr(user, 'role', None)
    
    def validate(self, attrs):
        attrs = super().validate(attrs)
        creating = self.instance is None
        if (creating or 'item_description' in attrs) and not attrs.get('item_description'):
            raise serializers.ValidationError({'item_description': DESCRIPTION_REQUIRED_MESSAGE})
        return attrs

    def get_found_date(self, obj):
        return parse_found_datetime(obj.description)[0]

    def get_found_time(self, obj):
        return parse_found_datetime(obj.description)[1]
    
    def to_representation(self, instance):
        data = super().to_representation(instance)
        role = self._get_viewer_role()

        if role == 'ADMIN':
            return data

        allowed = MEMBER_ITEM_FIELDS if role in ('STUDENT', 'STAFF') else PUBLIC_ITEM_FIELDS
        filtered = {key: data[key] for key in allowed if key in data}

        if 'claimed_by_email' in filtered:
            filtered['claimed_by_email'] = mask_email(filtered['claimed_by_email'])

        return filtered

class LostItemReportSerializer(LostItemSerializer):

    class Meta(LostItemSerializer.Meta):
        fields = (
            'id', 'item_name', 'description', 'item_description', 'location_found', 'category',
            'category_display', 'status', 'status_display', 'date_logged',
            'logged_by', 'reporter_email',
        )
        read_only_fields = ('id', 'status', 'date_logged')

class MyReportSerializer(serializers.ModelSerializer):
    """What a student sees about their OWN report: full details, claimer email masked."""
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    category_display = serializers.CharField(source='get_category_display', read_only=True)
    expires_at = serializers.SerializerMethodField()

    class Meta:
        model = LostItem
        fields = (
            'id', 'item_name', 'description', 'item_description', 'category', 'category_display', 'location_found',
            'status', 'status_display', 'date_logged', 'page_entered_at', 'expires_at',
            'claimed_by_name', 'claimed_by_email', 'claimed_date', 'claimed_time', 'claimed_location',
        )
        read_only_fields = fields

    def get_expires_at(self, obj):
        # When the 30-day countdown ends (auto-delete if pending, archive if listed/claimed).
        return obj.page_entered_at + timedelta(days=RETENTION_DAYS) if obj.page_entered_at else None

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if data.get('claimed_by_email'):
            data['claimed_by_email'] = mask_email(data['claimed_by_email'])
        return data


class NoticeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notice
        fields = ('id', 'notice_type', 'message', 'created_at')
        read_only_fields = fields


class SupportTicketSerializer(serializers.ModelSerializer):
    submitted_by_email = serializers.StringRelatedField(source='submitted_by', read_only=True)

    class Meta:
        model = SupportTicket
        fields = '__all__'
        read_only_fields = ['id', 'date_submitted', 'submitted_by', 'is_resolved']


class ActivityLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = ActivityLog
        fields = '__all__'
        read_only_fields = ['id', 'user', 'action_type', 'description', 'timestamp']

class SystemLogSerializer(serializers.ModelSerializer):
    """Admin Logs page: adds who did it (email + role). Read-only."""
    user_email = serializers.SerializerMethodField()
    user_role = serializers.SerializerMethodField()

    class Meta:
        model = ActivityLog
        fields = ['id', 'user_email', 'user_role', 'action_type', 'description', 'timestamp']
        read_only_fields = fields

    # Automatic actions have no user: they are shown as "System".
    def get_user_email(self, obj):
        return obj.user.email if obj.user else 'System'

    def get_user_role(self, obj):
        return obj.user.role if obj.user else 'SYSTEM'