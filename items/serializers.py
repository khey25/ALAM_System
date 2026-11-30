from rest_framework import serializers
from .models import LostItem, SupportTicket, ActivityLog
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

# Students / Staff: public fields + masked claimer email
MEMBER_ITEM_FIELDS = PUBLIC_ITEM_FIELDS + ('claimed_by_email',)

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

    class Meta:
        model = LostItem
        fields = '__all__'
        read_only_fields = ['id', 'date_logged', 'logged_by']

    def _get_viewer_role(self):
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        if user is None or not user.is_authenticated:
            return None
        return getattr(user, 'role', None)
    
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
            'id', 'item_name', 'description', 'location_found', 'category',
            'category_display', 'status', 'status_display', 'date_logged',
            'logged_by', 'reporter_email',
        )
        read_only_fields = ('id', 'status', 'date_logged')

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
    user_email = serializers.CharField(source='user.email', read_only=True)
    user_role = serializers.CharField(source='user.role', read_only=True)

    class Meta:
        model = ActivityLog
        fields = ['id', 'user_email', 'user_role', 'action_type', 'description', 'timestamp']
        read_only_fields = fields