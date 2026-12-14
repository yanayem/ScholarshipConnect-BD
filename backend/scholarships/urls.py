from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .export_views import AdminDataQualityExportView, ScholarshipExportView
from .views import ScholarshipViewSet

router = DefaultRouter()
router.register(r'', ScholarshipViewSet, basename='scholarship')

urlpatterns = [
    path('export/', ScholarshipExportView.as_view(), name='scholarship-export'),
    path('export/data-quality/', AdminDataQualityExportView.as_view(), name='scholarship-export-data-quality'),
    path('', include(router.urls)),
]
