from django.urls import path
from . import views

urlpatterns = [
    # The main feed & filter endpoint: http://127.0.0.1:8000/api/items/
    path('', views.LostItemList.as_view(), name='item-list'),
    
    # The Admin specific item view (e.g., http://127.0.0.1:8000/api/items/3/)
    path('<int:pk>/', views.LostItemDetail.as_view(), name='item-detail'),

    path('<int:pk>/return-to-reports/', views.ReturnToReports.as_view(), name='item-return-to-reports'),
    path('<int:pk>/restore/', views.RestoreArchivedItem.as_view(), name='item-restore'),

    path('my-reports/', views.MyReportList.as_view(), name='my-reports'),
    path('my-reports/<int:pk>/', views.MyReportDetail.as_view(), name='my-report-detail'),
    path('notices/', views.NoticeList.as_view(), name='notice-list'),
    path('notices/<int:pk>/dismiss/', views.NoticeDismiss.as_view(), name='notice-dismiss'),

    path('bulk-delete/', views.BulkDeleteLostItems.as_view(), name='item-bulk-delete'),

    path('support/', views.SupportTicketListCreate.as_view(), name='support-list'),

    path('activity-history/', views.ActivityLogList.as_view(), name='activity-history'),

    path('logs/', views.SystemLogList.as_view(), name='system-logs'),
    path('logs/export/', views.SystemLogExport.as_view(), name='system-logs-export'),
]