from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import MCPToolViewSet

router = DefaultRouter()
router.register("", MCPToolViewSet, basename="mcp-tool")

urlpatterns = [
    path("", include(router.urls)),
]
